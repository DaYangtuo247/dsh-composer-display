/*! dsh-composer-display v1.0.0 — built by build.mjs from src/lib/dom.js, src/lib/markdown.js, src/lib/selectors.js, src/styles/01-composer-buttons.scss, src/styles/01-composer-markdown.scss, src/styles/02-composer-oneline.scss, src/styles/03-composer-hints.scss, src/styles/04-queue-tray.scss, src/styles/05-mode-menu.scss, src/styles/06-model-menu.scss, src/styles/07-smooth-caret.scss, src/styles/08-to-bottom.scss, src/styles/09-stack-cards.scss, src/styles/10-stat-cards.scss, src/styles/11-peak-hours.scss, src/styles/12-usage-details.scss, src/styles/13-context-panel.scss, src/styles/14-context-ring.scss, src/parts/00-dom-hub.js, src/parts/01-composer-buttons.js, src/parts/02-composer-oneline.js, src/parts/03-composer-hints.js, src/parts/04-queue-tray.js, src/parts/05-mode-menu.js, src/parts/06-model-menu.js, src/parts/07-smooth-caret.js, src/parts/08-to-bottom.js, src/parts/09-stack-cards.js, src/parts/10-stat-cards.js, src/parts/11-peak-hours.js, src/parts/12-usage-details.js, src/parts/13-context-panel.js, src/parts/14-context-ring.js. Edit src/, not this file. */
;(() => {
const BUNDLE = "dsh-composer-display"
const parts = []
const part = (m) => { parts.push(m) }
/**
 * Shared helpers for the dsh-claude-* bundles (copied into each built client.js).
 * Every part gets one kit: React and createElement, a body portal, named style sheets, and the
 * settings controls used by every 设置 row of ours (settingsUI: Row, Select, Switch matching dsh's own rows).
 */
function makeKit(require, bundle) {
  const React = require('react')
  let ReactDOM = null
  try { ReactDOM = require('react-dom') } catch {}
  return {
    React,
    h: React.createElement,
    /** Popovers render into <body> so no transformed / contained ancestor can offset position:fixed. */
    portal: (el, target = document.body) => (ReactDOM && typeof ReactDOM.createPortal === 'function' ? ReactDOM.createPortal(el, target) : el),
    /** A lazily inserted <style data-plugin="bundle/name">; ensure() is idempotent, remove() undoes it. */
    sheet(name, css) {
      let tag = null
      return {
        ensure() {
          if (tag && document.head.contains(tag)) return
          tag = document.createElement('style')
          tag.dataset.plugin = `${bundle}/${name}`
          tag.textContent = css
          document.head.appendChild(tag)
        },
        remove() { if (tag) { tag.remove(); tag = null } },
      }
    },
    /** Settings rows and controls (made once per bundle on first use). */
    settingsUI() {
      if (!this._settingsUI) this._settingsUI = makeSettingsUI(this)
      return this._settingsUI
    },
  }
}

/** Row / Select / Switch for 设置 pages, styled like dsh's own preference rows. */
function makeSettingsUI(kit) {
    const { React, h, portal } = kit
    const { useState, useEffect, useRef, useLayoutEffect } = React
    const sheet = kit.sheet('settings-ui', `
  .dcf-row{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}
  .dcf-row .txt{flex:1 1 auto;min-width:0}
  .dcf-row .lbl{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary)}
  .dcf-row .desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
  .dap-sel{display:inline-flex;align-items:center;gap:12px;flex:none;height:36px;max-width:260px;padding:0 14px;border:0;border-radius:var(--dsw-radius-md,12px);
    background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
  .dap-sel:hover,.dap-sel[aria-expanded=true]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,var(--dsw-alias-bg-module-platform))}
  .dap-sel .v{overflow:hidden;text-overflow:ellipsis}
  .dap-sel svg{flex:none;width:14px;height:14px;color:var(--dsw-alias-label-secondary)}
  .dap-menu{box-sizing:border-box;position:fixed;z-index:1100;min-width:180px;max-height:min(360px,calc(100vh - 24px));overflow:auto;padding:6px;border-radius:var(--dsw-radius-lg,14px);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));backdrop-filter:var(--dsw-menu-backdrop-filter);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent,0 8px 28px rgba(0,0,0,.18));color:var(--dsw-alias-label-primary);font-size:13.5px;line-height:20px;animation:dap-in .14s cubic-bezier(.2,.8,.2,1) both}
  @keyframes dap-in{from{opacity:0;transform:translateY(-3px)}}
  .dap-menu button{display:flex;align-items:center;gap:10px;width:100%;min-height:32px;padding:6px 10px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;white-space:nowrap}
  .dap-menu button:hover,.dap-menu button.kbd{background:var(--dsw-alias-interactive-bg-hover)}
  .dap-menu button .l{flex:1 1 auto}
  .dap-menu button svg{flex:none;width:15px;height:15px}
  .dsu-switch{position:relative;flex:none;width:36px;height:22px;padding:0;border:0;border-radius:11px;background:var(--dsw-alias-bg-module-platform);cursor:pointer;transition:background-color .18s ease}
  .dsu-switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;corner-shape:round;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s cubic-bezier(.2,.8,.2,1)}
  .dsu-switch[aria-checked=true]{background:var(--dsw-alias-state-business-primary,#4d6bfe)}
  .dsu-switch[aria-checked=true]::after{transform:translateX(14px)}
  @media (prefers-reduced-motion: reduce){.dsu-switch,.dsu-switch::after{transition:none}}
  `)
    const zhUI = () => !/^en/i.test(document.documentElement.lang || '')
    const L = (o) => (zhUI() ? o.zh : o.en)
    const S = (z, e) => (zhUI() ? z : e)
    const sw = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }
    const chev = () => h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'M4.5 6.5 8 10l3.5-3.5', ...sw }))
    const check = () => h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'M3.5 8.4 6.6 11.4 12.5 4.8', ...sw, strokeWidth: 1.7 }))

    // ------------------------------------------------------------------ controls
    function Select({ value, options, onChange, box, label }) {
      const [open, setOpen] = useState(false)
      const [pos, setPos] = useState(null)
      const btn = useRef(null)
      const menu = useRef(null)
      const cur = options.find((o) => o.v === value) || options[0]
      useLayoutEffect(() => {
        if (!open) return
        const r = btn.current.getBoundingClientRect()
        const w = Math.max(r.width, 200)
        const left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))
        const below = window.innerHeight - r.bottom
        setPos(below > 220 ? { left, top: r.bottom + 4, width: w } : { left, bottom: window.innerHeight - r.top + 4, width: w })
      }, [open])
      useEffect(() => {
        if (!open) return undefined
        const down = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false) }
        const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus() } }
        const scroll = (e) => { if (!menu.current?.contains(e.target)) setOpen(false) }
        document.addEventListener('mousedown', down, true)
        document.addEventListener('keydown', key, true)
        document.addEventListener('scroll', scroll, true)
        return () => { document.removeEventListener('mousedown', down, true); document.removeEventListener('keydown', key, true); document.removeEventListener('scroll', scroll, true) }
      }, [open])
      return h(React.Fragment, null,
        h('button', { ref: btn, type: 'button', className: `dap-sel${box ? ' box' : ''}`, 'aria-haspopup': 'listbox', 'aria-expanded': open, 'aria-label': label, onClick: () => setOpen((v) => !v) },
          h('span', { className: 'v' }, cur.label || L(cur)), chev()),
        open && pos ? portal(h('div', { ref: menu, className: 'dap-menu', role: 'listbox', style: { left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width } },
          options.map((o) => h('button', {
            key: String(o.v), type: 'button', role: 'option', 'aria-selected': o.v === value,
            onClick: () => { setOpen(false); onChange(o.v); btn.current?.focus() },
          }, h('span', { className: 'l', style: o.font ? { fontFamily: o.font } : undefined }, o.label || L(o)), o.v === value ? check() : null)))) : null)
    }

    function Row({ label, desc, children }) {
      return h('div', { className: 'dcf-row' },
        h('div', { className: 'txt' }, h('div', { className: 'lbl' }, label), desc ? h('div', { className: 'desc' }, desc) : null),
        children)
    }
    function Switch({ checked, onChange, label }) {
      return h('button', { type: 'button', role: 'switch', className: 'dsu-switch', 'aria-checked': !!checked, 'aria-label': label, onClick: () => onChange(!checked) })
    }
    return { sheet, Row, Select, Switch, L, S }
}

/**
 * One feature registry per bundle (kit.js is copied into each client.js, so this singleton is
 * bundle-local): a bundle's settings surfaces list and flip only its own features, never another
 * plugin's. Each part declares itself with `feature:` metadata; gateFeature() below starts/stops
 * the part live. Choices persist in one localStorage key (feature ids are unique across bundles);
 * absent means on.
 */
let featureStoreInstance
function featureStore() {
  if (featureStoreInstance) return featureStoreInstance
  const KEY = 'dsh-claude-features.enabled'
  let enabled = {}
  try { enabled = JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch {}
  let rev = 0
  const meta = []
  const subs = new Set()
  const store = {
    declare(bundle, id, f) { if (f && !meta.some((m) => m.id === id)) meta.push({ bundle, id, ...f }) },
    list: () => meta.slice(),
    enabled: (id) => enabled[id] !== false,
    revision: () => rev,
    set(id, on) {
      enabled = { ...enabled, [id]: !!on }
      try { localStorage.setItem(KEY, JSON.stringify(enabled)) } catch {}
      rev++
      for (const fn of subs) fn(id)
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn) },
  }
  featureStoreInstance = store
  return store
}

/**
 * Run one feature part in its own cordis fiber so the settings tab can dispose and restart it.
 * Infrastructure parts (no `feature:`) stay on the plain synchronous path: dom-hub must be up
 * before anything subscribes to kit.dom. Fibers activate in declaration order (microtasks), so
 * parts that read each other's setup still see it.
 */
function gateFeature(ctx, store, mod) {
  let fiber = null
  let slotDisposers = []
  // slots.inject ties its effect to the slots service's own fiber, not ours, so a disposed feature
  // would leave its contribution mounted; collect the returned disposers and run them on stop.
  const slots = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'inject') return (key, cb) => { const d = ctx.slots.inject(key, cb); slotDisposers.push(d); return d }
      const v = ctx.slots[prop]
      return typeof v === 'function' ? v.bind(ctx.slots) : v
    },
  })
  const scope = ctx.extend({ slots })
  const start = () => {
    if (fiber || !store.enabled(mod.id)) return
    fiber = scope.plugin({ name: mod.id, inject: mod.inject, apply: (s) => mod.apply(s) })
  }
  const stop = () => {
    const f = fiber
    fiber = null
    for (const d of slotDisposers.splice(0)) { try { d() } catch {} }
    if (f) Promise.resolve(f.dispose()).catch(() => {})
  }
  start()
  const off = store.subscribe((id) => { if (id === mod.id) (store.enabled(mod.id) ? start() : stop()) })
  ctx.effect(() => () => { off(); stop() }, `feature: ${mod.id}`)
}

// ===== src/lib/dom.js
"use strict";
/*!
 * Typed DOM helpers shared by every part.
 *
 * document.querySelector() is typed `Element | null`, so reading .style / .focus / .dataset needs a
 * cast at each call site. These two wrappers put the cast in one place and default to HTMLElement,
 * which is what every selector in this bundle actually resolves to.
 */
/** querySelector, typed as the element kind the caller expects (HTMLElement by default). */
const q = (sel, root = document) => root.querySelector(sel);
/** querySelectorAll as a real array, so reverse()/map()/filter() are available without a spread. */
const qa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ===== src/lib/markdown.js
"use strict";
/*!
 * Rendered-in-place Markdown for the composer input.
 *
 * The input is dsh's own contenteditable (its model owns the DOM), so nothing here rewrites it: this
 * file only computes Range objects over the existing text, and the part paints them through the CSS
 * Custom Highlight API. What you send is still the raw Markdown, and the editor stays live-editable.
 *
 * Markers are painted transparent rather than removed — their glyph boxes stay, so the caret and
 * every column keep their exact positions while the text itself carries the formatting.
 *
 * Pure apart from reading the editor DOM, so it can be exercised on its own.
 */
