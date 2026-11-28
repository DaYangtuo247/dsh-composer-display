/*!
 * context-ring — the context usage ring in the composer dock and the card it opens.
 *
 * The ring takes the place of dsh's own context meter (`conversation.composer.dock`; the built-in meter
 * is not a slot, so CSS hides it only while the ring is mounted). It reads the `contextPressure`
 * projection for its number and colour. Clicking it opens a card portalled to <body>: used / window, the
 * distance to compaction, a stacked bar (categories, free space, the hatched compaction buffer), where
 * the figure comes from, and the usual groups (消息 / 系统工具 / 系统提示 / 技能 / MCP 工具 / 记忆文件, a
 * group with several categories or files opens in place), then the buffer, free space and deferred tools.
 *
 * The numbers come from this bundle's own host route, POST /api/composer-display/context (context.js),
 * which follows dsh-context-monitor's breakdown rule for rule. The card's "查看上下文透视 →" link opens
 * that plugin's 上下文透视 view in the same conversation (its tab, or the entry in the "more views" menu),
 * and is left out while dsh-context-monitor is not running, so neither bundle needs the other.
 */
part({
  id: 'context-ring',
  factory(require, kit) {
    const { React, h, portal: toBody } = kit
    const { useState, useEffect, useRef, useCallback, useSyncExternalStore, useLayoutEffect } = React
    const sheet = kit.sheet('context-ring', CSS_CONTEXT_RING)

    const NS = 'composer-context'
    const zh = {
      'button.title': '上下文用量：{used} / {window}（点击查看明细）',
      'button.unknown': '上下文用量',
      'pop.title': '上下文',
      'pop.used': '已用',
      'pop.autoAt': '自动压缩阈值 {t}',
      'pop.autoAtBili': 'billion-context 提示阈值 {t}',
      'pop.autoOff': '自动压缩已关闭',
      'pop.noCompaction': '未检测到压缩插件',
      'pop.until': '距离自动压缩还有 {t}',
      'pop.untilShort': '距压缩 {t}',
      'pop.overShort': '已超压缩阈值',
      'pop.deferredName': '{name}（延迟）',
      'pop.deferredTip': '{n} 个按需加载的工具，尚未进入上下文；数值是全部加载后的估算',
      'pop.open': '查看上下文透视',
      'pop.empty': '这个会话还没有发出请求，暂无上下文数据。',
      'pop.src.meter-usage': '按实际用量校准',
      'pop.src.last-request': '按上次请求实际用量推算',
      'pop.src.estimate': '估算值（尚无实际用量）',
      'pop.srcShort.meter-usage': '按实际用量',
      'pop.srcShort.last-request': '按上次请求推算',
      'pop.srcShort.estimate': '估算',
      'pop.raw': '压缩前约 {t}',
      'pop.ofWin': '占窗口 {p}',
      'pop.items': '{n} 条',
      'g.system': '系统提示',
      'g.systemTools': '系统工具',
      'g.mcpTools': 'MCP 工具',
      'g.skills': '技能',
      'g.memory': '记忆文件',
      'g.messages': '消息',
      'g.buffer': '自动压缩缓冲',
      'g.free': '剩余空间',
      'c.system': '系统提示',
      'c.systemTools': '系统工具',
      'c.mcpTools': 'MCP 工具',
      'c.skills': '技能',
      'c.memory': '记忆文件',
      'c.injected': '注入上下文',
      'c.summary': '压缩摘要',
      'c.user': '用户消息',
      'c.assistantText': '助手回复',
      'c.reasoning': '思考过程',
      'c.toolCalls': '工具调用',
      'c.toolResults': '工具结果',
      'c.other': '其他',
      loading: '正在读取…',
      failed: '读取失败：{msg}',
      retry: '重试',
    }
    const en = {
      'button.title': 'Context: {used} / {window} (click for breakdown)',
      'button.unknown': 'Context usage',
      'pop.title': 'Context',
      'pop.used': 'used',
      'pop.autoAt': 'Auto-compact at {t}',
      'pop.autoAtBili': 'billion-context nudge at {t}',
      'pop.autoOff': 'Auto-compact is off',
      'pop.noCompaction': 'No compaction plugin detected',
      'pop.until': '{t} until auto-compact',
      'pop.untilShort': '{t} to compact',
      'pop.overShort': 'Past threshold',
      'pop.deferredName': '{name} (deferred)',
      'pop.deferredTip': '{n} tools loaded on demand, not in context yet; the size is an estimate if all were loaded',
      'pop.open': 'Open Context Lens',
      'pop.empty': 'This session has not sent a request yet, so there is no context to measure.',
      'pop.src.meter-usage': 'calibrated to real usage',
      'pop.src.last-request': 'from the last request\'s real usage',
      'pop.src.estimate': 'estimated (no usage yet)',
      'pop.srcShort.meter-usage': 'measured',
      'pop.srcShort.last-request': 'from last request',
      'pop.srcShort.estimate': 'estimated',
      'pop.raw': '~{t} before compression',
      'pop.ofWin': '{p} of window',
      'pop.items': '{n} items',
      'g.system': 'System prompt',
      'g.systemTools': 'System tools',
      'g.mcpTools': 'MCP tools',
      'g.skills': 'Skills',
      'g.memory': 'Memory files',
      'g.messages': 'Messages',
      'g.buffer': 'Autocompact buffer',
      'g.free': 'Free space',
      'c.system': 'System prompt',
      'c.systemTools': 'System tools',
      'c.mcpTools': 'MCP tools',
      'c.skills': 'Skills',
      'c.memory': 'Memory files',
      'c.injected': 'Injected context',
      'c.summary': 'Compaction summary',
      'c.user': 'User messages',
      'c.assistantText': 'Assistant text',
      'c.reasoning': 'Reasoning',
      'c.toolCalls': 'Tool calls',
      'c.toolResults': 'Tool results',
      'c.other': 'Other',
      loading: 'Loading…',
      failed: 'Failed: {msg}',
      retry: 'Retry',
    }
    /** The English term each name gets beside it in a non-English UI. */
    const TERM = Object.fromEntries(Object.keys(en).filter((k) => /^[gc]\./.test(k)).map((k) => [k, en[k]]))

    // the same palette and groups as dsh-context-monitor, so a category keeps its colour across both
    const CAT_COLOR = {
      system: '#8E99AB',
      systemTools: '#4E79A7',
      mcpTools: '#A0CBE8',
      skills: '#EDC948',
      memory: '#B6992D',
      injected: '#B07AA1',
      summary: '#9C755F',
      user: '#59A14F',
      assistantText: '#F28E2B',
      reasoning: '#FF9DA7',
      toolCalls: '#E15759',
      toolResults: '#499894',
      other: '#BAB0AC',
    }
    const GROUPS = [
      { key: 'system', color: '#8E99AB', cats: ['system'] },
      { key: 'systemTools', color: '#4E79A7', cats: ['systemTools'] },
      { key: 'mcpTools', color: '#A0CBE8', cats: ['mcpTools'] },
      { key: 'skills', color: '#EDC948', cats: ['skills'] },
      { key: 'memory', color: '#B6992D', cats: ['memory'] },
      { key: 'messages', color: '#9D7BD8', cats: ['user', 'assistantText', 'reasoning', 'toolCalls', 'toolResults', 'injected', 'summary', 'other'] },
    ]

    const fmt = (text, params) => String(text).replace(/\{(\w+)\}/g, (_, k) => (params && params[k] !== undefined ? String(params[k]) : `{${k}}`))
    function fmtK(n) {
      if (typeof n !== 'number' || !Number.isFinite(n)) return '—'
      const a = Math.abs(n)
      if (a < 1000) return String(Math.round(n))
      if (a < 1e6) return `${(n / 1000).toFixed(a < 10000 ? 2 : 1).replace(/\.?0+$/, '')}k`
      return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
    }
    const fmtInt = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n).toLocaleString() : '—')
    const pct = (part, whole, digits = 1) => (!whole || !Number.isFinite(part) ? '—' : `${(part / whole * 100).toFixed(digits)}%`)

    async function fetchContext(sessionId) {
      const res = await fetch('api/composer-display/context', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ sessionId }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = await res.json()
      if (!payload || payload.ok !== true) throw new Error(payload?.error?.message || 'request failed')
      return payload.value
    }

    /** Category totals plus the derived buffer / free figures. */
    function summarize(data) {
      const byCat = {}
      for (const c of data?.categories || []) byCat[c.key] = c
      const used = data?.measured?.totalTokens ?? 0
      const win = data?.contextWindow ?? 0
      const comp = data?.compaction
      const buffer = comp && comp.auto && typeof comp.bufferTokens === 'number' ? comp.bufferTokens : 0
      const free = win ? Math.max(0, win - used - buffer) : 0
      return { byCat, used, win, buffer, free, comp }
    }

    const useLocaleTick = (ctx) => useSyncExternalStore(
      useCallback((fn) => ctx.locale.subscribe(fn), [ctx]),
      () => ctx.locale.getSnapshot(),
    )

    /** Projection selector that never throws and works when the host gives no hook. */
    function useSafeProjection(props, name) {
      const hook = typeof props.useProjection === 'function' ? props.useProjection : null
      try { return hook ? hook(name) : null } catch { return null }
    }

    function useContext(sessionId, liveKey, active, pollMs) {
      const [state, setState] = useState<any>({ data: null, error: null, loading: false })
      const [nonce, setNonce] = useState(0)
      const has = useRef(false)
      useEffect(() => {
        if (!active || !sessionId) return undefined
        let dead = false
        const run = () => {
          setState((s) => ({ ...s, loading: true }))
          fetchContext(sessionId).then(
            (data) => { if (!dead) { has.current = true; setState({ data, error: null, loading: false }) } },
            (e) => { if (!dead) setState((s) => ({ ...s, error: String(e?.message || e), loading: false })) },
          )
        }
        const timer = setTimeout(run, has.current ? 450 : 0)
        const poll = pollMs ? setInterval(run, pollMs) : undefined
        return () => {
          dead = true
          clearTimeout(timer)
          if (poll) clearInterval(poll)
        }
      }, [sessionId, liveKey, active, nonce, pollMs])
      const data = state.data && state.data.sessionId === sessionId ? state.data : null
      return { data, error: state.error, loading: state.loading, reload: () => setNonce((n) => n + 1) }
    }

    const reducedMotion = () => {
      try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
    }

    /** Eases a number toward its target (from 0 on mount, then from wherever it is on each change). */
    function useCountUp(target, ms) {
      const [v, setV] = useState(() => (reducedMotion() ? target : 0))
      const cur = useRef(v)
      useEffect(() => {
        if (reducedMotion()) { cur.current = target; setV(target); return undefined }
        const from = cur.current
        const start = performance.now()
        let raf = 0
        const step = (now) => {
          const p = Math.min(1, (now - start) / ms)
          cur.current = from + (target - from) * (1 - Math.pow(1 - p, 3))
          setV(cur.current)
          if (p < 1) raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
        return () => cancelAnimationFrame(raf)
      }, [target])
      return v
    }

    function Ring({ ratio, warn }) {
      const size = 14
      const stroke = 2
      const r = (size - stroke) / 2
      const c = 2 * Math.PI * r
      const v = Math.max(0, Math.min(1, ratio || 0))
      const color = warn === 2 ? 'var(--dsw-alias-state-error-primary)' : warn === 1 ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-state-business-primary)'
      return h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': true, style: { flex: 'none' } },
        h('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--dsw-alias-border-l2)', strokeWidth: stroke }),
        h('circle', {
          cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, strokeWidth: stroke,
          strokeDasharray: `${c * v} ${c}`, strokeLinecap: 'round',
          transform: `rotate(-90 ${size / 2} ${size / 2})`,
        }))
    }

    function Chevron({ open }) {
      return h('span', { className: `dcl-chev${open ? ' open' : ''}`, 'aria-hidden': true },
        h('svg', { width: 10, height: 10, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M9 6l6 6-6 6' })))
    }

    /** A name, followed in a non-English UI by its muted English term. */
    function Name({ label, term }) {
      return h('span', { className: 'dcl-catname' },
        h('span', { className: 'zh' }, label),
        term && term !== label ? h('span', { className: 'en' }, term) : null)
    }

    /** A dot for a group: its categories' colours in proportion, like a tiny pie. */
    function groupDot(children) {
      const total = children.reduce((a, c) => a + c.tokens, 0)
      if (children.length < 2 || !total) return { background: children[0]?.color || 'var(--dsw-alias-border-l3)' }
      let at = 0
      const stops = children.map((c) => {
        const from = at
        at += c.tokens / total * 360
        return `${c.color} ${from}deg ${at}deg`
      })
      return { background: `conic-gradient(${stops.join(',')})` }
    }

    function Body({ data, t }) {
      const s = summarize(data)
      const [hov, setHov] = useState(null)
      const [open, setOpen] = useState(() => new Set())
      const usedAnim = useCountUp(s.used, 700)
      const toggle = (k) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n })
      // in a non-English UI a name carries its English term; in English it stands alone
      const term = (key) => (t(key) !== en[key] ? TERM[key] : null)
      const named = (key) => h(Name, { label: t(key), term: term(key) })
      const catKey = (k) => (k === 'buffer' || k === 'free' ? `g.${k}` : `c.${k}`)
      // level 1: the groups; level 2: a group's categories (or the memory group's files)
      const memoryFiles = data.memoryFiles || []
      const groups = GROUPS.map((g) => {
        const children = g.cats.map((k) => ({ key: k, color: CAT_COLOR[k], tokens: s.byCat[k]?.tokens || 0, count: s.byCat[k]?.count || 0 }))
          .filter((c) => c.tokens > 0).sort((a, b) => b.tokens - a.tokens)
        const tokens = children.reduce((a, c) => a + c.tokens, 0)
        const files = g.key === 'memory' ? memoryFiles : []
        return { key: g.key, color: g.color, tokens, children, files, cats: new Set(children.map((c) => c.key)), expandable: children.length > 1 || files.length > 0 }
      }).filter((g) => g.tokens > 0).sort((a, b) => b.tokens - a.tokens)
      const groupOf = {}
      for (const g of groups) for (const c of g.children) groupOf[c.key] = g.key
      const deferred = data.deferred || []
      const defRows = ['mcpTools', 'systemTools'].map((k) => {
        const list = deferred.filter((d) => (d.kind === 'mcp') === (k === 'mcpTools'))
        return { key: `def-${k}`, cat: k, n: list.length, tokens: list.reduce((a, d) => a + (d.tokens || 0), 0) }
      }).filter((r) => r.n)
      const comp = s.comp
      const m = data.measured || {}
      const src = m.usedSource || 'estimate'
      const auto = comp && comp.auto && typeof comp.thresholdTokens === 'number'
      const over = auto && comp.remainingTokens === 0
      const caption = !comp ? t('pop.noCompaction') : !comp.auto ? t('pop.autoOff')
        : fmt(t(comp.engine === 'billion-context' ? 'pop.autoAtBili' : 'pop.autoAt'), { t: fmtK(comp.thresholdTokens) })
      const captionTip = [t(`pop.src.${src}`), m.rawTotalTokens > s.used * 1.05 ? fmt(t('pop.raw'), { t: fmtK(m.rawTotalTokens) }) : null].filter(Boolean).join(' · ')
      const tip = (k, tokens) => [`${t(catKey(k))} · ${fmtInt(Math.round(tokens))}`, fmt(t('pop.ofWin'), { p: pct(tokens, s.win) })].join(' · ')
      // a hovered group lights all of its segments; a hovered category lights its own and its group row
      const isOn = (k) => hov === k || (hov && groups.some((g) => g.key === hov && g.cats.has(k)))
      const hover = (k) => ({ onMouseEnter: () => setHov(k), onMouseLeave: () => setHov(null) })
      const seg = (k, tokens, extra = undefined) => ({ 'data-k': k, title: tip(k, tokens), className: [extra, isOn(k) ? 'on' : ''].filter(Boolean).join(' ') || undefined, ...hover(k) })
      const keyToggle = (k) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(k) } }
      let i = 0
      const row = ({ k, lead, dotStyle, dotCls = 'dcl-dot', name, tokens, share, color, title, sub, on, onClick, expanded }: any) => h('div', {
        key: k, title,
        className: ['dcl-row', sub ? 'sub' : '', on ? 'on' : '', onClick ? 'tog' : ''].filter(Boolean).join(' '),
        style: { '--i': sub ? 0 : i++, '--cat': color || 'var(--dsw-alias-border-l3)' },
        ...(onClick ? { role: 'button', tabIndex: 0, 'aria-expanded': expanded, onClick, onKeyDown: keyToggle(k) } : null),
        ...hover(k),
      },
        sub ? null : h('span', { className: dotCls, style: dotStyle }),
        h('span', { className: 'dcl-name' }, sub ? h('span', { className: dotCls, style: dotStyle }) : null, name, lead ? h('span', { className: 'lead' }, lead) : null),
        h('span', { className: 'dcl-num' }, fmtK(tokens)),
        h('span', { className: 'dcl-num dcl-muted' }, share))
      const lines = []
      for (const g of groups) {
        const isOpen = open.has(g.key)
        const single = g.children.length === 1 ? g.children[0] : null
        lines.push(row({
          k: g.key,
          lead: g.expandable ? h(Chevron, { open: isOpen }) : null,
          dotStyle: groupDot(g.children),
          name: named(`g.${g.key}`),
          tokens: g.tokens, share: pct(g.tokens, s.win),
          color: single ? single.color : g.color,
          title: single && single.count ? fmt(t('pop.items'), { n: single.count }) : undefined,
          on: hov === g.key || (hov && groupOf[hov] === g.key),
          onClick: g.expandable ? () => toggle(g.key) : null, expanded: isOpen,
        }))
        if (!isOpen) continue
        const kids = g.files.length
          ? g.files.map((f) => row({ k: `file:${f.path}`, sub: true, dotStyle: { background: CAT_COLOR.memory }, color: CAT_COLOR.memory,
            name: h('code', { className: 'dcl-file' }, f.path), tokens: f.tokens, share: pct(f.tokens, s.win), title: f.loads > 1 ? `${f.path} ×${f.loads}` : f.path,
            on: hov === g.key }))
          : g.children.map((c) => row({ k: c.key, sub: true, dotStyle: { background: c.color }, color: c.color,
            name: named(`c.${c.key}`), tokens: c.tokens, share: pct(c.tokens, s.win),
            title: c.count ? fmt(t('pop.items'), { n: c.count }) : undefined, on: isOn(c.key) }))
        lines.push(h('div', { key: `${g.key}-kids`, className: 'dcl-kids' }, kids))
      }
      return h(React.Fragment, null,
        h('div', { className: 'dcl-usage' },
          h('span', { className: 'dcl-big' }, pct(usedAnim, s.win, 0)),
          h('span', { className: 'dcl-sub' }, ` ${t('pop.used')} `),
          h('span', { className: 'dcl-sub', style: { fontVariantNumeric: 'tabular-nums' } }, `${fmtK(usedAnim)} / ${fmtK(s.win)}`),
          auto ? h('span', { className: `dcl-chip${over ? ' warn' : ''}`, title: fmt(t('pop.until'), { t: fmtK(comp.remainingTokens) }) },
            over ? t('pop.overShort') : fmt(t('pop.untilShort'), { t: fmtK(comp.remainingTokens) })) : null),
        s.win ? h('div', { className: 'dcl-bar', 'data-active': hov ? '' : undefined, 'aria-hidden': true },
          groups.flatMap((g) => g.children).map((c) => h('span', { key: c.key, ...seg(c.key, c.tokens), style: { width: `${c.tokens / s.win * 100}%`, background: c.color } })),
          h('span', { key: 'free', ...seg('free', s.free, 'free'), style: { flex: '1 1 auto' } }),
          s.buffer > 0 ? h('span', { key: 'buffer', ...seg('buffer', s.buffer, 'dcl-hatch'), style: { width: `${s.buffer / s.win * 100}%` } }) : null) : null,
        h('div', { className: 'dcl-caption', title: captionTip }, caption, ' · ', t(`pop.srcShort.${src}`)),
        h('div', { className: 'dcl-rows', 'data-active': hov ? '' : undefined },
          lines,
          h('div', { key: 'sep', className: 'dcl-sep', style: { '--i': i++ } }),
          s.buffer > 0 ? row({ k: 'buffer', dotCls: 'dcl-dot dcl-hatch', name: named('g.buffer'), tokens: s.buffer, share: pct(s.buffer, s.win), on: hov === 'buffer' }) : null,
          row({ k: 'free', dotCls: 'dcl-dot free', name: named('g.free'), tokens: s.free, share: pct(s.free, s.win), on: hov === 'free' }),
          defRows.map((r) => row({ k: r.key, dotCls: 'dcl-dot hollow', dotStyle: { borderColor: CAT_COLOR[r.cat] }, color: CAT_COLOR[r.cat],
            name: h(Name, { label: fmt(t('pop.deferredName'), { name: t(`g.${r.cat}`) }), term: term(`g.${r.cat}`) ? 'deferred' : null }),
            tokens: r.tokens, share: '—', title: fmt(t('pop.deferredTip'), { n: r.n }), on: hov === r.key }))))
    }

    function Card({ data, error, loading, reload, t, onOpen, style, popRef }) {
      let body
      if (!data) {
        body = error
          ? h('div', null, h('div', { className: 'dcl-err' }, fmt(t('failed'), { msg: error })), h('button', { type: 'button', className: 'dcl-link', onClick: reload }, t('retry')))
          : h('div', { className: 'dcl-muted' }, t('loading'))
      } else if (!data.contextWindow && !data.measured?.totalTokens) {
        body = h('div', { className: 'dcl-muted' }, t('pop.empty'))
      } else {
        body = h(Body, { data, t })
      }
      return h('div', { ref: popRef, className: 'dcl-pop notranslate', translate: 'no', style, role: 'dialog', 'aria-label': t('pop.title') },
        h('div', { className: 'dcl-head' },
          h('span', { className: 'dcl-title' }, t('pop.title'),
            t('pop.title') !== en['pop.title'] ? h('span', { className: 'dcl-title-en' }, en['pop.title']) : null,
            loading ? h('span', { className: 'dcl-muted dcl-spin' }, ' ·') : null),
          data && onOpen ? h('button', { type: 'button', className: 'dcl-link dcl-open', onClick: onOpen, title: [data.model, data.contextWindow ? fmtK(data.contextWindow) : null].filter(Boolean).join(' · ') }, `${t('pop.open')} →`) : null),
        body)
    }

    /**
     * The label of dsh-context-monitor's 上下文透视 view, or '' while that plugin is not running. It is read
     * from the plugin's own dictionary, which is only registered while it runs.
     */
    function lensLabel(ctx): string {
      let label = ''
      try { label = String(ctx.locale.bind('context-lens')('tab.title') || '') } catch { label = '' }
      return label && !/tab\.title/.test(label) ? label : ''
    }

    /**
     * Switch the conversation this composer belongs to to that view. The composer has no View-switching
     * hook, so this does what a user would: click its tab in the nearest tab row (split views have
     * several), or, when dsh keeps the view in the row's "more views" menu instead, open that menu and
     * pick it there.
     */
    function openLensView(label: string, from: Element) {
      let node = from
      let row: Element = null
      while (node && !row) {
        row = node.querySelector?.('[data-conversation-tabs]') ?? null
        node = node.parentElement
      }
      if (!row) return
      const tab = [...row.querySelectorAll<HTMLElement>('[role="tab"]')].find((el) => el.textContent.trim() === label)
      if (tab) { tab.click(); return }
      const more = row.parentElement?.querySelector<HTMLElement>('button[aria-haspopup="menu"][class*="_viewsMore"]')
      if (!more) return
      if (more.getAttribute('aria-expanded') !== 'true') more.click()
      const until = Date.now() + 1500
      const pick = () => {
        const item = [...document.querySelectorAll<HTMLElement>('[role="menu"][class*="_viewsMoreMenu"] [role="menuitem"]')].find((el) => el.textContent.trim() === label)
        if (item) item.click()
        else if (Date.now() < until) setTimeout(pick, 40)
      }
      setTimeout(pick, 0)
    }

    function ContextRing(props) {
      const { ctx, t } = props
      useLocaleTick(ctx)
      const sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''
      const pressure = useSafeProjection(props, 'contextPressure')
      const [open, setOpen] = useState(false)
      const [pos, setPos] = useState(null)
      const [lens, setLens] = useState('')
      const btnRef = useRef(null)
      const popRef = useRef(null)
      const liveKey = pressure ? `${pressure.pressureTokens}:${pressure.projectedTokens}:${pressure.contextWindow}` : ''
      const { data, error, loading, reload } = useContext(sessionId, liveKey, open && !!sessionId, open && !pressure ? 5000 : 0)

      const used = pressure?.pressureTokens ?? pressure?.projectedTokens ?? data?.measured?.totalTokens
      const win = pressure?.contextWindow ?? data?.contextWindow
      const ratio = used !== undefined && win ? used / win : 0
      const threshold = data?.compaction?.thresholdTokens
      const warn = threshold && used ? (used >= threshold ? 2 : used >= threshold * 0.85 ? 1 : 0) : (ratio > 0.9 ? 2 : ratio > 0.75 ? 1 : 0)

      // the card's right edge on the ring's right edge, above it
      const place = useCallback(() => {
        const el = btnRef.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const width = Math.min(368, window.innerWidth - 24)
        const left = Math.max(12, Math.min(r.right - width, window.innerWidth - width - 12))
        setPos({ left, bottom: Math.max(12, window.innerHeight - r.top + 8), width })
      }, [])

      useLayoutEffect(() => {
        if (!open) return undefined
        place()
        setLens(lensLabel(ctx))
        const onDown = (e) => {
          if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
          setOpen(false)
        }
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
        window.addEventListener('resize', place)
        document.addEventListener('mousedown', onDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          window.removeEventListener('resize', place)
          document.removeEventListener('mousedown', onDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [open, place])

      const openLens = () => {
        setOpen(false)
        try { openLensView(lens, btnRef.current) } catch {}
      }

      if (!sessionId) return null
      const label = win ? `${Math.round(ratio * 100)}%` : ''
      return h(React.Fragment, null,
        h('button', {
          ref: btnRef,
          type: 'button',
          className: 'dcl-btn',
          'aria-expanded': open,
          'aria-haspopup': 'dialog',
          title: win ? fmt(t('button.title'), { used: fmtK(used), window: fmtK(win) }) : t('button.unknown'),
          onClick: () => setOpen((v) => !v),
        }, h(Ring, { ratio, warn }), label ? h('span', null, label) : null),
        open && pos ? toBody(h(Card, {
          data, error, loading, reload, t, popRef,
          onOpen: lens ? openLens : null,
          style: { left: pos.left, bottom: pos.bottom, width: pos.width },
        })) : null)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => { sheet.ensure(); return sheet.remove }, 'context-ring: styles')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'context-ring: dictionaries')
        const t = ctx.locale.bind(NS)
        function Entry(props) {
          return h(ContextRing, { ...props, ctx, t })
        }
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'composer-context-ring',
          order: 1000,
          label: () => t('button.unknown'),
        }, Entry))
      },
    }
  },
})
