/*!
 * peak-hours — DeepSeek's peak / off-peak pricing, shown before the model name.
 *
 * Only for DeepSeek's own providers: the ones Settings → 模型 won't let you delete (defined by dsh's
 * base settings, or the account login), so a user-added gateway that happens to serve DeepSeek models
 * gets no badge. The model trigger carries the session's provider as `data-provider` and an empty
 * `.dmd-pre` span React never fills; this part writes the badge into that span. In the last hour before a
 * switch the badge counts down to the second, and hovering it shows the time left to the next switch.
 *
 * Self-contained and meant to be easy to drop: delete this file and 11-peak-hours.scss; the trigger's
 * `data-provider` and empty `.dmd-pre` are harmless on their own.
 */
part({
  id: 'peak-hours',
  factory(require, kit) {
    const sheet = kit.sheet('peak-hours', CSS_PEAK_HOURS)

    // ---------------------------------------------------------------- the schedule (hard-coded for now)
    // Beijing time, Monday to Friday except China's statutory holidays: 9:00–12:00 and 14:00–18:00
    // are peak; every other hour, weekends and holidays all day, is off-peak (half price).
    const PEAK: Array<[number, number]> = [[9 * 60, 12 * 60], [14 * 60, 18 * 60]]
    const COUNTDOWN_S = 60 * 60
    /** Statutory holiday days off (Beijing dates). Make-up working weekends don't matter: weekends are never peak. */
    const HOLIDAYS = new Set([
      // 2026
      '2026-01-01', '2026-01-02', '2026-01-03',
      '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
      '2026-04-04', '2026-04-05', '2026-04-06',
      '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
      '2026-06-19', '2026-06-20', '2026-06-21',
      '2026-09-25', '2026-09-26', '2026-09-27',
      '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07',
      // 2027: add once the State Council publishes the arrangement
    ])
    const BJ = 8 * 3600e3
    const DAY = 86400e3

    /** The Beijing calendar day that contains t: its midnight (as a UTC instant), date key and weekday. */
    const bjDay = (t: number) => {
      const local = t + BJ
      const mid = Math.floor(local / DAY) * DAY
      const d = new Date(mid)
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
      return { start: mid - BJ, key, dow: d.getUTCDay() }
    }
    const workday = (day) => day.dow >= 1 && day.dow <= 5 && !HOLIDAYS.has(day.key)

    /** Peak or not at t, and when that next changes. */
    function phase(t: number) {
      let day = bjDay(t)
      // the boundaries from t on, day by day; a long holiday is at most a couple of weeks
      for (let i = 0; i < 40; i++) {
        if (workday(day)) {
          for (const [a, b] of PEAK) {
            const from = day.start + a * 60e3
            const to = day.start + b * 60e3
            if (t < from) return { peak: false, until: from }
            if (t < to) return { peak: true, until: to }
          }
        }
        day = bjDay(day.start + DAY + 1)
      }
      return { peak: false, until: Infinity }
    }

    const zh = {
      peak: '峰', off: '谷', title: '峰谷时段',
      toOff: '距空闲还有', toPeak: '距高峰还有', day: '天',
      at: '{when} 切换',
      peakLong: '高峰', offLong: '空闲',
      today: '今天 ', tomorrow: '明天 ', wd: '周日 ,周一 ,周二 ,周三 ,周四 ,周五 ,周六 ',
    }
    const en = {
      peak: 'Peak', off: 'Off', title: 'Peak / off-peak',
      toOff: 'Off-peak in', toPeak: 'Peak in', day: 'd',
      at: 'switches {when}',
      peakLong: 'Peak', offLong: 'Off-peak',
      today: '', tomorrow: 'Tmrw ', wd: 'Sun ,Mon ,Tue ,Wed ,Thu ,Fri ,Sat ',
    }
    const words = () => (/^zh/i.test(document.documentElement.lang || navigator.language || 'zh') ? zh : en)
    const clock = (s: number) => {
      const h = Math.floor(s / 3600)
      const m = Math.floor((s % 3600) / 60)
      const r = s % 60
      const mm = String(m).padStart(h ? 2 : 1, '0')
      return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`
    }

    /** The time left as the card's big number (h:mm:ss) and, past a day, the day count before it. */
    const leftParts = (s: number) => {
      const d = Math.floor(s / 86400)
      const rest = s % 86400
      const hms = `${Math.floor(rest / 3600)}:${String(Math.floor((rest % 3600) / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`
      return { d, hms }
    }
    /** When the next switch happens, in Beijing time: 今天 12:00 / 明天 09:00 / 周一 09:00. */
    const whenOf = (until: number, now: number) => {
      const w = words()
      const at = bjDay(until)
      const local = new Date(until + BJ)
      const hm = `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`
      const days = Math.round((at.start - bjDay(now).start) / DAY)
      const day = days === 0 ? w.today : days === 1 ? w.tomorrow : String(w.wd).split(',')[at.dow]
      return `${day}${hm}`
    }

    // ---------------------------------------------------------------- the tooltip
    let tip: HTMLElement | null = null
    let tipFor: Element | null = null
    function paintTip(now: number) {
      if (!tip || !tipFor) return
      if (!tipFor.isConnected || !(tipFor as HTMLElement).hasAttribute('data-dpk')) { hideTip(); return }
      const w = words()
      const ph = phase(now)
      const left = Math.max(0, Math.ceil((ph.until - now) / 1000))
      tip.dataset.kind = ph.peak ? 'peak' : 'off'
      // the 会话统计 card's layout, kept to what matters: title row with the period as a tag, the time left and when it switches
      const q = (c: string) => tip!.querySelector(c) as HTMLElement
      const lp = Number.isFinite(left) ? leftParts(left) : null
      q('.dpk-cap').textContent = ph.peak ? w.toOff : w.toPeak
      q('.dpk-num').textContent = lp ? lp.hms : '—'
      q('.dpk-days').textContent = lp && lp.d ? `${lp.d}` : ''
      q('.dpk-dayu').textContent = lp && lp.d ? w.day : ''
      // a tabular "1" sits centred in a full digit's width, so it starts visibly right of the caption above
      q('.dpk-big').toggleAttribute('data-lead1', (lp ? (lp.d ? String(lp.d) : lp.hms) : '').startsWith('1'))
      q('.dpk-title-r').textContent = ph.peak ? w.peakLong : w.offLong
      q('.dpk-when').textContent = Number.isFinite(ph.until) ? w.at.replace('{when}', whenOf(ph.until, now)) : ''
      const r = tipFor.getBoundingClientRect()
      const tw = tip.offsetWidth
      const x = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8))
      tip.style.left = `${x}px`
      tip.style.bottom = `${window.innerHeight - r.top + 8}px`
    }
    function showTip(badge: Element) {
      if (!tip) {
        tip = document.createElement('div')
        tip.className = 'dpk-tip notranslate'
        tip.setAttribute('translate', 'no')
        tip.setAttribute('role', 'tooltip')
        const w = words()
        tip.innerHTML = `<div class="dpk-title"><span class="dpk-title-l"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span></span><span class="dpk-title-r"></span></div>`
          + `<div class="dpk-head"><div class="dpk-head-l"><span class="dpk-cap"></span><div class="dpk-big"><span class="dpk-days"></span><small class="dpk-dayu"></small><span class="dpk-num"></span></div></div><span class="dpk-when"></span></div>`
        ;(tip.querySelector('.dpk-title-l > span') as HTMLElement).textContent = w.title
        document.body.append(tip)
      }
      tipFor = badge
      paintTip(Date.now())
    }
    function hideTip() {
      tip?.remove()
      tip = null
      tipFor = null
    }

    // ---------------------------------------------------------------- which providers are DeepSeek's own
    // Settings → 模型 shows a delete button only for a provider written in the user's own settings layer
    // and absent from dsh's base layer (or, for the account login, never); the rest are the official ones.
    const FALLBACK = new Set(['deepseek-account', 'deepseek'])
    let official: Set<string> = FALLBACK
    const hasPath = (v, path) => {
      let cur = v
      for (const k of path) {
        if (cur === null || typeof cur !== 'object' || !(k in cur)) return false
        cur = cur[k]
      }
      return true
    }
    async function loadOfficial(ctx) {
      try {
        const forms = ctx.get('configForms')
        const listed = await ctx.remote.llm.listConfigurableProviders()
        if (!listed?.ok || !forms?.describe) return
        const face = forms.describe()
        await face.ensure?.()
        const view = face.getSnapshot?.()?.view
        if (!view) return
        const byNs = new Map((view.namespaces || []).map((n) => [n.ns, n]))
        const next = new Set<string>()
        for (const e of listed.value) {
          const path = e.settingsPath || []
          const ns: any = byNs.get(e.settingsNs)
          if (!path.length || (ns && hasPath(ns.base, path))) next.add(e.provider)
        }
        // DeepSeek's own only: a provider dsh ships for another vendor isn't priced by this schedule
        official = new Set([...next].filter((id) => FALLBACK.has(id)))
      } catch { /* keep the last answer */ }
    }

    // ---------------------------------------------------------------- the badge
    const TRIGGER = '.dmd-mtrigger'
    const BADGE = '.dmd-mtrigger > .dmd-pre'
    function paint() {
      const now = Date.now()
      const ph = phase(now)
      const left = Math.max(0, Math.ceil((ph.until - now) / 1000))
      const w = words()
      const kind = ph.peak ? 'peak' : 'off'
      const text = left <= COUNTDOWN_S ? `${w[kind]} ${clock(left)}` : w[kind]
      for (const badge of document.querySelectorAll(BADGE)) {
        const on = official.has(badge.parentElement?.getAttribute('data-provider') || '')
        if (!on) { clear(badge); continue }
        if (badge.getAttribute('data-dpk') !== kind) badge.setAttribute('data-dpk', kind)
        if (badge.textContent !== text) badge.textContent = text
        badge.toggleAttribute('data-dpk-soon', left <= COUNTDOWN_S)
        // an empty title keeps the button's own (the model name) from showing over the badge
        if (badge.getAttribute('title') !== '') badge.setAttribute('title', '')
      }
      paintTip(now)
    }
    function clear(badge: Element) {
      if (!badge.hasAttribute('data-dpk')) return
      for (const a of ['data-dpk', 'data-dpk-soon', 'title']) badge.removeAttribute(a)
      badge.textContent = ''
      if (tipFor === badge) hideTip()
    }

    return {
      inject: ['remote', 'remote.llm'],
      apply(ctx) {
        sheet.ensure()
        loadOfficial(ctx).then(paint)
        // the badge follows the clock and any provider switch: one cheap pass a second
        const tick = setInterval(paint, 1000)
        const reload = setInterval(() => loadOfficial(ctx), 5 * 60e3)
        const unsub = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, TRIGGER)) paint() })
        const over = (e: Event) => {
          const b = (e.target as Element | null)?.closest?.(BADGE)
          if (b && b.hasAttribute('data-dpk')) { if (tipFor !== b) showTip(b) } else if (tipFor) hideTip()
        }
        const out = (e: MouseEvent) => { if (tipFor && !(e.relatedTarget as Element | null)?.closest?.(BADGE)) hideTip() }
        document.addEventListener('pointerover', over, true)
        document.addEventListener('mouseout', out, true)
        paint()
        ctx.effect(() => () => {
          clearInterval(tick)
          clearInterval(reload)
          unsub()
          document.removeEventListener('pointerover', over, true)
          document.removeEventListener('mouseout', out, true)
          hideTip()
          for (const b of document.querySelectorAll(BADGE)) clear(b)
          sheet.remove()
        }, 'peak-hours: clock and badge')
      },
    }
  },
})