/** The ten highlight layers, in the order the CSS declares them. */
const MARK_KINDS = ['hide', 'accent', 'code', 'fence', 'strong', 'em', 'head', 'link', 'strike', 'quote'];
/** Inline rules, tried in order. [regex, [[group, kind]…]] — group 0 = whole match, -1 = closing marker. */
const INLINE_RULES = [
    [/(`+)([^`\n]+?)\1/g, [[2, 'code'], [1, 'hide'], [-1, 'hide']]],
    [/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, [[2, 'strong'], [1, 'hide'], [-1, 'hide']]],
    [/(~~)(?=\S)([^\n]*?\S)\1/g, [[2, 'strike'], [1, 'hide'], [-1, 'hide']]],
    [/(?<![*\w])([*_])(?=[^\s*_])([^\n*_]*?[^\s*_])\1(?![*\w])/g, [[2, 'em'], [1, 'hide'], [-1, 'hide']]],
    [/(\[)([^\]\n]+)(\]\()([^)\s]+)(\))/g, [[2, 'link'], [1, 'hide'], [3, 'hide'], [4, 'hide'], [5, 'hide']]],
    [/\bhttps?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/g, [[0, 'link']]],
];
/** Ranges per highlight layer for one composer input. */
function mdRanges(input) {
    const out = Object.fromEntries(MARK_KINDS.map((k) => [k, []]));
    let inFence = false;
    // Lexical: blocks are <p>, soft breaks are <br>, and a paste can store literal \n inside one
    // text node — split into lines on all three, keeping each segment's offset inside its node
    const lines = [];
    for (const block of input.children.length ? Array.from(input.children) : [input]) {
        let cur = { segs: [], text: '' };
        lines.push(cur);
        const newLine = () => lines.push((cur = { segs: [], text: '' }));
        const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        for (let n; (n = walk.nextNode());) {
            if (n.nodeType === 1) {
                if (n.tagName === 'BR')
                    newLine();
                continue;
            }
            const text = n;
            if (text.parentElement?.closest('[contenteditable="false"]'))
                continue; // chips
            const data = text.data;
            let pos = 0;
            let idx;
            const push = (from, to) => {
                if (to > from) {
                    cur.segs.push({ node: text, off: from, len: to - from });
                    cur.text += data.slice(from, to);
                }
            };
            while ((idx = data.indexOf('\n', pos)) !== -1) {
                push(pos, idx);
                newLine();
                pos = idx + 1;
            }
            push(pos, data.length);
        }
    }
    for (const { segs, text } of lines) {
        if (!segs.length)
            continue;
        /** [node, offset] for a character offset inside `segs` — what Range.setStart/setEnd want. */
        const at = (off) => {
            let acc = 0;
            for (const s of segs) {
                if (off <= acc + s.len)
                    return [s.node, s.off + (off - acc)];
                acc += s.len;
            }
            const last = segs[segs.length - 1];
            return [last.node, last.off + last.len];
        };
        const add = (kind, a, b) => {
            if (b <= a)
                return;
            const r = new Range();
            r.setStart(...at(a));
            r.setEnd(...at(b));
            out[kind].push(r);
        };
        const t = text.replace(/\u200b/g, ' ');
        if (/^\s*(```|~~~)/.test(t)) {
            add('hide', 0, t.length);
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            add('fence', 0, t.length);
            continue;
        }
        let m;
        if ((m = /^(#{1,6})(\s+)(.*)$/.exec(t))) {
            add('hide', 0, m[1].length + m[2].length);
            add('head', m[1].length + m[2].length, t.length);
        }
        else if ((m = /^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\]\s)?/.exec(t)))
            add('accent', m[1].length, m[0].length);
        else if ((m = /^(\s*>+\s?)/.exec(t))) {
            add('accent', 0, m[1].length);
            add('quote', m[1].length, t.length);
        }
        else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(t)) {
            add('accent', 0, t.length);
            continue;
        }
        const taken = []; // inline code wins over everything inside it
        for (const [re, groups] of INLINE_RULES) {
            re.lastIndex = 0;
            while ((m = re.exec(t))) {
                const s0 = m.index;
                const e0 = s0 + m[0].length;
                if (taken.some(([a, b]) => s0 < b && e0 > a))
                    continue;
                if (re === INLINE_RULES[0][0] || re === INLINE_RULES[4][0])
                    taken.push([s0, e0]);
                for (const [g, kind] of groups) {
                    if (g === 0) {
                        add(kind, s0, e0);
                    }
                    else if (g === -1) {
                        add(kind, e0 - m[1].length, e0);
                    }
                    else {
                        // offset of group g = start + length of the preceding groups
                        let off = s0;
                        for (let k = 1; k < g; k++)
                            off += (m[k] || '').length;
                        add(kind, off, off + (m[g] || '').length);
                    }
                }
            }
        }
    }
    return out;
}

// ===== src/lib/selectors.js
"use strict";
/*!
 * Selectors shared by the composer parts.
 *
 * Two kinds of selector live here, and both are fragile enough to be worth naming once:
 * - our own markers (data-composer-*): the parts that lay the composer out put them on the page and
 *   the parts that style it read them back, so a typo elsewhere would silently detach a whole rule;
 * - dsh's own class fragments: its CSS modules hash the prefix, only the suffix (_root, _row, …) is
 *   stable across releases, so these are always `[class*="_…"]` matches.
 */
const SEL = {
    /** the composer's own box, as laid out by parts 02/04 */
    seat: '[data-composer-seat]',
    /** the visual card behind the composer (a ::before painter hangs off it) */
    card: '[data-composer-card]',
    /** dsh's contenteditable input — also the scope of the markdown highlights */
    input: '[data-composer-input]',
    /** our dock below the card: hints, queue tray, stats */
    dock: '[data-composer-dock]',
    /** one entry of the token / context stat line */
    stat: '[data-composer-stat]',
    /** the placeholder element dsh renders while the input is empty */
    placeholder: '[data-composer-placeholder]',
    /** dsh: the input row's flex line */
    row: '[class*="_row"]',
    /** dsh: the composer root, inside the seat */
    root: '[class*="_root"]',
    /** dsh: the leading cluster (modes + + key) */
    tools: '[class*="_tools"]',
    /** dsh: the + key inside the leading cluster */
    add: '[class*="_add"]',
    /** dsh: the trailing cluster (send / stop) */
    trailing: '[class*="_trailing"]',
    /** dsh: the primary key — send, stop, retry and spinner all wear it */
    primary: '[class*="_primary"]',
    /** dsh: mode + model controls at the end of the trailing cluster */
    standardControls: '[class*="_standardControls"]',
    /** dsh: rendered markdown (used by the queue preview) */
    markdown: '[class*="_markdown"]',
    /** dsh: the stack wrapping every composer on the page */
    stack: '[class*="_composerStack"]',
    /** dsh: the mode chips inside the leading cluster */
    modes: '[class*="_modes"]',
    /** dsh: token / context activity readout */
    activity: '[class*="_activity"]',
};

// ===== src/styles/01-composer-buttons.scss
/* compiled from src/styles/01-composer-buttons.scss by build.mjs — edit the .scss, not this file */
const CSS_COMPOSER_BUTTONS = "/* no :root defaults: each rule falls back to the dsh token itself, resolved where it is used */\n/* ---- the + key: unchanged, declaration for declaration -------------------------------------\n * This block is the reference the send key is written against, not the other way round: leave it\n * alone unless the + key itself is meant to change. */\n[data-composer-seat] [class*=_tools] > button[class*=_add] {\n  width: 28px !important;\n  height: 28px !important;\n  border-radius: 8px !important;\n  corner-shape: round;\n  background: transparent !important;\n  border: 0 !important;\n  color: var(--dsw-alias-label-secondary) !important;\n  transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;\n}\n\n@media (hover: hover) {\n  [data-composer-seat] [class*=_tools] > button[class*=_add]:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover) !important;\n    color: var(--dsw-alias-label-primary) !important;\n  }\n}\n[data-composer-seat] [class*=_tools] > button[class*=_add] > svg {\n  display: none !important;\n}\n\n[data-composer-seat] [class*=_tools] > button[class*=_add]::before {\n  content: \"\";\n  width: 15px;\n  height: 15px;\n  background: currentColor;\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'black'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20stroke-width%3D'1.4'%20d%3D'M8%203v10M3%208h10'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'black'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20stroke-width%3D'1.4'%20d%3D'M8%203v10M3%208h10'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n}\n\n/* ---- the send / stop key: the + key's twin -------------------------------------------------\n * Same 28px box, same 8px corner, same transparent rest state, same 15px masked glyph (a 15px\n * RETURN on its 24 viewBox at stroke 2.1 draws the + glyph's 1.3px), same wash on hover, so the\n * two keys read and behave as one pair. Three deliberate differences: the hover carries no\n * :not(:disabled) (an empty composer leaves this key disabled, and that was exactly the state in\n * which the wash used to vanish), the transform is pinned because dsh lifts this key 2px with\n * translateY(-2px) — alone enough to put it off the + key's line — and a disabled key is dimmed. */\n[data-composer-seat] [class*=_trailing] > button[class*=_primary] {\n  width: 28px !important;\n  height: 28px !important;\n  min-width: 28px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 8px !important;\n  corner-shape: round;\n  background: var(--dcb-send-bg, transparent) !important;\n  color: var(--dcb-send-fg, var(--dsw-alias-label-secondary)) !important;\n  box-shadow: none !important;\n  transform: none !important;\n  transition: background-color 0.12s ease, color 0.12s ease, opacity 0.12s ease;\n}\n\n@media (hover: hover) {\n  [data-composer-seat] [class*=_trailing] > button[class*=_primary]:hover:not(:disabled) {\n    background: var(--dcb-send-bg-hover, var(--dsw-alias-interactive-bg-hover)) !important;\n    color: var(--dsw-alias-label-primary) !important;\n  }\n}\n/* :hover:not(:disabled), exactly as on the + key: an empty composer leaves this key disabled and\n   nothing to press, so it must stay mute — the browser still matches :hover on a disabled control. */\n[data-composer-seat] [class*=_trailing] > button[class*=_primary]:disabled:not([data-sending]) {\n  opacity: 0.45 !important;\n}\n\n[data-composer-seat] [class*=_trailing] > button[class*=_primary] > svg {\n  color: inherit !important;\n}\n\n[data-composer-seat] [class*=_trailing] > button[class*=_primary]:has(> svg path[d^=\"M8.3125 0.98\"]) > svg {\n  display: none !important;\n}\n\n[data-composer-seat] [class*=_trailing] > button[class*=_primary]:has(> svg path[d^=\"M8.3125 0.98\"])::before {\n  content: \"\";\n  width: 15px;\n  height: 15px;\n  background: currentColor;\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2.1'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M18.5%205.5v6a3%203%200%200%201-3%203H5.5'%2F%3E%3Cpath%20d%3D'M9.5%2010.5l-4%204%204%204'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2.1'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M18.5%205.5v6a3%203%200%200%201-3%203H5.5'%2F%3E%3Cpath%20d%3D'M9.5%2010.5l-4%204%204%204'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n}\n\n/* running: the same key, in the same slot, turned into a small rounded stop square */\n/* the stop key gets the + key's treatment too: no fill at rest, the same wash on hover */\n[data-composer-seat] [class*=_trailing] > button[class*=_primary]:is([aria-label*=停止], [aria-label*=Stop i]) > svg {\n  display: none !important;\n}\n\n[data-composer-seat] [class*=_trailing] > button[class*=_primary]:is([aria-label*=停止], [aria-label*=Stop i])::before {\n  content: \"\";\n  width: 9px;\n  height: 9px;\n  border-radius: 2.5px;\n  background: currentColor;\n}"

// ===== src/styles/01-composer-markdown.scss
/* compiled from src/styles/01-composer-markdown.scss by build.mjs — edit the .scss, not this file */
const CSS_COMPOSER_MARKDOWN = "[data-composer-input]::highlight(dcbmd-hide) {\n  color: transparent;\n  text-shadow: none;\n}\n\n[data-composer-input]::highlight(dcbmd-accent) {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n[data-composer-input]::highlight(dcbmd-code) {\n  color: #c6613f;\n  background-color: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n}\n\n[data-composer-input]::highlight(dcbmd-fence) {\n  color: var(--dsw-alias-label-secondary);\n  background-color: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n}\n\n[data-composer-input]::highlight(dcbmd-strong) {\n  color: var(--dsw-alias-label-primary);\n  text-shadow: 0.35px 0 0 currentColor, -0.2px 0 0 currentColor;\n}\n\n[data-composer-input]::highlight(dcbmd-em) {\n  color: color-mix(in srgb, var(--dsw-alias-label-primary) 72%, #c6613f);\n}\n\n[data-composer-input]::highlight(dcbmd-head) {\n  color: var(--dsw-alias-label-primary);\n  text-shadow: 0.4px 0 0 currentColor, -0.2px 0 0 currentColor;\n}\n\n[data-composer-input]::highlight(dcbmd-link) {\n  color: var(--dsw-alias-link, #2f6fdd);\n  text-decoration: underline;\n  text-decoration-color: color-mix(in srgb, var(--dsw-alias-link, #2f6fdd) 40%, transparent);\n}\n\n[data-composer-input]::highlight(dcbmd-strike) {\n  color: var(--dsw-alias-label-tertiary);\n  text-decoration: line-through;\n}\n\n[data-composer-input]::highlight(dcbmd-quote) {\n  color: var(--dsw-alias-label-secondary);\n}"

// ===== src/styles/02-composer-oneline.scss
/* compiled from src/styles/02-composer-oneline.scss by build.mjs — edit the .scss, not this file */
const CSS_COMPOSER_ONELINE = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n/* one-row composer (Claude style): [+] [input] [send] in the card, mode / model / stats on one line below */\n[class*=_root]:has(> [data-composer-card]) {\n  display: grid !important;\n  grid-template-columns: auto auto minmax(0, 1fr) auto auto auto;\n  grid-template-rows: auto auto auto auto;\n  align-items: center;\n  column-gap: 10px;\n  width: 100%;\n  max-width: calc(var(--dsh-composer-card-max-width, 672px) + 32px);\n  margin-inline: auto;\n  box-sizing: border-box;\n  position: relative;\n  isolation: isolate;\n  --dsw-elevation-stroke-color:var(--dsw-alias-border-l2);\n}\n\n[class*=_root]:has(> [data-composer-card])::before {\n  content: \"\";\n  grid-row: 1/4;\n  grid-column: 1/-1;\n  align-self: stretch;\n  z-index: -1;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-specific-input-major);\n  box-shadow: var(--dsw-elevation-soft);\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card], [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row], [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_tools], [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] {\n  display: contents !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [data-composer-overlay] {\n  grid-row: 1;\n  grid-column: 1/-1;\n  position: relative;\n  align-self: start;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [data-slot=\"conversation.input.attachments\"] > *,\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [data-slot=\"conversation.input.attachments\"] > [data-slot-item] > * {\n  grid-row: 2;\n  grid-column: 1/-1;\n  padding: 8px 12px 0;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [data-input-scroll] {\n  grid-row: 3;\n  grid-column: 1/-1;\n  margin: 0 !important;\n  padding: 0 50px 0 46px;\n  box-sizing: border-box;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] [data-composer-input] {\n  padding: 10px 0 !important;\n  min-height: 44px !important;\n  box-sizing: border-box;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] [data-composer-placeholder] {\n  top: 10px !important;\n  left: 0 !important;\n  right: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_tools] > [class*=_add] {\n  grid-row: 3;\n  grid-column: 1/-1;\n  justify-self: start;\n  align-self: end;\n  margin: 0 0 8px 9px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_primary] {\n  grid-row: 3;\n  grid-column: 1/-1;\n  justify-self: end;\n  align-self: end;\n  margin: 0 9px 8px 0;\n}\n\n/* While a reply runs the trailing primary key becomes the stop one (aria-label 停止): it keeps the\n   send key's slot, mirrored with + around the card's centre. Only if dsh renders both at once does\n   the stop step one button to the left, so it stays visible beside the send. */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing]:has(> button[class*=_primary]:is([aria-label*=停止], [aria-label*=Stop i])):has(> button[class*=_primary]:not(:is([aria-label*=停止], [aria-label*=Stop i]))) > button[class*=_primary]:is([aria-label*=停止], [aria-label*=Stop i]) {\n  margin-right: 43px;\n}\n\n/* ---- the keys right of send --------------------------------------------------------------------\n * A toolbar activity (the voice input's microphone, or whatever a plugin registers in\n * conversation.input.activity) is the right-most group of the card row; send sits just left of it.\n * Part 02 measures the group (--dco-xw) and flags a composer that has one (data-dco-extras). With a key\n * on the right an empty composer hides send rather than greying it; without one send stays, dimmed. */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activity] {\n  grid-row: 3;\n  grid-column: 1/-1;\n  justify-self: end;\n  align-self: end;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  margin: 0 9px 8px 0;\n}\n\n[class*=_root][data-dco-extras]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_primary] {\n  margin-right: calc(9px + var(--dco-xw, 0px) + 6px);\n}\n\n[class*=_root][data-dco-extras]:has(> [data-composer-card]) > [data-composer-card] > [data-input-scroll] {\n  padding-right: calc(50px + var(--dco-xw, 0px) + 6px);\n}\n\n[class*=_root][data-dco-extras]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > button[class*=_primary]:disabled:not([data-sending]):not(:is([aria-label*=停止], [aria-label*=Stop i])) {\n  display: none !important;\n}\n\n/* the voice input's microphone: the send key's twin (28px, 8px corner, no fill, the same wash) */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activity] [class*=_triggerAnchor] > button,\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > button {\n  width: 28px !important;\n  height: 28px !important;\n  min-width: 28px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 8px !important;\n  corner-shape: round;\n  background: transparent !important;\n  color: var(--dsw-alias-label-secondary) !important;\n  box-shadow: none !important;\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activity] [class*=_triggerAnchor] > button > svg {\n  width: 17px !important;\n  height: 17px !important;\n}\n\n@media (hover: hover) {\n  [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activity] [class*=_triggerAnchor] > button:hover:not(:disabled),\n  [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > button:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover) !important;\n    color: var(--dsw-alias-label-primary) !important;\n  }\n}\n/* ---- recording -----------------------------------------------------------------------------------\n * dsh swaps the microphone for a capture row ([×] [waveform | status] [■]) that takes the whole toolbar.\n * Here it is taken apart instead: its pieces become cells of the composer grid, so the card keeps its\n * one row. The stop key stays where the microphone was, as the microphone lit up (a tinted square, the\n * glyph in the accent colour) — pressing it again ends the recording and transcribes, the way it\n * started. The waveform (or 「转写中…」) and a small × to throw the take away go to the start of the meta\n * line, in place of the two stat pills, which have nothing to say while you speak. Esc cancels as well. */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded],\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] {\n  display: contents !important;\n}\n\n/* dsh hides the model and mode controls to make room for the capture row; in this layout it needs none */\n[class*=_root][data-dco-capturing]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_standardControls][hidden] {\n  display: flex !important;\n}\n\n[class*=_root][data-dco-capturing]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat] {\n  display: none !important;\n}\n\n/* the key on the right: ■ while recording, ↻ after a failure, both in the microphone's slot */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > button:last-child:not(:first-child) {\n  grid-row: 3;\n  grid-column: 1/-1;\n  justify-self: end;\n  align-self: end;\n  margin: 0 9px 8px 0 !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity=recording] > button:last-child:not(:first-child) {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3964fe) 13%, transparent) !important;\n  color: var(--dsw-alias-state-business-primary, #3964fe) !important;\n}\n\n@media (hover: hover) {\n  [class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity=recording] > button:last-child:not(:first-child):hover {\n    background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #3964fe) 20%, transparent) !important;\n    color: var(--dsw-alias-state-business-primary, #3964fe) !important;\n  }\n}\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity=recording] > button:last-child:not(:first-child) > svg {\n  display: none !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity=recording] > button:last-child:not(:first-child)::before {\n  content: \"\";\n  width: 17px;\n  height: 17px;\n  background: currentColor;\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'1.9'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Crect%20x%3D'9'%20y%3D'3'%20width%3D'6'%20height%3D'11.5'%20rx%3D'3'%2F%3E%3Cpath%20d%3D'M5.5%2011a6.5%206.5%200%200%200%2013%200M12%2017.5V21'%2F%3E%3C%2Fsvg%3E\") center/17px 17px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'1.9'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Crect%20x%3D'9'%20y%3D'3'%20width%3D'6'%20height%3D'11.5'%20rx%3D'3'%2F%3E%3Cpath%20d%3D'M5.5%2011a6.5%206.5%200%200%200%2013%200M12%2017.5V21'%2F%3E%3C%2Fsvg%3E\") center/17px 17px no-repeat;\n}\n\n/* 插入 (the text could not be placed where the cursor was): the same slot, as a text key */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > [class*=_inlineAction] {\n  grid-row: 3;\n  grid-column: 1/-1;\n  justify-self: end;\n  align-self: end;\n  margin: 0 9px 8px 0 !important;\n}\n\n/* the meta line: [×] then the waveform or the status, from the left edge where the stats were */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > button:first-child {\n  grid-row: 4;\n  grid-column: 1/-1;\n  justify-self: start;\n  align-self: center;\n  width: 22px !important;\n  height: 22px !important;\n  min-width: 22px !important;\n  margin: 6px 0 0 2px !important;\n  border-radius: 6px !important;\n  color: var(--dsw-alias-label-tertiary) !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > :is([class*=_waveform], [class*=_activityMessage]) {\n  grid-row: 4;\n  grid-column: 1/-1;\n  justify-self: start;\n  align-self: center;\n  margin: 6px 0 0 30px !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > [class*=_waveform] {\n  flex: none !important;\n  width: min(180px, 34%) !important;\n  height: 18px !important;\n  min-width: 0 !important;\n  color: var(--dsw-alias-state-business-primary, #3964fe) !important;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_activityExpanded] [data-voice-activity] > [class*=_activityMessage] {\n  max-width: 40%;\n  font-size: 12px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_tools] > [class*=_modes] {\n  grid-row: 4;\n  grid-column: 5;\n  justify-self: end;\n  margin-top: 6px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_tools] > [data-slot=\"conversation.input.left\"] > *,\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_tools] > [data-slot=\"conversation.input.left\"] > [data-slot-item] > * {\n  grid-row: 4;\n  grid-column: 3;\n  justify-self: start;\n  margin-top: 6px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row] > [class*=_trailing] > [class*=_standardControls] {\n  grid-row: 4;\n  grid-column: 4;\n  justify-self: end;\n  margin-top: 6px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] {\n  display: contents !important;\n}\n\n/* marker for other plugins (dsh-claude-theme): this root is laid out by us, its card is display:contents */\n[class*=_root]:has(> [data-composer-card]) {\n  --dco-on:1;\n}\n\n/* the input dock (queue tray, goal strip, notices) is a row in dsh: every entry sizes to its content and\n   they end up side by side, squeezed, each showing the page through its own fill. Stack them instead —\n   one full-width card per row, above the composer, like the tray was when it was the only entry. */\n[data-slot=\"conversation.input.dock\"] {\n  display: flex !important;\n  flex-direction: column !important;\n  align-items: stretch !important;\n  gap: 6px !important;\n  width: 100% !important;\n  max-width: var(--dsh-composer-card-max-width, 672px) !important;\n  margin: 0 auto !important;\n}\n\n[data-slot=\"conversation.input.dock\"] > * {\n  width: 100% !important;\n  min-width: 0 !important;\n  flex: none !important;\n}\n\n/* A slot entry is wrapped twice in display:contents seams (the [data-slot] outlet and one\n   [data-slot-item] anchor per entry), so the anchor is the element `> *` reaches; the entry root\n   below it is the one that becomes the grid item. Match both, so the placement also holds on a\n   version without the per-entry anchor. */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] > [data-slot=\"conversation.composer.dock\"] > *,\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] > [data-slot=\"conversation.composer.dock\"] > [data-slot-item] > * {\n  grid-row: 4;\n  margin-top: 6px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat=activity] {\n  grid-column: 1;\n  justify-self: start;\n  margin-left: 6px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat=usage] {\n  grid-column: 2;\n  justify-self: start;\n}\n\n/* context usage ring at the right end of the meta line: this bundle's ring (part 14), or, before it mounts,\n   dsh's own meter (a direct child of the dock, not a slot entry; without a place it fell into the flexible column) */\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] .dcl-btn {\n  grid-column: 6;\n  justify-self: end;\n  margin-right: 4px;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] > :not([data-slot]) {\n  grid-row: 4;\n  grid-column: 6;\n  justify-self: end;\n  align-self: center;\n  margin: 6px 4px 0 0;\n}\n\n/* its panel stays invisible until it has been lined up with the ring (no frame at dsh's own spot) */\nbody:has([data-composer-dock] > :not([data-slot]) button[aria-haspopup=dialog][aria-expanded=true]) [role=dialog][style*=\"--dsh-anchored-max-width\"]:not([data-dco-placed]) {\n  visibility: hidden !important;\n}\n\n/* …then opens like the mode and model menus beside it (dsh's panel has no animation of its own) */\n[role=dialog][data-dco-placed] {\n  animation: dco-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom right;\n}\n@keyframes dco-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  [role=dialog][data-dco-placed] {\n    animation: none;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  [role=dialog][data-dco-placed] {\n    animation: none;\n  }\n}\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat] {\n  opacity: 0.72;\n  transition: opacity 0.15s ease;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat]:hover, [class*=_root]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat]:focus-within {\n  opacity: 1;\n}\n\n[class*=_root]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row][data-model-compact] {\n  --dsh-composer-model-text-display:block;\n  --dsh-composer-model-icon-display:none;\n}\n\n[class*=_root][data-dco-narrow]:has(> [data-composer-card]) > [data-composer-card] > [class*=_row][data-model-compact] {\n  --dsh-composer-model-text-display:none;\n  --dsh-composer-model-icon-display:block;\n}\n\n[class*=_root][data-dco-narrow]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat] {\n  grid-row: 5;\n  margin-top: 2px;\n}\n\n[class*=_root][data-dco-narrow]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat=activity] {\n  grid-column: 1/-1;\n  justify-self: start;\n}\n\n[class*=_root][data-dco-narrow]:has(> [data-composer-card]) > [data-composer-dock] [data-composer-stat=usage] {\n  grid-column: 1/-1;\n  justify-self: end;\n  margin-right: 4px;\n}"

// ===== src/styles/03-composer-hints.scss
/* compiled from src/styles/03-composer-hints.scss by build.mjs — edit the .scss, not this file */
const CSS_COMPOSER_HINTS = "[class*=_root]:has(> [data-composer-card])[data-dch-ph] [data-composer-placeholder] {\n  font-size: 0 !important;\n}\n\n[class*=_root]:has(> [data-composer-card])[data-dch-ph] [data-composer-placeholder]::before {\n  content: var(--dch-ph);\n  font-size: 14px;\n}"

// ===== src/styles/04-queue-tray.scss
/* compiled from src/styles/04-queue-tray.scss by build.mjs — edit the .scss, not this file */
const CSS_QUEUE_TRAY = "[data-queue-dock] {\n  display: none !important;\n}\n\n.dqt {\n  margin: 0 auto 8px;\n  width: 100%;\n  max-width: var(--dsh-composer-card-max-width, 672px);\n  box-sizing: border-box;\n  border-radius: 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-specific-input-major, #fff);\n  padding: 4px 6px 4px 12px;\n  overflow: hidden;\n  animation: dqt-in 0.16s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n}\n\n@keyframes dqt-in {\n  from {\n    opacity: 0;\n    transform: translateY(4px);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dqt {\n    animation: none;\n  }\n}\n.dqt-head {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  padding: 0 0 2px;\n}\n\n.dqt-toggle {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: 1;\n  min-width: 0;\n  border: 0;\n  background: none;\n  cursor: pointer;\n  padding: 2px 4px;\n  border-radius: 6px;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  font-weight: 500;\n  text-align: left;\n}\n\n.dqt-toggle:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dqt-toggle svg {\n  width: 14px;\n  height: 14px;\n  color: var(--dsw-alias-label-tertiary);\n  flex: none;\n}\n\n.dqt-chev {\n  display: flex;\n  margin-left: 1px;\n  color: var(--dsw-alias-label-tertiary);\n  transition: transform 0.16s ease;\n}\n\n.dqt-chev svg {\n  width: 14px;\n  height: 14px;\n}\n\n.dqt[data-open=\"0\"] .dqt-chev {\n  transform: rotate(-90deg);\n}\n\n.dqt-all {\n  flex: none;\n}\n\n.dqt-list {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  max-height: 264px;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n  scrollbar-color: var(--dsw-alias-border-l2) transparent;\n}\n\n.dqt-list::-webkit-scrollbar {\n  width: 8px;\n}\n\n.dqt-list::-webkit-scrollbar-thumb {\n  background: var(--dsw-alias-border-l2);\n  border-radius: 4px;\n  border: 2px solid transparent;\n  background-clip: content-box;\n}\n\n.dqt-list::-webkit-scrollbar-thumb:hover {\n  background: var(--dsw-alias-label-tertiary);\n  border: 2px solid transparent;\n  background-clip: content-box;\n}\n\n.dqt-list::-webkit-scrollbar-track {\n  background: transparent;\n}\n\n.dqt-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-height: 28px;\n  padding: 0;\n  border-radius: 8px;\n}\n\n.dqt-row[data-busy=\"1\"] {\n  opacity: 0.6;\n}\n\n.dqt-idx {\n  flex: none;\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n  min-width: 14px;\n  text-align: right;\n}\n\n.dqt-preview {\n  flex: 1;\n  min-width: 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dqt-preview [class*=_markdown] {\n  display: inline;\n}\n\n.dqt-thumbs {\n  display: flex;\n  gap: 4px;\n  flex: none;\n  align-self: center;\n}\n\n.dqt-thumbs img {\n  width: 24px;\n  height: 24px;\n  object-fit: cover;\n  border-radius: 6px;\n}\n\n.dqt-file {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  max-width: 120px;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.dqt-status {\n  flex: none;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dqt-spin {\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  corner-shape: round;\n  border: 1.5px solid var(--dsw-alias-border-l2);\n  border-top-color: var(--dsw-alias-label-secondary);\n  animation: dqt-spin 0.8s linear infinite;\n}\n\n@keyframes dqt-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.dqt-actions {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  flex: none;\n  margin-left: 2px;\n}\n\n.dqt-btn {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  border: 0;\n  border-radius: 8px;\n  background: none;\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n  padding: 0;\n  align-self: center;\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n.dqt-btn svg {\n  width: 14px;\n  height: 14px;\n}\n\n.dqt-btn:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.dqt-btn:focus-visible {\n  outline: 2px solid var(--dsw-alias-border-l2);\n  outline-offset: 1px;\n}\n\n.dqt-btn:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n.dqt-btn[data-kind=steer] {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dqt-btn[data-kind=steer]:hover:not(:disabled) {\n  color: #2f6fdd;\n  background: color-mix(in srgb, #2f6fdd 10%, transparent);\n}\n\n.dqt-btn[data-kind=remove]:hover:not(:disabled) {\n  color: #c4453c;\n  background: color-mix(in srgb, #c4453c 10%, transparent);\n}\n\n.dqt-btn[data-kind=save] {\n  color: #2f6fdd;\n}\n\n.dqt-all {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  border: 0;\n  border-radius: 6px;\n  background: none;\n  cursor: pointer;\n  padding: 2px 6px;\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n.dqt-all svg {\n  width: 13px;\n  height: 13px;\n}\n\n.dqt-all:hover:not(:disabled) {\n  background: color-mix(in srgb, #2f6fdd 10%, transparent);\n  color: #2f6fdd;\n}\n\n.dqt-all:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n/* editing in place: dsh's InlineEditor brings its own heavy input chrome; keep a frame — it marks the\n   editable field — but make it the tray's own hairline box, and give its two keys the row's wash. */\n.dqt-edit {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n}\n\n.dqt-edit input, .dqt-edit textarea, [data-composer-card] .dqt-edit input, [data-composer-card] .dqt-edit textarea {\n  flex: 1;\n  min-width: 0;\n  height: 30px;\n  padding: 0 8px !important;\n  border: 1px solid var(--dsw-alias-border-l2) !important;\n  border-radius: 8px !important;\n  background: transparent !important;\n  box-shadow: none !important;\n  outline: none !important;\n  font: inherit !important;\n  font-size: 13px !important;\n  line-height: 20px !important;\n  color: var(--dsw-alias-label-primary) !important;\n  transition: border-color 0.12s ease;\n}\n\n.dqt-edit input:hover, .dqt-edit textarea:hover {\n  border-color: var(--dsw-alias-border-l3) !important;\n}\n\n.dqt-edit input:focus, .dqt-edit textarea:focus, .dqt-edit input:focus-visible, .dqt-edit textarea:focus-visible {\n  border-color: var(--dsw-alias-border-l4) !important;\n  box-shadow: none !important;\n  outline: none !important;\n}\n\n.dqt-edit button {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n  width: 26px;\n  height: 26px;\n  padding: 0;\n  border: 0;\n  border-radius: 8px;\n  background: none;\n  cursor: pointer;\n  color: var(--dsw-alias-label-tertiary);\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n.dqt-edit button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.dqt-edit button:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n.dqt-edit button svg {\n  width: 14px;\n  height: 14px;\n}"

// ===== src/styles/05-mode-menu.scss
/* compiled from src/styles/05-mode-menu.scss by build.mjs — edit the .scss, not this file */
const CSS_MODE_MENU = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n.dmm-trigger {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  height: 28px;\n  padding: 0 8px 0 7px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 13px;\n  cursor: pointer;\n  white-space: nowrap;\n  transition: background-color 0.15s ease, color 0.15s ease;\n}\n\n.dmm-trigger:hover, .dmm-trigger[aria-expanded=true] {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmm-trigger:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n\n.dmm-trigger .sep {\n  opacity: 0.5;\n}\n\n.dmm-chev {\n  transition: transform 0.18s ease;\n  opacity: 0.7;\n}\n\n.dmm-trigger[aria-expanded=true] .dmm-chev {\n  transform: rotate(180deg);\n}\n\n.dmm-pop {\n  box-sizing: border-box;\n  position: fixed;\n  z-index: 1000;\n  min-width: 0;\n  max-width: calc(100vw - 24px);\n  padding: 6px;\n  border: 0;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));\n  backdrop-filter: var(--dsw-menu-backdrop-filter);\n  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter);\n  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);\n  box-shadow: var(--dsw-elevation-prominent, 0 8px 28px rgba(0, 0, 0, 0.18));\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  animation: dmm-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom right;\n}\n@keyframes dmm-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dmm-pop {\n    animation: none;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dmm-pop {\n    animation: none;\n  }\n  .dmm-chev {\n    transition: none;\n  }\n}\n.dmm-head {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 16px;\n  padding: 4px 8px 8px;\n  margin-bottom: 6px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dmm-head b {\n  font-weight: 500;\n  font-size: 12px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmm-head span {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-item {\n  display: grid;\n  grid-template-columns: 18px minmax(0, 1fr) 16px;\n  align-items: center;\n  column-gap: 10px;\n  width: 100%;\n  padding: 6px 8px;\n  border: 0;\n  border-radius: 10px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n\n.dmm-item:hover, .dmm-item.kbd {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dmm-item.on {\n  background: transparent;\n}\n\n.dmm-item.on:hover, .dmm-item.on.kbd {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dmm-item:disabled {\n  cursor: default;\n  opacity: 0.6;\n}\n\n.dmm-item .dmm-glyph {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmm-item.on .dmm-glyph {\n  color: var(--dsw-alias-state-business-primary);\n}\n\n.dmm-item .txt {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n}\n\n.dmm-item .lbl {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmm-item .desc {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-item .chk {\n  color: var(--dsw-alias-state-business-primary);\n  display: inline-flex;\n  justify-content: center;\n}\n\n.dmm-item .num {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n\n.dmm-div {\n  height: 0;\n  margin: 6px 8px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dmm-note {\n  padding: 6px 8px 4px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-note.err {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n[data-slot=\"conversation.input.permission\"]:has(.dmm-trigger) > :not(.dmm-trigger):not(.dmm-pop):not(:has(.dmm-trigger)) {\n  display: none !important;\n}\n\n[data-slot=\"conversation.input.permission\"]:has(.dmm-trigger) ~ [data-slot=\"conversation.input.plan\"], [data-slot=\"conversation.input.plan\"]:has(~ [data-slot=\"conversation.input.permission\"] .dmm-trigger) {\n  display: none !important;\n}\n\n.dmm-trigger.plan {\n  color: var(--dsw-alias-state-business-primary);\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent);\n}\n\n.dmm-trigger.risky {\n  color: var(--dsw-alias-state-warning-primary, #C98A1E);\n}\n\n.dmm-badge {\n  font-size: 10px;\n  line-height: 15px;\n  padding: 0 5px;\n  border-radius: 999px;\n  corner-shape: round;\n  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #C98A1E) 16%, transparent);\n  color: var(--dsw-alias-state-warning-primary, #C98A1E);\n  font-weight: 600;\n}\n\n.dmm-sw {\n  position: relative;\n  width: 26px;\n  height: 15px;\n  border-radius: 999px;\n  corner-shape: round;\n  background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));\n  transition: background-color 0.15s ease;\n}\n\n.dmm-sw::after {\n  content: \"\";\n  position: absolute;\n  top: 2px;\n  left: 2px;\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: #fff;\n  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);\n  transition: transform 0.15s ease;\n}\n\n.dmm-sw.on {\n  background: var(--dsw-alias-state-business-primary);\n}\n\n.dmm-sw.on::after {\n  transform: translateX(11px);\n}\n\n.dmm-item.plan {\n  grid-template-columns: 18px minmax(0, 1fr) 26px;\n}\n\n.dmm-confirm {\n  margin: 4px 4px 2px;\n  padding: 10px 12px;\n  border-radius: 10px;\n  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #C98A1E) 10%, transparent);\n}\n\n.dmm-confirm b {\n  display: block;\n  font-size: 13px;\n  font-weight: 600;\n  margin-bottom: 3px;\n}\n\n.dmm-confirm p {\n  margin: 0 0 9px;\n  font-size: 12px;\n  line-height: 1.45;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmm-confirm .row {\n  display: flex;\n  justify-content: flex-end;\n  gap: 6px;\n}\n\n.dmm-btn {\n  height: 26px;\n  padding: 0 12px;\n  border-radius: 7px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 12.5px;\n  cursor: pointer;\n}\n\n.dmm-btn.warn {\n  border-color: transparent;\n  background: var(--dsw-alias-state-warning-primary, #C98A1E);\n  color: #fff;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmm-trigger:not(.dmm-mtrigger):not(.plan):not(.risky) .dmm-glyph {\n  display: none;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmm-trigger {\n  padding-left: 8px;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmm-trigger .dmm-chev {\n  display: none;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmm-trigger {\n  padding-right: 8px;\n}\n\n/* ---- set like the model menu: a quiet header, 13px names, 11.5px notes, 8px rows, 10px insets ---- */\n.dmm-mhead {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-height: 24px;\n  padding: 2px 10px;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-mhead .key {\n  font-weight: 400;\n  font-variant-numeric: tabular-nums;\n}\n\n.dmm-pop .dmm-item {\n  grid-template-columns: 15px minmax(0, 1fr) 15px;\n  column-gap: 9px;\n  padding: 5px 10px;\n  border-radius: 8px;\n}\n\n.dmm-pop .dmm-item.plan {\n  grid-template-columns: 15px minmax(0, 1fr) 26px;\n}\n\n.dmm-pop .dmm-item .dmm-glyph {\n  align-self: start;\n  margin-top: 1.5px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-pop .dmm-item.on .dmm-glyph {\n  color: var(--dsw-alias-state-business-primary);\n}\n\n.dmm-pop .dmm-item .txt {\n  gap: 0;\n}\n\n.dmm-pop .dmm-item .lbl {\n  gap: 6px;\n  font-size: 13px;\n  line-height: 18px;\n}\n\n.dmm-pop .dmm-item.on .lbl {\n  font-weight: 500;\n}\n\n.dmm-pop .dmm-item .desc {\n  font-size: 11.5px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmm-pop .dmm-div {\n  margin: 6px 4px;\n  border-top-color: var(--dsw-alias-border-l1);\n}\n\n.dmm-pop .dmm-badge {\n  font-size: 10.5px;\n  line-height: 15px;\n  font-weight: 500;\n}\n\n/* the icons' drawn edge (2.6 of 16 in from the box) on the header's left edge */\n.dmm-pop .dmm-item .dmm-glyph {\n  margin-left: -2.4px;\n}\n\n/* a switch in flight changes nothing but the check: rows keep their colour while they're briefly inert */\n.dmm-pop .dmm-item:disabled {\n  opacity: 1;\n}\n\n/* ---- header: a mode glyph before the title, in the popovers' shared header style ---- */\n.dmm-pop .dmm-mhead {\n  justify-content: flex-start;\n  gap: 6px;\n}\n\n.dmm-pop .dmm-mhead::before {\n  content: \"\";\n  flex: none;\n  width: 14px;\n  height: 14px;\n  background: var(--dsw-alias-label-tertiary);\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linecap='round'%3E%3Cpath d='M2.5 5h5.5M12 5h1.5M2.5 11h1.5M8 11h5.5'/%3E%3Ccircle cx='10' cy='5' r='1.8'/%3E%3Ccircle cx='6' cy='11' r='1.8'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linecap='round'%3E%3Cpath d='M2.5 5h5.5M12 5h1.5M2.5 11h1.5M8 11h5.5'/%3E%3Ccircle cx='10' cy='5' r='1.8'/%3E%3Ccircle cx='6' cy='11' r='1.8'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n}\n\n.dmm-pop .dmm-mhead > span:first-of-type {\n  flex: 1 1 auto;\n  min-width: 0;\n  font-size: 12.5px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}"

// ===== src/styles/06-model-menu.scss
/* compiled from src/styles/06-model-menu.scss by build.mjs — edit the .scss, not this file */
const CSS_MODEL_MENU = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n.dmd-trigger {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  height: 28px;\n  padding: 0 8px 0 7px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 13px;\n  cursor: pointer;\n  white-space: nowrap;\n  transition: background-color 0.15s ease, color 0.15s ease;\n}\n\n.dmd-trigger:hover, .dmd-trigger[aria-expanded=true] {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-trigger:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n\n.dmd-trigger .sep {\n  opacity: 0.5;\n}\n\n.dmd-chev {\n  transition: transform 0.18s ease;\n  opacity: 0.7;\n}\n\n.dmd-trigger[aria-expanded=true] .dmd-chev {\n  transform: rotate(180deg);\n}\n\n.dmd-pop {\n  box-sizing: border-box;\n  position: fixed;\n  z-index: 1000;\n  min-width: 0;\n  max-width: calc(100vw - 24px);\n  padding: 6px;\n  border: 0;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));\n  backdrop-filter: var(--dsw-menu-backdrop-filter);\n  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter);\n  --dsw-elevation-stroke-color:var(--dsw-alias-border-l1);\n  box-shadow: var(--dsw-elevation-prominent, 0 8px 28px rgba(0, 0, 0, 0.18));\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  animation: dmd-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom left;\n}\n@keyframes dmd-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dmd-pop {\n    animation: none;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dmd-pop {\n    animation: none;\n  }\n  .dmd-chev {\n    transition: none;\n  }\n}\n.dmd-head {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 16px;\n  padding: 4px 8px 8px;\n  margin-bottom: 6px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dmd-head b {\n  font-weight: 500;\n  font-size: 12px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-head span {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-item {\n  display: grid;\n  grid-template-columns: 18px minmax(0, 1fr) 16px 14px;\n  align-items: center;\n  column-gap: 10px;\n  width: 100%;\n  padding: 6px 8px;\n  border: 0;\n  border-radius: 10px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n\n.dmd-item:hover, .dmd-item.kbd {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dmd-item.on {\n  background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover));\n}\n\n.dmd-item:disabled {\n  cursor: default;\n  opacity: 0.6;\n}\n\n.dmd-item .dmd-glyph {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmd-item.on .dmd-glyph {\n  color: var(--dsw-alias-state-business-primary);\n}\n\n.dmd-item .txt {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n}\n\n.dmd-item .lbl {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-item .desc {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-item .chk {\n  color: var(--dsw-alias-state-business-primary);\n  display: inline-flex;\n  justify-content: center;\n}\n\n.dmd-item .num {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n\n.dmd-div {\n  height: 0;\n  margin: 6px 8px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dmd-note {\n  padding: 6px 8px 4px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-note.err {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.dmd-mtrigger .nm {\n  max-width: 220px;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-mtrigger .eff {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mpop {\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  transform-origin: bottom right;\n}\n\n.dmd-mrow {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto 16px;\n  grid-template-areas: \"l v c\" \"s s c\";\n  align-items: center;\n  column-gap: 10px;\n  width: 100%;\n  min-height: 32px;\n  padding: 6px 8px;\n  border: 0;\n  border-radius: 10px;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  text-align: left;\n  cursor: pointer;\n  flex: none;\n}\n\n.dmd-mrow:hover, .dmd-mrow:focus-visible {\n  background: var(--dsw-alias-interactive-bg-hover);\n  outline: none;\n}\n\n.dmd-mrow:disabled {\n  cursor: default;\n  opacity: 0.6;\n}\n\n.dmd-mrow .lbl {\n  grid-area: l;\n  min-width: 0;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.dmd-mrow .lbl .nm {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dmd-mrow .sub {\n  grid-area: s;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mrow .chk {\n  grid-area: c;\n  color: var(--dsw-alias-state-business-primary);\n  display: inline-flex;\n  justify-content: center;\n}\n\n.dmd-mrow .num {\n  grid-area: n;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n\n.dmd-mrow.nav {\n  grid-template-columns: minmax(0, 1fr) auto 14px;\n  grid-template-areas: \"l v x\";\n}\n\n.dmd-mrow .val {\n  grid-area: v;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 100px;\n}\n\n.dmd-mrow.nav > svg {\n  grid-area: x;\n  color: var(--dsw-alias-menu-icon, var(--dsw-alias-label-tertiary));\n}\n\n.dmd-mback {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  padding: 4px 8px 6px;\n  margin: 0;\n  border: 0;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  font-weight: 500;\n  line-height: 20px;\n  cursor: pointer;\n  text-align: left;\n  flex: none;\n  border-radius: 8px;\n}\n\n.dmd-mback svg {\n  color: var(--dsw-alias-label-tertiary);\n  transition: transform 0.12s ease;\n}\n\n.dmd-mback:hover svg {\n  color: var(--dsw-alias-label-primary);\n  transform: translateX(-1px);\n}\n\n/* search: a soft filled field with a magnifier, no blue ring */\n.dmd-msearch {\n  flex: none;\n  box-sizing: border-box;\n  width: auto;\n  margin: 2px 4px 6px;\n  height: 32px;\n  padding: 0 10px 0 30px;\n  border: 0;\n  border-radius: 8px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent) url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'%23888'%20stroke-width%3D'1.5'%20stroke-linecap%3D'round'%3E%3Ccircle%20cx%3D'7'%20cy%3D'7'%20r%3D'4.5'%2F%3E%3Cpath%20d%3D'm10.5%2010.5%203%203'%2F%3E%3C%2Fsvg%3E\") no-repeat 10px center/14px 14px;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  outline: none;\n  transition: background-color 0.12s ease, box-shadow 0.12s ease;\n}\n\n.dmd-msearch::placeholder {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-msearch:hover {\n  background-color: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n}\n\n.dmd-msearch:focus {\n  background-color: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);\n}\n\n.dmd-mscroll {\n  min-height: 0;\n  overflow: auto;\n  max-height: 340px;\n  margin: 0 -2px;\n  padding: 0 2px;\n  scrollbar-width: thin;\n  scrollbar-color: transparent transparent;\n  -webkit-mask: linear-gradient(#000 calc(100% - 14px), transparent);\n  mask: linear-gradient(#000 calc(100% - 14px), transparent);\n  padding-bottom: 10px;\n}\n\n.dmd-mscroll:hover {\n  scrollbar-color: var(--dsw-alias-border-l2) transparent;\n}\n\n.dmd-mgroup {\n  position: static;\n  padding: 10px 8px 3px;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  letter-spacing: 0.01em;\n  color: var(--dsw-alias-label-tertiary);\n  background: transparent;\n}\n\n.dmd-mgroup:first-child {\n  padding-top: 4px;\n}\n\n.dmd-mscroll .dmd-mrow {\n  min-height: 30px;\n  padding: 5px 8px;\n}\n\n.dmd-mbadge {\n  flex: none;\n  font-size: 11px;\n  line-height: 17px;\n  padding: 0 7px;\n  border-radius: 999px;\n  corner-shape: round;\n  border: 1px solid var(--dsw-alias-border-l2);\n  color: var(--dsw-alias-label-secondary);\n  font-weight: 400;\n}\n\n.dmd-mbadge.info {\n  color: var(--dsw-alias-state-business-primary);\n  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 35%, transparent);\n}\n\n.dmd-mbadge.success {\n  color: var(--dsw-alias-state-success-primary, #2f9e5b);\n  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #2f9e5b) 35%, transparent);\n}\n\n.dmd-mbadge.warning {\n  color: var(--dsw-alias-state-warning-primary, #C98A1E);\n  border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #C98A1E) 35%, transparent);\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmd-trigger {\n  padding-left: 8px;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmd-trigger .dmd-chev {\n  display: none;\n}\n\n[class*=_root]:has(> [data-composer-card]) .dmd-trigger {\n  padding-right: 8px;\n}\n\n/* ---- root pane: header, top models, inline effort switch, more ---- */\n.dmd-mhead {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 4px 8px 6px;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mhead .grp {\n  overflow: hidden;\n  font-weight: 400;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.dmd-mpop .dmd-mrow {\n  min-height: 30px;\n  padding: 5px 8px;\n  border-radius: 8px;\n}\n\n.dmd-mpop .dmd-mrow.on {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 7%, transparent);\n}\n\n.dmd-mpop .dmd-mrow.on .nm {\n  font-weight: 500;\n}\n\n.dmd-mpop .dmd-mrow.on:hover {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 10%, transparent);\n}\n\n.dmd-mpop .dmd-div {\n  margin: 6px 4px;\n  border-top-color: var(--dsw-alias-border-l1);\n}\n\n/* the chosen model: a bar at its left on top of the faint tint */\n.dmd-mpop .dmd-mrow.card {\n  position: relative;\n  padding-left: 12px;\n}\n\n.dmd-mpop .dmd-mrow.card.on::before {\n  content: \"\";\n  position: absolute;\n  top: 8px;\n  bottom: 8px;\n  left: 4px;\n  width: 3px;\n  border-radius: 2px;\n  background: var(--dsw-alias-state-business-primary, #4d6bfe);\n}\n\n/* effort: a caption line, then one wide capsule track with a dot per level and a knob on the current one */\n.dmd-effort {\n  --dmd-knob: 16px;\n  --dmd-pad: 2px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 4px 8px 6px;\n}\n\n.dmd-effort .head {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 0 4px;\n}\n\n.dmd-effort .cap {\n  font-size: 13px;\n  color: var(--dsw-alias-label-primary);\n  cursor: default;\n}\n\n.dmd-effort .cur {\n  overflow: hidden;\n  font-size: 12px;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-track {\n  position: relative;\n  height: calc(var(--dmd-knob) + var(--dmd-pad) * 2);\n  border-radius: 999px;\n  corner-shape: round;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);\n}\n\n/* a stop's centre, and so the knob's: from the first knob position to the last across the track */\n.dmd-track .stop,\n.dmd-track .knob {\n  position: absolute;\n  top: 0;\n  left: calc(var(--dmd-pad) + var(--dmd-knob) / 2 + var(--dmd-p, 0) * (100% - var(--dmd-pad) * 2 - var(--dmd-knob)));\n  transform: translateX(-50%);\n}\n\n/* each stop is a hit area as wide as the gap between two stops, so the whole track is clickable */\n.dmd-track .stop {\n  z-index: 1;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: max(var(--dmd-knob), (100% - var(--dmd-pad) * 2 - var(--dmd-knob)) / max(1, var(--dmd-n, 2) - 1));\n  height: 100%;\n  padding: 0;\n  border: 0;\n  background: none;\n  cursor: pointer;\n}\n\n.dmd-track .stop i {\n  display: block;\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 28%, transparent);\n  transition: transform 0.12s ease, background-color 0.12s ease;\n}\n\n.dmd-track .stop:hover:not(.on) i {\n  transform: scale(1.5);\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 45%, transparent);\n}\n\n.dmd-track .stop.on i {\n  opacity: 0;\n}\n\n/* the stretch up to the current level, filled in the accent, its dots shown light on it */\n.dmd-track .fill {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: calc(var(--dmd-pad) * 2 + var(--dmd-knob) + var(--dmd-at, 0) * (100% - var(--dmd-pad) * 2 - var(--dmd-knob)));\n  border-radius: 999px;\n  corner-shape: round;\n  background: var(--dsw-alias-state-business-primary, #4d6bfe);\n  opacity: 0.85;\n  pointer-events: none;\n  transition: width 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);\n}\n\n.dmd-track .stop.lit i {\n  background: rgba(255, 255, 255, 0.6);\n}\n\n.dmd-track .stop.lit:hover i {\n  background: rgba(255, 255, 255, 0.9);\n}\n\n.dmd-track .stop:disabled {\n  cursor: default;\n}\n\n.dmd-track .knob {\n  z-index: 2;\n  top: var(--dmd-pad);\n  width: var(--dmd-knob);\n  height: var(--dmd-knob);\n  border-radius: 50%;\n  corner-shape: round;\n  background: var(--dsw-alias-bg-base, #fff);\n  box-shadow: 0 0 0 0.5px var(--dsw-alias-border-l2), 0 1px 3px rgba(0, 0, 0, 0.14);\n  pointer-events: none;\n  transition: left 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dmd-track .knob,\n  .dmd-track .fill {\n    transition: none;\n  }\n}\n.dmd-mrow.nav.more .lbl {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmd-mrow.nav .val {\n  font-variant-numeric: tabular-nums;\n}\n\n/* ---- more models: same rows, a quiet header with the count, a slimmer search ---- */\n.dmd-mpop .dmd-mback {\n  gap: 4px;\n  padding: 4px 8px 6px 4px;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmd-mpop .dmd-mback:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-mback .cnt,\n.dmd-mgroup .cnt {\n  margin-left: auto;\n  font-weight: 400;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mpop .dmd-msearch {\n  height: 28px;\n  margin: 0 2px 4px;\n  padding-left: 28px;\n  border-radius: 7px;\n  background-position: 9px center;\n  background-size: 13px 13px;\n  font-size: 12.5px;\n}\n\n.dmd-mpop .dmd-mgroup {\n  display: flex;\n  align-items: baseline;\n  gap: 8px;\n  padding: 10px 8px 3px;\n  font-size: 11px;\n}\n\n.dmd-mpop .dmd-mgroup .cnt {\n  font-size: 11px;\n}\n\n/* ---- alignment and selection, settled: every line starts 10px into its row; the chosen model is its check\n   and a heavier name, nothing more ---- */\n.dmd-mpop .dmd-mhead {\n  padding: 4px 10px 4px;\n}\n\n.dmd-mpop .dmd-mrow,\n.dmd-mpop .dmd-mrow.card,\n.dmd-mpop .dmd-mrow.nav {\n  padding: 5px 10px;\n}\n\n.dmd-mpop .dmd-mrow.on,\n.dmd-mpop .dmd-mrow.on:hover {\n  background: transparent;\n}\n\n.dmd-mpop .dmd-mrow.on:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dmd-mpop .dmd-mrow.card.on::before {\n  content: none;\n}\n\n.dmd-mpop .dmd-effort {\n  gap: 8px;\n  padding: 4px 10px 6px;\n}\n\n.dmd-mpop .dmd-effort .head {\n  padding: 0;\n}\n\n.dmd-mpop .dmd-mrow.nav.more .lbl {\n  color: var(--dsw-alias-label-primary);\n}\n\n/* the filled stretch in the accent's softer tint, the knob ringed so it reads on both halves */\n.dmd-track .fill {\n  opacity: 1;\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 80%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dmd-track .knob {\n  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 35%, transparent), 0 1px 3px rgba(0, 0, 0, 0.16);\n}\n\n/* the knob is white in both themes, like a system switch */\n.dmd-track .knob {\n  background: #fff;\n}\n\n/* ---- effort back on one line: name, capsule, current level ---- */\n.dmd-mpop .dmd-effort {\n  --dmd-knob: 14px;\n  --dmd-pad: 2px;\n  flex-direction: row;\n  align-items: center;\n  gap: 10px;\n  min-height: 30px;\n  padding: 3px 10px;\n}\n\n.dmd-mpop .dmd-effort .cap {\n  flex: none;\n}\n\n.dmd-mpop .dmd-effort .dmd-track {\n  flex: 1;\n  min-width: 72px;\n}\n\n.dmd-mpop .dmd-effort .cur {\n  flex: none;\n  min-width: 30px;\n  max-width: 64px;\n  overflow: hidden;\n  font-size: 12px;\n  text-align: right;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* a hit area is never narrower than the knob, and never wider than the gap to the next stop */\n.dmd-mpop .dmd-track .stop {\n  width: max(18px, (100% - var(--dmd-pad) * 2 - var(--dmd-knob)) / max(1, var(--dmd-n, 2) - 1));\n}\n\n/* ---- footer line: effort capsule, then a short way to more models after a hairline ---- */\n.dmd-mfoot {\n  display: flex;\n  align-items: center;\n  min-height: 30px;\n}\n\n.dmd-mfoot .dmd-effort {\n  flex: 1;\n  min-width: 0;\n  padding: 3px 8px 3px 10px;\n}\n\n.dmd-mmore {\n  flex: none;\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  height: 26px;\n  margin-left: 4px;\n  padding: 0 6px 0 11px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 12.5px;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.dmd-mmore::before {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  top: 6px;\n  bottom: 6px;\n  border-left: 1px solid var(--dsw-alias-border-l1);\n}\n\n.dmd-mmore:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-mmore svg {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mmore:disabled {\n  cursor: default;\n  opacity: 0.6;\n}\n\n/* ---- more models, kept tidy at any length: one top line (back + search), dense rows, sticky group labels,\n   a bounded list ---- */\n.dmd-mtop {\n  flex: none;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  margin: 0 0 4px;\n}\n\n.dmd-mpop .dmd-mtop .dmd-mback {\n  flex: none;\n  justify-content: center;\n  width: 26px;\n  height: 28px;\n  padding: 0;\n  border-radius: 7px;\n}\n\n.dmd-mpop .dmd-mtop .dmd-mback:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dmd-mpop .dmd-mtop .dmd-msearch {\n  flex: 1;\n  min-width: 0;\n  margin: 0;\n}\n\n.dmd-mpop .dmd-mscroll {\n  max-height: min(300px, 50vh);\n  margin: 0 -6px;\n  padding: 0 6px 8px;\n}\n\n.dmd-mpop .dmd-mscroll .dmd-mrow {\n  min-height: 28px;\n  padding: 4px 10px;\n  font-size: 12.5px;\n}\n\n.dmd-mpop .dmd-mscroll .dmd-mrow .lbl {\n  gap: 6px;\n}\n\n/* provider labels scroll with their models: a nested blur cannot work inside the blurred menu, so a sticky\n   label would show the rows through it */\n.dmd-mpop .dmd-mgroup {\n  position: static;\n  display: block;\n  padding: 8px 10px 2px;\n  font-size: 11px;\n  background: transparent;\n}\n\n.dmd-mpop .dmd-mgroup:first-child {\n  padding-top: 2px;\n}\n\n.dmd-mpop .dmd-mbadge {\n  font-size: 10.5px;\n  line-height: 15px;\n  padding: 0 5px;\n}\n\n/* ---- footer in the list's own type: 13px like the model names, so the menu doesn't thin out at the bottom ---- */\n.dmd-mpop .dmd-mfoot .dmd-effort {\n  --dmd-knob: 16px;\n  --dmd-pad: 2px;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cap,\n.dmd-mpop .dmd-mfoot .dmd-effort .cur,\n.dmd-mpop .dmd-mfoot .dmd-mmore {\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cap {\n  color: var(--dsw-alias-label-primary);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cur,\n.dmd-mpop .dmd-mfoot .dmd-mmore {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-mmore:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n/* \"推理\" and \"更多\" set like the \"模型\" header line, so the footer reads as the same kind of label */\n.dmd-mpop .dmd-mfoot .dmd-effort .cap,\n.dmd-mpop .dmd-mfoot .dmd-mmore {\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  letter-spacing: normal;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cur {\n  font-size: 12px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-mmore:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n/* ---- header names the source, \"更多\" on its right switches to other sources; the level back at the line's end ---- */\n.dmd-mpop .dmd-mhead {\n  align-items: center;\n  min-height: 24px;\n  padding: 2px 4px 2px 10px;\n}\n\n.dmd-mpop .dmd-mhead .src {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.dmd-mpop .dmd-mhead .dmd-mmore {\n  height: 22px;\n  margin: 0;\n  padding: 0 2px 0 6px;\n  gap: 0;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dmd-mpop .dmd-mhead .dmd-mmore::before {\n  content: none;\n}\n\n.dmd-mpop .dmd-mhead .dmd-mmore:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n/* a source with many models scrolls inside the menu rather than stretching it */\n.dmd-mpop .dmd-mlist {\n  display: flex;\n  flex-direction: column;\n  max-height: min(240px, 40vh);\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cur {\n  display: inline-grid;\n  min-width: 0;\n  max-width: 72px;\n  text-align: right;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cur > span {\n  grid-area: 1/1;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  visibility: hidden;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-effort .cur > span.on {\n  visibility: visible;\n}\n\n/* ---- a slimmer capsule; the dots never pop: the knob covers the current one, and a dot turns light as the\n   fill reaches it rather than ahead of it ---- */\n.dmd-mpop .dmd-mfoot .dmd-effort {\n  --dmd-knob: 12px;\n  --dmd-pad: 2px;\n  min-height: 28px;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track .stop.on i {\n  opacity: 1;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track .stop i {\n  width: 3px;\n  height: 3px;\n  transition: transform 0.12s ease, background-color 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track .knob {\n  box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 40%, transparent), 0 1px 2px rgba(0, 0, 0, 0.16);\n}\n\n/* the capsule's stops are wide hit areas: a click leaves no box around one; keyboard focus rings the knob */\n.dmd-mpop .dmd-track .stop:focus {\n  outline: none;\n}\n\n.dmd-mpop .dmd-track:has(.stop:focus-visible) .knob {\n  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 55%, transparent), 0 1px 2px rgba(0, 0, 0, 0.16);\n}\n\n/* ---- motion: the knob swells under the pointer and dips when pressed; another level's dot grows as a\n   preview; everything eases back ---- */\n.dmd-mpop .dmd-mfoot .dmd-track .knob {\n  transition: left 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.16s cubic-bezier(0.3, 1.4, 0.5, 1), box-shadow 0.16s ease;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track:has(.stop.on:hover) .knob {\n  transform: translateX(-50%) scale(1.22);\n  box-shadow: 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 45%, transparent), 0 2px 6px rgba(0, 0, 0, 0.2);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track:has(.stop:active) .knob {\n  transform: translateX(-50%) scale(0.9);\n  transition-duration: 0.18s, 0.08s, 0.08s;\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track .stop:hover:not(.on) i {\n  transform: scale(2);\n}\n\n.dmd-mpop .dmd-mfoot .dmd-track .stop i {\n  transition: transform 0.16s cubic-bezier(0.3, 1.4, 0.5, 1), background-color 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dmd-mpop .dmd-mfoot .dmd-track .knob,\n  .dmd-mpop .dmd-mfoot .dmd-track .stop i {\n    transition: none;\n  }\n}\n/* ---- header: the source's name after a model glyph, in the popovers' shared header style ---- */\n.dmd-mpop .dmd-mhead {\n  justify-content: flex-start;\n  gap: 6px;\n}\n\n.dmd-mpop .dmd-mhead::before {\n  content: \"\";\n  flex: none;\n  width: 14px;\n  height: 14px;\n  background: var(--dsw-alias-label-tertiary);\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linejoin='round'%3E%3Cpath d='M8 1.9l5.3 3v6.2L8 14.1l-5.3-3V4.9z'/%3E%3Cpath d='M2.7 4.9L8 7.9l5.3-3M8 7.9v6.2'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linejoin='round'%3E%3Cpath d='M8 1.9l5.3 3v6.2L8 14.1l-5.3-3V4.9z'/%3E%3Cpath d='M2.7 4.9L8 7.9l5.3-3M8 7.9v6.2'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n}\n\n.dmd-mpop .dmd-mhead .src {\n  flex: 1 1 auto;\n  min-width: 0;\n  font-size: 12.5px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}"

// ===== src/styles/07-smooth-caret.scss
/* compiled from src/styles/07-smooth-caret.scss by build.mjs — edit the .scss, not this file */
const CSS_SMOOTH_CARET = "html[data-dsc-caret] [data-composer-input][contenteditable=true] {\n  caret-color: transparent !important;\n}\n\n.dsc-caret {\n  position: fixed;\n  left: 0;\n  top: 0;\n  z-index: 20;\n  width: 2px;\n  border-radius: 1px;\n  pointer-events: none;\n  background: var(--dsw-alias-label-primary);\n  opacity: 0;\n  will-change: transform, opacity;\n  transition: transform 0.09s cubic-bezier(0.2, 0.8, 0.2, 1), height 0.09s ease;\n}\n\n.dsc-caret.on {\n  opacity: 0.92;\n  animation: dsc-breathe 1.15s ease-in-out 0.5s infinite;\n}\n\n.dsc-caret.jump {\n  transition: none;\n}\n\n@keyframes dsc-breathe {\n  0%, 45% {\n    opacity: 0.92;\n  }\n  62%, 85% {\n    opacity: 0;\n  }\n  100% {\n    opacity: 0.92;\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dsc-caret {\n    transition: none;\n  }\n  .dsc-caret.on {\n    animation: none;\n  }\n}"

// ===== src/styles/08-to-bottom.scss
/* compiled from src/styles/08-to-bottom.scss by build.mjs — edit the .scss, not this file */
const CSS_TO_BOTTOM = "[class*=_toBottomSlot] {\n  position: fixed !important;\n  right: auto !important;\n  margin: 0 !important;\n  height: 32px !important;\n  min-height: 32px !important;\n  padding: 0 !important;\n  z-index: 8;\n  display: flex !important;\n  align-items: center;\n  justify-content: center !important;\n  pointer-events: none;\n  visibility: hidden;\n}\n\n[class*=_toBottomSlot] > button {\n  width: 32px !important;\n  height: 32px !important;\n  min-width: 32px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  corner-shape: round !important;\n  display: grid !important;\n  place-items: center;\n  position: relative;\n  cursor: pointer;\n  pointer-events: auto !important;\n  color: var(--dsw-alias-label-primary) !important;\n  /* 磨砂：只留一层薄玻璃，让后面那团粒子/极光的颜色透上来，再靠 blur + saturate 磨平细节 */\n  --dtb-glass:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base,#10151c)) 42%,transparent);\n  --dtb-edge:color-mix(in srgb,var(--dsw-alias-label-primary,#fff) 13%,transparent);\n  background: var(--dtb-glass) !important;\n  -webkit-backdrop-filter: blur(26px) saturate(1.9) brightness(1.06);\n  backdrop-filter: blur(26px) saturate(1.9) brightness(1.06);\n  box-shadow: inset 0 0.5px 0 color-mix(in srgb, #fff 17%, transparent), inset 0 0 0 0.5px var(--dtb-edge), 0 5px 16px rgba(0, 0, 0, 0.2), 0 1px 3px rgba(0, 0, 0, 0.12) !important;\n  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;\n}\n\n@media (hover: hover) {\n  [class*=_toBottomSlot] > button:hover {\n    color: var(--dsw-alias-label-primary) !important;\n    background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #10151c)) 58%, transparent) !important;\n    box-shadow: inset 0 0.5px 0 color-mix(in srgb, #fff 20%, transparent), inset 0 0 0 0.5px var(--dsw-alias-border-l3), 0 7px 20px rgba(0, 0, 0, 0.26), 0 1px 3px rgba(0, 0, 0, 0.14) !important;\n  }\n}\n[class*=_toBottomSlot] > button:active {\n  transform: scale(0.96);\n}\n\n/* 关掉透明效果的系统偏好：换成实心，别让字/点糊在背景上 */\n@media (prefers-reduced-transparency: reduce) {\n  [class*=_toBottomSlot] > button {\n    background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #10151c)) !important;\n    -webkit-backdrop-filter: none;\n    backdrop-filter: none;\n  }\n}\n[class*=_toBottomSlot] > button > svg {\n  display: none !important;\n}\n\n[class*=_toBottomSlot] > button::before {\n  content: \"\";\n  width: 15px;\n  height: 15px;\n  background: currentColor;\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'1.6'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M8%202.75v10.5M3.5%208.75%208%2013.25l4.5-4.5'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'1.6'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M8%202.75v10.5M3.5%208.75%208%2013.25l4.5-4.5'%2F%3E%3C%2Fsvg%3E\") center/15px 15px no-repeat;\n}\n\n/* streaming: three dots in the harness accent instead of the arrow */\nhtml:has([data-composer-seat] button:is([aria-label*=停止], [aria-label*=Stop i])) [class*=_toBottomSlot] > button {\n  color: var(--dsw-alias-state-business-primary, #4d6bfe) !important;\n}\n\nhtml:has([data-composer-seat] button:is([aria-label*=停止], [aria-label*=Stop i])) [class*=_toBottomSlot] > button::before {\n  width: 3.5px;\n  height: 3.5px;\n  border-radius: 50%;\n  corner-shape: round;\n  -webkit-mask: none;\n  mask: none;\n  background: currentColor;\n  box-shadow: -6.5px 0 0 currentColor, 6.5px 0 0 currentColor;\n  animation: dtb-pulse 1.15s ease-in-out infinite;\n}\n\n@keyframes dtb-pulse {\n  0%, 100% {\n    opacity: 0.4;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  html:has([data-composer-seat] button:is([aria-label*=停止], [aria-label*=Stop i])) [class*=_toBottomSlot] > button::before {\n    animation: none;\n    opacity: 0.9;\n  }\n}"

// ===== src/styles/09-stack-cards.scss
/* compiled from src/styles/09-stack-cards.scss by build.mjs — edit the .scss, not this file */
const CSS_STACK_CARDS = "/* the strip itself: same box as the plan card under the newest reply */\n[data-goal-bar] [class*=_bar] {\n  border-radius: 12px !important;\n  box-shadow: none !important;\n  border: 1px solid var(--dsw-alias-border-l2) !important;\n  background: var(--dsw-specific-input-major, #fff) !important;\n  padding: 4px 6px 4px 12px !important;\n  max-width: var(--dsh-composer-card-max-width, 672px) !important;\n}\n\n/* dsh paints the menu surface (fill + backdrop blur) on a ::before layer; the bar carries the fill\n   itself instead, because the strip floats over the scrolling conversation and a see-through fill\n   lets replies show through the label. */\n[data-goal-bar] [class*=_bar]::before {\n  display: none !important;\n}\n\n/* phase label and objective, as in the plan card header */\n[data-goal-bar] [class*=_label] {\n  font-size: 13px;\n  line-height: 22px;\n  font-weight: 500;\n}\n\n[data-goal-bar] [class*=_objective] {\n  font-size: 13px;\n  line-height: 22px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n[data-goal-bar] [class*=_error] {\n  font-size: 12px;\n  line-height: 22px;\n}\n\n[data-goal-bar] [class*=_goalGlyph] {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* keys: the queue tray's 26px square wash, not dsh's 28px circle */\n[data-goal-bar] [class*=_iconBtn] {\n  width: 26px;\n  height: 26px;\n  border-radius: 8px;\n  corner-shape: round;\n  color: var(--dsw-alias-label-tertiary);\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n@media (hover: hover) {\n  [data-goal-bar] [class*=_iconBtn]:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover);\n    color: var(--dsw-alias-label-primary);\n  }\n}\n[data-goal-bar] [class*=_iconBtn]:focus-visible {\n  outline: 2px solid var(--dsw-alias-border-l2);\n  outline-offset: 1px;\n}\n\n[data-goal-bar] [class*=_iconBtn]:disabled {\n  opacity: 0.4;\n}\n\n/* the inline edit strip keeps the same box, it just grows with the editor; its field wears the same\n   hairline frame as the queue tray's editor so the two editing surfaces read as one family */\n[data-goal-bar] [class*=_editBar] {\n  height: auto !important;\n  min-height: 36px;\n  gap: 2px;\n}\n\n[data-goal-bar] [class*=_editBar] input, [data-goal-bar] [class*=_editBar] textarea {\n  height: 30px !important;\n  padding: 0 8px !important;\n  border: 1px solid var(--dsw-alias-border-l2) !important;\n  border-radius: 8px !important;\n  background: transparent !important;\n  box-shadow: none !important;\n  outline: none !important;\n  font-family: inherit !important;\n  font-size: 13px !important;\n  line-height: 20px !important;\n  color: var(--dsw-alias-label-primary) !important;\n  transition: border-color 0.12s ease;\n}\n\n[data-goal-bar] [class*=_editBar] input:hover, [data-goal-bar] [class*=_editBar] textarea:hover {\n  border-color: var(--dsw-alias-border-l3) !important;\n}\n\n[data-goal-bar] [class*=_editBar] input:focus, [data-goal-bar] [class*=_editBar] textarea:focus,\n[data-goal-bar] [class*=_editBar] input:focus-visible, [data-goal-bar] [class*=_editBar] textarea:focus-visible {\n  border-color: var(--dsw-alias-border-l4) !important;\n  box-shadow: none !important;\n  outline: none !important;\n}\n\n[data-goal-bar] [class*=_editBar] button {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n  width: 26px;\n  height: 26px;\n  padding: 0;\n  border: 0;\n  border-radius: 8px;\n  background: none;\n  cursor: pointer;\n  color: var(--dsw-alias-label-tertiary);\n  transition: background-color 0.12s ease, color 0.12s ease;\n}\n\n[data-goal-bar] [class*=_editBar] button:hover:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n[data-goal-bar] [class*=_editBar] button svg {\n  width: 14px;\n  height: 14px;\n}"

// ===== src/styles/10-stat-cards.scss
/* compiled from src/styles/10-stat-cards.scss by build.mjs — edit the .scss, not this file */
const CSS_STAT_CARDS = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n/* The two stat dialogs under the composer (会话统计, Token 用量), redrawn as compact cards by\n   parts/10-stat-cards.ts. The pills that open them are not touched. */\n/* dsh's own rows must never show first: until the card is drawn (the part marks the panel the moment it\n   appears, before paint) the panel is invisible rather than showing the plain list for a frame */\n[role=dialog]:has(> dl[data-session-stats-details]):not([data-dsc]),\n[role=dialog]:has(> dl[data-session-stats-usage]):not([data-dsc]) {\n  visibility: hidden !important;\n}\n\n[role=dialog][data-dsc] {\n  width: 296px !important;\n  box-sizing: border-box;\n  padding: 14px 16px !important;\n  /* background, blur, radius and shadow stay dsh's own; opens like the other popovers on the bottom line */\n  animation: dsc-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom left;\n}\n@keyframes dsc-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  [role=dialog][data-dsc] {\n    animation: none;\n  }\n}\n\n[role=dialog][data-dsc] [class*=_title] {\n  align-items: center;\n}\n\n[role=dialog][data-dsc] [class*=_titleLabel] {\n  gap: 6px;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n[role=dialog][data-dsc] [class*=_titleLabel] svg {\n  width: 14px;\n  height: 14px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n[role=dialog][data-dsc] [class*=_titleValue] {\n  font-size: 11.5px;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* the usage total is the large number below, so it is not repeated up here */\n[role=dialog][data-dsc=usage] [class*=_titleValue] {\n  display: none;\n}\n\n[role=dialog][data-dsc] [class*=_titleRule],\n[role=dialog][data-dsc] > dl {\n  display: none !important;\n}\n\n.dsc-card {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  margin-top: 10px;\n}\n\n.dsc-rule {\n  margin: 0;\n  border: 0;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n\n.dsc-cap {\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-head {\n  display: flex;\n  align-items: flex-end;\n  justify-content: space-between;\n  gap: 16px;\n}\n\n.dsc-head-l {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.dsc-head-u {\n  align-items: center;\n}\n\n.dsc-bignum {\n  display: flex;\n  align-items: baseline;\n  gap: 5px;\n  min-width: 0;\n}\n\n.dsc-bignum small {\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-num {\n  font-size: 20px;\n  line-height: 1;\n  font-weight: 500;\n  letter-spacing: -0.025em;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-primary);\n}\n\n/* ---- the trend beside the latest speed ---- */\n.dsc-trend {\n  position: relative;\n  flex: none;\n  width: 112px;\n  height: 32px;\n}\n\n.dsc-trend-svg {\n  display: block;\n  width: 100%;\n  height: 100%;\n  overflow: visible;\n}\n\n.dsc-g0 {\n  stop-color: var(--dsw-alias-state-business-primary, #4d6bfe);\n  stop-opacity: 0.2;\n}\n\n.dsc-g1 {\n  stop-color: var(--dsw-alias-state-business-primary, #4d6bfe);\n  stop-opacity: 0;\n}\n\n.dsc-trend-line {\n  fill: none;\n  stroke: var(--dsw-alias-state-business-primary, #4d6bfe);\n  stroke-width: 1.5;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n  opacity: 0.8;\n}\n\n.dsc-trend-avg {\n  stroke: var(--dsw-alias-label-tertiary);\n  stroke-width: 1;\n  stroke-dasharray: 2 3;\n  opacity: 0.3;\n  vector-effect: non-scaling-stroke;\n}\n\n.dsc-trend-dot {\n  position: absolute;\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  corner-shape: round;\n  transform: translate(-50%, -50%);\n  background: var(--dsw-alias-state-business-primary, #4d6bfe);\n  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 16%, transparent);\n}\n\n/* its place while the numbers are on the way: same box, a faint baseline, so nothing shifts */\n.dsc-trend-empty {\n  background: linear-gradient(var(--dsw-alias-border-l1), var(--dsw-alias-border-l1)) 0 100%/100% 1px no-repeat;\n}\n\n/* ---- label-over-value grid ---- */\n.dsc-grid {\n  display: grid;\n  grid-template-columns: repeat(var(--dsc-cols, 3), minmax(0, 1fr));\n  gap: 12px;\n}\n\n.dsc-cell {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n}\n\n.dsc-cell-k {\n  overflow: hidden;\n  font-size: 11px;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-cell-v {\n  display: flex;\n  align-items: baseline;\n  gap: 3px;\n  white-space: nowrap;\n}\n\n.dsc-cell-v b {\n  font-size: 12.5px;\n  font-weight: 500;\n  letter-spacing: -0.01em;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dsc-cell-v small {\n  font-size: 10.5px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* the usage grid names the bar's parts, so each label carries its part's colour */\n.dsc-grid .dsc-cell[data-tone] .dsc-cell-k::before {\n  content: \"\";\n  display: inline-block;\n  width: 6px;\n  height: 6px;\n  margin-right: 5px;\n  vertical-align: 1px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: var(--dsc-tone);\n}\n\n/* ---- Token 用量 ---- */\n[data-tone=read] {\n  --dsc-tone: var(--dsw-alias-state-business-primary, #4d6bfe);\n}\n\n[data-tone=write] {\n  --dsc-tone: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 55%, var(--dsw-alias-bg-base, #fff));\n}\n\n[data-tone=unc] {\n  --dsc-tone: color-mix(in srgb, var(--dsw-alias-label-tertiary, #9aa0a6) 60%, var(--dsw-alias-bg-base, #fff));\n}\n\n[data-tone=out] {\n  --dsc-tone: var(--dsw-alias-label-secondary, #6b7280);\n}\n\n.dsc-hit {\n  flex: none;\n  padding: 2px 7px;\n  border-radius: 7px;\n  font-size: 11px;\n  font-weight: 500;\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsc-hit);\n  background: color-mix(in srgb, var(--dsc-hit) 10%, transparent);\n  --dsc-hit: var(--dsw-alias-state-success-primary, #2e9d6a);\n}\n\n.dsc-hit[data-level=mid] {\n  --dsc-hit: var(--dsw-alias-state-warn-primary, #d9822b);\n}\n\n.dsc-hit[data-level=low] {\n  --dsc-hit: var(--dsw-alias-state-error-primary, #cf222e);\n}\n\n.dsc-sbar,\n.dsc-duo-bar {\n  display: flex;\n  gap: 2px;\n  height: 4px;\n  border-radius: 2px;\n  overflow: hidden;\n}\n\n.dsc-sbar i,\n.dsc-duo-bar i {\n  display: block;\n  flex-basis: 0;\n  min-width: 2px;\n}\n\n.dsc-sbar i {\n  background: var(--dsc-tone);\n  opacity: 0.8;\n}\n\n/* two shares of one whole: the darker side, then the lighter one */\n.dsc-duo {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n}\n\n.dsc-duo-bar i {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 70%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dsc-duo-bar i.b {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 25%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dsc-duo-leg,\n.dsc-meta {\n  display: flex;\n  justify-content: space-between;\n  gap: 10px;\n  font-size: 11px;\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-duo-leg b,\n.dsc-meta b {\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n\n/* today / this month, and the way to the profile page */\n.dsc-pfoot {\n  display: flex;\n  align-items: flex-end;\n  justify-content: space-between;\n  gap: 10px;\n}\n\n.dsc-pcells {\n  display: flex;\n  gap: 20px;\n}\n\n.dsc-link {\n  padding: 0 0 1px;\n  border: 0;\n  background: none;\n  font: inherit;\n  font-size: 11.5px;\n  font-weight: 400;\n  color: var(--dsw-alias-state-business-primary, #4d6bfe);\n  cursor: pointer;\n  white-space: nowrap;\n}\n\n.dsc-link:hover {\n  text-decoration: underline;\n}\n\n/* ---- Token 用量: dsh's title line is redrawn by the card, the cache hit at its right end ---- */\n[role=dialog][data-dsc=usage] > [class*=_title] {\n  display: none !important;\n}\n\n[role=dialog][data-dsc=usage] .dsc-card {\n  margin-top: 0;\n}\n\n.dsc-title {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  min-height: 20px;\n}\n\n.dsc-title-l {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dsc-title-l svg {\n  width: 14px;\n  height: 14px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-title .dsc-hit {\n  display: inline-flex;\n  align-items: baseline;\n  gap: 4px;\n  font-weight: 400;\n}\n\n.dsc-title .dsc-hit b {\n  font-weight: 600;\n}\n\n.dsc-head-note {\n  padding-bottom: 2px;\n  font-size: 11px;\n  white-space: nowrap;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dsc-head-u {\n  align-items: baseline;\n}\n\n/* ---- the pills themselves: dsh's label swapped for the shortened text the part puts on the button ---- */\n[data-composer-stat] > button[data-dsc-short] > [class*=_label] {\n  display: none;\n}\n\n[data-composer-stat] > button[data-dsc-short]::after {\n  content: attr(data-dsc-short);\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n}\n\n/* ---- 查看详情: a quiet link that takes a soft pill on hover, like context-lens' \"查看上下文透视\" ---- */\n.dsc-link {\n  margin: 0 -6px -2px 0;\n  padding: 2px 6px;\n  border-radius: 6px;\n  transition: background-color 0.15s ease;\n}\n\n.dsc-link:hover {\n  text-decoration: none;\n  background: var(--dsw-alias-interactive-bg-hover);\n}"

// ===== src/styles/11-peak-hours.scss
/* compiled from src/styles/11-peak-hours.scss by build.mjs — edit the .scss, not this file */
const CSS_PEAK_HOURS = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n/* peak / off-peak before the model name: a soft tinted tag, red for peak and green for off-peak */\n.dmd-mtrigger > .dmd-pre:not([data-dpk]) {\n  display: none;\n}\n\n.dmd-mtrigger > .dmd-pre[data-dpk] {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  height: 18px;\n  margin-right: 2px;\n  padding: 0 6px;\n  border-radius: 5px;\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: 0.01em;\n  white-space: nowrap;\n  cursor: help;\n}\n\n.dmd-mtrigger > .dmd-pre[data-dpk=peak] {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 10%, transparent);\n  color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 80%, var(--dsw-alias-label-secondary));\n}\n\n.dmd-mtrigger > .dmd-pre[data-dpk=off] {\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #30a46c) 11%, transparent);\n  color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #30a46c) 82%, var(--dsw-alias-label-secondary));\n}\n\n/* hover: a small card built like the 会话统计 card beside it — same surface, width and padding, a title row\n   (icon + name, a quiet note on the right), a caption over a 20px number, a rule, a label-over-value grid */\n.dpk-tip {\n  --dpk-tone: var(--dsw-alias-state-error-primary, #e5484d);\n  position: fixed;\n  z-index: 1100;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 232px;\n  padding: 12px 14px 13px;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #fff));\n  backdrop-filter: var(--dsw-menu-backdrop-filter);\n  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter);\n  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);\n  box-shadow: var(--dsw-elevation-prominent, 0 8px 28px rgba(0, 0, 0, 0.18));\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  white-space: nowrap;\n  pointer-events: none;\n  animation: dpk-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom center;\n}\n@keyframes dpk-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dpk-tip {\n    animation: none;\n  }\n}\n\n.dpk-tip[data-kind=off] {\n  --dpk-tone: var(--dsw-alias-state-success-primary, #30a46c);\n}\n\n.dpk-title {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n}\n\n.dpk-title-l {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dpk-title-l svg {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dpk-title-r {\n  padding: 2px 7px;\n  border-radius: 7px;\n  font-size: 11px;\n  line-height: 16px;\n  background: color-mix(in srgb, var(--dpk-tone) 10%, transparent);\n  color: color-mix(in srgb, var(--dpk-tone) 85%, var(--dsw-alias-label-secondary));\n}\n\n.dpk-head {\n  display: flex;\n  align-items: flex-end;\n  justify-content: space-between;\n  gap: 16px;\n}\n\n.dpk-head-l {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.dpk-when {\n  padding-bottom: 1px;\n  font-size: 11.5px;\n  line-height: 16px;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dpk-cap,\n.dpk-k {\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dpk-big {\n  display: flex;\n  align-items: baseline;\n  gap: 4px;\n}\n\n.dpk-num,\n.dpk-days {\n  font-size: 20px;\n  line-height: 1;\n  font-weight: 500;\n  letter-spacing: -0.025em;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dpk-dayu {\n  margin-right: 4px;\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dpk-days:empty,\n.dpk-dayu:empty {\n  display: none;\n}\n\n/* optical left edge: the digits' side bearing is a little wider than the caption's, and a tabular \"1\" is\n   padded to a full digit's width; nudge the number so its ink lines up with \"距空闲还有\" */\n.dpk-big {\n  margin-left: -0.6px;\n}\n\n.dpk-big[data-lead1] {\n  margin-left: -2.4px;\n}\n\n.dpk-title-l {\n  font-size: 12.5px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}"

// ===== src/styles/12-usage-details.scss
/* compiled from src/styles/12-usage-details.scss by build.mjs — edit the .scss, not this file */
const CSS_USAGE_DETAILS = ".dud-layer {\n  position: fixed;\n  inset: 0;\n  z-index: 1200;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 24px;\n  background: rgba(0, 0, 0, 0.28);\n  animation: dud-fade 0.16s ease both;\n}\n\n.dud-dialog {\n  box-sizing: border-box;\n  width: min(560px, 100%);\n  max-height: calc(100vh - 48px);\n  overflow-y: auto;\n  padding: 16px 20px 14px;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-alias-bg-base, #fff);\n  box-shadow: var(--dsw-elevation-prominent, 0 12px 40px rgba(0, 0, 0, 0.2));\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 18px;\n  animation: dud-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n}\n\n@keyframes dud-fade {\n  from {\n    opacity: 0;\n  }\n}\n@keyframes dud-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.985);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dud-layer, .dud-dialog {\n    animation: none;\n  }\n}\n.dud-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  margin-bottom: 14px;\n}\n\n.dud-title {\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n}\n\n.dud-x {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  margin-right: -6px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n}\n\n.dud-x:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n/* ---- four totals ---- */\n.dud-stats {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  gap: 12px;\n  padding-bottom: 14px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dud-stat {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n}\n\n.dud-stat .k,\n.dud-chart-head .k,\n.dud-sec-head {\n  font-size: 11.5px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dud-stat .v {\n  font-size: 18px;\n  line-height: 24px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\n.dud-stat .v i {\n  margin-left: 3px;\n  font-style: normal;\n  font-size: 11px;\n  font-weight: 400;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* ---- the last 30 days ---- */\n.dud-chart {\n  padding: 14px 0;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dud-chart-head {\n  display: flex;\n  justify-content: space-between;\n  align-items: baseline;\n  margin-bottom: 8px;\n}\n\n.dud-chart-head .v {\n  font-size: 11.5px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n  font-variant-numeric: tabular-nums;\n}\n\n.dud-bars {\n  display: block;\n  width: 100%;\n  height: 96px;\n}\n\n.dud-bars .hit {\n  fill: transparent;\n}\n\n.dud-bars .bar {\n  fill: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 42%, var(--dsw-alias-bg-base, #fff));\n  transition: fill 0.12s ease;\n}\n\n.dud-bars .bar.none {\n  fill: var(--dsw-alias-border-l2);\n}\n\n.dud-bars .bar.today,\n.dud-bars g.on .bar {\n  fill: var(--dsw-alias-state-business-primary, #4d6bfe);\n}\n\n.dud-axis {\n  display: flex;\n  justify-content: space-between;\n  margin-top: 4px;\n  font-size: 11px;\n  line-height: 14px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n/* ---- this month: mix and models side by side ---- */\n.dud-cols {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 24px;\n  padding-top: 14px;\n}\n\n.dud-sec-head {\n  margin-bottom: 8px;\n}\n\n.dud-mixbar {\n  display: flex;\n  gap: 2px;\n  height: 6px;\n  margin-bottom: 8px;\n  border-radius: 999px;\n  corner-shape: round;\n  overflow: hidden;\n}\n\n.dud-mixbar i {\n  flex-basis: 0;\n  min-width: 2px;\n  background: var(--dsc-tone);\n}\n\n.dud-lg {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto 34px;\n  align-items: center;\n  gap: 8px;\n  height: 22px;\n}\n\n.dud-lg .k {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dud-lg .k::before {\n  content: \"\";\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: var(--dsc-tone);\n}\n\n.dud-lg .v,\n.dud-model .v {\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dud-lg .pct {\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dud-model {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) 56px auto;\n  align-items: center;\n  gap: 8px;\n  height: 22px;\n}\n\n.dud-model .nm {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.dud-model .track {\n  height: 4px;\n  border-radius: 999px;\n  corner-shape: round;\n  background: var(--dsw-alias-border-l2);\n  overflow: hidden;\n}\n\n.dud-model .track i {\n  display: block;\n  height: 100%;\n  border-radius: 999px;\n  corner-shape: round;\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 70%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dud-empty {\n  padding: 28px 0;\n  text-align: center;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dud-foot {\n  display: flex;\n  justify-content: flex-end;\n  margin-top: 12px;\n}\n\n.dud-link {\n  margin-right: -6px;\n  padding: 2px 6px;\n  border: 0;\n  border-radius: 6px;\n  background: none;\n  font: inherit;\n  font-size: 12px;\n  color: var(--dsw-alias-state-business-primary, #4d6bfe);\n  cursor: pointer;\n  transition: background-color 0.15s ease;\n}\n\n.dud-link:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n/* the same tones as the Token 用量 card, defined here too so the dialog stands on its own */\n.dud-dialog [data-tone=read] {\n  --dsc-tone: var(--dsw-alias-state-business-primary, #4d6bfe);\n}\n\n.dud-dialog [data-tone=write] {\n  --dsc-tone: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 55%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dud-dialog [data-tone=unc] {\n  --dsc-tone: color-mix(in srgb, var(--dsw-alias-label-tertiary, #9aa0a6) 60%, var(--dsw-alias-bg-base, #fff));\n}\n\n.dud-dialog [data-tone=out] {\n  --dsc-tone: var(--dsw-alias-label-secondary, #6b7280);\n}"

// ===== src/styles/13-context-panel.scss
/* compiled from src/styles/13-context-panel.scss by build.mjs — edit the .scss, not this file */
const CSS_CONTEXT_PANEL = "/* open: rise 6px and grow from 96% toward the trigger's corner, settling quickly */\n/* header glyphs: 16-unit line icons at 14px, drawn in the header's tertiary tone */\n/* the header's words, the same in every popover */\n/* The composer's context panel (dsh's ContextMeter) opens leftward: its right edge on the chip's right\n   edge, growing toward the left. Only the horizontal placement changes; dsh's vertical choices\n   (above, else below, else as tall as the window) stay as they are. */\n[role=dialog][class*=_panel][style*=\"position-anchor: --dsh-context\"] {\n  left: 12px;\n  right: max(12px, anchor(right));\n  justify-self: end;\n  position-try-fallbacks: --dsh-context-opposite, --dcx-tall, --dsh-context-viewport;\n  animation: dcx-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;\n  transform-origin: bottom right;\n}\n@keyframes dcx-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  [role=dialog][class*=_panel][style*=\"position-anchor: --dsh-context\"] {\n    animation: none;\n  }\n}\n\n@position-try --dcx-tall {\n  position-area: none;\n  top: max(12px, var(--dsh-frame-overlay-top, 12px));\n  bottom: 12px;\n  left: 12px;\n  right: max(12px, anchor(right));\n  margin: 0;\n  align-self: safe start;\n  justify-self: end;\n}\n/* header: a context glyph first, like the other popovers along the bottom line */\n[role=dialog][class*=_panel][style*=\"position-anchor: --dsh-context\"] > [class*=_header]::before {\n  content: \"\";\n  flex: none;\n  width: 14px;\n  height: 14px;\n  background: var(--dsw-alias-label-tertiary);\n  -webkit-mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linejoin='round'%3E%3Ccircle cx='8' cy='8' r='5.6'/%3E%3Cpath d='M8 2.4V8h5.6'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n  mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.3' stroke-linejoin='round'%3E%3Ccircle cx='8' cy='8' r='5.6'/%3E%3Cpath d='M8 2.4V8h5.6'/%3E%3C/svg%3E\") center/14px 14px no-repeat;\n}"

// ===== src/styles/14-context-ring.scss
/* compiled from src/styles/14-context-ring.scss by build.mjs — edit the .scss, not this file */
const CSS_CONTEXT_RING = "/* ---- the ring ---------------------------------------------------------------------------------- */\n.dcl-btn {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 22px;\n  padding: 1px 8px;\n  border: none;\n  border-radius: var(--dsw-radius-sm, 6px);\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  line-height: 1;\n  cursor: pointer;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n.dcl-btn:hover, .dcl-btn[aria-expanded=true] {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-secondary);\n}\n\n/* the ring stands in for dsh's own context meter (not a slot), only while it is mounted */\n[data-composer-dock]:has(.dcl-btn) > :not([data-slot]) {\n  display: none;\n}\n\n/* ---- the card ---------------------------------------------------------------------------------- */\n.dcl-pop {\n  position: fixed;\n  z-index: 1000;\n  box-sizing: border-box;\n  width: 340px;\n  max-width: calc(100vw - 24px);\n  max-height: min(600px, 100vh - 96px);\n  overflow: auto;\n  border: 0;\n  border-radius: var(--dsw-radius-lg, 16px);\n  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));\n  backdrop-filter: var(--dsw-menu-backdrop-filter);\n  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter);\n  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);\n  box-shadow: var(--dsw-elevation-prominent, 0 8px 28px rgba(0, 0, 0, 0.18));\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  padding: 16px;\n  text-align: left;\n  animation: dcl-pop-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n  transform-origin: bottom right;\n}\n\n@keyframes dcl-pop-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.98);\n  }\n  to {\n    opacity: 1;\n    transform: none;\n  }\n}\n.dcl-head {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 16px;\n  padding-bottom: 8px;\n  margin-bottom: 10px;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.dcl-title {\n  display: inline-flex;\n  align-items: baseline;\n  gap: 6px;\n  font-weight: 500;\n  font-size: 12px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.dcl-title-en {\n  font-weight: 400;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dcl-link {\n  border: none;\n  background: transparent;\n  color: var(--dsw-alias-state-business-primary);\n  cursor: pointer;\n  font-size: 11.5px;\n  padding: 4px 6px;\n  border-radius: 6px;\n}\n.dcl-link:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.dcl-open {\n  white-space: nowrap;\n  margin: -2px -6px -2px 0;\n  transition: background-color 0.15s ease;\n}\n\n.dcl-usage {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 0 4px;\n}\n\n.dcl-big {\n  font-size: 16px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n  font-variant-numeric: tabular-nums;\n}\n\n.dcl-sub {\n  color: var(--dsw-alias-label-secondary);\n  white-space: pre;\n}\n\n.dcl-chip {\n  margin-left: auto;\n  align-self: center;\n  font-size: 11.5px;\n  padding: 2px 8px;\n  border-radius: 999px;\n  corner-shape: round;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-2);\n  border: 1px solid var(--dsw-alias-border-l1);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n.dcl-chip.warn {\n  color: var(--dsw-alias-state-warn-primary);\n  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent);\n}\n\n/* the stacked bar: categories, free space, then the hatched compaction buffer on the right */\n.dcl-bar {\n  display: flex;\n  height: 14px;\n  border-radius: 5px;\n  overflow: hidden;\n  background: var(--dsw-alias-border-l1);\n  margin: 8px 0 6px;\n  animation: dcl-reveal 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) 0.12s both;\n}\n.dcl-bar > span {\n  height: 100%;\n  min-width: 0;\n  cursor: pointer;\n  transition: width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease, filter 0.2s ease;\n}\n.dcl-bar > span:hover {\n  filter: brightness(1.08) saturate(1.1);\n}\n.dcl-bar > span + span {\n  box-shadow: inset 1px 0 0 var(--dsw-alias-bg-layer-1);\n}\n.dcl-bar > span[data-k]:not(.free) {\n  min-width: 3px;\n}\n.dcl-bar[data-active] > span:not(.on) {\n  opacity: 0.22;\n}\n.dcl-bar > span.free.on {\n  background: var(--dsw-alias-border-l2);\n}\n\n@keyframes dcl-reveal {\n  from {\n    clip-path: inset(0 100% 0 0);\n  }\n  to {\n    clip-path: inset(0 0 0 0);\n  }\n}\n.dcl-hatch {\n  background: repeating-linear-gradient(135deg, var(--dsw-alias-border-l3) 0 3px, transparent 3px 6px);\n}\n\n.dcl-caption {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  cursor: default;\n}\n\n/* ---- the rows ---------------------------------------------------------------------------------- */\n.dcl-rows {\n  margin-top: 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n}\n.dcl-rows > * {\n  animation: dcl-fade 0.3s ease both;\n  animation-delay: calc(0.12s + var(--i, 0) * 35ms);\n}\n\n@keyframes dcl-fade {\n  from {\n    opacity: 0;\n  }\n  to {\n    opacity: 1;\n  }\n}\n.dcl-sep {\n  height: 1px;\n  background: var(--dsw-alias-border-l1);\n  margin: 4px 0;\n}\n\n.dcl-row {\n  display: grid;\n  grid-template-columns: 10px minmax(0, 1fr) 58px 46px;\n  column-gap: 10px;\n  align-items: center;\n  padding: 3px 6px;\n  margin: 0 -6px;\n  border-radius: 6px;\n  font-variant-numeric: tabular-nums;\n  cursor: default;\n  transition: background-color 0.15s ease, opacity 0.2s ease;\n}\n.dcl-row.on {\n  background: color-mix(in srgb, var(--cat) 14%, transparent);\n}\n.dcl-row.tog {\n  cursor: pointer;\n}\n.dcl-row .lead {\n  display: inline-flex;\n  align-items: center;\n  margin-left: 2px;\n  color: var(--dsw-alias-label-tertiary);\n  transition: color 0.15s ease;\n}\n.dcl-row.tog:hover .lead {\n  color: var(--dsw-alias-label-primary);\n}\n\n.dcl-rows[data-active] .dcl-row:not(.on) {\n  opacity: 0.45;\n}\n\n.dcl-name {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  overflow: hidden;\n}\n\n.dcl-num {\n  text-align: right;\n}\n\n.dcl-muted {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dcl-err {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.dcl-spin {\n  opacity: 0.6;\n}\n\n.dcl-dot {\n  display: inline-block;\n  width: 9px;\n  height: 9px;\n  border-radius: 3px;\n}\n.dcl-dot.free {\n  border: 1px solid var(--dsw-alias-border-l3);\n}\n.dcl-dot.hollow {\n  background: transparent;\n  border: 1.5px solid;\n  box-sizing: border-box;\n}\n\n.dcl-catname {\n  display: flex;\n  align-items: baseline;\n  gap: 6px;\n  min-width: 0;\n  overflow: hidden;\n}\n.dcl-catname .zh {\n  white-space: nowrap;\n  color: var(--dsw-alias-label-primary);\n}\n.dcl-catname .en {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-size: 11px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.dcl-chev {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 12px;\n  height: 12px;\n  flex: none;\n  color: var(--dsw-alias-label-tertiary);\n  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), color 0.15s;\n}\n.dcl-chev svg {\n  display: block;\n}\n.dcl-chev.open {\n  transform: rotate(90deg);\n  color: var(--dsw-alias-label-primary);\n}\n\n/* a group's categories (or the memory group's files), indented under a guide line */\n.dcl-kids {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  margin-left: 4px;\n  padding-left: 16px;\n  border-left: 1px solid var(--dsw-alias-border-l1);\n  animation: dcl-drop 0.2s ease both !important;\n}\n.dcl-kids > .dcl-row {\n  margin-left: -6px;\n  grid-template-columns: minmax(0, 1fr) 58px 46px;\n  column-gap: 10px;\n}\n\n@keyframes dcl-drop {\n  from {\n    opacity: 0;\n    transform: translateY(-6px);\n  }\n  to {\n    opacity: 1;\n    transform: none;\n  }\n}\n.dcl-row.sub {\n  font-size: 12px;\n  color: var(--dsw-alias-label-secondary);\n}\n.dcl-row.sub .dcl-name {\n  gap: 8px;\n  padding-left: 2px;\n}\n.dcl-row.sub .dcl-dot {\n  width: 7px;\n  height: 7px;\n  flex: none;\n}\n\n.dcl-file {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);\n  font-size: 11.5px;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dcl-pop,\n  .dcl-pop * {\n    animation: none !important;\n    transition: none !important;\n  }\n}"

// ===== src/parts/00-dom-hub.js
"use strict";
/*!
 * dom-hub — one shared, frame-coalesced MutationObserver for the composer's DOM-scanning parts.
 *
 * Before, three parts each watched document.body with their own observer (markdown highlights, the
 * context-meter panel, the to-bottom anchor), so a single streamed transcript token woke three
 * full-document passes. Here one observer collects mutations and dispatches them once per animation
 * frame to every subscriber. Subscribers stay cheap by testing the records for relevance
 * (kit.dom.touches / kit.dom.mounts) instead of re-scanning the page: pure text streaming in the
 * transcript no longer wakes the markdown repaint, the meter check or the anchor at all.
 */
part({
    id: 'dom-hub',
    factory(require, kit) {
        /** frame subscribers; each one gets the coalesced MutationRecords. */
        const subs = new Set();
        let mo = null;
        let raf = 0;
        let pending = [];
        // childList + characterData cover everything the composer cares about (input typing, slot /
        // seat / dialog mounts). No attributes: the parts that need them keep their own scoped observers.
        const CONFIG = { childList: true, subtree: true, characterData: true };
        function flush() {
            raf = 0;
            const recs = pending;
            pending = [];
            for (const s of [...subs]) {
                try {
                    s.fn(recs);
                }
                catch (e) {
                    console.error('[dsh-composer-display/dom-hub]', e);
                }
            }
        }
        function schedule() { if (!raf)
            raf = requestAnimationFrame(flush); }
        function ensure() {
            if (mo)
                return;
            mo = new MutationObserver((recs) => { pending.push(...recs); schedule(); });
            mo.observe(document.body, CONFIG);
        }
        const el = (n) => (n.nodeType === 1 ? n : n.parentElement);
        /** Did any record touch an element matching sel — as target, or added / removed? O(records). */
        function touches(records, sel) {
            for (const r of records) {
                const t = el(r.target);
                if (t && (t.matches(sel) || t.closest(sel)))
                    return true;
                if (r.type === 'childList') {
                    for (const n of r.addedNodes)
                        if (n.nodeType === 1 && (n.matches(sel) || n.querySelector(sel)))
                            return true;
                    for (const n of r.removedNodes)
                        if (n.nodeType === 1 && (n.matches(sel) || n.querySelector(sel)))
                            return true;
                }
            }
            return false;
        }
        /** Did any record add / remove an element matching sel (a mount / unmount, not a text edit inside)? */
        function mounts(records, sel) {
            for (const r of records) {
                if (r.type !== 'childList')
                    continue;
                for (const n of r.addedNodes)
                    if (n.nodeType === 1 && (n.matches(sel) || n.querySelector(sel)))
                        return true;
                for (const n of r.removedNodes)
                    if (n.nodeType === 1 && (n.matches(sel) || n.querySelector(sel)))
                        return true;
            }
            return false;
        }
        kit.dom = {
            /** fn(records) runs once per frame while mutations occur; returns an unsubscribe. */
            subscribe(fn) {
                const s = { fn };
                subs.add(s);
                ensure();
                return () => {
                    subs.delete(s);
                    if (!subs.size) {
                        if (mo) {
                            mo.disconnect();
                            mo = null;
                        }
                        if (raf) {
                            cancelAnimationFrame(raf);
                            raf = 0;
                        }
                        pending = [];
                    }
                };
            },
            touches,
            mounts,
            /** ask for a dispatch next frame even without a mutation (manual toggles) */
            poke() { schedule(); },
        };
        return { inject: [], apply() { } };
    },
});

// ===== src/parts/01-composer-buttons.js
"use strict";
/*!
 * dsh-composer-buttons — browser half.
 *
 * Claude-style composer buttons, CSS only:
 * - Add (+) and Send: one ghost button, written once as the + key and mirrored by the send key
 *   (28px box, 8px corner, no fill, a soft square wash on hover), the two sitting either side of the
 *   card's centre; Send draws a bare return (corner-down-left) glyph and turns into a small stop
 *   square while a reply runs.
 *
 * - Markdown: the input renders formatting in place as you type (code, **bold**, _italic_, ~~strike~~,
 *   links, headings, list / quote markers, ``` fences). Markers are painted transparent and the text
 *   carries the style, without touching dsh's editor DOM — it stays raw Markdown and live-editable.
 *
 * Colours can be overridden with --dcb-send-bg / --dcb-send-bg-hover / --dcb-send-fg, set on any
 * ancestor of the composer. They must NOT be pre-declared on :root as aliases of dsh tokens: dsh themes
 * its tokens on <body>, so a :root alias resolves against nothing and the property becomes invalid.
 */
part({
    id: 'dsh-composer-buttons',
    factory(require, kit) {
        /* ---- Markdown in the composer -------------------------------------------------------------
         * The input is dsh's own contenteditable (its model owns the DOM), so nothing is rewritten:
         * the CSS Custom Highlight API paints ranges over the existing text. What you send is still
         * the raw Markdown. Highlights can only set colour / background / decoration / text-shadow,
         * so bold is a faux-bold shadow and italics are tinted. The rules are scoped to the input (its
         * spans inherit): a bare ::highlight() costs a highlight-style pass over every element on the page. */
        /* Rendered-in-place Markdown: markers are painted transparent (the glyph box stays, so the caret
           and every column keep their exact positions) while the text itself carries the formatting —
           the input reads as rendered Markdown yet stays dsh's raw, live-editable editor. */
        const sheet = kit.sheet('composer-buttons', CSS_COMPOSER_BUTTONS);
        const mdSheet = kit.sheet('composer-markdown', CSS_COMPOSER_MARKDOWN);
        function startMarkdown() {
            if (!(window.CSS && CSS.highlights))
                return () => { };
            mdSheet.ensure();
            let timer = 0;
            const paint = () => {
                timer = 0;
                const all = Object.fromEntries(MARK_KINDS.map((k) => [k, []]));
                for (const input of document.querySelectorAll(SEL.input)) {
                    try {
                        const r = mdRanges(input);
                        for (const k of MARK_KINDS)
                            all[k].push(...r[k]);
                    }
                    catch (e) {
                        console.error('[dsh-composer-buttons:md]', e);
                    }
                }
                for (const k of MARK_KINDS)
                    CSS.highlights.set('dcbmd-' + k, new Highlight(...all[k]));
            };
            const schedule = () => { if (!timer)
                timer = setTimeout(paint, 16); };
            // one shared body observer (dom-hub); only repaint when a record actually touches an input,
            // so streamed transcript tokens never trigger a highlight pass
            const offHub = kit.dom.subscribe((recs) => { if (kit.dom.touches(recs, '[data-composer-input]'))
                schedule(); });
            document.addEventListener('input', schedule, true);
            schedule();
            return () => {
                offHub();
                document.removeEventListener('input', schedule, true);
                if (timer)
                    clearTimeout(timer);
                for (const k of MARK_KINDS)
                    CSS.highlights.delete('dcbmd-' + k);
                mdSheet.remove();
            };
        }
        return {
            inject: [],
            apply(ctx) {
                ctx.effect(() => { sheet.ensure(); return sheet.remove; }, 'composer-buttons: styles');
                ctx.effect(() => startMarkdown(), 'composer-buttons: markdown highlighting in the input');
            },
        };
    },
});

// ===== src/parts/02-composer-oneline.js
"use strict";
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
        const { React, h } = kit;
        const { useEffect, useRef } = React;
        // ------------------------------------------------------------------ styles
        const { ensure: ensureStyle, remove: removeStyle } = kit.sheet('composer-oneline', CSS_COMPOSER_ONELINE);
        /**
         * dsh's own context meter (shown when dsh-claude-context is off) opens its panel from the ring's left edge.
         * The ring now sits at the right end of the meta line, so the panel ran off to the right: while it is open,
         * its right edge is lined up with the ring's instead (dsh keeps the fixed top; the left is re-applied
         * if dsh re-places the panel).
         */
        function alignMeterPanel(root) {
            let panel = null;
            let pmo = null;
            const trigger = () => root.querySelector(':scope>[data-composer-dock]>:not([data-slot]) button[aria-haspopup="dialog"]');
            const place = () => {
                const t = trigger();
                if (!panel || !panel.isConnected || !t)
                    return;
                const tr = t.getBoundingClientRect();
                const left = Math.max(8, Math.round(tr.right - panel.offsetWidth));
                if (panel.style.left !== `${left}px`)
                    panel.style.left = `${left}px`;
                panel.setAttribute('data-dco-placed', '');
            };
            const release = () => { if (pmo) {
                pmo.disconnect();
                pmo = null;
            } if (hubOff) {
                hubOff();
                hubOff = null;
            } panel = null; };
            let hubOff = null;
            const check = () => {
                const t = trigger();
                if (!t || t.getAttribute('aria-expanded') !== 'true') {
                    release();
                    return;
                }
                // while open, catch the panel the moment it mounts (it is portaled to body) through the shared
                // hub, gated to dialog mounts so streamed transcript tokens never run this check
                if (!hubOff)
                    hubOff = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, '[role="dialog"]'))
                        check(); });
                // the newest anchored dialog (dsh's anchored popovers carry --dsh-anchored-max-width inline)
                const found = [...document.querySelectorAll('[role="dialog"]')].reverse()
                    .find((d) => d.style.getPropertyValue('--dsh-anchored-max-width'));
                if (!found || found === panel) {
                    place();
                    return;
                }
                if (pmo)
                    pmo.disconnect();
                panel = found;
                pmo = new MutationObserver(place);
                pmo.observe(panel, { attributes: true, attributeFilter: ['style'] });
                place();
            };
            // MutationObserver callbacks run before the next paint, so the panel is first drawn already in place
            const mo = new MutationObserver(check);
            mo.observe(root, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });
            window.addEventListener('resize', place);
            return () => { mo.disconnect(); release(); window.removeEventListener('resize', place); };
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
        function trackExtras(root) {
            let last = 0;
            let frame = 0;
            const measure = () => {
                frame = 0;
                const act = root.querySelector(':scope > [data-composer-card] > [class*="_row"] > [class*="_trailing"] > [class*="_activity"]');
                const expanded = !!act && /(^|\s)[\w-]*_activityExpanded/.test(act.className);
                let w = 0;
                if (act && !expanded) {
                    w = Math.round(act.getBoundingClientRect().width);
                    last = w;
                }
                else if (act)
                    w = last;
                const px = `${w}px`;
                if (root.style.getPropertyValue('--dco-xw') !== px)
                    root.style.setProperty('--dco-xw', px);
                if (root.hasAttribute('data-dco-extras') !== w > 0)
                    root.toggleAttribute('data-dco-extras', w > 0);
                if (root.hasAttribute('data-dco-capturing') !== expanded)
                    root.toggleAttribute('data-dco-capturing', expanded);
            };
            const schedule = () => { if (!frame)
                frame = requestAnimationFrame(measure); };
            // typing mutates the editor's own subtree on every key: those records say nothing about the keys
            const mo = new MutationObserver((recs) => {
                for (const r of recs) {
                    const t = r.target;
                    if (t.nodeType === 1 && t.closest('[data-composer-input]'))
                        continue;
                    schedule();
                    return;
                }
            });
            mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
            const ro = new ResizeObserver(schedule);
            ro.observe(root);
            measure();
            return () => {
                mo.disconnect();
                ro.disconnect();
                if (frame)
                    cancelAnimationFrame(frame);
                root.style.removeProperty('--dco-xw');
                root.removeAttribute('data-dco-extras');
                root.removeAttribute('data-dco-capturing');
            };
        }
        /**
         * Every composer on the page gets the extras tracking, not only the ones our dock probe reaches: the
         * new-session (hero) composer renders no `conversation.composer.dock` entries, so a probe-only hook
         * left its send key and microphone stacked in the same corner. Roots are found as they mount (the
         * shared hub, gated to card mounts) and released once they leave the page.
         */
        function watchExtras() {
            const ROOT = '[class*="_root"]:has(> [data-composer-card])';
            const live = new Map();
            const scan = () => {
                for (const [root, stop] of live)
                    if (!root.isConnected) {
                        stop();
                        live.delete(root);
                    }
                for (const root of document.querySelectorAll(ROOT))
                    if (!live.has(root))
                        live.set(root, trackExtras(root));
            };
            const off = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, '[data-composer-card]'))
                scan(); });
            scan();
            return () => { off(); for (const stop of live.values())
                stop(); live.clear(); };
        }
        /**
         * An invisible dock entry: it gives the plugin a foothold inside each composer so a
         * ResizeObserver can flag narrow bars (data-dco-narrow). A JS observer rather than
         * container-type: a CSS container would become the containing block of every
         * position:fixed popover inside the bar.
         */
        function NarrowProbe() {
            const ref = useRef(null);
            useEffect(() => {
                const root = ref.current?.closest('[data-composer-dock]')?.parentElement;
                if (!root || typeof ResizeObserver !== 'function')
                    return undefined;
                const ro = new ResizeObserver(() => { root.toggleAttribute('data-dco-narrow', root.clientWidth <= 600); });
                ro.observe(root);
                const stopMeter = alignMeterPanel(root);
                return () => { ro.disconnect(); stopMeter(); root.removeAttribute('data-dco-narrow'); };
            }, []);
            return h('span', { ref, hidden: true, 'data-dco-probe': '' });
        }
        return {
            inject: ['slots'],
            apply(ctx) {
                ensureStyle();
                ctx.effect(() => () => removeStyle(), 'composer-oneline: styles');
                ctx.effect(() => watchExtras(), 'composer-oneline: keys right of send');
                ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
                    name: 'conversation.composer.dock',
                    id: 'composer-oneline-probe',
                    order: 999,
                }, NarrowProbe));
            },
        };
    },
});

