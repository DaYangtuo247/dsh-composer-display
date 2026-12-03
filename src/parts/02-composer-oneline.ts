/*!
 * dsh-composer-oneline — browser half.
 *
 * Claude's compact composer: one row ([+] [input] [send]) inside the card, and
 * one meta line under it (stats on the left; model, mode and context ring on
 * the right). CSS only, keyed on dsh's data-composer-* attributes; a tiny dock
 * probe flags narrow bars so the stats move to their own line.
 */
part({
  id: 'dsh-composer-oneline',
  factory(require, kit) {
    const { React, h } = kit
    const { useEffect, useRef } = React

    // ------------------------------------------------------------------ styles
    const { ensure: ensureStyle, remove: removeStyle } = kit.sheet('composer-oneline', CSS_COMPOSER_ONELINE)

    /**
     * dsh's own context meter (shown when dsh-claude-context is off) opens its panel from the ring's left edge.
     * The ring now sits at the right end of the meta line, so the panel ran off to the right: while it is open,
     * its right edge is lined up with the ring's instead (dsh keeps the fixed top; the left is re-applied
     * if dsh re-places the panel).
     */
    function alignMeterPanel(root) {
      let panel = null
      let pmo = null
      const trigger = () => root.querySelector(':scope>[data-composer-dock]>:not([data-slot]) button[aria-haspopup="dialog"]')
      const place = () => {
        const t = trigger()
        if (!panel || !panel.isConnected || !t) return
        const tr = t.getBoundingClientRect()
        const left = Math.max(8, Math.round(tr.right - panel.offsetWidth))
        if (panel.style.left !== `${left}px`) panel.style.left = `${left}px`
        panel.setAttribute('data-dco-placed', '')
      }
      const release = () => { if (pmo) { pmo.disconnect(); pmo = null } if (hubOff) { hubOff(); hubOff = null } panel = null }
      let hubOff = null
      const check = () => {
        const t = trigger()
        if (!t || t.getAttribute('aria-expanded') !== 'true') { release(); return }
        // while open, catch the panel the moment it mounts (it is portaled to body) through the shared
        // hub, gated to dialog mounts so streamed transcript tokens never run this check
        if (!hubOff) hubOff = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, '[role="dialog"]')) check() })
        // the newest anchored dialog (dsh's anchored popovers carry --dsh-anchored-max-width inline)
        const found = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].reverse()
          .find((d) => d.style.getPropertyValue('--dsh-anchored-max-width'))
        if (!found || found === panel) { place(); return }
        if (pmo) pmo.disconnect()
        panel = found
        pmo = new MutationObserver(place)
        pmo.observe(panel, { attributes: true, attributeFilter: ['style'] })
        place()
      }
      // MutationObserver callbacks run before the next paint, so the panel is first drawn already in place
      const mo = new MutationObserver(check)
      mo.observe(root, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
      window.addEventListener('resize', place)
      return () => { mo.disconnect(); release(); window.removeEventListener('resize', place) }
    }

    /**
     * The keys to the right of send. dsh renders a toolbar activity (the voice input's microphone, or
     * whatever a plugin registers in `conversation.input.activity`) in the trailing cluster; in the one-row
     * card it is the right-most group and send sits just left of it. Its width is not fixed, so it is
     * measured here and handed to the stylesheet:
     *   --dco-xw            the group's width (send's offset from the right edge, the input's padding)
     *   data-dco-extras     the group holds something: an empty composer then hides send instead of
     *                       greying it (there is a key to press on the right; a dead one beside it is noise)
     * While the activity is expanded (recording) its own row is spread over the card (styles/02), so it has
     * no width of its own: the last idle width is kept and send does not jump.
     */
    function trackExtras(root: HTMLElement) {
      let last = 0
      let frame = 0
      const measure = () => {
        frame = 0
        const act = root.querySelector<HTMLElement>(':scope > [data-composer-card] > [class*="_row"] > [class*="_trailing"] > [class*="_activity"]')
        const expanded = !!act && /(^|\s)[\w-]*_activityExpanded/.test(act.className)
        let w = 0
        if (act && !expanded) { w = Math.round(act.getBoundingClientRect().width); last = w }
        else if (act) w = last
        const px = `${w}px`
        if (root.style.getPropertyValue('--dco-xw') !== px) root.style.setProperty('--dco-xw', px)
        if (root.hasAttribute('data-dco-extras') !== w > 0) root.toggleAttribute('data-dco-extras', w > 0)
        if (root.hasAttribute('data-dco-capturing') !== expanded) root.toggleAttribute('data-dco-capturing', expanded)
      }
      const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
      // typing mutates the editor's own subtree on every key: those records say nothing about the keys
      const mo = new MutationObserver((recs) => {
        for (const r of recs) {
          const t = r.target as Element
          if (t.nodeType === 1 && t.closest('[data-composer-input]')) continue
          schedule(); return
        }
      })
      mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] })
      const ro = new ResizeObserver(schedule)
      ro.observe(root)
      measure()
      return () => {
        mo.disconnect(); ro.disconnect(); if (frame) cancelAnimationFrame(frame)
        root.style.removeProperty('--dco-xw'); root.removeAttribute('data-dco-extras'); root.removeAttribute('data-dco-capturing')
      }
    }

    /**
     * Every composer on the page gets the extras tracking, not only the ones our dock probe reaches: the
     * new-session (hero) composer renders no `conversation.composer.dock` entries, so a probe-only hook
     * left its send key and microphone stacked in the same corner. Roots are found as they mount (the
     * shared hub, gated to card mounts) and released once they leave the page.
     */
    function watchExtras() {
      const ROOT = '[class*="_root"]:has(> [data-composer-card])'
      const live = new Map<HTMLElement, () => void>()
      const scan = () => {
        for (const [root, stop] of live) if (!root.isConnected) { stop(); live.delete(root) }
        for (const root of document.querySelectorAll<HTMLElement>(ROOT)) if (!live.has(root)) live.set(root, trackExtras(root))
      }
      const off = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, '[data-composer-card]')) scan() })
      scan()
      return () => { off(); for (const stop of live.values()) stop(); live.clear() }
    }

    /**
     * An invisible dock entry: it gives the plugin a foothold inside each composer so a
     * ResizeObserver can flag narrow bars (data-dco-narrow). A JS observer rather than
     * container-type: a CSS container would become the containing block of every
     * position:fixed popover inside the bar.
     */
    function NarrowProbe() {
      const ref = useRef(null)
      useEffect(() => {
        const root = ref.current?.closest('[data-composer-dock]')?.parentElement
        if (!root || typeof ResizeObserver !== 'function') return undefined
        const ro = new ResizeObserver(() => { root.toggleAttribute('data-dco-narrow', root.clientWidth <= 600) })
        ro.observe(root)
        const stopMeter = alignMeterPanel(root)
        return () => { ro.disconnect(); stopMeter(); root.removeAttribute('data-dco-narrow') }
      }, [])
      return h('span', { ref, hidden: true, 'data-dco-probe': '' })
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ensureStyle()
        ctx.effect(() => () => removeStyle(), 'composer-oneline: styles')
        ctx.effect(() => watchExtras(), 'composer-oneline: keys right of send')
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'composer-oneline-probe',
          order: 999,
        }, NarrowProbe))
      },
    }
  },
})
