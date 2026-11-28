/**
 * Host half of the composer's context ring: what fills a session's context window right now, for the
 * popover the ring opens (POST /api/composer-display/context, wired up in index.js).
 *
 * The figures follow dsh-context-monitor's `breakdown` exactly (same categories, same calibration,
 * same compaction policy), cut down to what the popover shows, so the two never disagree while this
 * bundle stays usable on its own:
 *
 *   - every surface node the token meter counts is put in a category by event type and message source;
 *     an assistant node is split over reasoning / text / tool calls by the size of its parts;
 *   - tool definitions are priced with the same character heuristic;
 *   - the categories are scaled so they sum to "used": the meter's total when it is anchored to real
 *     usage, else the last provider-reported prompt plus everything added since (billion-context
 *     rewrites requests, so its envelopes never match the meter's), else the meter's estimate;
 *   - the compaction threshold comes from the live compaction-basic or billion-context instance.
 *
 * Read only: nothing is written, and a session that is not loaded answers `undefined`.
 */

const CJK = /[ᄀ-ᇿ⺀-鿿ꥠ-꥿가-힯豈-﫿︰-﹏＀-￯]/g
const CATS = ['system', 'systemTools', 'mcpTools', 'skills', 'memory', 'injected', 'summary', 'user', 'assistantText', 'reasoning', 'toolCalls', 'toolResults', 'other']
const ASSISTANT_PART = { reasoning: 'reasoning', text: 'assistantText', 'tool-call': 'toolCalls' }
const MAX_NODES = 6000
const INSTRUCTION_HEAD = /^(Instructions from|Additional instructions from|Updated instructions from|Instructions removed): (.+)$/gm

