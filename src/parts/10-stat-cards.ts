/*!
 * dsh-stat-cards — browser half.
 *
 * The pills under the composer are left exactly as dsh draws them. Only the two dialogs they open are
 * redrawn, from the rows dsh renders (its <dl> stays in the DOM, hidden, and is the single source of
 * truth: a MutationObserver on it redraws the card while a turn runs):
 *
 *   会话统计 (activity)  latest speed beside a per-step trend · average / first-token / peak · model vs tool time
 *   Token 用量 (usage)   total + cache-hit tag · one stacked bar and its grid · agent vs sub-agents · today / month
 *
 * The trend needs one number per step, which dsh's dialog does not carry, so it is fetched from this
 * bundle's own host route (index.js, folded from the session log). Without it (no session, an old host,
 * a failed request) the card simply has no chart. Rows are told apart by their values and by label
 * wording in zh / en, never by position alone, since dsh leaves a row out when it has no data.
 */
part({
  id: 'dsh-stat-cards',
  factory(require, kit) {
    const { React } = kit
    const { useEffect } = React
    const sheet = kit.sheet('stat-cards', CSS_STAT_CARDS)
    const DL = 'dl[data-session-stats-details],dl[data-session-stats-usage]'
    const SVG = 'http://www.w3.org/2000/svg'
    const UNIT_MS: Record<string, number> = { ms: 1, 毫秒: 1, s: 1000, 秒: 1000, m: 60000, min: 60000, 分: 60000, 分钟: 60000, h: 3600000, 小时: 3600000 }
    const zh = () => /^zh/i.test(document.documentElement.lang || navigator.language || '')
    const T = (k: string): string => {
      const d: Record<string, [string, string]> = {
        latest: ['最新速度', 'Latest speed'],
        avg: ['会话平均', 'Session avg'],
        ttft: ['首字耗时', 'First token'],
        peak: ['峰值', 'Peak'],
        model: ['模型用时', 'Model time'],
        tool: ['工具用时', 'Tool time'],
        out: ['输出', 'Output'],
        samples: ['次采样', 'samples'],
        total: ['总用量', 'Total'],
        agent: ['当前代理', 'Current agent'],
        subs: ['子代理', 'Sub-agents'],
        today: ['今日用量', 'Today'],
        month: ['本月用量', 'This month'],
        stats: ['查看详情', 'Details'],
        hitCap: ['缓存命中', 'Cache hit'],
        withSubs: ['含', 'incl.'],
        subCount: ['个子代理', 'sub-agents'],
      }
      return d[k][zh() ? 0 : 1]
    }

    /** The session the composer belongs to, published by the beacon slot below. */
    const current = { id: '' }
    /** Last per-step speeds fetched, so a dialog opens with them already in hand. */
    const cache: { id: string; steps: any[] | null; at: number } = { id: '', steps: null, at: 0 }
    type Buckets = { uncached: number; read: number; write: number; out: number }
    /** Own vs sub-agent token buckets (host route), and today / this month across the profile (dsh-profile-stats, if installed). */
    const family: { id: string; count: number; sub: Buckets | null; at: number } = { id: '', count: 0, sub: null, at: 0 }
    const period: { today: number | null; month: number | null; snap: any; at: number; ok: boolean; inflight: Promise<void> | null } = { today: null, month: null, snap: null, at: 0, ok: false, inflight: null }

    const el = (tag: string, cls?: string, text?: string): HTMLElement => {
      const e = document.createElement(tag)
      if (cls) e.className = cls
      if (text !== undefined) e.textContent = text
      return e
    }
    const toMs = (text: string): number => {
      let total = 0
      let hit = false
      for (const m of String(text).matchAll(/(\d+(?:\.\d+)?)\s*(ms|毫秒|小时|h|分钟|min|分|m|秒|s)/gi)) {
        total += parseFloat(m[1]) * (UNIT_MS[m[2].toLowerCase()] ?? 0)
        hit = true
      }
      return hit ? total : NaN
    }
    const num = (text: string): number => parseFloat(String(text).replace(/[^\d.]/g, ''))
    const split = (text: string): { n: string; u: string } => {
      const m = /^\s*([\d.,]+[KM]?)\s*(.*)$/.exec(String(text))
      return m ? { n: m[1], u: m[2] } : { n: String(text), u: '' }
    }
    const fmtTps = (v: number) => (v >= 100 ? String(Math.round(v)) : v.toFixed(1))
    /** 13,410,816 → 13.41M, 410,836 → 410.8K; small values keep their digits. The full number goes in a tooltip. */
    const compact = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}K` : v.toLocaleString('en-US')).replace(/\.0(?=[KM]$)/, '')

    type Row = { label: string; value: string }
    const rowsOf = (dl: Element): Row[] => {
      const out: Row[] = []
      const kids = Array.from(dl.children)
      for (let i = 0; i + 1 < kids.length; i++) {
        if (kids[i].tagName === 'DT' && kids[i + 1].tagName === 'DD') out.push({ label: kids[i].textContent || '', value: kids[i + 1].textContent || '' })
      }
      return out
    }

    const svgEl = (tag: string, attrs: Record<string, string>): SVGElement => {
      const e = document.createElementNS(SVG, tag)
      for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k])
      return e as SVGElement
    }
    const fmtFull = (v: number) => Math.round(v).toLocaleString('en-US')
    let gradSeq = 0
    /** Compact area trend beside the big number: a fading fill, average guide, last point marked. */
    const trend = (values: number[], avg: number | null) => {
      const W = 112
      const H = 32
      const box = el('div', 'dsc-trend')
      if (values.length < 2) {
        box.classList.add('dsc-trend-empty')
        return box
      }
      const lo = Math.min(...values, avg ?? Infinity)
      const hi = Math.max(...values, avg ?? -Infinity)
      const span = hi - lo || 1
      const y = (v: number) => H - 3 - ((v - lo) / span) * (H - 10)
      const pts = values.map((v, i) => [(i / (values.length - 1)) * (W - 6) + 1, y(v)])
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dsc-trend-svg', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
      const gid = `dsc-grad-${++gradSeq}`
      const defs = svgEl('defs', {})
      const grad = svgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' })
      grad.append(svgEl('stop', { offset: '0', class: 'dsc-g0' }), svgEl('stop', { offset: '1', class: 'dsc-g1' }))
      defs.append(grad)
      svg.append(defs)
      if (avg !== null) svg.append(svgEl('line', { x1: '0', x2: String(W), y1: y(avg).toFixed(1), y2: y(avg).toFixed(1), class: 'dsc-trend-avg' }))
      svg.append(
        svgEl('path', { d: `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z`, fill: `url(#${gid})` }),
        svgEl('path', { d: line, class: 'dsc-trend-line', 'vector-effect': 'non-scaling-stroke' }),
      )
      box.append(svg)
      const last = pts[pts.length - 1]
      const dot = el('i', 'dsc-trend-dot')
      dot.style.left = `${(last[0] / W) * 100}%`
      dot.style.top = `${(last[1] / H) * 100}%`
      box.append(dot)
      return box
    }

    const bare = (label: string) => label.replace(/\s*[（(][^）)]*[）)]\s*$/, '')
    /** One column of the stat grid: a quiet label over a number with its unit. */
    const cell = (label: string, n: string, u: string, title?: string) => {
      const c = el('div', 'dsc-cell')
      c.append(el('span', 'dsc-cell-k', label))
      const v = el('div', 'dsc-cell-v')
      v.append(el('b', undefined, n), el('small', undefined, u))
      if (title) v.title = title
      c.append(v)
      return c
    }
    const grid = (cells: HTMLElement[]) => {
      const g = el('div', 'dsc-grid')
      g.style.setProperty('--dsc-cols', String(Math.max(1, cells.length)))
      g.append(...cells)
      return g
    }
    /** Two shares of one whole as a thin two-tone bar, each side labelled under its end. */
    const duo = (a: { label: string; text: string; v: number }, b: { label: string; text: string; v: number }) => {
      const box = el('div', 'dsc-duo')
      const bar = el('div', 'dsc-duo-bar')
      const ia = el('i')
      ia.style.flexGrow = String(a.v > 0 ? a.v : 0.0001)
      const ib = el('i', 'b')
      ib.style.flexGrow = String(b.v > 0 ? b.v : 0.0001)
      bar.append(ia, ib)
      const leg = el('div', 'dsc-duo-leg')
      const l = el('span')
      l.append(`${a.label} `, el('b', undefined, a.text))
      const r = el('span')
      r.append(`${b.label} `, el('b', undefined, b.text))
      leg.append(l, r)
      box.append(bar, leg)
      return box
    }
    const rule = () => el('hr', 'dsc-rule')

    type Step = { turn: number; step: number; tps: number | null; ttftMs: number; decodeMs: number; out: number }

    function drawActivity(card: HTMLElement, rows: Row[], steps: Step[] | null) {
      const speed = rows.find((r) => /tok\/s|\/s\s*$/i.test(r.value))
      const ttft = rows.find((r) => r !== speed && /ttft|首|first/i.test(r.label))
      const tool = rows.find((r) => r !== speed && r !== ttft && /工具|tool/i.test(r.label))
      const llm = rows.find((r) => r !== speed && r !== ttft && r !== tool)
      const tps = (steps || []).map((s) => s.tps).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
      const avg = speed ? num(speed.value) : null
      // The layout never depends on whether the per-step numbers have arrived: they are dashes until they do.
      const head = el('div', 'dsc-head')
      const left = el('div', 'dsc-head-l')
      left.append(el('span', 'dsc-cap', T('latest')))
      const big = el('div', 'dsc-bignum')
      big.append(el('span', 'dsc-num', tps.length ? fmtTps(tps[tps.length - 1]) : speed ? split(speed.value).n : '–'), el('small', undefined, 'tok/s'))
      left.append(big)
      head.append(left, trend(tps.slice(-30), avg))
      card.append(head, rule())

      const ttftSplit = ttft ? split(ttft.value) : null
      card.append(grid([
        cell(T('avg'), speed ? split(speed.value).n : '–', 'tok/s'),
        cell(T('ttft'), ttftSplit ? ttftSplit.n : '–', ttftSplit ? ttftSplit.u : ''),
        cell(T('peak'), tps.length ? fmtTps(Math.max(...tps)) : '–', 'tok/s'),
      ]))

      // where the time went: model against tools, then what came out of it
      const mMs = llm ? toMs(llm.value) : NaN
      const tMs = tool ? toMs(tool.value) : NaN
      const foot: HTMLElement[] = []
      if (mMs > 0 || tMs > 0) {
        foot.push(duo(
          { label: T('model'), text: llm ? llm.value : '–', v: mMs > 0 ? mMs : 0 },
          { label: T('tool'), text: tool ? tool.value : '–', v: tMs > 0 ? tMs : 0 },
        ))
      }
      if (tps.length) {
        const out = (steps || []).reduce((a, s) => a + (s.out || 0), 0)
        const meta = el('div', 'dsc-meta')
        const o = el('span')
        o.append(`${T('out')} `, el('b', undefined, compact(out)), ' tok')
        o.title = `${fmtFull(out)} tok`
        // turns and steps are already in dsh's own title line, so only the sample count is added here
        meta.append(o, el('span', undefined, `${tps.length} ${T('samples')}`))
        foot.push(meta)
      }
      if (foot.length) card.append(rule(), ...foot)
    }

    /** dsh's layout service, kept from apply(): it opens a global panel by id. */
    const layoutRef: { get: () => any } = { get: () => null }
    /** dsh-profile-stats registers its page as the global panel `profile`. */
    const PROFILE = 'profile'
    const canOpenProfile = (): boolean => {
      const layout = layoutRef.get()
      try { if (layout && typeof layout.hasMainPanel === 'function' && layout.hasMainPanel(PROFILE)) return true } catch {}
      return period.ok || !!profileEntry()
    }
    const openProfile = () => {
      document.body.click()
      const layout = layoutRef.get()
      try { if (layout && typeof layout.selectPanel === 'function') { layout.selectPanel(PROFILE); return } } catch {}
      profileEntry()?.click()
    }
    /** Fallback: the sidebar row of that panel, when the layout service cannot be reached. */
    const profileEntry = (): HTMLElement | null => {
      for (const e of Array.from(document.querySelectorAll('button,a,[role=button],[role=tab],[role=menuitem]'))) {
        const name = (e.getAttribute('aria-label') || e.textContent || '').trim()
        if (/^(个人主页|Profile)$/.test(name)) return e as HTMLElement
      }
      return null
    }

    function drawUsage(card: HTMLElement, rows: Row[], total: string, panel: Element) {
      const hit = rows.find((r) => /%\s*$/.test(r.value))
      const rest = rows.filter((r) => r !== hit)
      // dsh adds a 缓存写入 row only when there was a write, so rows are told apart by wording, not position
      const find = (re: RegExp) => rest.find((r) => re.test(r.label))
      const readRow = find(/读取|read/i)
      const writeRow = find(/写入|write/i)
      const outRow = find(/输出|output/i)
      const uncRow = rest.find((r) => r !== readRow && r !== writeRow && r !== outRow)
      const own = { uncached: uncRow ? num(uncRow.value) : 0, read: readRow ? num(readRow.value) : 0, write: writeRow ? num(writeRow.value) : 0, out: outRow ? num(outRow.value) : 0 }
      const ownTotal = num(total) || own.uncached + own.read + own.write + own.out
      // the dialog shows the agent's own figures; with sub-agents the card shows the whole family and splits it below
      const sub = family.id === current.id && family.count > 0 && family.sub ? family.sub : null
      const all = sub ? { uncached: own.uncached + sub.uncached, read: own.read + sub.read, write: own.write + sub.write, out: own.out + sub.out } : own
      const subTotal = sub ? sub.uncached + sub.read + sub.write + sub.out : 0
      const grand = ownTotal + subTotal

      // dsh's title line is redrawn here so the cache hit can sit at its right end
      const title = el('div', 'dsc-title')
      const lab = el('span', 'dsc-title-l')
      const icon = panel.querySelector('[class*=_titleLabel] svg')
      if (icon) lab.append(icon.cloneNode(true))
      lab.append((panel.querySelector('[class*=_titleLabel]')?.textContent || 'Token').trim())
      title.append(lab)
      if (hit) {
        const input = all.uncached + all.read + all.write
        const pct = sub && input > 0 ? Math.round((all.read / input) * 1000) / 10 : num(hit.value)
        const tag = el('span', 'dsc-hit')
        tag.dataset.level = pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'
        tag.append(T('hitCap'), el('b', undefined, `${pct}%`))
        title.append(tag)
      }
      const head = el('div', 'dsc-head dsc-head-u')
      const big = el('div', 'dsc-bignum')
      big.append(el('span', 'dsc-num', fmtFull(grand)), el('small', undefined, 'tok'))
      head.append(big)
      if (sub) head.append(el('span', 'dsc-head-note', `${T('withSubs')} ${family.count} ${T('subCount')}`))
      card.append(title, head)

      // one stacked bar for where the tokens went, its parts named in the grid under it
      const parts: Array<{ label: string; value: number; tone: string }> = []
      if (readRow) parts.push({ label: readRow.label, value: all.read, tone: 'read' })
      if (writeRow) parts.push({ label: writeRow.label, value: all.write, tone: 'write' })
      if (uncRow) parts.push({ label: uncRow.label, value: all.uncached, tone: 'unc' })
      if (outRow) parts.push({ label: outRow.label, value: all.out, tone: 'out' })
      const sbar = el('div', 'dsc-sbar')
      for (const p of parts) {
        if (!(p.value > 0)) continue
        const i = el('i')
        i.dataset.tone = p.tone
        i.style.flexGrow = String(p.value)
        i.title = `${bare(p.label)} ${fmtFull(p.value)} tok`
        sbar.append(i)
      }
      card.append(sbar, rule())
      card.append(grid(parts.map((p) => {
        const c = cell(bare(p.label), compact(p.value), 'tok', `${fmtFull(p.value)} tok`)
        c.dataset.tone = p.tone
        return c
      })))

      if (sub) {
        card.append(rule(), duo(
          { label: T('agent'), text: compact(ownTotal), v: ownTotal },
          { label: `${T('subs')} (${family.count})`, text: compact(subTotal), v: subTotal },
        ))
      }

      const linkable = canOpenProfile()
      if (period.today !== null || period.month !== null || linkable) {
        const foot = el('div', 'dsc-pfoot')
        const cells: HTMLElement[] = []
        if (period.today !== null) cells.push(cell(T('today'), compact(period.today), 'tok', `${fmtFull(period.today)} tok`))
        if (period.month !== null) cells.push(cell(T('month'), compact(period.month), 'tok', `${fmtFull(period.month)} tok`))
        const pc = el('div', 'dsc-pcells')
        pc.append(...cells)
        foot.append(pc)
        if (linkable) {
          const link = el('button', 'dsc-link', `${T('stats')} ›`)
          link.setAttribute('type', 'button')
          // the details open in a dialog over the page: dsh-home-stats' usage card when that plugin is on
          // (it answers the event), else this bundle's own (usage-details); the profile page only without both
          link.addEventListener('click', () => {
            document.body.click()
            const ev = new CustomEvent('dsh-home-stats:open', { cancelable: true })
            if (!window.dispatchEvent(ev)) return
            const details = kit.usageDetails
            if (details && period.snap) details.open(period.snap, openProfile)
            else openProfile()
          })
          foot.append(link)
        }
        card.append(rule(), foot)
      }
    }

    async function loadSteps(): Promise<Step[] | null> {
      if (!current.id) return null
      try {
        const res = await fetch('api/composer-display/speed', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ sessionId: current.id }),
        })
        if (!res.ok) return null
        const payload = await res.json()
        const got = payload && payload.ok === true && Array.isArray(payload.value?.steps) ? payload.value.steps : null
        if (got) { cache.id = current.id; cache.steps = got; cache.at = Date.now() }
        return got
      } catch {
        return null
      }
    }

    async function loadFamily(): Promise<void> {
      if (!current.id) return
      try {
        const res = await fetch('api/composer-display/usage', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ sessionId: current.id }),
        })
        const payload = res.ok ? await res.json() : null
        const v = payload && payload.ok === true ? payload.value : null
        if (v && v.sub) { family.id = current.id; family.count = Number(v.sub.count) || 0; family.sub = v.sub.buckets; family.at = Date.now() }
      } catch {}
    }
    /** Today / this month tokens across the profile, from dsh-profile-stats' own snapshot when that plugin is installed. */
    function loadPeriod(): Promise<void> {
      if (period.inflight) return period.inflight
      if (Date.now() - period.at < 60000) return Promise.resolve()
      period.at = Date.now()
      period.inflight = (async () => {
        try {
          const res = await fetch('api/dsh-profile-stats/snapshot', { credentials: 'same-origin' })
          const snap = res.ok ? await res.json() : null
          if (!snap || !Array.isArray(snap.daily)) throw new Error('no snapshot')
          const d = new Date()
          const p2 = (n: number) => String(n).padStart(2, '0')
          const month = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`
          const today = `${month}-${p2(d.getDate())}`
          let t = 0
          let m = 0
          for (const e of snap.daily) {
            const key = String(e?.date ?? e?.day ?? '')
            const tokens = Number(e?.tokens) || 0
            if (key === today) t += tokens
            if (key.startsWith(month)) m += tokens
          }
          period.today = t
          period.month = m
          period.snap = snap
          period.ok = true
        } catch {
          // not installed, or a hiccup: ask again in 10 s rather than a minute
          period.at = Date.now() - 50000
        } finally {
          period.inflight = null
        }
      })()
      return period.inflight
    }

    const watchers = new Map<Element, { mo: MutationObserver; stop: () => void }>()
    function enhance(panel: Element, dl: Element) {
      if (watchers.has(panel)) return
      const usage = dl.hasAttribute('data-session-stats-usage')
      panel.setAttribute('data-dsc', usage ? 'usage' : 'activity')
      const card = el('div', 'dsc-card')
      dl.insertAdjacentElement('beforebegin', card)
      let steps: Step[] | null = cache.id === current.id ? cache.steps : null
      let timer = 0
      let dead = false
      const draw = () => {
        const fresh = el('div')
        const total = panel.querySelector('[class*=_titleValue]')?.textContent || ''
        if (usage) drawUsage(fresh, rowsOf(dl), total, panel)
        else drawActivity(fresh, rowsOf(dl), steps)
        card.replaceChildren(...Array.from(fresh.childNodes))
      }
      const refresh = () => {
        if (usage) {
          void Promise.all([loadFamily(), loadPeriod()]).then(() => { if (!dead && panel.isConnected) draw() })
          return
        }
        void loadSteps().then((s) => {
          if (dead || !panel.isConnected) return
          steps = s
          draw()
        })
      }
      draw()
      refresh()
      // dsh rewrites the rows while a turn runs: redraw from them, and refetch the trend a beat later
      const mo = new MutationObserver(() => {
        draw()
        window.clearTimeout(timer)
        timer = window.setTimeout(refresh, 700)
      })
      mo.observe(dl, { childList: true, subtree: true, characterData: true })
      const tv = panel.querySelector('[class*=_titleValue]')
      if (tv) mo.observe(tv, { childList: true, subtree: true, characterData: true })
      watchers.set(panel, { mo, stop: () => { dead = true; window.clearTimeout(timer) } })
    }
    const sweep = () => {
      for (const [panel, w] of watchers) if (!panel.isConnected) { w.mo.disconnect(); w.stop(); watchers.delete(panel) }
    }
    function scan(root: ParentNode) {
      for (const dl of Array.from(root.querySelectorAll(DL))) {
        const panel = dl.parentElement
        if (panel && panel.getAttribute('role') === 'dialog') enhance(panel, dl)
      }
      sweep()
    }

    /**
     * The pills keep dsh's button and label (and its full aria-label); only what they show is shortened,
     * through a data attribute the stylesheet prints in the label's place:
     *   activity  "1 轮 10 步 · 232 tok/s"   → "232 tok/s"
     *   usage     "186K tok · 缓存命中 91%"   → "186K · 91%"
     * dsh's text nodes are never touched, so React keeps owning them.
     */
    const SHORT = 'data-dsc-short'
    const shorten = (kind: string, label: Element): string => {
      const parts: string[] = []
      for (const n of Array.from(label.childNodes)) {
        if (n.nodeType === 1 && /_sep/.test((n as Element).className || '')) continue
        const t = (n.textContent || '').trim()
        if (t) parts.push(t)
      }
      if (kind === 'activity') return parts.find((p) => /\/s\s*$/i.test(p)) || ''
      const amount = parts.find((p) => /^[\d.,]+\s*[KM]?\s*tok/i.test(p))
      const pct = parts.map((p) => /([\d.]+)\s*%/.exec(p)).find(Boolean)
      if (!amount) return ''
      const a = amount.replace(/\s*tok(en)?s?\s*$/i, '')
      return pct ? `${a} · ${pct[1]}%` : a
    }
    let pillFrame = 0
    const syncPills = () => {
      pillFrame = 0
      for (const btn of Array.from(document.querySelectorAll('[data-composer-stat=activity] > button, [data-composer-stat=usage] > button'))) {
        const kind = btn.parentElement?.getAttribute('data-composer-stat') || ''
        const label = btn.querySelector('[class*=_label]')
        const short = label ? shorten(kind, label) : ''
        if (short) { if (btn.getAttribute(SHORT) !== short) btn.setAttribute(SHORT, short) }
        else if (btn.hasAttribute(SHORT)) btn.removeAttribute(SHORT)
      }
    }
    const queuePills = () => { if (!pillFrame) pillFrame = requestAnimationFrame(syncPills) }

    /** Renders nothing: it only tells this part which session the composer belongs to. */
    function Beacon(props: any) {
      const id = typeof props.sessionId === 'string' ? props.sessionId : ''
      useEffect(() => {
        current.id = id
        return () => { if (current.id === id) current.id = '' }
      }, [id])
      return null
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        layoutRef.get = () => { try { return (ctx as any).get('layout') } catch { return null } }
        sheet.ensure()
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dsh-stat-cards-session',
          order: 9999,
          label: () => '',
        }, Beacon))
        const top = new MutationObserver((recs) => {
          for (const r of recs) for (const n of Array.from(r.addedNodes)) if (n.nodeType === 1) scan(n as Element)
          sweep()
        })
        top.observe(document.body, { childList: true })
        // the speed data is fetched as the pointer reaches the pill, so it is usually in hand by the click
        const warm = (e: Event) => {
          const el = e.target as Element | null
          if (el && el.closest && el.closest('[data-composer-stat=activity]') && Date.now() - cache.at > 3000) void loadSteps()
          if (el && el.closest && el.closest('[data-composer-stat=usage]') && Date.now() - family.at > 3000) void Promise.all([loadFamily(), loadPeriod()])
        }
        document.addEventListener('pointerover', warm, true)
        // the pills' text changes while a turn runs: re-shorten on the next frame after any change
        const pills = new MutationObserver(queuePills)
        pills.observe(document.body, { childList: true, subtree: true, characterData: true })
        syncPills()
        scan(document)
        ctx.effect(() => () => {
          top.disconnect()
          document.removeEventListener('pointerover', warm, true)
          pills.disconnect()
          if (pillFrame) cancelAnimationFrame(pillFrame)
          for (const b of Array.from(document.querySelectorAll(`[${SHORT}]`))) b.removeAttribute(SHORT)
          for (const [panel, w] of watchers) {
            w.mo.disconnect()
            w.stop()
            panel.removeAttribute('data-dsc')
            panel.querySelector(':scope > .dsc-card')?.remove()
          }
          watchers.clear()
          sheet.remove()
        }, 'stat-cards: observers and styles')
      },
    }
  },
})