// ===== src/parts/03-composer-hints.js
"use strict";
/*!
 * dsh-composer-display-hints — browser half.
 *
 * Claude-style input hints that always describe the keys that actually work:
 *   - idle: a short placeholder;
 *   - running, nothing queued: Enter / ⌘Enter delivery, resolved against the LIVE busy-Enter
 *     preference read from the `ui-conversation` config form — the very store dsh's own submission
 *     policy adopts from, so the hint names the keys that actually fire even with an empty draft and
 *     even for anyone who switched Enter to "steer" (the settings selector / send label are only a
 *     fallback for the brief window before the form serves);
 *   - running, empty draft, messages queued: the empty-draft accelerated chord that steers the
 *     whole queue, with the live count. dsh's own wording for this state names the chord but not
 *     the count and ignores that plain Enter does nothing here.
 * Display only: dsh's plan / unavailable / workspace placeholders are left alone.
 */
part({
    id: 'dsh-composer-hints',
    factory(require, kit) {
        const { React, h } = kit;
        const { useEffect, useRef } = React;
        const NS = 'composer-hints';
        const zh = {
            'ph.idle': '发消息，/ 调用指令，@ 引用文件或对话',
            'ph.queue': '{enter} 排队发送，{mod}{enter} 立即插话',
            'ph.steer': '{enter} 立即插话，{mod}{enter} 排队稍后发送',
            'ph.steerAll': '{mod}{enter} 立即发送全部 {n} 条排队',
        };
        const en = {
            'ph.idle': 'Message, / for commands, @ for files or sessions',
            'ph.queue': '{enter} to queue, {mod}{enter} to steer now',
            'ph.steer': '{enter} to steer now, {mod}{enter} to queue for later',
            'ph.steerAll': '{mod}{enter} sends all {n} queued now',
        };
        const fmt = (s, p) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p && p[k] !== undefined ? String(p[k]) : `{${k}}`));
        const { ensure: ensureStyle, remove: removeStyle } = kit.sheet('composer-hints', CSS_COMPOSER_HINTS);
        let liveBusy = null; // busy-Enter from the ui-conversation config form dsh itself adopts from
        let rpcBusy = null; // Host setting seed, fallback until the form serves
        let poke = null;
        function Hints(props) {
            const { ctx, t } = props;
            const ref = useRef(null);
            useEffect(() => {
                const root = ref.current?.closest(SEL.dock)?.parentElement;
                const card = root?.querySelector(`:scope>${SEL.card}`);
                // the tray (input.dock) and the composer (composer.dock) are siblings under composerStack;
                // observing that common ancestor lets the hint see the live queue count.
                const stack = root?.closest(SEL.stack) || root?.parentElement;
                if (!card || !stack || typeof MutationObserver !== 'function')
                    return undefined;
                const conv = ctx.locale.bind('conversation');
                const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
                const mod = mac ? '⌘' : 'Ctrl+';
                let cached = null;
                const sync = () => {
                    const input = card.querySelector(SEL.input);
                    const ph = input?.getAttribute('data-placeholder');
                    const ours = ph === conv('placeholder.default') || ph === conv('placeholder.steerQueue');
                    if (!input || !ours) {
                        if (root.hasAttribute('data-dch-ph')) {
                            root.removeAttribute('data-dch-ph');
                            root.style.removeProperty('--dch-ph');
                        }
                        return;
                    }
                    const running = !!card.querySelector('[class*="_primary"][aria-label*="停止"], [class*="_primary"][aria-label*="Stop" i], [class*="_primary"] svg rect');
                    const draftEmpty = !(input.textContent || '').trim();
                    const tray = stack.querySelector('[data-dqt]');
                    let n = tray ? parseInt(tray.getAttribute('data-dqt-count') || '0', 10) || 0 : 0;
                    if (!tray) {
                        const dock = stack.querySelector('[data-queue-dock]');
                        if (dock)
                            n = dock.querySelectorAll('li').length;
                    }
                    // live busy-Enter: the ui-conversation config form is authoritative (dsh adopts from it and
                    // it reads even with an empty draft); the settings selector / send label only cover the
                    // brief window before the form serves.
                    let be = liveBusy;
                    if (be == null) {
                        const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'steer') && [...s.options].some((o) => o.value === 'queue'));
                        if (sel && (sel.value === 'queue' || sel.value === 'steer'))
                            be = cached = sel.value;
                        else if (running && !draftEmpty) {
                            const label = [...card.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')).find((l) => l === conv('input.send.steer') || l === conv('input.send.queue'));
                            if (label === conv('input.send.steer'))
                                be = cached = 'steer';
                            else if (label === conv('input.send.queue'))
                                be = cached = 'queue';
                        }
                        if (be == null)
                            be = cached ?? rpcBusy ?? 'queue';
                    }
                    const text = !running ? t('ph.idle')
                        : draftEmpty && n > 0 ? fmt(t('ph.steerAll'), { enter: '↵', mod, n })
                            : fmt(t(be === 'steer' ? 'ph.steer' : 'ph.queue'), { enter: '↵', mod });
                    const v = JSON.stringify(text);
                    if (root.style.getPropertyValue('--dch-ph') !== v)
                        root.style.setProperty('--dch-ph', v);
                    // the observer watches the stack that contains root: writing an unchanged attribute
                    // would re-trigger it forever, so only write on an actual change
                    const state = !running ? 'idle' : n > 0 ? 'queue' : 'running';
                    if (root.getAttribute('data-dch-ph') !== state)
                        root.setAttribute('data-dch-ph', state);
                };
                poke = sync;
                sync();
                const mo = new MutationObserver(sync);
                mo.observe(stack, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-placeholder', 'aria-label', 'data-dqt-count'] });
                const offLocale = ctx.locale.subscribe(sync);
                return () => { mo.disconnect(); try {
                    offLocale();
                }
                catch { } ; if (poke === sync)
                    poke = null; root.removeAttribute('data-dch-ph'); root.style.removeProperty('--dch-ph'); };
            }, [ctx, t]);
            return h('span', { ref, hidden: true, 'data-dch-probe': '' });
        }
        return {
            inject: ['slots', 'locale'],
            apply(ctx) {
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'composer-hints: dictionaries');
                const t = ctx.locale.bind(NS);
                ensureStyle();
                ctx.effect(() => () => removeStyle(), 'composer-hints: styles');
                ctx.effect(() => {
                    try {
                        const svc = ctx.remote?.settingsController || ctx.remote?.settings;
                        const p = svc?.describe?.();
                        p?.then?.((d) => {
                            const ns = (d?.namespaces || []).find((x) => x.ns === 'ui-conversation');
                            const v = ns?.value?.busyEnter;
                            if (v === 'queue' || v === 'steer') {
                                rpcBusy = v;
                                poke?.();
                            }
                        }, () => { });
                    }
                    catch { }
                    return () => { rpcBusy = null; };
                }, 'composer-hints: busy-Enter seed');
                ctx.inject(['configForms'], (scope) => {
                    ctx.effect(() => {
                        const form = scope.configForms.get('ui-conversation');
                        if (!form?.subscribe)
                            return undefined;
                        const read = () => {
                            const v = form.getSnapshot?.()?.value?.busyEnter;
                            if (v === 'queue' || v === 'steer') {
                                liveBusy = v;
                                poke?.();
                            }
                        };
                        read();
                        const off = form.subscribe(read);
                        return () => { try {
                            off?.();
                        }
                        catch { } ; liveBusy = null; };
                    }, 'composer-hints: busy-Enter form');
                });
                function Slot(props) { return h(Hints, { ...props, ctx, t }); }
                ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
                    name: 'conversation.composer.dock',
                    id: 'composer-hints-probe',
                    order: 998,
                }, Slot));
            },
        };
    },
});