function safe(fn, fallback) {
  try {
    const value = fn()
    return value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

/** One token per CJK character, four characters per token otherwise. */
function estText(text) {
  if (!text) return 0
  const s = String(text)
  const cjk = (s.match(CJK) || []).length
  return Math.ceil(cjk + (s.length - cjk) / 4)
}

function json(value) {
  try {
    return typeof value === 'string' ? value : JSON.stringify(value) ?? ''
  } catch {
    return ''
  }
}

function partText(part) {
  if (!part || typeof part !== 'object') return ''
  switch (part.type) {
    case 'text':
    case 'reasoning':
      return part.text ?? ''
    case 'tool-call': {
      const args = part.arguments ?? part.input ?? part.args
      return `${part.name ?? part.toolName ?? ''} ${args === undefined ? '' : json(args)}`
    }
    case 'image':
    case 'file':
      return part.text ?? part.alt ?? ''
    default:
      return typeof part.text === 'string' ? part.text : json(part)
  }
}

function contentParts(message) {
  const content = message?.content
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  return Array.isArray(content) ? content : []
}

const messageText = (message) => contentParts(message).map(partText).join('\n')
const isMcp = (toolName) => /^mcp__(.+?)__(.+)$/.test(String(toolName || ''))

/** Category of a whole surface node (assistant nodes are split further by part). */
function classify(event, message) {
  const type = event?.type
  if (type === 'system/message') return 'system'
  if (type === 'tool/result') return 'toolResults'
  if (type === 'assistant/message') return 'assistant'
  const role = message?.role
  const source = message?.source?.kind
  if (type === 'user/message' || role === 'user') {
    if (source === undefined || source === 'user') return 'user'
    if (source === 'skill-catalog') return 'skills'
    if (source === 'compact-checkpoint') return 'summary'
    if (source === 'agent-instructions') return 'memory'
    return 'injected'
  }
  if (role === 'assistant') return 'assistant'
  if (role === 'tool') return 'toolResults'
  if (role === 'system') return 'system'
  return 'other'
}

/** Provider usage one assistant settlement or attempt reports (same rule as dsh-token-meter). */
function promptUsageOf(event) {
  if (event?.type !== 'assistant/message' && event?.type !== 'assistant/attempt') return undefined
  if (event.data?.usage) return event.data.usage
  const stream = event.data?.stream
  if (!Array.isArray(stream)) return undefined
  for (let i = stream.length - 1; i >= 0; i--) {
    const item = stream[i]
    if (item?.chunk?.type === 'usage' && item.chunk.usage) return item.chunk.usage
    if (item?.type === 'usage' && item.usage) return item.usage
  }
  return undefined
}

/** "75%" | 0.75 | 750000 -> ratio of `window`. */
function ratioOf(value, window, fallback) {
  if (typeof value === 'string' && /%$/.test(value.trim())) {
    const n = Number.parseFloat(value)
    return Number.isFinite(n) ? n / 100 : fallback
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 0 && value <= 1) return value
    if (value > 1 && window) return value / window
  }
  return fallback
}

/** The file paths one agent-instructions message carries, each with its share of the text. */
function instructionFiles(text) {
  const body = String(text || '').replace(/<\/?system-reminder>/g, '')
  const heads = [...body.matchAll(INSTRUCTION_HEAD)]
  const out = []
  heads.forEach((m, i) => {
    if (m[1] === 'Instructions removed') return
    const end = i + 1 < heads.length ? heads[i + 1].index : body.length
    let content = body.slice(m.index + m[0].length, end).replace(/^\n+/, '').replace(/\s+$/, '')
    content = content.replace(/^Workspace instruction budget [^\n]*\n*/m, '')
    if (m[1] === 'Additional instructions from') content = content.replace(/^These (?:user-global )?instructions apply[^\n]*\n*/, '')
    if (m[1] === 'Updated instructions from') content = content.replace(/^This file changed after it was loaded[^\n]*\n*/, '')
    out.push({ path: m[2].trim(), content })
  })
  return out
}

/**
 * @param ctx the plugin's Cordis context (for the compaction plugins' live config)
 * @returns { measure(session, tokenMeter) } with a per-session cache keyed on the log revision
 */
export function contextReader(ctx) {
  const cache = new Map()

  /** Active fibers whose module or runtime matches, with their live config. */
  const activeFibers = (test) => {
    const out = []
    const registry = safe(() => ctx.root.registry)
    if (!registry || typeof registry.values !== 'function') return out
    for (const runtime of registry.values()) {
      for (const fiber of safe(() => runtime.fibers, []) || []) {
        if (fiber.state !== 2) continue
        const moduleName = String(safe(() => fiber.entry?.options?.name, '') || '')
        const runtimeName = String(safe(() => runtime.name, '') || '')
        if (!test(moduleName, runtimeName)) continue
        out.push({ config: safe(() => fiber.config) ?? safe(() => fiber.entry.options.config) ?? {} })
      }
    }
    return out
  }

  /** compaction-basic's policy (first active instance), merged with its provider/model override. */
  const basicPolicy = (provider, model) => {
    const found = activeFibers((m, r) => m === '@deepseek-ai/dsh-compaction-basic' || /compaction-basic/.test(r))
    if (!found.length) return undefined
    const config = found[0].config
    const override = Array.isArray(config.modelPolicies)
      ? config.modelPolicies.find((p) => p && p.provider === provider && p.model === model)
      : undefined
    const merged = { ...config, ...(override || {}) }
    return {
      engine: 'compaction-basic',
      auto: merged.auto !== false,
      thresholdRatio: typeof merged.thresholdRatio === 'number' ? merged.thresholdRatio : 0.8,
      headroomTokens: typeof merged.headroomTokens === 'number' ? merged.headroomTokens : 65536,
    }
  }

  /** compaction-basic when it auto-compacts, else billion-context (which folds at request time). */
  const policyOf = (provider, model, contextWindow) => {
    const basic = basicPolicy(provider, model)
    if (basic && basic.auto) return basic
    const bili = activeFibers((m, r) => m === 'billion-context' || r === 'bili-native')
    if (bili.length) {
      const compress = bili[0].config?.compress || {}
      return { engine: 'billion-context', auto: true, thresholdRatio: ratioOf(compress.maxContextLimit, contextWindow, 0.75) }
    }
    return basic
  }

  const measure = (session, tokenMeter) => {
    const revision = session.seq
    const hit = cache.get(session.id)
    if (hit && hit.revision === revision) return hit.value

    const events = session.snapshotEvents()
    const bySeq = new Map()
    let sample
    let lastCompaction = -1
    for (const event of events) {
      bySeq.set(event.seq, event)
      if (/compact/i.test(event.type)) lastCompaction = event.seq
      const usage = promptUsageOf(event)
      if (usage && typeof usage.inputTokens === 'number') sample = { seq: event.seq, usage }
    }

    const measurement = tokenMeter.measure(session)
    const header = safe(() => session.requestHeader())
    const route = safe(() => session.requestContext())
    const provider = route?.provider ?? header?.config?.provider
    const model = route?.model ?? header?.config?.model
    const contextWindow = route?.contextWindow
    const maxTokens = header?.config?.maxTokens

    const raw = Object.fromEntries(CATS.map((k) => [k, 0]))
    const counts = Object.fromEntries(CATS.map((k) => [k, 0]))
    const deferred = []
    for (const tool of header?.tools || []) {
      const kind = isMcp(tool.name) ? 'mcp' : 'system'
      const tokens = estText(tool.name) + estText(tool.description) + estText(json(tool.parameters)) + 8
      // deferred tools are not sent until loaded; the popover still shows what loading them would cost
      if (tool.deferLoading === true) { deferred.push({ kind, tokens }); continue }
      const cat = kind === 'mcp' ? 'mcpTools' : 'systemTools'
      raw[cat] += tokens
      counts[cat]++
    }

    const memoryFiles = new Map()
    for (const node of measurement.nodes.slice(-MAX_NODES)) {
      const event = bySeq.get(node.seq)
      const message = event ? (safe(() => session.deriveEventMessage(event)) ?? event.data?.message ?? event.data) : undefined
      const category = classify(event, message)
      const tokens = node.tokens
      if (category === 'assistant') {
        const split = { reasoning: 0, assistantText: 0, toolCalls: 0 }
        let calls = 0
        for (const part of contentParts(message)) {
          split[ASSISTANT_PART[part.type] ?? 'assistantText'] += estText(partText(part))
          if (part.type === 'tool-call') calls++
        }
        const sum = split.reasoning + split.assistantText + split.toolCalls
        for (const [cat, est] of Object.entries(split)) {
          const v = sum > 0 ? est * tokens / sum : (cat === 'assistantText' ? tokens : 0)
          raw[cat] += v
          if (cat !== 'toolCalls' && v > 0) counts[cat]++
        }
        counts.toolCalls += calls
        continue
      }
      raw[category] += tokens
      counts[category]++
      if (category === 'memory') {
        // one agent-instructions message can carry several files; its tokens are shared by section size
        const files = instructionFiles(messageText(message))
        const ests = files.map((f) => estText(f.content) || 1)
        const sum = ests.reduce((a, b) => a + b, 0) || 1
        if (!files.length) { files.push({ path: 'agent-instructions' }); ests.push(sum) }
        files.forEach((f, i) => {
          const rec = memoryFiles.get(f.path) || { path: f.path, tokens: 0, loads: 0 }
          rec.tokens += tokens * ests[i] / sum
          rec.loads++
          memoryFiles.set(f.path, rec)
        })
      }
    }

    // "used": what the next request will actually occupy (see the header comment)
    const rawSum = Object.values(raw).reduce((a, b) => a + b, 0)
    const rawTotal = measurement.totalTokens
    let usedSource = 'estimate'
    let total = rawTotal
    if (measurement.baseline?.kind === 'usage') usedSource = 'meter-usage'
    else if (sample && lastCompaction <= sample.seq) {
      const u = sample.usage
      let added = 0
      for (const node of measurement.nodes) if (node.seq >= sample.seq) added += node.tokens
      usedSource = 'last-request'
      total = u.inputTokens + (u.cacheReadTokens ?? 0) + (u.cacheWriteTokens ?? 0) + added
    }
    const factor = rawSum > 0 && total > 0 ? total / rawSum : 1
    const cal = (v) => Math.round(v * factor)

    const policy = policyOf(provider, model, contextWindow)
    let compaction
    if (policy && typeof contextWindow === 'number' && contextWindow > 0) {
      const reserve = typeof maxTokens === 'number' ? maxTokens : 0
      let threshold = policy.engine === 'compaction-basic'
        ? Math.floor(Math.min(contextWindow * policy.thresholdRatio, contextWindow - reserve - policy.headroomTokens))
        : Math.floor(contextWindow * policy.thresholdRatio)
      if (!(threshold > 0)) threshold = Math.floor(contextWindow * policy.thresholdRatio)
      compaction = {
        engine: policy.engine,
        auto: policy.auto,
        thresholdTokens: threshold,
        bufferTokens: contextWindow - threshold,
        remainingTokens: Math.max(0, threshold - total),
      }
    } else if (policy) {
      compaction = { engine: policy.engine, auto: policy.auto }
    }

    const value = {
      sessionId: session.id,
      revision,
      model,
      contextWindow,
      measured: { totalTokens: total, usedSource, rawTotalTokens: rawTotal },
      compaction,
      categories: CATS.map((k) => ({ key: k, tokens: cal(raw[k]), count: counts[k] })),
      deferred: deferred.map((d) => ({ kind: d.kind, tokens: cal(d.tokens) })),
      memoryFiles: [...memoryFiles.values()].map((f) => ({ ...f, tokens: cal(f.tokens) })).sort((a, b) => b.tokens - a.tokens),
    }
    cache.set(session.id, { revision, value })
    if (cache.size > 16) cache.delete(cache.keys().next().value)
    return value
  }

  return { measure }
}
