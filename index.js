/**
 * Host half of dsh-composer-display. Almost everything lives in the browser (client.js); the host
 * serves a few read-only routes, first the session-stats dialog's speed chart:
 *
 *   POST /api/composer-display/speed  { sessionId } -> { steps: [{ turn, step, time, tps, ttftMs, decodeMs, out }] }
 *   POST /api/composer-display/usage  { sessionId } -> { self: Buckets, sub: { count, buckets } }
 *
 * dsh's own dialog only shows whole-session totals, so the per-step series is folded here from the
 * session log with the same rule dsh-session-stats uses: a step's decode time runs from its first
 * token to the assistant message, its output is the message's reported outputTokens. Nothing is
 * written, and the route answers an empty list for a session that is not loaded.
 *
 * `usage` splits the token total of a session into the agent itself and the sub-agents it started
 * (every persisted session whose header chain leads back to it), folded the way dsh-token-meter folds
 * its `tokenUsage` projection, so the agent's own figure equals the number dsh shows.
 *
 *   POST /api/composer-display/context { sessionId } -> { contextWindow, measured, compaction, categories, deferred, memoryFiles }
 *
 * `context` feeds the context ring's popover: what fills the window now, by category, and how far it
 * is to compaction (see context.js). It needs dsh's token meter; without one the route says so.
 */
import { contextReader } from './context.js'

export const name = 'dsh-composer-display'
export const inject = ['sessions']

const MAX_STEPS = 80

/** Time of the first token in one compact stream (same rule as dsh-llm's assistantStreamFirstTokenTime). */
function firstTokenTime(stream) {
  if (!Array.isArray(stream)) return undefined
  for (const record of stream) {
    let time
    if (record?.type === 'chunk') {
      const c = record.chunk
      const token = c && (((c.type === 'text-delta' || c.type === 'reasoning-delta') && c.text !== '')
        || (c.type === 'tool-call-delta' && (c.argumentsDelta !== '' || c.name !== undefined)))
      if (token) time = record.time
    } else if (record?.type === 'tool-call-chunks' && record.name !== undefined) {
      time = record.time0
    } else {
      const fragments = record?.type === 'tool-call-chunks' ? record.args : record?.texts
      if (Array.isArray(fragments) && Array.isArray(record.dt)) {
        let t = record.time0
        for (let i = 0; i < fragments.length; i++) {
          if (i > 0) t += record.dt[i - 1]
          if (fragments[i] !== '') { time = t; break }
        }
      }
    }
    if (time !== undefined) return time
  }
  return undefined
}

function speedSteps(events) {
  const out = []
  let open = null
  for (const e of events) {
    if (e.type === 'step/start') open = { turn: e.data?.turn, step: e.data?.step, start: e.time, first: null }
    else if (e.type === 'assistant/attempt' && open && open.first === null) open.first = firstTokenTime(e.data?.stream) ?? null
    else if (e.type === 'assistant/message' && open) {
      const first = open.first ?? firstTokenTime(e.data?.stream) ?? null
      const tokens = e.data?.usage?.outputTokens
      if (first !== null && typeof tokens === 'number' && Number.isFinite(tokens)) {
        const decodeMs = Math.max(0, e.time - first)
        out.push({
          turn: open.turn,
          step: open.step,
          time: e.time,
          out: tokens,
          ttftMs: Math.max(0, first - open.start),
          decodeMs,
          tps: decodeMs > 0 ? tokens / (decodeMs / 1000) : null,
        })
      }
      open = null
    } else if (e.type === 'step/end') open = null
  }
  return out.slice(-MAX_STEPS)
}

const zero = () => ({ uncached: 0, read: 0, write: 0, out: 0 })

/** The usage sample one assistant event carries: its own, else the last usage chunk in its stream. */
function usageOf(event) {
  if (event.type === 'assistant/message' && event.data?.usage) return event.data.usage
  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return undefined
  let found
  for (const r of event.data?.stream || []) if (r?.type === 'chunk' && r.chunk?.type === 'usage') found = r.chunk.usage
  return found
}

/** Token buckets of one session log: one slot per (turn, step), replaced by later samples, kept across a retry. */
function foldUsage(events) {
  const slots = []
  let last = null
  for (const e of events) {
    if (e.type === 'llm/retry-started') {
      if (last && last.turn === e.data?.turn && last.step === e.data?.step) last = null
      continue
    }
    if (e.type !== 'assistant/message' && e.type !== 'assistant/attempt') continue
    const u = usageOf(e)
    if (!u) continue
    const b = { uncached: u.inputTokens || 0, read: u.cacheReadTokens || 0, write: u.cacheWriteTokens || 0, out: u.outputTokens || 0 }
    if (last && last.turn === e.data.turn && last.step === e.data.step) last.b = b
    else slots.push(last = { turn: e.data.turn, step: e.data.step, b })
  }
  const total = zero()
  for (const { b } of slots) { total.uncached += b.uncached; total.read += b.read; total.write += b.write; total.out += b.out }
  return total
}

const TREE_LIMIT = 80
const TREE_TTL = 20000