// ===== src/parts/04-queue-tray.js
"use strict";
/*!
 * dsh-queue-tray — browser half.
 *
 * Claude-style queued-message tray above the input, owned end to end: dsh's own dock is hidden and
 * this entry renders the same inbox projection with dsh's own queue operations (steer / edit /
 * remove), so nothing about delivery changes — only the presentation and the affordances:
 *   - every row is visible by default (dsh collapses >1 behind a count header); the header still
 *     collapses on demand and carries a "send all now" action, the gesture the empty-draft
 *     Cmd/Ctrl+Enter chord performs, made visible;
 *   - send-now leads each row and is the only accent control; edit and delete stay quiet until
 *     hovered, delete warms to danger;
 *   - editing reuses dsh's InlineEditor (Enter saves, Esc cancels) and hands focus back to the
 *     composer afterwards, so a corrected message can be sent without reaching for the mouse;
 *   - rows still in flight show a spinner and locked actions until the Host queue row arrives.
 */
part({
    id: 'dsh-queue-tray',
    factory(require, kit) {
        const { React, h } = kit;
        const { useState, useEffect, useMemo, useCallback, useSyncExternalStore } = React;
        let UI = null;
        try {
            UI = require('@deepseek-ai/dsh-client-ui-primitives');
        }
        catch {
            UI = null;
        }
        const NS = 'queue-tray';
        const zh = {
            'q.count': '{n} 条消息排队中',
            'q.steer': '立即发送',
            'q.steerAll': '全部立即发送',
            'q.steer.off': '仅运行中可立即发送',
            'q.edit': '编辑排队消息',
            'q.edit.off': '包含非文本内容，暂不支持编辑',
            'q.remove': '删除排队消息',
            'q.save': '保存',
            'q.cancel': '取消编辑',
            'q.sending': '发送中…',
            'q.failed': '操作失败：这条消息可能已经开始发送。',
            'q.expand': '展开排队消息',
            'q.collapse': '收起排队消息',
        };
        const en = {
            'q.count': '{n} messages queued',
            'q.steer': 'Send now',
            'q.steerAll': 'Send all now',
            'q.steer.off': 'Send-now is available only while the agent runs',
            'q.edit': 'Edit queued message',
            'q.edit.off': 'Contains non-text content; editing is not supported yet',
            'q.remove': 'Remove queued message',
            'q.save': 'Save',
            'q.cancel': 'Cancel editing',
            'q.sending': 'Sending…',
            'q.failed': 'Failed: this message may have already started sending.',
            'q.expand': 'Expand queued messages',
            'q.collapse': 'Collapse queued messages',
        };
        const fmt = (s, p) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p && p[k] !== undefined ? String(p[k]) : `{${k}}`));
        const sheet = kit.sheet('queue-tray', CSS_QUEUE_TRAY);
        const textOf = (content) => {
            const texts = (content || []).filter((b) => b.type === 'text').map((b) => b.text);
            return texts.length ? texts.join('') : null;
        };
        /* dsh wraps each attachment in the block: { type: 'image' | 'file', attachment }. Handing the block
           itself to loadImage() loses attachmentId, so the resolve rejects and the thumb spins forever. */
        const attachmentsOf = (content) => {
            const out = [];
            for (const block of content || []) {
                if ((block.type === 'image' || block.type === 'file') && block.attachment !== undefined) {
                    out.push({ type: block.type, attachment: block.attachment });
                }
            }
            return out;
        };
        function Tip({ label, disabled, children }) {
            if (!UI?.Tooltip || disabled)
                return children;
            return h(UI.Tooltip, { portal: true, label, side: 'bottom', delayMs: 400 }, children);
        }
        const Icon = (name, size) => (UI?.[name] ? h(UI[name], { size }) : null);
        function Action({ kind, label, title, disabled, onClick, icon }) {
            return h(Tip, { label, disabled: !!title }, h('button', {
                type: 'button', className: 'dqt-btn', 'data-kind': kind,
                'aria-label': label, title: title || undefined, disabled: !!disabled, onClick,
            }, Icon(icon, 14)));
        }
        function QueueTray(props) {
            const { ctx, t, useSession, useProjection, updateQueue, notify, loadImage, renderFactorySlot } = props;
            useSyncExternalStore(useCallback((fn) => ctx.locale.subscribe(fn), [ctx]), () => ctx.locale.getSnapshot());
            const inbox = useProjection('inbox');
            const pendingSubmissions = useSession((s) => s.pendingSubmissions);
            const running = useSession((s) => s.running);
            const mutable = useSession((s) => s.subagent === null || s.subagent.address.mode === 'continuable');
            const queue = useMemo(() => {
                const rows = inbox?.['next-turn'] ?? [];
                const inChat = new Set(pendingSubmissions.filter((i) => i.placement === 'transcript').map((i) => i.requestId));
                return inChat.size === 0 ? rows : rows.filter(({ source }) => source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId));
            }, [inbox, pendingSubmissions]);
            const pending = useMemo(() => {
                const admitted = new Set(queue.flatMap(({ source }) => (source.kind === 'user' && 'rpcId' in source ? [source.rpcId] : [])));
                return pendingSubmissions.filter((s) => s.placement === 'queued' && !admitted.has(s.requestId));
            }, [pendingSubmissions, queue]);
            const rowCount = queue.length + pending.length;
            const [editing, setEditing] = useState(null);
            const [busy, setBusy] = useState(null);
            const [open, setOpen] = useState(true);
            const [allBusy, setAllBusy] = useState(false);
            useEffect(() => {
                if (rowCount === 0) {
                    setEditing(null);
                    setOpen(true);
                }
                if (editing && !queue.some((r) => r.id === editing.id))
                    setEditing(null);
            }, [rowCount, queue, editing]);
            const focusComposer = useCallback(() => {
                const stack = document.querySelector('.dqt')?.closest(SEL.stack);
                const input = stack?.querySelector(SEL.input) || document.querySelector(SEL.input);
                input?.focus({ preventScroll: true });
            }, []);
            const apply = useCallback(async (id, action) => {
                setBusy(id);
                try {
                    await updateQueue(id, action);
                    return true;
                }
                catch (e) {
                    const code = e?.code || e?.error?.code;
                    if (code === 'session/steer-unavailable' || code === 'session/queue-item-not-found')
                        return false;
                    notify('error', t('q.failed'));
                    return false;
                }
                finally {
                    setBusy((b) => (b === id ? null : b));
                }
            }, [updateQueue, notify, t]);
            const steerAll = useCallback(async () => {
                setAllBusy(true);
                try {
                    for (const row of queue) {
                        const ok = await apply(row.id, { kind: 'steer' });
                        if (!ok)
                            break;
                    }
                }
                finally {
                    setAllBusy(false);
                }
            }, [queue, apply]);
            if (rowCount === 0)
                return null;
            const interact = mutable && (editing !== null || busy !== null || allBusy);
            const listVisible = rowCount === 1 || open || interact;
            const count = fmt(t('q.count'), { n: rowCount });
            const saveEdit = async () => {
                if (!editing || editing.text.trim() === '')
                    return;
                if (await apply(editing.id, { kind: 'edit', content: [{ type: 'text', text: editing.text }] })) {
                    setEditing(null);
                    focusComposer();
                }
            };
            const cancelEdit = () => { setEditing(null); focusComposer(); };
            const rowActions = (row, text) => editing?.id === row.id
                ? h('div', { className: 'dqt-actions' }, h(Action, { kind: 'save', label: t('q.save'), disabled: busy !== null || editing.text.trim() === '', onClick: saveEdit, icon: 'IconCheckOutlineRegular' }), h(Action, { kind: 'cancel', label: t('q.cancel'), disabled: busy !== null, onClick: cancelEdit, icon: 'IconCloseOutlineRegular' }))
                : h('div', { className: 'dqt-actions' }, h(Action, { kind: 'steer', label: t('q.steer'), title: running ? undefined : t('q.steer.off'), disabled: busy !== null || allBusy || !running || !mutable, onClick: () => apply(row.id, { kind: 'steer' }), icon: 'IconSendOutlineRegular' }), h(Action, { kind: 'edit', label: t('q.edit'), title: text === null ? t('q.edit.off') : undefined, disabled: busy !== null || allBusy || text === null || !mutable, onClick: () => setEditing({ id: row.id, text }), icon: 'IconEditOutlineRegular' }), h(Action, { kind: 'remove', label: t('q.remove'), disabled: busy !== null || allBusy || !mutable, onClick: () => apply(row.id, { kind: 'remove' }), icon: 'IconTrashOutlineRegular' }));
            const thumbs = (content) => {
                const atts = attachmentsOf(content);
                if (!atts.length)
                    return null;
                return h('span', { className: 'dqt-thumbs' }, atts.map((a, i) => a.type === 'image'
                    ? h(QueueImage, { key: i, attachment: a.attachment, loadImage })
                    : h('span', { className: 'dqt-file', key: i, title: a.attachment.name }, Icon('IconDocumentOutlineRegular', 12), a.attachment.name)));
            };
            /* pending submissions carry a ready-made preview url, no resolve needed */
            const pendingThumbs = (atts) => {
                const list = (atts || []).filter((a) => a !== undefined && a.value !== undefined);
                if (!list.length)
                    return null;
                return h('span', { className: 'dqt-thumbs' }, list.map((a, i) => a.type === 'image'
                    ? h('img', { key: i, src: a.value.previewUrl, alt: '' })
                    : h('span', { className: 'dqt-file', key: i, title: a.value.name }, Icon('IconDocumentOutlineRegular', 12), a.value.name)));
            };
            return h('div', { className: 'dqt', 'data-dqt': '', 'data-dqt-count': rowCount, 'data-open': listVisible ? '1' : '0' }, rowCount > 1 && h('div', { className: 'dqt-head' }, h('button', {
                type: 'button', className: 'dqt-toggle', 'aria-expanded': listVisible, disabled: interact,
                'aria-label': listVisible ? t('q.collapse') : t('q.expand'), onClick: () => setOpen((v) => !v),
            }, Icon('IconQueueOutlineRegular', 14), h('span', null, count), h('span', { className: 'dqt-chev' }, Icon('IconChevronDownOutlineRegular', 14))), mutable && h(Tip, { label: running ? t('q.steerAll') : t('q.steer.off'), disabled: false }, h('button', { type: 'button', className: 'dqt-all', disabled: !running || allBusy || busy !== null, onClick: steerAll }, Icon('IconSendOutlineRegular', 13), t('q.steerAll')))), h('ul', { className: 'dqt-list', hidden: !listVisible }, listVisible && queue.map((row, i) => {
                const text = textOf(row.content);
                return h('li', { className: 'dqt-row', key: row.id, 'data-busy': busy === row.id ? '1' : '0' }, rowCount > 1 && h('span', { className: 'dqt-idx', 'aria-hidden': true }, i + 1), editing?.id === row.id
                    ? h('div', { className: 'dqt-edit' }, UI?.InlineEditor
                        ? h(UI.InlineEditor, { value: editing.text, label: t('q.edit'), onChange: (text2) => setEditing({ id: row.id, text: text2 }), onSave: saveEdit, onCancel: cancelEdit })
                        : h('textarea', { value: editing.text, rows: 2, autoFocus: true, onChange: (e) => setEditing({ id: row.id, text: e.target.value }) }))
                    : h(React.Fragment, null, thumbs(row.content), h('span', { className: 'dqt-preview' }, renderFactorySlot
                        ? renderFactorySlot('conversation.user.text', { text: text ?? '', facts: { collapseWhitespace: true, trimWhitespace: true }, interactive: false, ellipsis: true })
                        : (text ?? ''))), rowActions(row, text));
            }), listVisible && pending.map((s) => h('li', { className: 'dqt-row', key: s.requestId, 'data-busy': '1' }, pendingThumbs(s.attachments), h('span', { className: 'dqt-preview' }, s.text), h('span', { className: 'dqt-status', role: 'status' }, h('span', { className: 'dqt-spin' }), t('q.sending')), h('div', { className: 'dqt-actions' }, h(Action, { kind: 'steer', label: t('q.steer'), title: t('q.sending'), disabled: true, icon: 'IconSendOutlineRegular' }), h(Action, { kind: 'edit', label: t('q.edit'), title: t('q.sending'), disabled: true, icon: 'IconEditOutlineRegular' }), h(Action, { kind: 'remove', label: t('q.remove'), title: t('q.sending'), disabled: true, icon: 'IconTrashOutlineRegular' }))))));
        }
        function QueueImage({ attachment, loadImage }) {
            const [url, setUrl] = useState(null);
            useEffect(() => {
                let alive = true;
                loadImage(attachment).then((u) => { if (alive)
                    setUrl(u); }, () => { });
                return () => { alive = false; };
            }, [attachment, loadImage]);
            return url ? h('img', { src: url, alt: '' }) : h('span', { className: 'dqt-spin', 'aria-hidden': true });
        }
        return {
            inject: ['slots', 'locale'],
            apply(ctx) {
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'queue-tray: dictionaries');
                const t = ctx.locale.bind(NS);
                ctx.effect(() => { sheet.ensure(); return sheet.remove; }, 'queue-tray: styles');
                function Slot(props) { return h(QueueTray, { ...props, ctx, t }); }
                ctx.inject(['conversation', 'sessions', 'uiConversation'], (scope) => {
                    ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
                        name: 'conversation.input.dock',
                        id: 'claude-queue-tray',
                        order: 19,
                        locale: NS,
                        inject: (sessionId) => {
                            const actx = scope.sessions.scope(sessionId);
                            const conversation = actx?.get('conversation');
                            if (!conversation)
                                return {};
                            return {
                                updateQueue: (itemId, action) => conversation.updateQueue(itemId, action),
                                notify: (level, text) => conversation.input.for(actx).notify(level, text),
                                loadImage: (attachment) => scope.uiConversation.imageUrl(sessionId, attachment),
                            };
                        },
                    }, Slot));
                });
            },
        };
    },
});

