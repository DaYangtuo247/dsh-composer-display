/*!
 * usage-details — the "查看详情" dialog behind the Token 用量 card.
 *
 * A modal over the page rather than a jump to the profile page: today / 7 days / this month / all time,
 * the last 30 days as bars (hover a day to read it), this month's token mix and its top models. The
 * numbers come from dsh-profile-stats' snapshot (the same request the card already makes), so it only
 * opens when that plugin is installed; a link at the bottom still leads to the full profile page.
 *
 * stat-cards calls kit.usageDetails.open(snapshot, openProfile); nothing else depends on this part.
 */
part({
  id: 'usage-details',
  factory(require, kit) {
    const sheet = kit.sheet('usage-details', CSS_USAGE_DETAILS)
    const SVG = 'http://www.w3.org/2000/svg'
    const zh = () => /^zh/i.test(document.documentElement.lang || navigator.language || '')
    const T = (k: string): string => {
      const d: Record<string, [string, string]> = {
        title: ['Token 用量详情', 'Token usage'],
        close: ['关闭', 'Close'],
        today: ['今日', 'Today'],
        week: ['近 7 天', 'Last 7 days'],
        month: ['本月', 'This month'],
        all: ['累计', 'All time'],
        days30: ['近 30 天', 'Last 30 days'],
        avg: ['日均', 'Daily avg'],
        peakDay: ['最高', 'Peak'],
        mix: ['本月构成', 'This month by kind'],
        read: ['缓存读取', 'Cache read'],
        unc: ['未缓存输入', 'Uncached input'],
        write: ['缓存写入', 'Cache write'],
        out: ['输出', 'Output'],
        models: ['本月模型', 'Models this month'],
        profile: ['打开个人主页', 'Open profile'],
        empty: ['还没有用量记录', 'No usage yet'],
      }
      return d[k][zh() ? 0 : 1]
    }
    const el = (tag: string, cls?: string, text?: string): HTMLElement => {
      const e = document.createElement(tag)
      if (cls) e.className = cls
      if (text !== undefined) e.textContent = text
      return e
    }
    const compact = (n: number): string => {
      const a = Math.abs(n)
      if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`
      if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`
      if (a >= 1e3) return `${(n / 1e3).toFixed(1)}K`
      return String(Math.round(n))
    }
    const full = (n: number) => Math.round(n).toLocaleString('en-US')
    const p2 = (n: number) => String(n).padStart(2, '0')
    const keyOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
    const dayLabel = (key: string) => {
      const [, m, d] = key.split('-').map(Number)
      return zh() ? `${m}月${d}日` : `${m}/${d}`
    }
    const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0)

    let open: { root: HTMLElement; off: () => void } | null = null
    function close() {
      if (!open) return
      open.off()
      open.root.remove()
      open = null
    }

    function stat(label: string, v: number) {
      const c = el('div', 'dud-stat')
      c.title = `${full(v)} tok`
      c.append(el('span', 'k', label))
      const val = el('span', 'v', compact(v))
      val.append(el('i', undefined, 'tok'))
      c.append(val)
      return c
    }

    function chart(days: { key: string; tokens: number }[], todayKey: string) {
      const box = el('div', 'dud-chart')
      const head = el('div', 'dud-chart-head')
      const left = el('span', 'k', T('days30'))
      const right = el('span', 'v')
      head.append(left, right)
      const max = Math.max(1, ...days.map((d) => d.tokens))
      const active = days.filter((d) => d.tokens > 0)
      const avg = active.length ? days.reduce((s, d) => s + d.tokens, 0) / days.length : 0
      const peak = days.reduce((a, d) => (d.tokens > a.tokens ? d : a), days[0])
      const idle = () => { right.textContent = `${T('avg')} ${compact(avg)} · ${T('peakDay')} ${compact(peak.tokens)}` }
      idle()

      const W = 520
      const H = 96
      const gap = 3
      const bw = (W - gap * (days.length - 1)) / days.length
      const svg = document.createElementNS(SVG, 'svg')
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
      svg.setAttribute('preserveAspectRatio', 'none')
      svg.classList.add('dud-bars')
      days.forEach((d, i) => {
        const g = document.createElementNS(SVG, 'g')
        const x = i * (bw + gap)
        const hit = document.createElementNS(SVG, 'rect')
        hit.setAttribute('x', String(x)); hit.setAttribute('y', '0'); hit.setAttribute('width', String(bw)); hit.setAttribute('height', String(H))
        hit.setAttribute('class', 'hit')
        const h = d.tokens > 0 ? Math.max(2, (d.tokens / max) * (H - 2)) : 1
        const bar = document.createElementNS(SVG, 'rect')
        bar.setAttribute('x', String(x)); bar.setAttribute('y', String(H - h)); bar.setAttribute('width', String(bw)); bar.setAttribute('height', String(h))
        bar.setAttribute('rx', '2')
        bar.setAttribute('class', `bar${d.key === todayKey ? ' today' : ''}${d.tokens > 0 ? '' : ' none'}`)
        g.append(hit, bar)
        g.addEventListener('mouseenter', () => { g.classList.add('on'); right.textContent = `${dayLabel(d.key)} · ${compact(d.tokens)} tok` })
        g.addEventListener('mouseleave', () => { g.classList.remove('on'); idle() })
        svg.append(g)
      })
      const axis = el('div', 'dud-axis')
      axis.append(el('span', undefined, dayLabel(days[0].key)), el('span', undefined, dayLabel(days[days.length - 1].key)))
      box.append(head, svg, axis)
      return box
    }

    function mix(month: any[]) {
      const sum = { read: 0, unc: 0, write: 0, out: 0 }
      for (const e of month) {
        sum.read += num(e.cacheReadTokens)
        sum.unc += num(e.inputTokens)
        sum.write += num(e.cacheWriteTokens)
        sum.out += num(e.outputTokens)
      }
      const parts = (['read', 'unc', 'write', 'out'] as const).map((k) => ({ k, v: sum[k] })).filter((p) => p.v > 0)
      const total = parts.reduce((s, p) => s + p.v, 0)
      if (!total) return null
      const box = el('div', 'dud-sec')
      box.append(el('div', 'dud-sec-head', T('mix')))
      const bar = el('div', 'dud-mixbar')
      for (const p of parts) {
        const seg = el('i')
        seg.dataset.tone = p.k
        seg.style.flexGrow = String(p.v)
        seg.title = `${T(p.k)} ${full(p.v)} tok`
        bar.append(seg)
      }
      const legend = el('div', 'dud-legend')
      for (const p of parts) {
        const row = el('div', 'dud-lg')
        row.dataset.tone = p.k
        row.title = `${full(p.v)} tok`
        row.append(el('span', 'k', T(p.k)), el('span', 'v', compact(p.v)), el('span', 'pct', `${Math.round((p.v / total) * 100)}%`))
        legend.append(row)
      }
      box.append(bar, legend)
      return box
    }

    function models(month: any[]) {
      const by: Record<string, number> = {}
      for (const e of month) for (const [m, v] of Object.entries(e.byModel || {})) by[m] = (by[m] || 0) + num(v)
      const list = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      if (!list.length) return null
      const top = list.slice(0, 5)
      const rest = list.slice(5).reduce((s, [, v]) => s + v, 0)
      if (rest > 0) top.push([zh() ? '其他' : 'Other', rest])
      const max = top[0][1]
      const box = el('div', 'dud-sec')
      box.append(el('div', 'dud-sec-head', T('models')))
      for (const [m, v] of top) {
        const row = el('div', 'dud-model')
        row.title = `${full(v)} tok`
        const name = el('span', 'nm', m)
        const track = el('span', 'track')
        const fill = el('i')
        fill.style.width = `${Math.max(2, (v / max) * 100)}%`
        track.append(fill)
        row.append(name, track, el('span', 'v', compact(v)))
        box.append(row)
      }
      return box
    }

    function show(snap: any, openProfile?: () => void) {
      close()
      sheet.ensure()
      const daily: any[] = Array.isArray(snap?.daily) ? snap.daily : []
      const byKey = new Map<string, any>()
      for (const e of daily) byKey.set(String(e?.date ?? e?.day ?? ''), e)
      const now = new Date()
      const todayKey = keyOf(now)
      const monthKey = todayKey.slice(0, 7)
      const days: { key: string; tokens: number }[] = []
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        const key = keyOf(d)
        days.push({ key, tokens: num(byKey.get(key)?.tokens) })
      }
      const month = daily.filter((e) => String(e?.date ?? '').startsWith(monthKey))
      const sumOf = (list: any[]) => list.reduce((s, e) => s + num(e?.tokens), 0)
      const week = days.slice(-7).reduce((s, d) => s + d.tokens, 0)
      const all = num(snap?.totals?.tokens) || sumOf(daily)

      const root = el('div', 'dud-layer notranslate')
      root.setAttribute('translate', 'no')
      const dlg = el('div', 'dud-dialog')
      dlg.setAttribute('role', 'dialog')
      dlg.setAttribute('aria-modal', 'true')
      dlg.setAttribute('aria-label', T('title'))
      const head = el('div', 'dud-head')
      head.append(el('span', 'dud-title', T('title')))
      const x = el('button', 'dud-x')
      x.setAttribute('type', 'button')
      x.setAttribute('aria-label', T('close'))
      x.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      x.addEventListener('click', close)
      head.append(x)

      const stats = el('div', 'dud-stats')
      stats.append(stat(T('today'), num(byKey.get(todayKey)?.tokens)), stat(T('week'), week), stat(T('month'), sumOf(month)), stat(T('all'), all))
      dlg.append(head, stats)
      if (daily.length) {
        dlg.append(chart(days, todayKey))
        const mx = mix(month)
        const md = models(month)
        if (mx || md) {
          const cols = el('div', 'dud-cols')
          if (mx) cols.append(mx)
          if (md) cols.append(md)
          dlg.append(cols)
        }
      } else {
        dlg.append(el('div', 'dud-empty', T('empty')))
      }
      if (openProfile) {
        const foot = el('div', 'dud-foot')
        const link = el('button', 'dud-link', `${T('profile')} →`)
        link.setAttribute('type', 'button')
        link.addEventListener('click', () => { close(); openProfile() })
        foot.append(link)
        dlg.append(foot)
      }
      root.append(dlg)
      root.addEventListener('mousedown', (e) => { if (e.target === root) close() })
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }
      document.addEventListener('keydown', onKey, true)
      document.body.append(root)
      x.focus({ preventScroll: true })
      open = { root, off: () => document.removeEventListener('keydown', onKey, true) }
    }

    return {
      inject: [],
      apply(ctx) {
        kit.usageDetails = { open: show, close }
        ctx.effect(() => () => { close(); sheet.remove(); if (kit.usageDetails?.open === show) delete kit.usageDetails }, 'usage-details: dialog')
      },
    }
  },
})