export function apply(ctx) {
  const queryRef = { current: undefined }
  const meterRef = { current: undefined }
  const contexts = contextReader(ctx)
  const treeCache = new Map()
  const ok = (value) => Response.json({ ok: true, value }, { headers: { 'cache-control': 'no-store' } })
  const fail = (code, message) => Response.json({ ok: false, error: { code: `composer-display/${code}`, message } }, { headers: { 'cache-control': 'no-store' } })
  const body = async (req) => {
    try {
      const text = await req.text()
      return text ? JSON.parse(text) : {}
    } catch {
      return {}
    }
  }
  const sessionOf = (id) => {
    if (typeof id !== 'string' || id === '') return undefined
    try { return ctx.sessions.get(id) } catch { return undefined }
  }
  /** Every persisted session below `rootId` (breadth-first, capped), found through the session headers. */
  const descendants = async (rootId) => {
    const q = queryRef.current
    if (!q) return []
    const listed = await q.listSessions()
    const kids = new Map()
    for (const rec of Array.isArray(listed) ? listed : []) {
      const h = rec?.header
      if (!h?.id || !h.parentSession) continue
      if (!kids.has(h.parentSession)) kids.set(h.parentSession, [])
      kids.get(h.parentSession).push(String(h.id))
    }
    const out = []
    const seen = new Set([rootId])
    for (let i = 0, queue = [rootId]; i < queue.length && out.length < TREE_LIMIT; i++) {
      for (const id of kids.get(queue[i]) || []) {
        if (seen.has(id)) continue
        seen.add(id)
        out.push(id)
        queue.push(id)
      }
    }
    return out
  }
  const bucketsOf = async (id) => {
    const live = sessionOf(id)
    if (live) return foldUsage(live.snapshotEvents())
    const hit = treeCache.get(id)
    if (hit && Date.now() - hit.at < TREE_TTL) return hit.b
    const snap = await queryRef.current.readSession(id)
    const b = foldUsage(Array.isArray(snap?.events) ? snap.events : [])
    treeCache.set(id, { at: Date.now(), b })
    return b
  }
  /** The live session, resumed through the session controller when the Host has not loaded it yet. */
  const liveSession = async (id) => {
    const live = sessionOf(id)
    if (live || typeof id !== 'string' || id === '') return live
    let controller
    try { controller = ctx.get('sessionController') } catch { return undefined }
    if (typeof controller?.resolveAgent !== 'function') return undefined
    const r = await Promise.resolve().then(() => controller.resolveAgent(id)).catch(() => undefined)
    const agent = r && (r.agent || (r.session ? r : undefined))
    return agent?.session || sessionOf(id)
  }
  const routes = {
    context: async (req) => {
      const { sessionId } = await body(req)
      if (!meterRef.current) return fail('no-token-meter', 'dsh-token-meter is not running')
      const meter = meterRef.current
      const session = await liveSession(sessionId)
      if (session) return ok(contexts.measure(session, meter))
      // a session this Host cannot resume (a sub-agent's log, or one another dsh process owns) can still be read
      const q = queryRef.current
      if (typeof sessionId === 'string' && sessionId && typeof q?.inspectSession === 'function') {
        try { return ok(await q.inspectSession(sessionId, (s) => contexts.measure(s, meter))) } catch {}
      }
      return fail('session-unavailable', `session "${sessionId}" is not loaded on the Host`)
    },
    usage: async (req) => {
      const { sessionId } = await body(req)
      if (typeof sessionId !== 'string' || sessionId === '') return ok({ self: zero(), sub: { count: 0, buckets: zero() } })
      const live = sessionOf(sessionId)
      const self = live ? foldUsage(live.snapshotEvents()) : zero()
      const sub = zero()
      let count = 0
      try {
        for (const id of await descendants(sessionId)) {
          const b = await bucketsOf(id)
          count += 1
          sub.uncached += b.uncached; sub.read += b.read; sub.write += b.write; sub.out += b.out
        }
      } catch {
        count = 0
      }
      return ok({ self, sub: { count, buckets: sub } })
    },
    speed: async (req) => {
      const { sessionId } = await body(req)
      const session = sessionOf(sessionId)
      if (!session) return ok({ steps: [] })
      return ok({ steps: speedSteps(session.snapshotEvents()) })
    },
  }
  // optional: without the query service there is simply no sub-agent figure
  ctx.inject(['sessionQuery'], (inner) => {
    const svc = inner.get('sessionQuery')
    queryRef.current = svc
    inner.effect(() => () => { if (queryRef.current === svc) queryRef.current = undefined }, 'composer-display: sessionQuery ref')
  })
  // optional too: without the token meter the context ring's popover reports it cannot measure
  ctx.inject(['tokenMeter'], (inner) => {
    const svc = inner.get('tokenMeter')
    meterRef.current = svc
    inner.effect(() => () => { if (meterRef.current === svc) meterRef.current = undefined }, 'composer-display: tokenMeter ref')
  })
  ctx.inject(['connection'], (inner) => {
    const connection = inner.get('connection')
    const register = connection?.fetch?.register
    if (typeof register !== 'function') return
    for (const [route, handler] of Object.entries(routes)) {
      inner.effect(() => register.call(connection.fetch, {
        path: `/api/composer-display/${route}`,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try { return await handler(req) } catch (error) { return fail(`${route}-failed`, String(error?.message || error).slice(0, 500)) }
        },
      }), `composer-display: ${route} route`)
    }
  })
}