// ===== src/parts/05-mode-menu.js
"use strict";
/*!
 * dsh-mode-menu — browser half.
 *
 * A Claude-Code-style "Mode" menu in the composer: the session's permission
 * presets and Plan mode in one list, each with a description, a number key
 * and a check mark; Shift+Tab in the composer cycles the everyday modes.
 *
 * It only drives the host's own commands (`/permission <preset>`, `/plan`,
 * `/plan off`) and reads the `permissions` / `plan` projections. While mounted
 * it hides dsh's built-in access-mode control and plan chip; disable the
 * plugin and both come back. Composer layout, hints, the model menu and the
 * transcript view live in their own plugins now.
 */
part({
    id: 'dsh-mode-menu',
    factory(require, kit) {
        const { React, h, portal } = kit;
        const { useState, useEffect, useRef, useCallback, useLayoutEffect, useSyncExternalStore } = React;
        const NS = 'mode-menu';
        const PLAN = 'plan';
        const RISKY = new Set(['danger-full-access', 'auto']);
        const zh = {
            'title': '模式',
            'cycle': 'Shift+Tab 切换',
            'cycleShort': '⇧Tab',
            'trigger': '模式：{name}（点击切换，Shift+Tab 循环）',
            'p.read-only': '仅可查看',
            'p.read-only.d': '只读取和分析，不修改任何文件',
            'p.workspace-write': '工作区内修改',
            'p.workspace-write.d': '可以修改工作区里的文件；越界操作会先问你',
            'p.danger-full-access': '完全权限',
            'p.danger-full-access.d': '不受沙箱限制，可修改任意文件、运行任意命令',
            'p.auto': '自动审查',
            'p.auto.d': '安全操作自动放行，危险或模糊的操作交给你确认',
            'p.custom': '自定义',
            'p.custom.d': '当前的沙箱和审批组合不对应任何预设',
            'plan': '计划模式',
            'plan.d': '先调研并写出计划，你批准后再动手',
            'plan.on': '计划',
            'exp': 'EXP',
            'confirm': '确认开启「{name}」？',
            'confirm.full': '智能体将能修改任意文件、运行任意命令，不再受工作区限制。',
            'confirm.auto': '实验功能：由审查器决定大部分操作是否放行。',
            'confirm.ok': '开启',
            'confirm.cancel': '取消',
            'failed': '切换失败：{msg}',
            'busy': '正在切换…',
        };
        const en = {
            'title': 'Mode',
            'cycle': 'Shift+Tab to cycle',
            'cycleShort': '⇧Tab',
            'trigger': 'Mode: {name} (click to change, Shift+Tab to cycle)',
            'p.read-only': 'Read only',
            'p.read-only.d': 'Reads and analyses; never changes files',
            'p.workspace-write': 'Workspace write',
            'p.workspace-write.d': 'Edits files in the workspace; asks before going outside it',
            'p.danger-full-access': 'Full access',
            'p.danger-full-access.d': 'No sandbox: any file, any command',
            'p.auto': 'Auto review',
            'p.auto.d': 'Safe actions run on their own; risky or unclear ones ask you',
            'p.custom': 'Custom',
            'p.custom.d': 'The current sandbox and approval mix matches no preset',
            'plan': 'Plan mode',
            'plan.d': 'Research and write a plan first; act after you approve it',
            'plan.on': 'Plan',
            'exp': 'EXP',
            'confirm': 'Turn on "{name}"?',
            'confirm.full': 'The agent can change any file and run any command, outside the workspace too.',
            'confirm.auto': 'Experimental: a reviewer decides whether most actions may run.',
            'confirm.ok': 'Turn on',
            'confirm.cancel': 'Cancel',
            'failed': 'Could not switch: {msg}',
            'busy': 'Switching…',
        };
        const fmt = (s, p) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p && p[k] !== undefined ? String(p[k]) : `{${k}}`));
        const FALLBACK = ['read-only', 'workspace-write', 'danger-full-access'];
        // ------------------------------------------------------------------ glyphs
        const GLYPH = {
            'read-only': 'M8 2.2 13.4 4.2v3.4c0 3.3-2.3 5.3-5.4 6.3C4.9 12.9 2.6 10.9 2.6 7.6V4.2zM5.4 7.9h5.2M8 5.3v.01',
            'workspace-write': 'M8 2.2 13.4 4.2v3.4c0 3.3-2.3 5.3-5.4 6.3C4.9 12.9 2.6 10.9 2.6 7.6V4.2zM5.6 8.1l1.7 1.7 3.1-3.3',
            'danger-full-access': 'M8 2.2 13.4 4.2v3.4c0 3.3-2.3 5.3-5.4 6.3C4.9 12.9 2.6 10.9 2.6 7.6V4.2zM8 5.2v3.4M8 10.6v.01',
            'auto': 'M8 2.2 13.4 4.2v3.4c0 3.3-2.3 5.3-5.4 6.3C4.9 12.9 2.6 10.9 2.6 7.6V4.2zM5.6 9.6 8 5.4l2.4 4.2z',
            [PLAN]: 'M2.6 3h10.8v10H2.6zM5.2 6h5.6M5.2 8h5.6M5.2 10h3.4',
            custom: 'M8 2.2 13.4 4.2v3.4c0 3.3-2.3 5.3-5.4 6.3C4.9 12.9 2.6 10.9 2.6 7.6V4.2z',
        };
        function Glyph({ id, size = 15 }) {
            return h('svg', { viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': true, className: 'dmm-glyph' }, h('path', { d: GLYPH[id] || GLYPH.custom, fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round' }));
        }
        // ------------------------------------------------------------------ styles
        const { ensure: ensureStyle, remove: removeStyle } = kit.sheet('mode-menu', CSS_MODE_MENU);
        // ------------------------------------------------------------------ catalog
        /** Process-wide permission catalog (the presets the host offers), refreshed on change. */
        function createCatalog(ctx) {
            let value = null;
            const subs = new Set();
            const emit = () => { for (const fn of subs)
                fn(); };
            let seq = 0;
            const load = () => {
                const mine = ++seq;
                let p;
                try {
                    p = ctx.remote?.permissionPresets?.catalog?.();
                }
                catch {
                    p = undefined;
                }
                if (!p || typeof p.then !== 'function')
                    return;
                p.then((r) => {
                    if (mine !== seq)
                        return;
                    if (r && r.ok && r.value && Array.isArray(r.value.options)) {
                        value = r.value;
                        emit();
                    }
                }, () => { });
            };
            load();
            let off = null;
            try {
                off = ctx.remote?.$on?.('permission-presets/catalog-changed', load);
            }
            catch { }
            return {
                subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
                get: () => value,
                dispose: () => { try {
                    typeof off === 'function' && off();
                }
                catch { } },
            };
        }
        function safeProjection(props, name) {
            try {
                return typeof props.useProjection === 'function' ? props.useProjection(name) : undefined;
            }
            catch {
                return undefined;
            }
        }
        // ------------------------------------------------------------------ the menu
        function ModeMenu(props) {
            const { ctx, t, catalog } = props;
            useSyncExternalStore(useCallback((fn) => ctx.locale.subscribe(fn), [ctx]), () => ctx.locale.getSnapshot());
            const cat = useSyncExternalStore(catalog.subscribe, catalog.get);
            const perm = safeProjection(props, 'permissions');
            const plan = safeProjection(props, 'plan');
            const sessionId = typeof props.sessionId === 'string' ? props.sessionId : '';
            const [open, setOpen] = useState(false);
            const [pos, setPos] = useState(null);
            const [confirm, setConfirm] = useState(null);
            const [busy, setBusy] = useState(false);
            const [error, setError] = useState(null);
            const [kbd, setKbd] = useState(-1);
            /** A choice on its way: the check / switch moves at once and stays until the projection agrees. */
            const [optPerm, setOptPerm] = useState(null);
            const [optPlan, setOptPlan] = useState(null);
            const btnRef = useRef(null);
            const popRef = useRef(null);
            useLayoutEffect(ensureStyle, []);
            const planOn = !!plan && (plan.pending ? !plan.active : !!plan.active);
            const current = perm?.currentValue;
            useEffect(() => { if (optPerm !== null && current === optPerm)
                setOptPerm(null); }, [current, optPerm]);
            useEffect(() => { if (optPlan !== null && planOn === optPlan)
                setOptPlan(null); }, [planOn, optPlan]);
            // never left behind if the projection settles somewhere else
            useEffect(() => {
                if (optPerm === null && optPlan === null)
                    return undefined;
                const id = setTimeout(() => { setOptPerm(null); setOptPlan(null); }, 3000);
                return () => clearTimeout(id);
            }, [optPerm, optPlan]);
            const shownPerm = optPerm ?? current;
            const shownPlan = optPlan ?? planOn;
            const presets = (cat?.options?.length ? cat.options.map((o) => ({ id: o.value, name: o.name, hostDesc: o.description })) : FALLBACK.map((id) => ({ id })));
            const label = (p) => {
                const k = `p.${p.id}`;
                const v = t(k);
                return v === k ? (p.name || p.id.replace(/(^|-)(\w)/g, (_, s, c) => `${s ? ' ' : ''}${c.toUpperCase()}`)) : v;
            };
            const desc = (p) => {
                const k = `p.${p.id}.d`;
                const v = t(k);
                return v === k ? (p.hostDesc || '') : v;
            };
            const currentPreset = presets.find((p) => p.id === current) || (current ? { id: current } : null);
            const items = [...presets.map((p) => ({ kind: 'perm', ...p })), { kind: 'plan', id: PLAN }];
            const run = useCallback(async (line) => {
                const res = await ctx.remote.commands.execute(sessionId, line, []);
                if (!res || !res.ok)
                    throw new Error(res?.error ? `${res.error.message} (${res.error.code})` : 'unknown error');
                if (res.value === undefined)
                    throw new Error(`unknown command: ${line}`);
            }, [ctx, sessionId]);
            const act = useCallback(async (fn) => {
                setBusy(true);
                setError(null);
                try {
                    await fn();
                    return true;
                }
                catch (e) {
                    setError(String(e?.message || e));
                    return false;
                }
                finally {
                    setBusy(false);
                }
            }, []);
            const choose = (item, confirmed = false) => {
                if (busy)
                    return;
                if (item.kind === 'plan') {
                    setOptPlan(!planOn);
                    act(() => run(planOn ? '/plan off' : '/plan')).then((ok) => { if (!ok)
                        setOptPlan(null); });
                    return;
                }
                if (item.id === current) {
                    setOpen(false);
                    return;
                }
                if (RISKY.has(item.id) && !confirmed) {
                    setConfirm(item);
                    return;
                }
                setConfirm(null);
                setOptPerm(item.id);
                act(() => run(`/permission ${item.id}`)).then((ok) => { if (ok)
                    setOpen(false);
                else
                    setOptPerm(null); });
            };
            // Shift+Tab in this composer cycles the everyday modes (never into a risky one):
            // workspace write → plan → read only → workspace write …
            useEffect(() => {
                if (!sessionId || !perm)
                    return undefined;
                const onKey = (e) => {
                    if (e.key !== 'Tab' || !e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.isComposing)
                        return;
                    const seat = btnRef.current?.closest(SEL.seat) || btnRef.current?.closest('[data-slot="conversation.composer"]');
                    if (!seat || !seat.contains(document.activeElement))
                        return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (busy)
                        return;
                    const has = (id) => presets.some((p) => p.id === id);
                    if (planOn)
                        act(async () => { await run('/plan off'); if (has('read-only') && current !== 'read-only')
                            await run('/permission read-only'); });
                    else if (current === 'read-only')
                        act(() => run(has('workspace-write') ? '/permission workspace-write' : '/plan'));
                    else
                        act(() => run('/plan'));
                };
                document.addEventListener('keydown', onKey, true);
                return () => document.removeEventListener('keydown', onKey, true);
            }, [sessionId, perm, planOn, current, busy, presets.length, act, run]);
            const place = useCallback(() => {
                const el = btnRef.current;
                if (!el)
                    return;
                const r = el.getBoundingClientRect();
                const width = Math.min(336, window.innerWidth - 24);
                const left = Math.max(12, Math.min(r.right - width + 4, window.innerWidth - width - 12));
                const bottom = Math.max(12, window.innerHeight - r.top + 6);
                setPos((o) => (o && o.left === left && o.bottom === bottom && o.width === width ? o : { left, bottom, width }));
            }, []);
            useLayoutEffect(() => { if (open)
                place(); }, [open, place]);
            // latest menu state for the open-menu listeners, so they subscribe once per open / close
            // instead of on every render (the handlers read live.current rather than a stale closure)
            const live = useRef(null);
            live.current = { confirm, kbd, items, choose };
            useLayoutEffect(() => {
                if (!open) {
                    if (confirm)
                        setConfirm(null);
                    if (kbd !== -1)
                        setKbd(-1);
                    return undefined;
                }
                const onDown = (e) => {
                    if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target))
                        return;
                    setOpen(false);
                };
                const onKey = (e) => {
                    const { confirm, kbd, items, choose } = live.current;
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        if (confirm)
                            setConfirm(null);
                        else {
                            setOpen(false);
                            btnRef.current?.focus();
                        }
                        return;
                    }
                    if (confirm) {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            choose(confirm, true);
                        }
                        return;
                    }
                    const n = Number(e.key);
                    if (n >= 1 && n <= items.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
                        e.preventDefault();
                        choose(items[n - 1]);
                        return;
                    }
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        setKbd((k) => (k + (e.key === 'ArrowDown' ? 1 : items.length - 1) + (k < 0 && e.key === 'ArrowUp' ? 1 : 0)) % items.length);
                        return;
                    }
                    if (e.key === 'Enter' && kbd >= 0) {
                        e.preventDefault();
                        choose(items[kbd]);
                    }
                };
                window.addEventListener('resize', place);
                document.addEventListener('mousedown', onDown, true);
                document.addEventListener('keydown', onKey, true);
                return () => {
                    window.removeEventListener('resize', place);
                    document.removeEventListener('mousedown', onDown, true);
                    document.removeEventListener('keydown', onKey, true);
                };
            }, [open, place]);
            if (!sessionId || !perm)
                return null;
            const curLabel = currentPreset ? label(currentPreset) : '—';
            const trigLabel = planOn ? h(React.Fragment, null, h('span', null, t('plan.on')), h('span', { className: 'sep' }, '·'), h('span', null, curLabel)) : h('span', null, curLabel);
            const locked = !!props.locked;
            return h(React.Fragment, null, h('button', {
                ref: btnRef, type: 'button',
                className: `dmm-trigger${planOn ? ' plan' : ''}${RISKY.has(current) ? ' risky' : ''}`,
                'aria-haspopup': 'menu', 'aria-expanded': open,
                'aria-label': fmt(t('trigger'), { name: planOn ? `${t('plan')} · ${curLabel}` : curLabel }),
                title: fmt(t('trigger'), { name: planOn ? `${t('plan')} · ${curLabel}` : curLabel }),
                disabled: locked,
                onClick: () => setOpen((v) => !v),
            }, h(Glyph, { id: planOn ? PLAN : current }), trigLabel, h('svg', { className: 'dmm-chev', viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true }, h('path', { d: 'M4.5 6.5 8 10l3.5-3.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))), open && pos ? portal(h('div', {
                ref: popRef, className: 'dmm-pop notranslate', translate: 'no', role: 'menu',
                style: { left: pos.left, bottom: pos.bottom, width: pos.width },
            }, 
            // a quiet header like the model menu's: what the list is, and the key that cycles it
            h('div', { className: 'dmm-mhead' }, h('span', null, t('title')), h('span', { className: 'key', title: t('cycle') }, t('cycleShort'))), items.map((it, i) => {
                const isPlan = it.kind === 'plan';
                const on = isPlan ? shownPlan : it.id === shownPerm;
                const row = h('button', {
                    key: it.id, type: 'button', role: isPlan ? 'menuitemcheckbox' : 'menuitemradio', 'aria-checked': on,
                    className: `dmm-item${isPlan ? ' plan' : ''}${on ? ' on' : ''}${kbd === i ? ' kbd' : ''}`,
                    disabled: busy, onMouseEnter: () => setKbd(-1),
                    onClick: () => choose(it),
                }, h(Glyph, { id: it.id }), h('span', { className: 'txt' }, h('span', { className: 'lbl' }, isPlan ? t('plan') : label(it), it.id === 'auto' ? h('span', { className: 'dmm-badge' }, t('exp')) : null), h('span', { className: 'desc' }, isPlan ? t('plan.d') : desc(it))), isPlan ? h('span', { className: `dmm-sw${on ? ' on' : ''}`, 'aria-hidden': true })
                    : h('span', { className: 'chk' }, on ? h('svg', { viewBox: '0 0 16 16', width: 15, height: 15, 'aria-hidden': true }, h('path', { d: 'M3.5 8.4 6.6 11.4 12.5 4.8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' })) : null));
                return h(React.Fragment, { key: it.id }, isPlan ? h('div', { className: 'dmm-div' }) : null, row, confirm && confirm.id === it.id ? h('div', { className: 'dmm-confirm', role: 'alertdialog' }, h('b', null, fmt(t('confirm'), { name: label(it) })), h('p', null, it.id === 'auto' ? t('confirm.auto') : t('confirm.full')), h('div', { className: 'row' }, h('button', { type: 'button', className: 'dmm-btn', onClick: () => setConfirm(null) }, t('confirm.cancel')), h('button', { type: 'button', className: 'dmm-btn warn', autoFocus: true, onClick: () => choose(it, true) }, t('confirm.ok')))) : null);
            }), error ? h('div', { className: 'dmm-note err' }, fmt(t('failed'), { msg: error })) : null)) : null);
        }
        // ------------------------------------------------------------------ registration
        return {
            inject: ['slots', 'locale', 'remote', 'remote.commands', 'remote.permissionPresets'],
            apply(ctx) {
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'mode-menu: dictionaries');
                const t = ctx.locale.bind(NS);
                const catalog = createCatalog(ctx);
                ctx.effect(() => () => { catalog.dispose(); removeStyle(); }, 'mode-menu: catalog and styles');
                function Slot(props) {
                    return h(ModeMenu, { ...props, ctx, t, catalog });
                }
                ctx.slots.inject('conversation.input.permission', () => ctx.slots.register({
                    name: 'conversation.input.permission',
                    id: 'mode-menu',
                    priority: -100,
                    order: -100,
                    label: () => t('title'),
                }, Slot));
            },
        };
    },
});

