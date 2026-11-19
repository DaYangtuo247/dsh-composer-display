/*!
 * context-panel — the composer's context panel (上下文已用) opens to the left of its chip instead of to
 * the right: its right edge lines up with the chip's. CSS only; see styles/13-context-panel.scss.
 */
part({
  id: 'context-panel',
  factory(require, kit) {
    const sheet = kit.sheet('context-panel', CSS_CONTEXT_PANEL)
    return {
      inject: [],
      apply(ctx) {
        ctx.effect(() => { sheet.ensure(); return sheet.remove }, 'context-panel: styles')
      },
    }
  },
})
