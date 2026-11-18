/*!
 * peak-hours — DeepSeek's peak / off-peak pricing, shown before the model name.
 *
 * Only for DeepSeek's own providers: the ones Settings → 模型 won't let you delete (defined by dsh's
 * base settings, or the account login), so a user-added gateway that happens to serve DeepSeek models
 * gets no badge. The model trigger carries the session's provider as `data-provider`; this part only
 * sets attributes on it, the badge itself is CSS (`::before` from `data-dpk-text`), so it never
 * touches React's nodes. In the last hour before a switch the badge counts down to the second.
 *
 * Self-contained and meant to be easy to drop: delete this file and 11-peak-hours.scss, and the
 * `data-provider` line on the model trigger is harmless on its own.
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

    const zh = { peak: '峰', off: '谷' }
    const en = { peak: 'Peak', off: 'Off' }
    const words = () => (/^zh/i.test(document.documentElement.lang || navigator.language || 'zh') ? zh : en)
    const clock = (s: number) => {
      const h = Math.floor(s / 3600)
      const m = Math.floor((s % 3600) / 60)
      const r = s % 60
      const mm = String(m).padStart(h ? 2 : 1, '0')
      return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`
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
    const ATTRS = ['data-dpk', 'data-dpk-text']
    function paint() {
      const now = Date.now()
      const ph = phase(now)
      const left = Math.max(0, Math.ceil((ph.until - now) / 1000))
      const w = words()
      const kind = ph.peak ? 'peak' : 'off'
      const text = left <= COUNTDOWN_S ? `${w[kind]} ${clock(left)}` : w[kind]
      for (const el of document.querySelectorAll(TRIGGER)) {
        const on = official.has(el.getAttribute('data-provider') || '')
        if (!on) { for (const a of ATTRS) el.removeAttribute(a); continue }
        if (el.getAttribute('data-dpk') !== kind) el.setAttribute('data-dpk', kind)
        if (el.getAttribute('data-dpk-text') !== text) el.setAttribute('data-dpk-text', text)
        el.toggleAttribute('data-dpk-soon', left <= COUNTDOWN_S)
      }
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
        paint()
        ctx.effect(() => () => {
          clearInterval(tick)
          clearInterval(reload)
          unsub()
          for (const el of document.querySelectorAll(TRIGGER)) for (const a of [...ATTRS, 'data-dpk-soon']) el.removeAttribute(a)
          sheet.remove()
        }, 'peak-hours: clock and badge')
      },
    }
  },
})