// ===== src/parts/06-model-menu.js
"use strict";
/*!
 * dsh-model-menu — browser half.
 *
 * A Claude-style model menu in the composer: the current provider's top five
 * models (number keys), an Effort pane with descriptions, and a searchable
 * "More models" pane. Reads and writes the per-session model directory that
 * dsh's own seat and /model use, so either place reflects the other.
 */
part({
    id: 'dsh-model-menu',
    factory(require, kit) {
        const { React, h, portal } = kit;
        const { useState, useEffect, useRef, useCallback, useLayoutEffect, useMemo, useSyncExternalStore } = React;
        const NS = 'model-menu';
        const zh = {
            'm.title': '模型',
            'm.effort': '推理等级',
            'm.effortShort': '推理',
            'm.moreShort': '更多',
            'm.more': '更多模型',
            'm.search': '搜索模型',
            'm.none': '没有匹配的模型',
            'm.empty': '没有可用的模型',
            'm.loading': '加载中…',
            'm.pick': '选择模型',
            'm.trigger': '模型：{name}',
            'm.account': 'DeepSeek 账号',
            'm.failed': '切换失败：{msg}',
            'm.inUse': '会话被另一个 DSH 实例占用，请先退出其它实例再试',
        };
        const en = {
            'm.title': 'Model',
            'm.effort': 'Effort',
            'm.effortShort': 'Effort',
            'm.moreShort': 'More',
            'm.more': 'More models',
            'm.search': 'Search models',
            'm.none': 'No matching models',
            'm.empty': 'No models available',
            'm.loading': 'Loading…',
            'm.pick': 'Select model',
            'm.trigger': 'Model: {name}',
            'm.account': 'DeepSeek Account',
            'm.failed': 'Could not switch: {msg}',
            'm.inUse': 'Another DSH instance holds this session — quit it and retry',
        };
        zh.busy = '正在切换…';
        en.busy = 'Switching…';
        const fmt = (s, p) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p && p[k] !== undefined ? String(p[k]) : `{${k}}`));
        // ------------------------------------------------------------------ styles
        const { ensure: ensureStyle, remove: removeStyle } = kit.sheet('model-menu', CSS_MODEL_MENU);
        const Check = () => h('svg', { viewBox: '0 0 16 16', width: 15, height: 15, 'aria-hidden': true }, h('path', { d: 'M3.5 8.4 6.6 11.4 12.5 4.8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }));
        const Chevron = ({ dir = 'right' }) => h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true, className: `dmd-mchev ${dir}` }, h('path', { d: dir === 'left' ? 'M9.5 4 5.5 8l4 4' : 'M6.5 4l4 4-4 4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }));
        const fuzzy = (name, q) => {
            if (!q)
                return true;
            const s = name.toLowerCase();
            let i = 0;
            for (const ch of q.toLowerCase()) {
                i = s.indexOf(ch, i);
                if (i < 0)
                    return false;
                i++;
            }
            return true;
        };
        function ModelMenu(props) {
            const { ctx, t, models, sessions } = props;
            useSyncExternalStore(useCallback((fn) => ctx.locale.subscribe(fn), [ctx]), () => ctx.locale.getSnapshot());
            const sessionId = typeof props.sessionId === 'string' ? props.sessionId : '';
            const dir = useMemo(() => {
                if (!sessionId)
                    return null;
                try {
                    return models.directoryFor(sessionId);
                }
                catch {
                    return null;
                }
            }, [models, sessionId]);
            const available = useMemo(() => { try {
                return !sessions || sessions.subagentAddress(sessionId) === undefined;
            }
            catch {
                return true;
            } }, [sessions, sessionId]);
            const nostore = useMemo(() => ({ subscribe: () => () => { }, getSnapshot: () => null }), []);
            const store = dir ? dir.store : nostore;
            const st = useSyncExternalStore(useCallback((fn) => store.subscribe(fn), [store]), () => store.getSnapshot());
            const [open, setOpen] = useState(false);
            const [pane, setPane] = useState('root');
            const [query, setQuery] = useState('');
            const [pos, setPos] = useState(null);
            const [err, setErr] = useState(null);
            /** An effort change in flight: the knob moves to it at once, the menu stays open and nothing dims. */
            const [optEffort, setOptEffort] = useState(null);
            const [quiet, setQuiet] = useState(false);
            /** A model picked and on its way: its row is checked at once, then the menu closes. */
            const [optModel, setOptModel] = useState(null);
            const btnRef = useRef(null);
            const popRef = useRef(null);
            const searchRef = useRef(null);
            useLayoutEffect(ensureStyle, []);
            useEffect(() => { if (dir && available)
                dir.load().catch(() => { }); }, [dir, available]);
            useEffect(() => { if (open && dir && available)
                dir.load().catch(() => { }); }, [open, dir, available]);
            const groups = useMemo(() => {
                const gs = (st?.groups || []).map((g) => ({ ...g, label: g.id === 'deepseek-account' ? t('m.account') : g.name }));
                const rank = (g) => (g.id === 'deepseek-account' ? 0 : g.id === 'deepseek-official' || g.id === 'deepseek' ? 1 : 2);
                return gs.map((g, i) => [g, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
            }, [st?.groups, t]);
            const cur = st?.pending || st?.current || null;
            const curGroup = cur ? groups.find((g) => g.id === cur.provider) : null;
            const curModel = curGroup ? curGroup.models.find((m) => m.id === cur.model) : null;
            const topGroup = curGroup || groups[0] || null;
            // the root lists every model of the current source; other sources are one step away
            const top = topGroup ? topGroup.models : [];
            if (curModel && !top.includes(curModel))
                top[top.length - 1] = curModel;
            const total = groups.reduce((n, g) => n + g.models.length, 0);
            const efforts = curModel?.reasoning?.efforts || [];
            const curEffort = cur?.reasoningEffort || curModel?.reasoning?.defaultEffort;
            const effortName = efforts.find((e) => e.id === curEffort)?.name || st?.retainedEffort || curEffort || '';
            const busy = st?.status === 'selecting';
            const badge = (m) => (m.badge ? h('span', { className: `dmd-mbadge ${m.badge.tone || 'neutral'}` }, (() => { try {
                return ctx.locale.resolveText(m.badge.text);
            }
            catch {
                return typeof m.badge.text === 'string' ? m.badge.text : '';
            } })()) : null);
            const pick = async (sel, keepOpen = false) => {
                if (!dir || busy)
                    return;
                setErr(null);
                // nothing dims, no busy line, no change in height while the switch is on its way
                setQuiet(true);
                try {
                    const r = await dir.select(sel);
                    if (r && !r.ok) {
                        setErr(r.error?.code === 'session/writer-held' ? t('m.inUse') : String(r.error?.message || r.error));
                        return;
                    }
                    if (keepOpen)
                        return;
                    setOpen(false);
                    btnRef.current?.focus();
                    return true;
                }
                catch (e) {
                    setErr(String(e?.message || e));
                }
                finally {
                    setQuiet(false);
                    // a model switch closes the menu; an effort switch keeps the knob where it went until the directory
                    // reports that level too (the effect below), so it never jumps back for a frame
                    if (!keepOpen) {
                        setOptEffort(null);
                        setOptModel(null);
                    }
                }
                return false;
            };
            const pickModel = (g, m) => {
                if (cur && g.id === cur.provider && m.id === cur.model) {
                    setOpen(false);
                    return;
                }
                const effs = m.reasoning?.efforts || [];
                const keep = curEffort && effs.some((e) => e.id === curEffort) ? curEffort : m.reasoning?.defaultEffort;
                if (busy)
                    return;
                setOptModel(`${g.id}/${m.id}`);
                pick({ provider: g.id, model: m.id, ...(keep ? { reasoningEffort: keep } : {}) });
            };
            // an effort change: the knob moves at once; the switch itself goes out after `delay` ms of quiet (the
            // wheel sends one switch for a run of notches), or waits for one already on its way and sends the latest
            const target = useRef(null);
            const commitT = useRef(null);
            const commitEffort = () => {
                commitT.current = null;
                const { cur, busy, pick } = live.current;
                const id = target.current;
                if (!cur || !id)
                    return;
                if (busy) {
                    commitT.current = setTimeout(commitEffort, 120);
                    return;
                }
                if (id === cur.reasoningEffort)
                    return;
                pick({ provider: cur.provider, model: cur.model, reasoningEffort: id }, true).then((ok) => {
                    if (!ok) {
                        target.current = null;
                        setOptEffort(null);
                    }
                });
            };
            const pickEffort = (e, delay = 0) => {
                if (!cur)
                    return;
                if (e.id === (target.current ?? optEffort ?? curEffort)) {
                    if (!delay)
                        setPane('root');
                    return;
                }
                target.current = e.id;
                setOptEffort(e.id);
                clearTimeout(commitT.current);
                commitT.current = setTimeout(commitEffort, delay);
            };
            // the directory caught up: drop the optimistic level (or after 4 s, whatever it says)
            useEffect(() => {
                if (optEffort == null)
                    return undefined;
                if (optEffort === curEffort && !busy && !commitT.current) {
                    target.current = null;
                    setOptEffort(null);
                    return undefined;
                }
                const t = setTimeout(() => { if (!commitT.current) {
                    target.current = null;
                    setOptEffort(null);
                } }, 4000);
                return () => clearTimeout(t);
            }, [optEffort, curEffort, busy]);
            useEffect(() => () => clearTimeout(commitT.current), []);
            const calm = quiet || optEffort != null;
            const place = useCallback(() => {
                const el = btnRef.current;
                const pop = popRef.current;
                if (!el)
                    return;
                const r = el.getBoundingClientRect();
                const width = Math.min(256, window.innerWidth - 24);
                const left = Math.max(12, Math.min(r.right - width + 4, window.innerWidth - width - 12));
                const bottom = Math.max(12, window.innerHeight - r.top + 6);
                const maxH = Math.max(160, r.top - 18);
                setPos((o) => (o && o.left === left && o.bottom === bottom && o.width === width && o.maxH === maxH ? o : { left, bottom, width, maxH }));
                void pop;
            }, []);
            useLayoutEffect(() => { if (open)
                place();
            else {
                setPane('root');
                setQuery('');
                setErr(null);
            } }, [open, place]);
            useEffect(() => { if (open && pane === 'more')
                searchRef.current?.focus(); }, [open, pane]);
            const moreGroups = useMemo(() => groups.map((g) => ({ ...g, models: g.models.filter((m) => fuzzy(m.name, query.trim())) })).filter((g) => g.models.length), [groups, query]);
            // latest pane state for the open-menu listeners: subscribe once per open / close, not per render
            const live = useRef(null);
            live.current = { pane, moreGroups, pickModel, efforts, shownEffort: target.current ?? optEffort ?? curEffort, pickEffort, cur, busy, pick };
            // the mouse wheel over the effort capsule steps one level per notch (a trackpad's small deltas add up
            // to one); up / right is a higher level. Native and non-passive, so the page doesn't scroll meanwhile.
            // a callback ref: the capsule mounts after the menu is placed, so attach whenever it appears
            const wheelOff = useRef(null);
            const trackRef = useCallback((el) => {
                wheelOff.current?.();
                wheelOff.current = null;
                if (!el)
                    return;
                let acc = 0;
                let last = 0;
                const onWheel = (e) => {
                    e.preventDefault();
                    const { efforts, shownEffort, pickEffort } = live.current;
                    if (!efforts.length)
                        return;
                    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;
                    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
                    acc += d * unit;
                    const now = performance.now();
                    if (Math.abs(acc) < 40 || now - last < 60)
                        return;
                    const dir = acc > 0 ? 1 : -1;
                    acc = 0;
                    last = now;
                    const at = Math.max(0, efforts.findIndex((x) => x.id === shownEffort));
                    const next = efforts[at + dir];
                    if (next)
                        pickEffort(next, 220);
                };
                el.addEventListener('wheel', onWheel, { passive: false });
                wheelOff.current = () => el.removeEventListener('wheel', onWheel);
            }, []);
            useEffect(() => {
                if (!open)
                    return undefined;
                const onDown = (e) => { if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target))
                    return; setOpen(false); };
                const onKey = (e) => {
                    const { pane, moreGroups, pickModel } = live.current;
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        if (pane !== 'root')
                            setPane('root');
                        else {
                            setOpen(false);
                            btnRef.current?.focus();
                        }
                        return;
                    }
                    if (pane === 'more') {
                        if (e.key === 'Enter' && document.activeElement === searchRef.current) {
                            const g = moreGroups[0];
                            if (g) {
                                e.preventDefault();
                                pickModel(g, g.models[0]);
                            }
                        }
                        return;
                    }
                    // (no 1–9 shortcuts: the numbers are no longer shown, so a stray digit must not switch models)
                };
                window.addEventListener('resize', place);
                document.addEventListener('mousedown', onDown, true);
                document.addEventListener('keydown', onKey, true);
                return () => { window.removeEventListener('resize', place); document.removeEventListener('mousedown', onDown, true); document.removeEventListener('keydown', onKey, true); };
            }, [open, place]);
            if (!sessionId || !dir || !available)
                return null;
            const name = curModel ? curModel.name : (cur ? cur.model : t('m.pick'));
            const full = effortName && curModel ? `${name} · ${effortName}` : name;
            const row = (key, { on, onClick, label, sub = null, right = null, num = 0, cls = '' }) => h('button', {
                key, type: 'button', role: 'menuitemradio', 'aria-checked': !!on, disabled: busy && !calm,
                className: `dmd-mrow${on ? ' on' : ''} ${cls}`, onClick,
            }, h('span', { className: 'lbl' }, label), sub ? h('span', { className: 'sub' }, sub) : null, h('span', { className: 'chk' }, on ? h(Check) : null), right !== undefined ? h('span', { className: 'val' }, right) : null);
            let body;
            if (pane === 'effort') {
                body = h(React.Fragment, null, h('button', { type: 'button', className: 'dmd-mback', onClick: () => setPane('root') }, h(Chevron, { dir: 'left' }), t('m.effort')), efforts.map((e, i) => row(e.id, { on: e.id === curEffort, onClick: () => pickEffort(e), label: e.name, sub: e.description, num: i + 1 })));
            }
            else if (pane === 'more') {
                body = h(React.Fragment, null, h('div', { className: 'dmd-mtop' }, h('button', { type: 'button', className: 'dmd-mback', onClick: () => setPane('root'), 'aria-label': t('m.more'), title: t('m.more') }, h(Chevron, { dir: 'left' })), h('input', { ref: searchRef, className: 'dmd-msearch', placeholder: `${t('m.search')} · ${total}`, value: query, onChange: (e) => setQuery(e.target.value), spellCheck: false, autoComplete: 'off' })), h('div', { className: 'dmd-mscroll' }, moreGroups.length ? moreGroups.map((g) => h('div', { key: g.id, role: 'group', 'aria-label': g.label }, h('div', { className: 'dmd-mgroup' }, g.label), g.models.map((m) => row(`${g.id}/${m.id}`, { on: optModel ? optModel === `${g.id}/${m.id}` : !!cur && cur.provider === g.id && cur.model === m.id, onClick: () => pickModel(g, m), label: h(React.Fragment, null, h('span', { className: 'nm' }, m.name), badge(m)), cls: 'card' }))))
                    : h('div', { className: 'dmd-note' }, total ? t('m.none') : (st?.status === 'loading' ? t('m.loading') : t('m.empty')))));
            }
            else {
                // root: a quiet header, the provider's top models, then effort as an inline switch (no sub-page for a
                // handful of levels) and the way to every other model
                // every level is a stop on one wide capsule, so any number of levels fits on the row
                const inlineEffort = efforts.length > 0;
                body = h(React.Fragment, null, h('div', { className: 'dmd-mhead' }, h('span', { className: 'src' }, topGroup ? topGroup.label : t('m.title')), total > top.length ? h('button', { type: 'button', className: 'dmd-mmore', disabled: busy && !calm, onClick: () => setPane('more'), title: t('m.more') }, h('span', null, t('m.moreShort')), h(Chevron)) : null), top.length ? h('div', { className: 'dmd-mlist' }, top.map((m) => row(m.id, { on: optModel ? optModel === `${topGroup.id}/${m.id}` : !!curModel && m === curModel, onClick: () => pickModel(topGroup, m), label: h(React.Fragment, null, h('span', { className: 'nm' }, m.name), badge(m)), cls: 'card' })))
                    : h('div', { className: 'dmd-note' }, st?.status === 'loading' || !st ? t('m.loading') : t('m.empty')), efforts.length ? h('div', { className: 'dmd-div' }) : null, inlineEffort ? h('div', { className: 'dmd-mfoot' }, inlineEffort ? (() => {
                    const shown = optEffort ?? curEffort;
                    const at = Math.max(0, efforts.findIndex((e) => e.id === shown));
                    const n = efforts.length;
                    const pos = (i) => String(n > 1 ? i / (n - 1) : 0);
                    return h('div', { className: 'dmd-effort' }, 
                    // the label and the current level read together, so the capsule gets the rest of the line;
                    // every level name sits in the same cell, so the capsule keeps its width when the level changes
                    h('span', { className: 'cap', title: t('m.effort') }, t('m.effortShort')), 
                    // a capsule: a dot per level, the stretch up to the current one filled, a white knob on it
                    h('div', { ref: trackRef, className: 'dmd-track', role: 'radiogroup', 'aria-label': t('m.effort'), style: { '--dmd-n': String(n), '--dmd-at': pos(at) } }, h('i', { className: 'fill', 'aria-hidden': true }), efforts.map((e, i) => h('button', {
                        key: e.id, type: 'button', role: 'menuitemradio', 'aria-checked': i === at, 'aria-label': e.name, disabled: busy && !calm,
                        className: `stop${i === at ? ' on' : ''}${i < at ? ' lit' : ''}`, title: e.description ? `${e.name} — ${e.description}` : e.name,
                        style: { '--dmd-p': pos(i) },
                        onClick: () => pickEffort(e),
                    }, h('i', { 'aria-hidden': true }))), h('i', { className: 'knob', 'aria-hidden': true, style: { '--dmd-p': pos(at) } })), h('span', { className: 'cur', 'aria-live': 'polite' }, efforts.map((e, i) => h('span', { key: e.id, className: i === at ? 'on' : '', 'aria-hidden': i !== at }, e.name))));
                })() : null) : null, efforts.length && !inlineEffort ? h('button', { type: 'button', className: 'dmd-mrow nav', disabled: busy && !calm, onClick: () => setPane('effort') }, h('span', { className: 'lbl' }, t('m.effort')), h('span', { className: 'val' }, effortName), h(Chevron)) : null, null);
            }
            return h(React.Fragment, null, h('button', {
                ref: btnRef, type: 'button', className: 'dmd-trigger dmd-mtrigger', disabled: !!props.locked,
                'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': fmt(t('m.trigger'), { name: full }), title: full,
                // the session's provider, for parts that decorate the trigger (peak-hours)
                'data-provider': cur?.provider || undefined,
                onClick: () => setOpen((v) => !v),
            }, 
            // an empty slot other parts may write into (peak-hours' badge); React never gives it children
            h('span', { className: 'dmd-pre' }), h('span', { className: 'nm' }, name), effortName && curModel ? h('span', { className: 'eff' }, effortName) : null, h('svg', { className: 'dmd-chev', viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true }, h('path', { d: 'M4.5 6.5 8 10l3.5-3.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))), open && pos ? portal(h('div', {
                ref: popRef, className: 'dmd-pop dmd-mpop notranslate', translate: 'no', role: 'menu', 'aria-label': t('m.title'),
                style: { left: pos.left, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH },
            }, body, busy && !calm ? h('div', { className: 'dmd-note' }, t('busy')) : null, err || st?.error ? h('div', { className: 'dmd-note err' }, fmt(t('m.failed'), { msg: err || st.error })) : null)) : null);
        }
        // ------------------------------------------------------------------ registration
        return {
            inject: ['slots', 'locale'],
            apply(ctx) {
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'model-menu: dictionaries');
                const t = ctx.locale.bind(NS);
                ctx.effect(() => () => removeStyle(), 'model-menu: styles');
                // Claude-style model menu over the same per-session directory the built-in seat and /model use.
                ctx.inject(['slots', 'modelDirectories'], (scope) => {
                    const models = scope.modelDirectories;
                    let sessions = null;
                    try {
                        sessions = scope.sessions || null;
                    }
                    catch { }
                    function ModelSlot(props) {
                        return h(ModelMenu, { ...props, ctx, t, models, sessions });
                    }
                    scope.slots.inject('conversation.input.model', () => scope.slots.register({
                        name: 'conversation.input.model',
                        id: 'model-menu',
                        priority: -100,
                        order: -100,
                        label: () => t('m.title'),
                    }, ModelSlot));
                });
            },
        };
    },
});

// ===== src/parts/07-smooth-caret.js
"use strict";
/*!
 * dsh-smooth-caret — browser half.
 *
 * A calmer caret for the message input (dsh's Lexical editor, `[data-composer-input]`):
 * a 2px rounded bar in the text colour instead of the thin blue system caret, gliding
 * to its new place as you type or move, and breathing (fade in and out) instead of a
 * hard blink — it stays solid while you type. It only reads the selection and never
 * touches the editor's DOM. Whenever it cannot measure the caret (a range selection,
 * nothing focused, an unmeasurable spot) it gets out of the way and the native caret
 * shows again. prefers-reduced-motion: no glide, no breathing.
 */
part({
    id: 'dsh-smooth-caret',
    factory(require, kit) {
        const EDITOR = `${SEL.input}[contenteditable="true"]`;
        const sheet = kit.sheet('smooth-caret', CSS_SMOOTH_CARET);
        /** The caret rectangle of a collapsed selection inside `ed`, or null. Read-only. */
        function caretRect(ed) {
            const sel = document.getSelection();
            if (!sel || !sel.rangeCount || !sel.isCollapsed)
                return null;
            const range = sel.getRangeAt(0);
            if (!ed.contains(range.startContainer))
                return null;
            const cs = getComputedStyle(ed);
            const fs = parseFloat(cs.fontSize) || 15;
            const lh = parseFloat(cs.lineHeight) || fs * 1.6;
            const h = Math.round(Math.min(lh, fs * 1.3));
            const rects = range.getClientRects();
            let r = rects.length ? rects[rects.length - 1] : null;
            if (r && r.height > 0)
                return { x: r.left, y: r.top + (r.height - h) / 2, h };
            // empty line / empty editor: measure the element the caret sits in
            let node = range.startContainer;
            if (node.nodeType === Node.TEXT_NODE)
                node = node.parentElement;
            else if (node.childNodes[range.startOffset]?.nodeType === Node.ELEMENT_NODE)
                node = node.childNodes[range.startOffset];
            if (!node || (!ed.contains(node) && node !== ed))
                return null;
            if (node.nodeType !== Node.ELEMENT_NODE)
                return null;
            const box = node;
            r = box.getBoundingClientRect();
            if (!r || (r.width === 0 && r.height === 0))
                return null;
            const ncs = getComputedStyle(box);
            const padL = parseFloat(ncs.paddingLeft) || 0;
            const padT = parseFloat(ncs.paddingTop) || 0;
            const lineH = parseFloat(ncs.lineHeight) || lh;
            const left = ncs.textAlign === 'center' ? r.left + r.width / 2 : r.left + padL;
            // a <br> (empty line) has its own one-line box: centre in it; a block: its first line
            if (box.tagName === 'BR' && r.height > 0)
                return { x: r.left, y: r.top + (r.height - h) / 2, h };
            return { x: left, y: r.top + padT + (lineH - h) / 2, h };
        }
        function start() {
            const html = document.documentElement;
            const el = document.createElement('div');
            el.className = 'dsc-caret';
            el.setAttribute('aria-hidden', 'true');
            document.body.appendChild(el);
            let shown = false;
            let raf = 0;
            let lastX = NaN;
            let lastY = NaN;
            // the editor can move without a selection change (composer growing, layout shifts)
            const ro = new ResizeObserver(() => schedule());
            let watched = null;
            // Follow scroll only on the editor's own scroll container. A document-wide capture listener
            // would also fire for the transcript's auto-follow scroll while a reply streams, re-measuring
            // the caret (forced layout) every frame even though the pinned composer never moves.
            let scrollTargets = [];
            const onScroll = () => schedule();
            function watch(ed) {
                ro.disconnect();
                watched = ed;
                ro.observe(ed);
                const card = ed.closest(SEL.card);
                if (card)
                    ro.observe(card);
                for (const t of scrollTargets)
                    t.removeEventListener('scroll', onScroll);
                scrollTargets = [];
                const sc = ed.closest('[data-input-scroll]');
                for (const t of [ed, sc])
                    if (t && !scrollTargets.includes(t)) {
                        t.addEventListener('scroll', onScroll, { passive: true });
                        scrollTargets.push(t);
                    }
            }
            const hide = () => {
                if (!shown)
                    return;
                shown = false;
                el.classList.remove('on');
                el.style.opacity = '0';
                html.removeAttribute('data-dsc-caret');
            };
            const place = () => {
                raf = 0;
                const ed = document.activeElement && document.activeElement.matches && document.activeElement.matches(EDITOR) ? document.activeElement : null;
                if (!ed || !document.hasFocus()) {
                    hide();
                    return;
                }
                if (ed !== watched)
                    watch(ed);
                const c = caretRect(ed);
                const box = ed.getBoundingClientRect();
                const clip = ed.closest('[data-input-scroll]')?.getBoundingClientRect() || box;
                if (!c || c.y + c.h < clip.top - 1 || c.y > clip.bottom + 1 || c.x < clip.left - 4 || c.x > clip.right + 4) {
                    hide();
                    return;
                }
                const x = Math.round(c.x * 2) / 2 - 1;
                const y = Math.round(c.y);
                const far = !shown || Math.abs(y - lastY) > 2 * c.h || Math.abs(x - lastX) > 240;
                el.classList.toggle('jump', far);
                el.style.height = `${c.h}px`;
                el.style.transform = `translate(${x}px,${y}px)`;
                if (x !== lastX || y !== lastY || !shown) {
                    // moved: solid now, breathe again after a pause. Restart the breathe animation through the
                    // Web Animations API rather than remove-class / force-reflow / add-class, so a caret move
                    // never forces a synchronous layout. Only the breathe animation — leave the glide transition.
                    el.classList.add('on');
                    for (const a of el.getAnimations())
                        if (a.animationName === 'dsc-breathe') {
                            try {
                                a.currentTime = 0;
                            }
                            catch { }
                        }
                }
                el.style.opacity = '';
                lastX = x;
                lastY = y;
                if (!shown) {
                    shown = true;
                    html.setAttribute('data-dsc-caret', '');
                }
            };
            const schedule = () => { if (!raf)
                raf = requestAnimationFrame(place); };
            document.addEventListener('selectionchange', schedule);
            document.addEventListener('focusin', schedule);
            let outTimer = 0;
            const onOut = () => { if (outTimer)
                clearTimeout(outTimer); outTimer = setTimeout(() => { outTimer = 0; schedule(); }, 0); };
            document.addEventListener('focusout', onOut);
            document.addEventListener('input', schedule, true);
            document.addEventListener('keydown', schedule, true);
            document.addEventListener('compositionupdate', schedule, true);
            window.addEventListener('blur', hide);
            window.addEventListener('focus', schedule);
            window.addEventListener('resize', schedule);
            // the editor can move without a selection change (composer growing, layout shifts)
            schedule();
            return () => {
                document.removeEventListener('selectionchange', schedule);
                document.removeEventListener('focusin', schedule);
                document.removeEventListener('focusout', onOut);
                document.removeEventListener('input', schedule, true);
                document.removeEventListener('keydown', schedule, true);
                document.removeEventListener('compositionupdate', schedule, true);
                window.removeEventListener('blur', hide);
                window.removeEventListener('focus', schedule);
                window.removeEventListener('resize', schedule);
                for (const t of scrollTargets)
                    t.removeEventListener('scroll', onScroll);
                scrollTargets = [];
                ro.disconnect();
                if (raf)
                    cancelAnimationFrame(raf);
                if (outTimer)
                    clearTimeout(outTimer);
                el.remove();
                html.removeAttribute('data-dsc-caret');
            };
        }
        return {
            inject: [],
            apply(ctx) {
                ctx.effect(() => { sheet.ensure(); const stop = start(); return () => { stop(); sheet.remove(); }; }, 'smooth-caret');
            },
        };
    },
});

// ===== src/parts/08-to-bottom.js
"use strict";
/*!
 * dsh-to-bottom — browser half.
 *
 * 「回到底部」 button, centred over the input box: a 32px round glass button with a ↓ arrow.
 * While a reply is still being written it shows three softly pulsing dots instead of the arrow,
 * in dsh's own accent, so you can see there is more coming below.
 *
 * Position: dsh renders the button as a `position:sticky` child of the message scroller, offset
 * by the composer's height. With sticky the button only sticks when the flow runs past the
 * scrollport: a short conversation leaves it stranded right under the last message, mid-screen,
 * where it reads as a floating loader. So the slot's box is driven from the composer card's rect
 * instead (fixed, one line above the input, centred on it), and dsh's own click / visibility
 * logic stays untouched — the slot is still only mounted while the tail is off screen.
 *
 * Look: dsh tokens only (surface, border, label, business accent), so it matches the harness in
 * either theme instead of drifting toward another product's palette.
 */
part({
    id: 'dsh-to-bottom',
    factory(require, kit) {
        const SLOT = '[class*="_toBottomSlot"]';
        const SCROLL = '[data-conversation-scroll]';
        const SEAT = SEL.seat;
        /* the box (left / width / bottom) is written inline by place(); here only what never changes:
           fixed instead of dsh's sticky, no padding, one line high, and the face itself */
        const sheet = kit.sheet('to-bottom', CSS_TO_BOTTOM);
        /* Sit the slot one line above the composer card, as wide as the card (so centring is the
           input box's centre) — recomputed whenever the layout can have moved.
    
           Don't assume where `fixed` resolves: the chat column (and its scrollport) carry
           `container-type:inline-size`, i.e. layout containment, so a fixed child is measured against
           that box rather than the viewport, and that box is not necessarily the window. dsh assigns no
           stable marker we could rely on. So: write a first guess from the viewport, read back where the
           button actually landed, and correct by the difference — one extra layout read, right either way. */
        const GAP = 8;
        function place() {
            const slot = q(SLOT);
            if (slot === null)
                return;
            const composer = q(`${SCROLL} ${SEAT}`) ?? q(SEAT);
            const seat = composer === null ? null : composer.getBoundingClientRect();
            if (seat === null || seat.height === 0) {
                slot.style.display = 'none';
                return;
            }
            if (slot.style.display === 'none')
                slot.style.display = 'flex';
            const targetBottom = seat.top - GAP;
            const targetLeft = seat.left;
            const width = `${Math.round(seat.width)}px`;
            if (slot.style.width !== width)
                slot.style.width = width;
            // first pass: treat the window as the containing block
            let bottom = window.innerHeight - targetBottom;
            let left = targetLeft;
            slot.style.bottom = `${Math.round(bottom)}px`;
            slot.style.left = `${Math.round(left)}px`;
            const landed = slot.getBoundingClientRect();
            // second pass: whatever box `fixed` really resolved against, shift by the measured miss
            const dy = landed.bottom - targetBottom;
            const dx = landed.left - targetLeft;
            if (Math.abs(dy) > 1) {
                bottom += dy;
                slot.style.bottom = `${Math.round(bottom)}px`;
            }
            if (Math.abs(dx) > 1) {
                left += dx;
                slot.style.left = `${Math.round(left)}px`;
            }
            // shown only once it is where it belongs: a first paint in dsh's own spot would flash mid-thread
            if (slot.style.visibility !== 'visible')
                slot.style.visibility = 'visible';
        }
        function startAnchoring() {
            let timer = 0;
            let watched = [];
            const ro = new ResizeObserver(() => schedule());
            // the scroller and the composer card come and go with the session; re-target only when the
            // pair actually changed, so observing itself never feeds another round
            function watch() {
                const next = qa(`${SCROLL}, ${SEAT}`);
                if (next.length === watched.length && next.every((el, i) => el === watched[i]))
                    return;
                ro.disconnect();
                for (const el of next)
                    ro.observe(el);
                watched = next;
            }
            function schedule() {
                // setTimeout, not rAF: rAF stops in a hidden pane or background window
                if (timer !== 0)
                    return;
                timer = setTimeout(() => { timer = 0; place(); }, 16);
            }
            // One shared body observer (dom-hub). Re-target the ResizeObserver only when a scroller / seat
            // mounts or unmounts, and re-place only while dsh has the slot mounted (the tail is off screen).
            // Streamed transcript tokens touch neither, so neither pass runs during ordinary streaming.
            const offHub = kit.dom.subscribe((recs) => {
                if (kit.dom.mounts(recs, `${SCROLL}, ${SEAT}`))
                    watch();
                if (q(SLOT) !== null)
                    schedule();
            });
            const onScroll = () => { if (q(SLOT) !== null)
                schedule(); };
            document.addEventListener('scroll', onScroll, { capture: true, passive: true });
            window.addEventListener('resize', schedule);
            watch();
            schedule();
            return () => {
                offHub();
                ro.disconnect();
                document.removeEventListener('scroll', onScroll, { capture: true });
                window.removeEventListener('resize', schedule);
                if (timer !== 0)
                    clearTimeout(timer);
                const slot = q(SLOT);
                if (slot !== null) {
                    slot.style.display = '';
                    slot.style.bottom = '';
                    slot.style.left = '';
                    slot.style.width = '';
                    slot.style.visibility = '';
                }
            };
        }
        return {
            inject: [],
            apply(ctx) {
                ctx.effect(() => { sheet.ensure(); return sheet.remove; }, 'to-bottom: styles');
                ctx.effect(() => startAnchoring(), 'to-bottom: above the composer');
            },
        };
    },
});

// ===== src/parts/09-stack-cards.js
"use strict";
/*!
 * dsh-stack-cards — browser half.
 *
 * The two cards dsh docks above the composer (the plan/todo strip and the goal
 * strip) ship with its own elevated menu surface: a soft shadow, a translucent
 * menu fill and 28px round icon keys. This part gives the goal strip the same
 * look the queue tray uses — an opaque card fill with a 1px hairline (the strip
 * floats over the scrolling conversation, so a see-through fill leaks replies
 * through the label), 12px corners, square-ish 26px keys with the same wash —
 * so the stack above the input reads as one family with the plan card below.
 *
 * The todo strip is hidden by dsh-plan-checklist (it drives that card's data),
 * so only the goal strip is styled here. Session data is untouched.
 */
part({
    id: 'dsh-stack-cards',
    factory(require, kit) {
        const sheet = kit.sheet('stack-cards', CSS_STACK_CARDS);
        return {
            inject: [],
            apply(ctx) {
                sheet.ensure();
                ctx.effect(() => () => sheet.remove(), 'stack-cards: styles');
            },
        };
    },
});

// ===== src/parts/10-stat-cards.js
"use strict";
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
        const { React } = kit;
        const { useEffect } = React;
        const sheet = kit.sheet('stat-cards', CSS_STAT_CARDS);
        const DL = 'dl[data-session-stats-details],dl[data-session-stats-usage]';
        const SVG = 'http://www.w3.org/2000/svg';
        const UNIT_MS = { ms: 1, 毫秒: 1, s: 1000, 秒: 1000, m: 60000, min: 60000, 分: 60000, 分钟: 60000, h: 3600000, 小时: 3600000 };
        const zh = () => /^zh/i.test(document.documentElement.lang || navigator.language || '');
        const T = (k) => {
            const d = {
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
            };
            return d[k][zh() ? 0 : 1];
        };
        /** The session the composer belongs to, published by the beacon slot below. */
        const current = { id: '' };
        /** Last per-step speeds fetched, so a dialog opens with them already in hand. */
        const cache = { id: '', steps: null, at: 0 };
        /** Own vs sub-agent token buckets (host route), and today / this month across the profile (dsh-profile-stats, if installed). */
        const family = { id: '', count: 0, sub: null, at: 0 };
        const period = { today: null, month: null, snap: null, at: 0, ok: false, inflight: null };
        const el = (tag, cls, text) => {
            const e = document.createElement(tag);
            if (cls)
                e.className = cls;
            if (text !== undefined)
                e.textContent = text;
            return e;
        };
        const toMs = (text) => {
            let total = 0;
            let hit = false;
            for (const m of String(text).matchAll(/(\d+(?:\.\d+)?)\s*(ms|毫秒|小时|h|分钟|min|分|m|秒|s)/gi)) {
                total += parseFloat(m[1]) * (UNIT_MS[m[2].toLowerCase()] ?? 0);
                hit = true;
            }
            return hit ? total : NaN;
        };
        const num = (text) => parseFloat(String(text).replace(/[^\d.]/g, ''));
        const split = (text) => {
            const m = /^\s*([\d.,]+[KM]?)\s*(.*)$/.exec(String(text));
            return m ? { n: m[1], u: m[2] } : { n: String(text), u: '' };
        };
        const fmtTps = (v) => (v >= 100 ? String(Math.round(v)) : v.toFixed(1));
        /** 13,410,816 → 13.41M, 410,836 → 410.8K; small values keep their digits. The full number goes in a tooltip. */
        const compact = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}K` : v.toLocaleString('en-US')).replace(/\.0(?=[KM]$)/, '');
        const rowsOf = (dl) => {
            const out = [];
            const kids = Array.from(dl.children);
            for (let i = 0; i + 1 < kids.length; i++) {
                if (kids[i].tagName === 'DT' && kids[i + 1].tagName === 'DD')
                    out.push({ label: kids[i].textContent || '', value: kids[i + 1].textContent || '' });
            }
            return out;
        };
        const svgEl = (tag, attrs) => {
            const e = document.createElementNS(SVG, tag);
            for (const k of Object.keys(attrs))
                e.setAttribute(k, attrs[k]);
            return e;
        };
        const fmtFull = (v) => Math.round(v).toLocaleString('en-US');
        let gradSeq = 0;
        /** Compact area trend beside the big number: a fading fill, average guide, last point marked. */
        const trend = (values, avg) => {
            const W = 112;
            const H = 32;
            const box = el('div', 'dsc-trend');
            if (values.length < 2) {
                box.classList.add('dsc-trend-empty');
                return box;
            }
            const lo = Math.min(...values, avg ?? Infinity);
            const hi = Math.max(...values, avg ?? -Infinity);
            const span = hi - lo || 1;
            const y = (v) => H - 3 - ((v - lo) / span) * (H - 10);
            const pts = values.map((v, i) => [(i / (values.length - 1)) * (W - 6) + 1, y(v)]);
            const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
            const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dsc-trend-svg', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
            const gid = `dsc-grad-${++gradSeq}`;
            const defs = svgEl('defs', {});
            const grad = svgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' });
            grad.append(svgEl('stop', { offset: '0', class: 'dsc-g0' }), svgEl('stop', { offset: '1', class: 'dsc-g1' }));
            defs.append(grad);
            svg.append(defs);
            if (avg !== null)
                svg.append(svgEl('line', { x1: '0', x2: String(W), y1: y(avg).toFixed(1), y2: y(avg).toFixed(1), class: 'dsc-trend-avg' }));
            svg.append(svgEl('path', { d: `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z`, fill: `url(#${gid})` }), svgEl('path', { d: line, class: 'dsc-trend-line', 'vector-effect': 'non-scaling-stroke' }));
            box.append(svg);
            const last = pts[pts.length - 1];
            const dot = el('i', 'dsc-trend-dot');
            dot.style.left = `${(last[0] / W) * 100}%`;
            dot.style.top = `${(last[1] / H) * 100}%`;
            box.append(dot);
            return box;
        };
        const bare = (label) => label.replace(/\s*[（(][^）)]*[）)]\s*$/, '');
        /** One column of the stat grid: a quiet label over a number with its unit. */
        const cell = (label, n, u, title) => {
            const c = el('div', 'dsc-cell');
            c.append(el('span', 'dsc-cell-k', label));
            const v = el('div', 'dsc-cell-v');
            v.append(el('b', undefined, n), el('small', undefined, u));
            if (title)
                v.title = title;
            c.append(v);
            return c;
        };
        const grid = (cells) => {
            const g = el('div', 'dsc-grid');
            g.style.setProperty('--dsc-cols', String(Math.max(1, cells.length)));
            g.append(...cells);
            return g;
        };
        /** Two shares of one whole as a thin two-tone bar, each side labelled under its end. */
        const duo = (a, b) => {
            const box = el('div', 'dsc-duo');
            const bar = el('div', 'dsc-duo-bar');
            const ia = el('i');
            ia.style.flexGrow = String(a.v > 0 ? a.v : 0.0001);
            const ib = el('i', 'b');
            ib.style.flexGrow = String(b.v > 0 ? b.v : 0.0001);
            bar.append(ia, ib);
            const leg = el('div', 'dsc-duo-leg');
            const l = el('span');
            l.append(`${a.label} `, el('b', undefined, a.text));
            const r = el('span');
            r.append(`${b.label} `, el('b', undefined, b.text));
            leg.append(l, r);
            box.append(bar, leg);
            return box;
        };
        const rule = () => el('hr', 'dsc-rule');
        function drawActivity(card, rows, steps) {
            const speed = rows.find((r) => /tok\/s|\/s\s*$/i.test(r.value));
            const ttft = rows.find((r) => r !== speed && /ttft|首|first/i.test(r.label));
            const tool = rows.find((r) => r !== speed && r !== ttft && /工具|tool/i.test(r.label));
            const llm = rows.find((r) => r !== speed && r !== ttft && r !== tool);
            const tps = (steps || []).map((s) => s.tps).filter((v) => typeof v === 'number' && Number.isFinite(v));
            const avg = speed ? num(speed.value) : null;
            // The layout never depends on whether the per-step numbers have arrived: they are dashes until they do.
            const head = el('div', 'dsc-head');
            const left = el('div', 'dsc-head-l');
            left.append(el('span', 'dsc-cap', T('latest')));
            const big = el('div', 'dsc-bignum');
            big.append(el('span', 'dsc-num', tps.length ? fmtTps(tps[tps.length - 1]) : speed ? split(speed.value).n : '–'), el('small', undefined, 'tok/s'));
            left.append(big);
            head.append(left, trend(tps.slice(-30), avg));
            card.append(head, rule());
            const ttftSplit = ttft ? split(ttft.value) : null;
            card.append(grid([
                cell(T('avg'), speed ? split(speed.value).n : '–', 'tok/s'),
                cell(T('ttft'), ttftSplit ? ttftSplit.n : '–', ttftSplit ? ttftSplit.u : ''),
                cell(T('peak'), tps.length ? fmtTps(Math.max(...tps)) : '–', 'tok/s'),
            ]));
            // where the time went: model against tools, then what came out of it
            const mMs = llm ? toMs(llm.value) : NaN;
            const tMs = tool ? toMs(tool.value) : NaN;
            const foot = [];
            if (mMs > 0 || tMs > 0) {
                foot.push(duo({ label: T('model'), text: llm ? llm.value : '–', v: mMs > 0 ? mMs : 0 }, { label: T('tool'), text: tool ? tool.value : '–', v: tMs > 0 ? tMs : 0 }));
            }
            if (tps.length) {
                const out = (steps || []).reduce((a, s) => a + (s.out || 0), 0);
                const meta = el('div', 'dsc-meta');
                const o = el('span');
                o.append(`${T('out')} `, el('b', undefined, compact(out)), ' tok');
                o.title = `${fmtFull(out)} tok`;
                // turns and steps are already in dsh's own title line, so only the sample count is added here
                meta.append(o, el('span', undefined, `${tps.length} ${T('samples')}`));
                foot.push(meta);
            }
            if (foot.length)
                card.append(rule(), ...foot);
        }
        /** dsh's layout service, kept from apply(): it opens a global panel by id. */
        const layoutRef = { get: () => null };
        /** dsh-profile-stats registers its page as the global panel `profile`. */
        const PROFILE = 'profile';
        const canOpenProfile = () => {
            const layout = layoutRef.get();
            try {
                if (layout && typeof layout.hasMainPanel === 'function' && layout.hasMainPanel(PROFILE))
                    return true;
            }
            catch { }
            return period.ok || !!profileEntry();
        };
        const openProfile = () => {
            document.body.click();
            const layout = layoutRef.get();
            try {
                if (layout && typeof layout.selectPanel === 'function') {
                    layout.selectPanel(PROFILE);
                    return;
                }
            }
            catch { }
            profileEntry()?.click();
        };
        /** Fallback: the sidebar row of that panel, when the layout service cannot be reached. */
        const profileEntry = () => {
            for (const e of Array.from(document.querySelectorAll('button,a,[role=button],[role=tab],[role=menuitem]'))) {
                const name = (e.getAttribute('aria-label') || e.textContent || '').trim();
                if (/^(个人主页|Profile)$/.test(name))
                    return e;
            }
            return null;
        };
        function drawUsage(card, rows, total, panel) {
            const hit = rows.find((r) => /%\s*$/.test(r.value));
            const rest = rows.filter((r) => r !== hit);
            // dsh adds a 缓存写入 row only when there was a write, so rows are told apart by wording, not position
            const find = (re) => rest.find((r) => re.test(r.label));
            const readRow = find(/读取|read/i);
            const writeRow = find(/写入|write/i);
            const outRow = find(/输出|output/i);
            const uncRow = rest.find((r) => r !== readRow && r !== writeRow && r !== outRow);
            const own = { uncached: uncRow ? num(uncRow.value) : 0, read: readRow ? num(readRow.value) : 0, write: writeRow ? num(writeRow.value) : 0, out: outRow ? num(outRow.value) : 0 };
            const ownTotal = num(total) || own.uncached + own.read + own.write + own.out;
            // the dialog shows the agent's own figures; with sub-agents the card shows the whole family and splits it below
            const sub = family.id === current.id && family.count > 0 && family.sub ? family.sub : null;
            const all = sub ? { uncached: own.uncached + sub.uncached, read: own.read + sub.read, write: own.write + sub.write, out: own.out + sub.out } : own;
            const subTotal = sub ? sub.uncached + sub.read + sub.write + sub.out : 0;
            const grand = ownTotal + subTotal;
            // dsh's title line is redrawn here so the cache hit can sit at its right end
            const title = el('div', 'dsc-title');
            const lab = el('span', 'dsc-title-l');
            const icon = panel.querySelector('[class*=_titleLabel] svg');
            if (icon)
                lab.append(icon.cloneNode(true));
            lab.append((panel.querySelector('[class*=_titleLabel]')?.textContent || 'Token').trim());
            title.append(lab);
            if (hit) {
                const input = all.uncached + all.read + all.write;
                const pct = sub && input > 0 ? Math.round((all.read / input) * 1000) / 10 : num(hit.value);
                const tag = el('span', 'dsc-hit');
                tag.dataset.level = pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low';
                tag.append(T('hitCap'), el('b', undefined, `${pct}%`));
                title.append(tag);
            }
            const head = el('div', 'dsc-head dsc-head-u');
            const big = el('div', 'dsc-bignum');
            big.append(el('span', 'dsc-num', fmtFull(grand)), el('small', undefined, 'tok'));
            head.append(big);
            if (sub)
                head.append(el('span', 'dsc-head-note', `${T('withSubs')} ${family.count} ${T('subCount')}`));
            card.append(title, head);
            // one stacked bar for where the tokens went, its parts named in the grid under it
            const parts = [];
            if (readRow)
                parts.push({ label: readRow.label, value: all.read, tone: 'read' });
            if (writeRow)
                parts.push({ label: writeRow.label, value: all.write, tone: 'write' });
            if (uncRow)
                parts.push({ label: uncRow.label, value: all.uncached, tone: 'unc' });
            if (outRow)
                parts.push({ label: outRow.label, value: all.out, tone: 'out' });
            const sbar = el('div', 'dsc-sbar');
            for (const p of parts) {
                if (!(p.value > 0))
                    continue;
                const i = el('i');
                i.dataset.tone = p.tone;
                i.style.flexGrow = String(p.value);
                i.title = `${bare(p.label)} ${fmtFull(p.value)} tok`;
                sbar.append(i);
            }
            card.append(sbar, rule());
            card.append(grid(parts.map((p) => {
                const c = cell(bare(p.label), compact(p.value), 'tok', `${fmtFull(p.value)} tok`);
                c.dataset.tone = p.tone;
                return c;
            })));
            if (sub) {
                card.append(rule(), duo({ label: T('agent'), text: compact(ownTotal), v: ownTotal }, { label: `${T('subs')} (${family.count})`, text: compact(subTotal), v: subTotal }));
            }
            const linkable = canOpenProfile();
            if (period.today !== null || period.month !== null || linkable) {
                const foot = el('div', 'dsc-pfoot');
                const cells = [];
                if (period.today !== null)
                    cells.push(cell(T('today'), compact(period.today), 'tok', `${fmtFull(period.today)} tok`));
                if (period.month !== null)
                    cells.push(cell(T('month'), compact(period.month), 'tok', `${fmtFull(period.month)} tok`));
                const pc = el('div', 'dsc-pcells');
                pc.append(...cells);
                foot.append(pc);
                if (linkable) {
                    const link = el('button', 'dsc-link', `${T('stats')} ›`);
                    link.setAttribute('type', 'button');
                    // the details open in a dialog over the page: dsh-home-stats' usage card when that plugin is on
                    // (it answers the event), else this bundle's own (usage-details); the profile page only without both
                    link.addEventListener('click', () => {
                        document.body.click();
                        const ev = new CustomEvent('dsh-home-stats:open', { cancelable: true });
                        if (!window.dispatchEvent(ev))
                            return;
                        const details = kit.usageDetails;
                        if (details && period.snap)
                            details.open(period.snap, openProfile);
                        else
                            openProfile();
                    });
                    foot.append(link);
                }
                card.append(rule(), foot);
            }
        }
        async function loadSteps() {
            if (!current.id)
                return null;
            try {
                const res = await fetch('api/composer-display/speed', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    credentials: 'same-origin',
                    body: JSON.stringify({ sessionId: current.id }),
                });
                if (!res.ok)
                    return null;
                const payload = await res.json();
                const got = payload && payload.ok === true && Array.isArray(payload.value?.steps) ? payload.value.steps : null;
                if (got) {
                    cache.id = current.id;
                    cache.steps = got;
                    cache.at = Date.now();
                }
                return got;
            }
            catch {
                return null;
            }
        }
        async function loadFamily() {
            if (!current.id)
                return;
            try {
                const res = await fetch('api/composer-display/usage', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    credentials: 'same-origin',
                    body: JSON.stringify({ sessionId: current.id }),
                });
                const payload = res.ok ? await res.json() : null;
                const v = payload && payload.ok === true ? payload.value : null;
                if (v && v.sub) {
                    family.id = current.id;
                    family.count = Number(v.sub.count) || 0;
                    family.sub = v.sub.buckets;
                    family.at = Date.now();
                }
            }
            catch { }
        }
        /** Today / this month tokens across the profile, from dsh-profile-stats' own snapshot when that plugin is installed. */
        function loadPeriod() {
            if (period.inflight)
                return period.inflight;
            if (Date.now() - period.at < 60000)
                return Promise.resolve();
            period.at = Date.now();
            period.inflight = (async () => {
                try {
                    const res = await fetch('api/dsh-profile-stats/snapshot', { credentials: 'same-origin' });
                    const snap = res.ok ? await res.json() : null;
                    if (!snap || !Array.isArray(snap.daily))
                        throw new Error('no snapshot');
                    const d = new Date();
                    const p2 = (n) => String(n).padStart(2, '0');
                    const month = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
                    const today = `${month}-${p2(d.getDate())}`;
                    let t = 0;
                    let m = 0;
                    for (const e of snap.daily) {
                        const key = String(e?.date ?? e?.day ?? '');
                        const tokens = Number(e?.tokens) || 0;
                        if (key === today)
                            t += tokens;
                        if (key.startsWith(month))
                            m += tokens;
                    }
                    period.today = t;
                    period.month = m;
                    period.snap = snap;
                    period.ok = true;
                }
                catch {
                    // not installed, or a hiccup: ask again in 10 s rather than a minute
                    period.at = Date.now() - 50000;
                }
                finally {
                    period.inflight = null;
                }
            })();
            return period.inflight;
        }
        const watchers = new Map();
        function enhance(panel, dl) {
            if (watchers.has(panel))
                return;
            const usage = dl.hasAttribute('data-session-stats-usage');
            panel.setAttribute('data-dsc', usage ? 'usage' : 'activity');
            const card = el('div', 'dsc-card');
            dl.insertAdjacentElement('beforebegin', card);
            let steps = cache.id === current.id ? cache.steps : null;
            let timer = 0;
            let dead = false;
            const draw = () => {
                const fresh = el('div');
                const total = panel.querySelector('[class*=_titleValue]')?.textContent || '';
                if (usage)
                    drawUsage(fresh, rowsOf(dl), total, panel);
                else
                    drawActivity(fresh, rowsOf(dl), steps);
                card.replaceChildren(...Array.from(fresh.childNodes));
            };
            const refresh = () => {
                if (usage) {
                    void Promise.all([loadFamily(), loadPeriod()]).then(() => { if (!dead && panel.isConnected)
                        draw(); });
                    return;
                }
                void loadSteps().then((s) => {
                    if (dead || !panel.isConnected)
                        return;
                    steps = s;
                    draw();
                });
            };
            draw();
            refresh();
            // dsh rewrites the rows while a turn runs: redraw from them, and refetch the trend a beat later
            const mo = new MutationObserver(() => {
                draw();
                window.clearTimeout(timer);
                timer = window.setTimeout(refresh, 700);
            });
            mo.observe(dl, { childList: true, subtree: true, characterData: true });
            const tv = panel.querySelector('[class*=_titleValue]');
            if (tv)
                mo.observe(tv, { childList: true, subtree: true, characterData: true });
            watchers.set(panel, { mo, stop: () => { dead = true; window.clearTimeout(timer); } });
        }
        const sweep = () => {
            for (const [panel, w] of watchers)
                if (!panel.isConnected) {
                    w.mo.disconnect();
                    w.stop();
                    watchers.delete(panel);
                }
        };
        function scan(root) {
            for (const dl of Array.from(root.querySelectorAll(DL))) {
                const panel = dl.parentElement;
                if (panel && panel.getAttribute('role') === 'dialog')
                    enhance(panel, dl);
            }
            sweep();
        }
        /**
         * The pills keep dsh's button and label (and its full aria-label); only what they show is shortened,
         * through a data attribute the stylesheet prints in the label's place:
         *   activity  "1 轮 10 步 · 232 tok/s"   → "232 tok/s"
         *   usage     "186K tok · 缓存命中 91%"   → "186K · 91%"
         * dsh's text nodes are never touched, so React keeps owning them.
         */
        const SHORT = 'data-dsc-short';
        const shorten = (kind, label) => {
            const parts = [];
            for (const n of Array.from(label.childNodes)) {
                if (n.nodeType === 1 && /_sep/.test(n.className || ''))
                    continue;
                const t = (n.textContent || '').trim();
                if (t)
                    parts.push(t);
            }
            if (kind === 'activity')
                return parts.find((p) => /\/s\s*$/i.test(p)) || '';
            const amount = parts.find((p) => /^[\d.,]+\s*[KM]?\s*tok/i.test(p));
            const pct = parts.map((p) => /([\d.]+)\s*%/.exec(p)).find(Boolean);
            if (!amount)
                return '';
            const a = amount.replace(/\s*tok(en)?s?\s*$/i, '');
            return pct ? `${a} · ${pct[1]}%` : a;
        };
        let pillFrame = 0;
        const syncPills = () => {
            pillFrame = 0;
            for (const btn of Array.from(document.querySelectorAll('[data-composer-stat=activity] > button, [data-composer-stat=usage] > button'))) {
                const kind = btn.parentElement?.getAttribute('data-composer-stat') || '';
                const label = btn.querySelector('[class*=_label]');
                const short = label ? shorten(kind, label) : '';
                if (short) {
                    if (btn.getAttribute(SHORT) !== short)
                        btn.setAttribute(SHORT, short);
                }
                else if (btn.hasAttribute(SHORT))
                    btn.removeAttribute(SHORT);
            }
        };
        const queuePills = () => { if (!pillFrame)
            pillFrame = requestAnimationFrame(syncPills); };
        /** Renders nothing: it only tells this part which session the composer belongs to. */
        function Beacon(props) {
            const id = typeof props.sessionId === 'string' ? props.sessionId : '';
            useEffect(() => {
                current.id = id;
                return () => { if (current.id === id)
                    current.id = ''; };
            }, [id]);
            return null;
        }
        return {
            inject: ['slots'],
            apply(ctx) {
                layoutRef.get = () => { try {
                    return ctx.get('layout');
                }
                catch {
                    return null;
                } };
                sheet.ensure();
                ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
                    name: 'conversation.composer.dock',
                    id: 'dsh-stat-cards-session',
                    order: 9999,
                    label: () => '',
                }, Beacon));
                const top = new MutationObserver((recs) => {
                    for (const r of recs)
                        for (const n of Array.from(r.addedNodes))
                            if (n.nodeType === 1)
                                scan(n);
                    sweep();
                });
                top.observe(document.body, { childList: true });
                // the speed data is fetched as the pointer reaches the pill, so it is usually in hand by the click
                const warm = (e) => {
                    const el = e.target;
                    if (el && el.closest && el.closest('[data-composer-stat=activity]') && Date.now() - cache.at > 3000)
                        void loadSteps();
                    if (el && el.closest && el.closest('[data-composer-stat=usage]') && Date.now() - family.at > 3000)
                        void Promise.all([loadFamily(), loadPeriod()]);
                };
                document.addEventListener('pointerover', warm, true);
                // the pills' text changes while a turn runs: re-shorten on the next frame after any change
                const pills = new MutationObserver(queuePills);
                pills.observe(document.body, { childList: true, subtree: true, characterData: true });
                syncPills();
                scan(document);
                ctx.effect(() => () => {
                    top.disconnect();
                    document.removeEventListener('pointerover', warm, true);
                    pills.disconnect();
                    if (pillFrame)
                        cancelAnimationFrame(pillFrame);
                    for (const b of Array.from(document.querySelectorAll(`[${SHORT}]`)))
                        b.removeAttribute(SHORT);
                    for (const [panel, w] of watchers) {
                        w.mo.disconnect();
                        w.stop();
                        panel.removeAttribute('data-dsc');
                        panel.querySelector(':scope > .dsc-card')?.remove();
                    }
                    watchers.clear();
                    sheet.remove();
                }, 'stat-cards: observers and styles');
            },
        };
    },
});

// ===== src/parts/11-peak-hours.js
"use strict";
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
        const sheet = kit.sheet('peak-hours', CSS_PEAK_HOURS);
        // ---------------------------------------------------------------- the schedule (hard-coded for now)
        // Beijing time, Monday to Friday except China's statutory holidays: 9:00–12:00 and 14:00–18:00
        // are peak; every other hour, weekends and holidays all day, is off-peak (half price).
        const PEAK = [[9 * 60, 12 * 60], [14 * 60, 18 * 60]];
        const COUNTDOWN_S = 60 * 60;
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
        ]);
        const BJ = 8 * 3600e3;
        const DAY = 86400e3;
        /** The Beijing calendar day that contains t: its midnight (as a UTC instant), date key and weekday. */
        const bjDay = (t) => {
            const local = t + BJ;
            const mid = Math.floor(local / DAY) * DAY;
            const d = new Date(mid);
            const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
            return { start: mid - BJ, key, dow: d.getUTCDay() };
        };
        const workday = (day) => day.dow >= 1 && day.dow <= 5 && !HOLIDAYS.has(day.key);
        /** Peak or not at t, and when that next changes. */
        function phase(t) {
            let day = bjDay(t);
            // the boundaries from t on, day by day; a long holiday is at most a couple of weeks
            for (let i = 0; i < 40; i++) {
                if (workday(day)) {
                    for (const [a, b] of PEAK) {
                        const from = day.start + a * 60e3;
                        const to = day.start + b * 60e3;
                        if (t < from)
                            return { peak: false, until: from };
                        if (t < to)
                            return { peak: true, until: to };
                    }
                }
                day = bjDay(day.start + DAY + 1);
            }
            return { peak: false, until: Infinity };
        }
        const zh = {
            peak: '峰', off: '谷', title: '峰谷时段',
            toOff: '距空闲还有', toPeak: '距高峰还有', day: '天',
            at: '{when} 切换',
            peakLong: '高峰', offLong: '空闲',
            today: '今天 ', tomorrow: '明天 ', wd: '周日 ,周一 ,周二 ,周三 ,周四 ,周五 ,周六 ',
        };
        const en = {
            peak: 'Peak', off: 'Off', title: 'Peak / off-peak',
            toOff: 'Off-peak in', toPeak: 'Peak in', day: 'd',
            at: 'switches {when}',
            peakLong: 'Peak', offLong: 'Off-peak',
            today: '', tomorrow: 'Tmrw ', wd: 'Sun ,Mon ,Tue ,Wed ,Thu ,Fri ,Sat ',
        };
        const words = () => (/^zh/i.test(document.documentElement.lang || navigator.language || 'zh') ? zh : en);
        const clock = (s) => {
            const h = Math.floor(s / 3600);
            const m = Math.floor((s % 3600) / 60);
            const r = s % 60;
            const mm = String(m).padStart(h ? 2 : 1, '0');
            return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
        };
        /** The time left as the card's big number (h:mm:ss) and, past a day, the day count before it. */
        const leftParts = (s) => {
            const d = Math.floor(s / 86400);
            const rest = s % 86400;
            const hms = `${Math.floor(rest / 3600)}:${String(Math.floor((rest % 3600) / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`;
            return { d, hms };
        };
        /** When the next switch happens, in Beijing time: 今天 12:00 / 明天 09:00 / 周一 09:00. */
        const whenOf = (until, now) => {
            const w = words();
            const at = bjDay(until);
            const local = new Date(until + BJ);
            const hm = `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
            const days = Math.round((at.start - bjDay(now).start) / DAY);
            const day = days === 0 ? w.today : days === 1 ? w.tomorrow : String(w.wd).split(',')[at.dow];
            return `${day}${hm}`;
        };
        // ---------------------------------------------------------------- the tooltip
        let tip = null;
        let tipFor = null;
        function paintTip(now) {
            if (!tip || !tipFor)
                return;
            if (!tipFor.isConnected || !tipFor.hasAttribute('data-dpk')) {
                hideTip();
                return;
            }
            const w = words();
            const ph = phase(now);
            const left = Math.max(0, Math.ceil((ph.until - now) / 1000));
            tip.dataset.kind = ph.peak ? 'peak' : 'off';
            // the 会话统计 card's layout, kept to what matters: title row with the period as a tag, the time left and when it switches
            const q = (c) => tip.querySelector(c);
            const lp = Number.isFinite(left) ? leftParts(left) : null;
            q('.dpk-cap').textContent = ph.peak ? w.toOff : w.toPeak;
            q('.dpk-num').textContent = lp ? lp.hms : '—';
            q('.dpk-days').textContent = lp && lp.d ? `${lp.d}` : '';
            q('.dpk-dayu').textContent = lp && lp.d ? w.day : '';
            // a tabular "1" sits centred in a full digit's width, so it starts visibly right of the caption above
            q('.dpk-big').toggleAttribute('data-lead1', (lp ? (lp.d ? String(lp.d) : lp.hms) : '').startsWith('1'));
            q('.dpk-title-r').textContent = ph.peak ? w.peakLong : w.offLong;
            q('.dpk-when').textContent = Number.isFinite(ph.until) ? w.at.replace('{when}', whenOf(ph.until, now)) : '';
            const r = tipFor.getBoundingClientRect();
            const tw = tip.offsetWidth;
            const x = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8));
            tip.style.left = `${x}px`;
            tip.style.bottom = `${window.innerHeight - r.top + 8}px`;
        }
        function showTip(badge) {
            if (!tip) {
                tip = document.createElement('div');
                tip.className = 'dpk-tip notranslate';
                tip.setAttribute('translate', 'no');
                tip.setAttribute('role', 'tooltip');
                const w = words();
                tip.innerHTML = `<div class="dpk-title"><span class="dpk-title-l"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span></span><span class="dpk-title-r"></span></div>`
                    + `<div class="dpk-head"><div class="dpk-head-l"><span class="dpk-cap"></span><div class="dpk-big"><span class="dpk-days"></span><small class="dpk-dayu"></small><span class="dpk-num"></span></div></div><span class="dpk-when"></span></div>`;
                tip.querySelector('.dpk-title-l > span').textContent = w.title;
                document.body.append(tip);
            }
            tipFor = badge;
            paintTip(Date.now());
        }
        function hideTip() {
            tip?.remove();
            tip = null;
            tipFor = null;
        }
        // ---------------------------------------------------------------- which providers are DeepSeek's own
        // Settings → 模型 shows a delete button only for a provider written in the user's own settings layer
        // and absent from dsh's base layer (or, for the account login, never); the rest are the official ones.
        const FALLBACK = new Set(['deepseek-account', 'deepseek']);
        let official = FALLBACK;
        const hasPath = (v, path) => {
            let cur = v;
            for (const k of path) {
                if (cur === null || typeof cur !== 'object' || !(k in cur))
                    return false;
                cur = cur[k];
            }
            return true;
        };
        async function loadOfficial(ctx) {
            try {
                const forms = ctx.get('configForms');
                const listed = await ctx.remote.llm.listConfigurableProviders();
                if (!listed?.ok || !forms?.describe)
                    return;
                const face = forms.describe();
                await face.ensure?.();
                const view = face.getSnapshot?.()?.view;
                if (!view)
                    return;
                const byNs = new Map((view.namespaces || []).map((n) => [n.ns, n]));
                const next = new Set();
                for (const e of listed.value) {
                    const path = e.settingsPath || [];
                    const ns = byNs.get(e.settingsNs);
                    if (!path.length || (ns && hasPath(ns.base, path)))
                        next.add(e.provider);
                }
                // DeepSeek's own only: a provider dsh ships for another vendor isn't priced by this schedule
                official = new Set([...next].filter((id) => FALLBACK.has(id)));
            }
            catch { /* keep the last answer */ }
        }
        // ---------------------------------------------------------------- the badge
        const TRIGGER = '.dmd-mtrigger';
        const BADGE = '.dmd-mtrigger > .dmd-pre';
        function paint() {
            const now = Date.now();
            const ph = phase(now);
            const left = Math.max(0, Math.ceil((ph.until - now) / 1000));
            const w = words();
            const kind = ph.peak ? 'peak' : 'off';
            const text = left <= COUNTDOWN_S ? `${w[kind]} ${clock(left)}` : w[kind];
            for (const badge of document.querySelectorAll(BADGE)) {
                const on = official.has(badge.parentElement?.getAttribute('data-provider') || '');
                if (!on) {
                    clear(badge);
                    continue;
                }
                if (badge.getAttribute('data-dpk') !== kind)
                    badge.setAttribute('data-dpk', kind);
                if (badge.textContent !== text)
                    badge.textContent = text;
                badge.toggleAttribute('data-dpk-soon', left <= COUNTDOWN_S);
                // an empty title keeps the button's own (the model name) from showing over the badge
                if (badge.getAttribute('title') !== '')
                    badge.setAttribute('title', '');
            }
            paintTip(now);
        }
        function clear(badge) {
            if (!badge.hasAttribute('data-dpk'))
                return;
            for (const a of ['data-dpk', 'data-dpk-soon', 'title'])
                badge.removeAttribute(a);
            badge.textContent = '';
            if (tipFor === badge)
                hideTip();
        }
        return {
            inject: ['remote', 'remote.llm'],
            apply(ctx) {
                sheet.ensure();
                loadOfficial(ctx).then(paint);
                // the badge follows the clock and any provider switch: one cheap pass a second
                const tick = setInterval(paint, 1000);
                const reload = setInterval(() => loadOfficial(ctx), 5 * 60e3);
                const unsub = kit.dom.subscribe((recs) => { if (kit.dom.mounts(recs, TRIGGER))
                    paint(); });
                const over = (e) => {
                    const b = e.target?.closest?.(BADGE);
                    if (b && b.hasAttribute('data-dpk')) {
                        if (tipFor !== b)
                            showTip(b);
                    }
                    else if (tipFor)
                        hideTip();
                };
                const out = (e) => { if (tipFor && !e.relatedTarget?.closest?.(BADGE))
                    hideTip(); };
                document.addEventListener('pointerover', over, true);
                document.addEventListener('mouseout', out, true);
                paint();
                ctx.effect(() => () => {
                    clearInterval(tick);
                    clearInterval(reload);
                    unsub();
                    document.removeEventListener('pointerover', over, true);
                    document.removeEventListener('mouseout', out, true);
                    hideTip();
                    for (const b of document.querySelectorAll(BADGE))
                        clear(b);
                    sheet.remove();
                }, 'peak-hours: clock and badge');
            },
        };
    },
});

// ===== src/parts/12-usage-details.js
"use strict";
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
        const sheet = kit.sheet('usage-details', CSS_USAGE_DETAILS);
        const SVG = 'http://www.w3.org/2000/svg';
        const zh = () => /^zh/i.test(document.documentElement.lang || navigator.language || '');
        const T = (k) => {
            const d = {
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
            };
            return d[k][zh() ? 0 : 1];
        };
        const el = (tag, cls, text) => {
            const e = document.createElement(tag);
            if (cls)
                e.className = cls;
            if (text !== undefined)
                e.textContent = text;
            return e;
        };
        const compact = (n) => {
            const a = Math.abs(n);
            if (a >= 1e9)
                return `${(n / 1e9).toFixed(2)}B`;
            if (a >= 1e6)
                return `${(n / 1e6).toFixed(2)}M`;
            if (a >= 1e3)
                return `${(n / 1e3).toFixed(1)}K`;
            return String(Math.round(n));
        };
        const full = (n) => Math.round(n).toLocaleString('en-US');
        const p2 = (n) => String(n).padStart(2, '0');
        const keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
        const dayLabel = (key) => {
            const [, m, d] = key.split('-').map(Number);
            return zh() ? `${m}月${d}日` : `${m}/${d}`;
        };
        const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
        let open = null;
        function close() {
            if (!open)
                return;
            open.off();
            open.root.remove();
            open = null;
        }
        function stat(label, v) {
            const c = el('div', 'dud-stat');
            c.title = `${full(v)} tok`;
            c.append(el('span', 'k', label));
            const val = el('span', 'v', compact(v));
            val.append(el('i', undefined, 'tok'));
            c.append(val);
            return c;
        }
        function chart(days, todayKey) {
            const box = el('div', 'dud-chart');
            const head = el('div', 'dud-chart-head');
            const left = el('span', 'k', T('days30'));
            const right = el('span', 'v');
            head.append(left, right);
            const max = Math.max(1, ...days.map((d) => d.tokens));
            const active = days.filter((d) => d.tokens > 0);
            const avg = active.length ? days.reduce((s, d) => s + d.tokens, 0) / days.length : 0;
            const peak = days.reduce((a, d) => (d.tokens > a.tokens ? d : a), days[0]);
            const idle = () => { right.textContent = `${T('avg')} ${compact(avg)} · ${T('peakDay')} ${compact(peak.tokens)}`; };
            idle();
            const W = 520;
            const H = 96;
            const gap = 3;
            const bw = (W - gap * (days.length - 1)) / days.length;
            const svg = document.createElementNS(SVG, 'svg');
            svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.classList.add('dud-bars');
            days.forEach((d, i) => {
                const g = document.createElementNS(SVG, 'g');
                const x = i * (bw + gap);
                const hit = document.createElementNS(SVG, 'rect');
                hit.setAttribute('x', String(x));
                hit.setAttribute('y', '0');
                hit.setAttribute('width', String(bw));
                hit.setAttribute('height', String(H));
                hit.setAttribute('class', 'hit');
                const h = d.tokens > 0 ? Math.max(2, (d.tokens / max) * (H - 2)) : 1;
                const bar = document.createElementNS(SVG, 'rect');
                bar.setAttribute('x', String(x));
                bar.setAttribute('y', String(H - h));
                bar.setAttribute('width', String(bw));
                bar.setAttribute('height', String(h));
                bar.setAttribute('rx', '2');
                bar.setAttribute('class', `bar${d.key === todayKey ? ' today' : ''}${d.tokens > 0 ? '' : ' none'}`);
                g.append(hit, bar);
                g.addEventListener('mouseenter', () => { g.classList.add('on'); right.textContent = `${dayLabel(d.key)} · ${compact(d.tokens)} tok`; });
                g.addEventListener('mouseleave', () => { g.classList.remove('on'); idle(); });
                svg.append(g);
            });
            const axis = el('div', 'dud-axis');
            axis.append(el('span', undefined, dayLabel(days[0].key)), el('span', undefined, dayLabel(days[days.length - 1].key)));
            box.append(head, svg, axis);
            return box;
        }
        function mix(month) {
            const sum = { read: 0, unc: 0, write: 0, out: 0 };
            for (const e of month) {
                sum.read += num(e.cacheReadTokens);
                sum.unc += num(e.inputTokens);
                sum.write += num(e.cacheWriteTokens);
                sum.out += num(e.outputTokens);
            }
            const parts = ['read', 'unc', 'write', 'out'].map((k) => ({ k, v: sum[k] })).filter((p) => p.v > 0);
            const total = parts.reduce((s, p) => s + p.v, 0);
            if (!total)
                return null;
            const box = el('div', 'dud-sec');
            box.append(el('div', 'dud-sec-head', T('mix')));
            const bar = el('div', 'dud-mixbar');
            for (const p of parts) {
                const seg = el('i');
                seg.dataset.tone = p.k;
                seg.style.flexGrow = String(p.v);
                seg.title = `${T(p.k)} ${full(p.v)} tok`;
                bar.append(seg);
            }
            const legend = el('div', 'dud-legend');
            for (const p of parts) {
                const row = el('div', 'dud-lg');
                row.dataset.tone = p.k;
                row.title = `${full(p.v)} tok`;
                row.append(el('span', 'k', T(p.k)), el('span', 'v', compact(p.v)), el('span', 'pct', `${Math.round((p.v / total) * 100)}%`));
                legend.append(row);
            }
            box.append(bar, legend);
            return box;
        }
        function models(month) {
            const by = {};
            for (const e of month)
                for (const [m, v] of Object.entries(e.byModel || {}))
                    by[m] = (by[m] || 0) + num(v);
            const list = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
            if (!list.length)
                return null;
            const top = list.slice(0, 5);
            const rest = list.slice(5).reduce((s, [, v]) => s + v, 0);
            if (rest > 0)
                top.push([zh() ? '其他' : 'Other', rest]);
            const max = top[0][1];
            const box = el('div', 'dud-sec');
            box.append(el('div', 'dud-sec-head', T('models')));
            for (const [m, v] of top) {
                const row = el('div', 'dud-model');
                row.title = `${full(v)} tok`;
                const name = el('span', 'nm', m);
                const track = el('span', 'track');
                const fill = el('i');
                fill.style.width = `${Math.max(2, (v / max) * 100)}%`;
                track.append(fill);
                row.append(name, track, el('span', 'v', compact(v)));
                box.append(row);
            }
            return box;
        }
        function show(snap, openProfile) {
            close();
            sheet.ensure();
            const daily = Array.isArray(snap?.daily) ? snap.daily : [];
            const byKey = new Map();
            for (const e of daily)
                byKey.set(String(e?.date ?? e?.day ?? ''), e);
            const now = new Date();
            const todayKey = keyOf(now);
            const monthKey = todayKey.slice(0, 7);
            const days = [];
            for (let i = 29; i >= 0; i--) {
                const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
                const key = keyOf(d);
                days.push({ key, tokens: num(byKey.get(key)?.tokens) });
            }
            const month = daily.filter((e) => String(e?.date ?? '').startsWith(monthKey));
            const sumOf = (list) => list.reduce((s, e) => s + num(e?.tokens), 0);
            const week = days.slice(-7).reduce((s, d) => s + d.tokens, 0);
            const all = num(snap?.totals?.tokens) || sumOf(daily);
            const root = el('div', 'dud-layer notranslate');
            root.setAttribute('translate', 'no');
            const dlg = el('div', 'dud-dialog');
            dlg.setAttribute('role', 'dialog');
            dlg.setAttribute('aria-modal', 'true');
            dlg.setAttribute('aria-label', T('title'));
            const head = el('div', 'dud-head');
            head.append(el('span', 'dud-title', T('title')));
            const x = el('button', 'dud-x');
            x.setAttribute('type', 'button');
            x.setAttribute('aria-label', T('close'));
            x.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
            x.addEventListener('click', close);
            head.append(x);
            const stats = el('div', 'dud-stats');
            stats.append(stat(T('today'), num(byKey.get(todayKey)?.tokens)), stat(T('week'), week), stat(T('month'), sumOf(month)), stat(T('all'), all));
            dlg.append(head, stats);
            if (daily.length) {
                dlg.append(chart(days, todayKey));
                const mx = mix(month);
                const md = models(month);
                if (mx || md) {
                    const cols = el('div', 'dud-cols');
                    if (mx)
                        cols.append(mx);
                    if (md)
                        cols.append(md);
                    dlg.append(cols);
                }
            }
            else {
                dlg.append(el('div', 'dud-empty', T('empty')));
            }
            if (openProfile) {
                const foot = el('div', 'dud-foot');
                const link = el('button', 'dud-link', `${T('profile')} →`);
                link.setAttribute('type', 'button');
                link.addEventListener('click', () => { close(); openProfile(); });
                foot.append(link);
                dlg.append(foot);
            }
            root.append(dlg);
            root.addEventListener('mousedown', (e) => { if (e.target === root)
                close(); });
            const onKey = (e) => { if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
            } };
            document.addEventListener('keydown', onKey, true);
            document.body.append(root);
            x.focus({ preventScroll: true });
            open = { root, off: () => document.removeEventListener('keydown', onKey, true) };
        }
        return {
            inject: [],
            apply(ctx) {
                kit.usageDetails = { open: show, close };
                ctx.effect(() => () => { close(); sheet.remove(); if (kit.usageDetails?.open === show)
                    delete kit.usageDetails; }, 'usage-details: dialog');
            },
        };
    },
});

// ===== src/parts/13-context-panel.js
"use strict";
/*!
 * context-panel — the composer's context panel (上下文已用) opens to the left of its chip instead of to
 * the right: its right edge lines up with the chip's. CSS only; see styles/13-context-panel.scss.
 */
part({
    id: 'context-panel',
    factory(require, kit) {
        const sheet = kit.sheet('context-panel', CSS_CONTEXT_PANEL);
        return {
            inject: [],
            apply(ctx) {
                ctx.effect(() => { sheet.ensure(); return sheet.remove; }, 'context-panel: styles');
            },
        };
    },
});

// ===== src/parts/14-context-ring.js
"use strict";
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
        const { React, h, portal: toBody } = kit;
        const { useState, useEffect, useRef, useCallback, useSyncExternalStore, useLayoutEffect } = React;
        const sheet = kit.sheet('context-ring', CSS_CONTEXT_RING);
        const NS = 'composer-context';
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
        };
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
        };
        /** The English term each name gets beside it in a non-English UI. */
        const TERM = Object.fromEntries(Object.keys(en).filter((k) => /^[gc]\./.test(k)).map((k) => [k, en[k]]));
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
        };
        const GROUPS = [
            { key: 'system', color: '#8E99AB', cats: ['system'] },
            { key: 'systemTools', color: '#4E79A7', cats: ['systemTools'] },
            { key: 'mcpTools', color: '#A0CBE8', cats: ['mcpTools'] },
            { key: 'skills', color: '#EDC948', cats: ['skills'] },
            { key: 'memory', color: '#B6992D', cats: ['memory'] },
            { key: 'messages', color: '#9D7BD8', cats: ['user', 'assistantText', 'reasoning', 'toolCalls', 'toolResults', 'injected', 'summary', 'other'] },
        ];
        const fmt = (text, params) => String(text).replace(/\{(\w+)\}/g, (_, k) => (params && params[k] !== undefined ? String(params[k]) : `{${k}}`));
        function fmtK(n) {
            if (typeof n !== 'number' || !Number.isFinite(n))
                return '—';
            const a = Math.abs(n);
            if (a < 1000)
                return String(Math.round(n));
            if (a < 1e6)
                return `${(n / 1000).toFixed(a < 10000 ? 2 : 1).replace(/\.?0+$/, '')}k`;
            return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
        }
        const fmtInt = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n).toLocaleString() : '—');
        const pct = (part, whole, digits = 1) => (!whole || !Number.isFinite(part) ? '—' : `${(part / whole * 100).toFixed(digits)}%`);
        async function fetchContext(sessionId) {
            const res = await fetch('api/composer-display/context', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ sessionId }),
            });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            const payload = await res.json();
            if (!payload || payload.ok !== true)
                throw new Error(payload?.error?.message || 'request failed');
            return payload.value;
        }
        /** Category totals plus the derived buffer / free figures. */
        function summarize(data) {
            const byCat = {};
            for (const c of data?.categories || [])
                byCat[c.key] = c;
            const used = data?.measured?.totalTokens ?? 0;
            const win = data?.contextWindow ?? 0;
            const comp = data?.compaction;
            const buffer = comp && comp.auto && typeof comp.bufferTokens === 'number' ? comp.bufferTokens : 0;
            const free = win ? Math.max(0, win - used - buffer) : 0;
            return { byCat, used, win, buffer, free, comp };
        }
        const useLocaleTick = (ctx) => useSyncExternalStore(useCallback((fn) => ctx.locale.subscribe(fn), [ctx]), () => ctx.locale.getSnapshot());
        /** Projection selector that never throws and works when the host gives no hook. */
        function useSafeProjection(props, name) {
            const hook = typeof props.useProjection === 'function' ? props.useProjection : null;
            try {
                return hook ? hook(name) : null;
            }
            catch {
                return null;
            }
        }
        function useContext(sessionId, liveKey, active, pollMs) {
            const [state, setState] = useState({ data: null, error: null, loading: false });
            const [nonce, setNonce] = useState(0);
            const has = useRef(false);
            useEffect(() => {
                if (!active || !sessionId)
                    return undefined;
                let dead = false;
                const run = () => {
                    setState((s) => ({ ...s, loading: true }));
                    fetchContext(sessionId).then((data) => { if (!dead) {
                        has.current = true;
                        setState({ data, error: null, loading: false });
                    } }, (e) => { if (!dead)
                        setState((s) => ({ ...s, error: String(e?.message || e), loading: false })); });
                };
                const timer = setTimeout(run, has.current ? 450 : 0);
                const poll = pollMs ? setInterval(run, pollMs) : undefined;
                return () => {
                    dead = true;
                    clearTimeout(timer);
                    if (poll)
                        clearInterval(poll);
                };
            }, [sessionId, liveKey, active, nonce, pollMs]);
            const data = state.data && state.data.sessionId === sessionId ? state.data : null;
            return { data, error: state.error, loading: state.loading, reload: () => setNonce((n) => n + 1) };
        }
        const reducedMotion = () => {
            try {
                return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            }
            catch {
                return false;
            }
        };
        /** Eases a number toward its target (from 0 on mount, then from wherever it is on each change). */
        function useCountUp(target, ms) {
            const [v, setV] = useState(() => (reducedMotion() ? target : 0));
            const cur = useRef(v);
            useEffect(() => {
                if (reducedMotion()) {
                    cur.current = target;
                    setV(target);
                    return undefined;
                }
                const from = cur.current;
                const start = performance.now();
                let raf = 0;
                const step = (now) => {
                    const p = Math.min(1, (now - start) / ms);
                    cur.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
                    setV(cur.current);
                    if (p < 1)
                        raf = requestAnimationFrame(step);
                };
                raf = requestAnimationFrame(step);
                return () => cancelAnimationFrame(raf);
            }, [target]);
            return v;
        }
        function Ring({ ratio, warn }) {
            const size = 14;
            const stroke = 2;
            const r = (size - stroke) / 2;
            const c = 2 * Math.PI * r;
            const v = Math.max(0, Math.min(1, ratio || 0));
            const color = warn === 2 ? 'var(--dsw-alias-state-error-primary)' : warn === 1 ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-state-business-primary)';
            return h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': true, style: { flex: 'none' } }, h('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--dsw-alias-border-l2)', strokeWidth: stroke }), h('circle', {
                cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, strokeWidth: stroke,
                strokeDasharray: `${c * v} ${c}`, strokeLinecap: 'round',
                transform: `rotate(-90 ${size / 2} ${size / 2})`,
            }));
        }
        function Chevron({ open }) {
            return h('span', { className: `dcl-chev${open ? ' open' : ''}`, 'aria-hidden': true }, h('svg', { width: 10, height: 10, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M9 6l6 6-6 6' })));
        }
        /** A name, followed in a non-English UI by its muted English term. */
        function Name({ label, term }) {
            return h('span', { className: 'dcl-catname' }, h('span', { className: 'zh' }, label), term && term !== label ? h('span', { className: 'en' }, term) : null);
        }
        /** A dot for a group: its categories' colours in proportion, like a tiny pie. */
        function groupDot(children) {
            const total = children.reduce((a, c) => a + c.tokens, 0);
            if (children.length < 2 || !total)
                return { background: children[0]?.color || 'var(--dsw-alias-border-l3)' };
            let at = 0;
            const stops = children.map((c) => {
                const from = at;
                at += c.tokens / total * 360;
                return `${c.color} ${from}deg ${at}deg`;
            });
            return { background: `conic-gradient(${stops.join(',')})` };
        }
        function Body({ data, t }) {
            const s = summarize(data);
            const [hov, setHov] = useState(null);
            const [open, setOpen] = useState(() => new Set());
            const usedAnim = useCountUp(s.used, 700);
            const toggle = (k) => setOpen((o) => { const n = new Set(o); if (n.has(k))
                n.delete(k);
            else
                n.add(k); return n; });
            // in a non-English UI a name carries its English term; in English it stands alone
            const term = (key) => (t(key) !== en[key] ? TERM[key] : null);
            const named = (key) => h(Name, { label: t(key), term: term(key) });
            const catKey = (k) => (k === 'buffer' || k === 'free' ? `g.${k}` : `c.${k}`);
            // level 1: the groups; level 2: a group's categories (or the memory group's files)
            const memoryFiles = data.memoryFiles || [];
            const groups = GROUPS.map((g) => {
                const children = g.cats.map((k) => ({ key: k, color: CAT_COLOR[k], tokens: s.byCat[k]?.tokens || 0, count: s.byCat[k]?.count || 0 }))
                    .filter((c) => c.tokens > 0).sort((a, b) => b.tokens - a.tokens);
                const tokens = children.reduce((a, c) => a + c.tokens, 0);
                const files = g.key === 'memory' ? memoryFiles : [];
                return { key: g.key, color: g.color, tokens, children, files, cats: new Set(children.map((c) => c.key)), expandable: children.length > 1 || files.length > 0 };
            }).filter((g) => g.tokens > 0).sort((a, b) => b.tokens - a.tokens);
            const groupOf = {};
            for (const g of groups)
                for (const c of g.children)
                    groupOf[c.key] = g.key;
            const deferred = data.deferred || [];
            const defRows = ['mcpTools', 'systemTools'].map((k) => {
                const list = deferred.filter((d) => (d.kind === 'mcp') === (k === 'mcpTools'));
                return { key: `def-${k}`, cat: k, n: list.length, tokens: list.reduce((a, d) => a + (d.tokens || 0), 0) };
            }).filter((r) => r.n);
            const comp = s.comp;
            const m = data.measured || {};
            const src = m.usedSource || 'estimate';
            const auto = comp && comp.auto && typeof comp.thresholdTokens === 'number';
            const over = auto && comp.remainingTokens === 0;
            const caption = !comp ? t('pop.noCompaction') : !comp.auto ? t('pop.autoOff')
                : fmt(t(comp.engine === 'billion-context' ? 'pop.autoAtBili' : 'pop.autoAt'), { t: fmtK(comp.thresholdTokens) });
            const captionTip = [t(`pop.src.${src}`), m.rawTotalTokens > s.used * 1.05 ? fmt(t('pop.raw'), { t: fmtK(m.rawTotalTokens) }) : null].filter(Boolean).join(' · ');
            const tip = (k, tokens) => [`${t(catKey(k))} · ${fmtInt(Math.round(tokens))}`, fmt(t('pop.ofWin'), { p: pct(tokens, s.win) })].join(' · ');
            // a hovered group lights all of its segments; a hovered category lights its own and its group row
            const isOn = (k) => hov === k || (hov && groups.some((g) => g.key === hov && g.cats.has(k)));
            const hover = (k) => ({ onMouseEnter: () => setHov(k), onMouseLeave: () => setHov(null) });
            const seg = (k, tokens, extra = undefined) => ({ 'data-k': k, title: tip(k, tokens), className: [extra, isOn(k) ? 'on' : ''].filter(Boolean).join(' ') || undefined, ...hover(k) });
            const keyToggle = (k) => (e) => { if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle(k);
            } };
            let i = 0;
            const row = ({ k, lead, dotStyle, dotCls = 'dcl-dot', name, tokens, share, color, title, sub, on, onClick, expanded }) => h('div', {
                key: k, title,
                className: ['dcl-row', sub ? 'sub' : '', on ? 'on' : '', onClick ? 'tog' : ''].filter(Boolean).join(' '),
                style: { '--i': sub ? 0 : i++, '--cat': color || 'var(--dsw-alias-border-l3)' },
                ...(onClick ? { role: 'button', tabIndex: 0, 'aria-expanded': expanded, onClick, onKeyDown: keyToggle(k) } : null),
                ...hover(k),
            }, sub ? null : h('span', { className: dotCls, style: dotStyle }), h('span', { className: 'dcl-name' }, sub ? h('span', { className: dotCls, style: dotStyle }) : null, name, lead ? h('span', { className: 'lead' }, lead) : null), h('span', { className: 'dcl-num' }, fmtK(tokens)), h('span', { className: 'dcl-num dcl-muted' }, share));
            const lines = [];
            for (const g of groups) {
                const isOpen = open.has(g.key);
                const single = g.children.length === 1 ? g.children[0] : null;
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
                }));
                if (!isOpen)
                    continue;
                const kids = g.files.length
                    ? g.files.map((f) => row({ k: `file:${f.path}`, sub: true, dotStyle: { background: CAT_COLOR.memory }, color: CAT_COLOR.memory,
                        name: h('code', { className: 'dcl-file' }, f.path), tokens: f.tokens, share: pct(f.tokens, s.win), title: f.loads > 1 ? `${f.path} ×${f.loads}` : f.path,
                        on: hov === g.key }))
                    : g.children.map((c) => row({ k: c.key, sub: true, dotStyle: { background: c.color }, color: c.color,
                        name: named(`c.${c.key}`), tokens: c.tokens, share: pct(c.tokens, s.win),
                        title: c.count ? fmt(t('pop.items'), { n: c.count }) : undefined, on: isOn(c.key) }));
                lines.push(h('div', { key: `${g.key}-kids`, className: 'dcl-kids' }, kids));
            }
            return h(React.Fragment, null, h('div', { className: 'dcl-usage' }, h('span', { className: 'dcl-big' }, pct(usedAnim, s.win, 0)), h('span', { className: 'dcl-sub' }, ` ${t('pop.used')} `), h('span', { className: 'dcl-sub', style: { fontVariantNumeric: 'tabular-nums' } }, `${fmtK(usedAnim)} / ${fmtK(s.win)}`), auto ? h('span', { className: `dcl-chip${over ? ' warn' : ''}`, title: fmt(t('pop.until'), { t: fmtK(comp.remainingTokens) }) }, over ? t('pop.overShort') : fmt(t('pop.untilShort'), { t: fmtK(comp.remainingTokens) })) : null), s.win ? h('div', { className: 'dcl-bar', 'data-active': hov ? '' : undefined, 'aria-hidden': true }, groups.flatMap((g) => g.children).map((c) => h('span', { key: c.key, ...seg(c.key, c.tokens), style: { width: `${c.tokens / s.win * 100}%`, background: c.color } })), h('span', { key: 'free', ...seg('free', s.free, 'free'), style: { flex: '1 1 auto' } }), s.buffer > 0 ? h('span', { key: 'buffer', ...seg('buffer', s.buffer, 'dcl-hatch'), style: { width: `${s.buffer / s.win * 100}%` } }) : null) : null, h('div', { className: 'dcl-caption', title: captionTip }, caption, ' · ', t(`pop.srcShort.${src}`)), h('div', { className: 'dcl-rows', 'data-active': hov ? '' : undefined }, lines, h('div', { key: 'sep', className: 'dcl-sep', style: { '--i': i++ } }), s.buffer > 0 ? row({ k: 'buffer', dotCls: 'dcl-dot dcl-hatch', name: named('g.buffer'), tokens: s.buffer, share: pct(s.buffer, s.win), on: hov === 'buffer' }) : null, row({ k: 'free', dotCls: 'dcl-dot free', name: named('g.free'), tokens: s.free, share: pct(s.free, s.win), on: hov === 'free' }), defRows.map((r) => row({ k: r.key, dotCls: 'dcl-dot hollow', dotStyle: { borderColor: CAT_COLOR[r.cat] }, color: CAT_COLOR[r.cat],
                name: h(Name, { label: fmt(t('pop.deferredName'), { name: t(`g.${r.cat}`) }), term: term(`g.${r.cat}`) ? 'deferred' : null }),
                tokens: r.tokens, share: '—', title: fmt(t('pop.deferredTip'), { n: r.n }), on: hov === r.key }))));
        }
        function Card({ data, error, loading, reload, t, onOpen, style, popRef }) {
            let body;
            if (!data) {
                body = error
                    ? h('div', null, h('div', { className: 'dcl-err' }, fmt(t('failed'), { msg: error })), h('button', { type: 'button', className: 'dcl-link', onClick: reload }, t('retry')))
                    : h('div', { className: 'dcl-muted' }, t('loading'));
            }
            else if (!data.contextWindow && !data.measured?.totalTokens) {
                body = h('div', { className: 'dcl-muted' }, t('pop.empty'));
            }
            else {
                body = h(Body, { data, t });
            }
            return h('div', { ref: popRef, className: 'dcl-pop notranslate', translate: 'no', style, role: 'dialog', 'aria-label': t('pop.title') }, h('div', { className: 'dcl-head' }, h('span', { className: 'dcl-title' }, t('pop.title'), t('pop.title') !== en['pop.title'] ? h('span', { className: 'dcl-title-en' }, en['pop.title']) : null, loading ? h('span', { className: 'dcl-muted dcl-spin' }, ' ·') : null), data && onOpen ? h('button', { type: 'button', className: 'dcl-link dcl-open', onClick: onOpen, title: [data.model, data.contextWindow ? fmtK(data.contextWindow) : null].filter(Boolean).join(' · ') }, `${t('pop.open')} →`) : null), body);
        }
        /**
         * The label of dsh-context-monitor's 上下文透视 view, or '' while that plugin is not running. It is read
         * from the plugin's own dictionary, which is only registered while it runs.
         */
        function lensLabel(ctx) {
            let label = '';
            try {
                label = String(ctx.locale.bind('context-lens')('tab.title') || '');
            }
            catch {
                label = '';
            }
            return label && !/tab\.title/.test(label) ? label : '';
        }
        /**
         * Switch the conversation this composer belongs to to that view. The composer has no View-switching
         * hook, so this does what a user would: click its tab in the nearest tab row (split views have
         * several), or, when dsh keeps the view in the row's "more views" menu instead, open that menu and
         * pick it there.
         */
        function openLensView(label, from) {
            let node = from;
            let row = null;
            while (node && !row) {
                row = node.querySelector?.('[data-conversation-tabs]') ?? null;
                node = node.parentElement;
            }
            if (!row)
                return;
            const tab = [...row.querySelectorAll('[role="tab"]')].find((el) => el.textContent.trim() === label);
            if (tab) {
                tab.click();
                return;
            }
            const more = row.parentElement?.querySelector('button[aria-haspopup="menu"][class*="_viewsMore"]');
            if (!more)
                return;
            if (more.getAttribute('aria-expanded') !== 'true')
                more.click();
            const until = Date.now() + 1500;
            const pick = () => {
                const item = [...document.querySelectorAll('[role="menu"][class*="_viewsMoreMenu"] [role="menuitem"]')].find((el) => el.textContent.trim() === label);
                if (item)
                    item.click();
                else if (Date.now() < until)
                    setTimeout(pick, 40);
            };
            setTimeout(pick, 0);
        }
        function ContextRing(props) {
            const { ctx, t } = props;
            useLocaleTick(ctx);
            const sessionId = typeof props.sessionId === 'string' ? props.sessionId : '';
            const pressure = useSafeProjection(props, 'contextPressure');
            const [open, setOpen] = useState(false);
            const [pos, setPos] = useState(null);
            const [lens, setLens] = useState('');
            const btnRef = useRef(null);
            const popRef = useRef(null);
            const liveKey = pressure ? `${pressure.pressureTokens}:${pressure.projectedTokens}:${pressure.contextWindow}` : '';
            const { data, error, loading, reload } = useContext(sessionId, liveKey, open && !!sessionId, open && !pressure ? 5000 : 0);
            const used = pressure?.pressureTokens ?? pressure?.projectedTokens ?? data?.measured?.totalTokens;
            const win = pressure?.contextWindow ?? data?.contextWindow;
            const ratio = used !== undefined && win ? used / win : 0;
            const threshold = data?.compaction?.thresholdTokens;
            const warn = threshold && used ? (used >= threshold ? 2 : used >= threshold * 0.85 ? 1 : 0) : (ratio > 0.9 ? 2 : ratio > 0.75 ? 1 : 0);
            // the card's right edge on the ring's right edge, above it
            const place = useCallback(() => {
                const el = btnRef.current;
                if (!el)
                    return;
                const r = el.getBoundingClientRect();
                const width = Math.min(368, window.innerWidth - 24);
                const left = Math.max(12, Math.min(r.right - width, window.innerWidth - width - 12));
                setPos({ left, bottom: Math.max(12, window.innerHeight - r.top + 8), width });
            }, []);
            useLayoutEffect(() => {
                if (!open)
                    return undefined;
                place();
                setLens(lensLabel(ctx));
                const onDown = (e) => {
                    if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target))
                        return;
                    setOpen(false);
                };
                const onKey = (e) => { if (e.key === 'Escape')
                    setOpen(false); };
                window.addEventListener('resize', place);
                document.addEventListener('mousedown', onDown, true);
                document.addEventListener('keydown', onKey);
                return () => {
                    window.removeEventListener('resize', place);
                    document.removeEventListener('mousedown', onDown, true);
                    document.removeEventListener('keydown', onKey);
                };
            }, [open, place]);
            const openLens = () => {
                setOpen(false);
                try {
                    openLensView(lens, btnRef.current);
                }
                catch { }
            };
            if (!sessionId)
                return null;
            const label = win ? `${Math.round(ratio * 100)}%` : '';
            return h(React.Fragment, null, h('button', {
                ref: btnRef,
                type: 'button',
                className: 'dcl-btn',
                'aria-expanded': open,
                'aria-haspopup': 'dialog',
                title: win ? fmt(t('button.title'), { used: fmtK(used), window: fmtK(win) }) : t('button.unknown'),
                onClick: () => setOpen((v) => !v),
            }, h(Ring, { ratio, warn }), label ? h('span', null, label) : null), open && pos ? toBody(h(Card, {
                data, error, loading, reload, t, popRef,
                onOpen: lens ? openLens : null,
                style: { left: pos.left, bottom: pos.bottom, width: pos.width },
            })) : null);
        }
        return {
            inject: ['slots', 'locale'],
            apply(ctx) {
                ctx.effect(() => { sheet.ensure(); return sheet.remove; }, 'context-ring: styles');
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'context-ring: dictionaries');
                const t = ctx.locale.bind(NS);
                function Entry(props) {
                    return h(ContextRing, { ...props, ctx, t });
                }
                ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
                    name: 'conversation.composer.dock',
                    id: 'composer-context-ring',
                    order: 1000,
                    label: () => t('button.unknown'),
                }, Entry));
            },
        };
    },
});

window.__ModuleLoader__.load({
  id: BUNDLE,
  factory(require) {
    const kit = makeKit(require, BUNDLE)
    const store = featureStore()
    const mods = []
    for (const p of parts) {
      try {
        store.declare(BUNDLE, p.id, p.feature)
        mods.push({ id: p.id, feature: p.feature, ...p.factory(require, kit) })
      } catch (e) { console.error(`[${BUNDLE}] ${p.id} failed to load`, e) }
    }
    return {
      inject: [...new Set(mods.flatMap((m) => m.inject || []))],
      apply(ctx) {
        // one part failing must not take the others down
        for (const m of mods) {
          try {
            if (m.feature) gateFeature(ctx, store, m)
            else m.apply(ctx)
          } catch (e) { console.error(`[${BUNDLE}] ${m.id}`, e) }
        }
      },
    }
  },
})
})()
