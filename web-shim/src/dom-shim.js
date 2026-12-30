// The browser side of the shim_* contract: widgets are absolutely positioned DOM elements (docs/2026-12-30_prompt.md §3).
// Called synchronously on the main thread from dom_shim.cpp. Rules: Racket owns the geometry; callbacks only enqueue (emit*);
// programmatic changes never fire a callback, unless the result differs from what Racket asked for (clamping).
// @ts-check
'use strict';

const DomShim = (() => {
  const TITLE_H = 26;          // must match .shim-title in dom-shim.css
  const KEY_ESCAPE = 0x01000000, KEY_RETURN = 0x01000004, KEY_ENTER = 0x01000005;   // Qt::Key values (contract of wx/qt)

  /** @typedef {{fn:number, ud:number}} Cb  C function pointer (a generated trampoline) + user data */
  /** @typedef {{id:number, kind:string, el:HTMLElement, body:HTMLElement, parent:number, hidden:boolean, enabled:boolean,
   *   cb:Object<string,Cb>, x:number, y:number, w:number, h:number, win?:any}} Widget */
  /** @type {Map<number, Widget>} */
  const widgets = new Map();
  let nextId = 1;
  /** visible windows, bottom to top. @type {number[]} */
  let stack = [];
  let active = 0;
  /** @type {any} */
  let M = null;                // the Emscripten module (exports dom_call_*)
  /** @type {HTMLElement} */
  let desktop;
  /** @type {HTMLElement} */
  let measureBox;

  const isMac = /Mac/.test(navigator.platform);
  const get = (id) => {
    const w = widgets.get(id);
    if (!w) throw new Error('unknown widget handle ' + id);
    return w;
  };
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

  // ---- callbacks: the C side puts them into the queue of the Racket thread ----
  const setCb = (id, name, fn, ud) => { const w = get(id); if (fn) w.cb[name] = { fn, ud }; else delete w.cb[name]; };
  const emit = (w, name, ...ints) => {
    const c = w.cb[name];
    if (c) M['_dom_call_' + ints.length](c.fn, c.ud, ...ints);
  };

  // Qt's convention, which wx/qt expects: on a Mac, Cmd is Control and the Ctrl key is Meta.
  const mods = (e) => (e.shiftKey ? 1 : 0) | ((isMac ? e.metaKey : e.ctrlKey) ? 2 : 0) | (e.altKey ? 4 : 0) | ((isMac ? e.ctrlKey : e.metaKey) ? 8 : 0);

  // ---- widgets ----
  /** @returns {Widget} */
  function make(kind, tag, parent, role) {
    const id = nextId++;
    const el = document.createElement(tag);
    el.className = 'shim-w shim-' + kind;
    el.dataset.shimId = String(id);
    el.dataset.shimKind = kind;
    if (role) el.setAttribute('role', role);
    const w = { id, kind, el, body: el, parent, hidden: false, enabled: true, cb: {}, x: 0, y: 0, w: 0, h: 0 };
    widgets.set(id, w);
    if (parent) {
      // Like QWidget: a child added to an already visible parent stays hidden until it is shown explicitly.
      if (isShown(get(parent))) { w.hidden = true; el.hidden = true; }
      get(parent).body.appendChild(el);
    }
    return w;
  }
  const isShown = (w) => { for (let p = w; ; p = get(p.parent)) { if (p.hidden) return false; if (!p.parent) return true; } };

  function place(w, x, y, width, height) {
    Object.assign(w, { x, y, w: Math.max(0, width), h: Math.max(0, height) });
    Object.assign(w.el.style, { left: x + 'px', top: y + 'px', width: w.w + 'px', height: w.h + 'px' });
  }

  /** Natural size in whole pixels, independent of whether the widget is visible. */
  function sizeHint(id) {
    const c = /** @type {HTMLElement} */ (get(id).el.cloneNode(true));
    c.hidden = false;
    c.removeAttribute('data-shim-id');
    Object.assign(c.style, { left: '0', top: '0', width: 'max-content', height: 'max-content' });
    measureBox.appendChild(c);
    const r = c.getBoundingClientRect();
    c.remove();
    return [Math.ceil(r.width), Math.ceil(r.height)];
  }

  function remove(id) {
    const w = widgets.get(id);
    if (!w) return;
    for (const c of [...widgets.values()]) if (c.parent === id) remove(c.id);
    if (w.kind === 'window') setWindowShown(w, false);
    w.el.remove();
    widgets.delete(id);
  }

  // ---- windows: x/y is the origin of the client area, w/h its size (the title bar is outside, as in shim.cpp) ----
  function windowCreate(fn, ud) {
    const w = make('window', 'div', 0, 'dialog');
    w.hidden = true; w.el.hidden = true;
    w.win = { frameless: false, float: false, min: [1, 1], max: [Infinity, Infinity], content: 0 };
    w.cb.close = { fn, ud };
    const title = document.createElement('div');
    title.className = 'shim-title';
    title.innerHTML = '<span class="shim-title-text"></span><button class="shim-close" tabindex="-1" aria-label="Close">\u00d7</button>';
    w.el.append(title);
    for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const g = document.createElement('div');
      g.className = 'shim-grip shim-grip-' + edge;
      g.addEventListener('pointerdown', (e) => dragWindow(e, w, edge));
      w.el.append(g);
    }
    const content = make('content', 'div', 0);
    content.parent = w.id;
    w.win.content = content.id;
    w.body = content.el;
    w.el.append(content.el);
    title.addEventListener('pointerdown', (e) => { if (!(/** @type {Element} */ (e.target).closest('.shim-close'))) dragWindow(e, w, ''); });
    /** @type {HTMLElement} */ (title.querySelector('.shim-close')).addEventListener('click', () => emit(w, 'close'));
    w.el.addEventListener('pointerdown', () => raise(w), true);
    desktop.append(w.el);
    layoutWindow(w, 0, 0, 1, 1);
    return w.id;
  }

  /** Applies a requested geometry within the limits. @returns whether [position, size] differ from the request */
  function layoutWindow(w, x, y, width, height) {
    const { min, max, frameless, float } = w.win;
    const top = frameless ? 0 : TITLE_H;
    const cw = clamp(width, min[0], max[0]), ch = clamp(height, min[1], max[1]);
    // Keep the title bar reachable; frameless windows (tooltips) may be anywhere.
    const cx = frameless || float ? x : clamp(x, 40 - cw, window.innerWidth - 40);
    const cy = frameless || float ? y : clamp(y, top, window.innerHeight - 10);
    Object.assign(w, { x: cx, y: cy, w: cw, h: ch });
    Object.assign(w.el.style, { left: cx + 'px', top: (cy - top) + 'px', width: cw + 'px', height: (ch + top) + 'px' });
    const c = get(w.win.content);
    if (c.w !== cw || c.h !== ch || c.y !== top) place(c, 0, top, cw, ch);
    return [cx !== x || cy !== y, cw !== width || ch !== height];
  }
  function requestGeometry(w, x, y, width, height) {
    const [moved, resized] = layoutWindow(w, x, y, width, height);
    if (moved) emit(w, 'move', w.x, w.y);
    if (resized) emit(w, 'resize', w.w, w.h);
  }

  function dragWindow(e, w, edge) {
    if (e.button !== 0 || (edge && (w.win.frameless || w.win.float))) return;
    e.preventDefault();
    const t = /** @type {HTMLElement} */ (e.currentTarget), s = { px: e.clientX, py: e.clientY, x: w.x, y: w.y, w: w.w, h: w.h };
    t.setPointerCapture(e.pointerId);
    const move = (/** @type {PointerEvent} */ m) => {
      const dx = m.clientX - s.px, dy = m.clientY - s.py, [minW, minH] = w.win.min, [maxW, maxH] = w.win.max;
      let { x, y, w: nw, h: nh } = s;
      if (!edge) { x += dx; y += dy; }
      if (edge.includes('e')) nw = clamp(s.w + dx, minW, maxW);
      if (edge.includes('s')) nh = clamp(s.h + dy, minH, maxH);
      if (edge.includes('w')) { nw = clamp(s.w - dx, minW, maxW); x = s.x + s.w - nw; }
      if (edge.includes('n')) { nh = clamp(s.h - dy, minH, Math.min(maxH, s.y + s.h - TITLE_H)); y = s.y + s.h - nh; }
      const old = [w.x, w.y, w.w, w.h];
      layoutWindow(w, x, y, nw, nh);
      if (old[0] !== w.x || old[1] !== w.y) emit(w, 'move', w.x, w.y);
      if (old[2] !== w.w || old[3] !== w.h) emit(w, 'resize', w.w, w.h);
    };
    const end = () => { t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', end); t.removeEventListener('pointercancel', end); };
    t.addEventListener('pointermove', move);
    t.addEventListener('pointerup', end);
    t.addEventListener('pointercancel', end);
  }

  function restack() { stack.forEach((id, i) => { get(id).el.style.zIndex = String(10 + i); }); }
  function raise(w) {
    if (w.hidden) return;
    stack = stack.filter((id) => id !== w.id);
    // floating windows stay above normal ones
    const at = w.win.float ? stack.length : stack.findIndex((id) => get(id).win.float);
    stack.splice(at < 0 ? stack.length : at, 0, w.id);
    restack();
    if (!w.win.float) activate(w.id);
  }
  function activate(id) {
    if (active === id) return;
    const old = widgets.get(active);
    active = id;
    if (old) { old.el.classList.remove('shim-active'); emit(old, 'activate', 0); }
    const w = widgets.get(id);
    if (w) { w.el.classList.add('shim-active'); emit(w, 'activate', 1); }
  }
  function setWindowShown(w, on) {
    if (on === !w.hidden) return;
    w.hidden = !on;
    w.el.hidden = !on;
    if (on) { raise(w); return; }
    stack = stack.filter((id) => id !== w.id);
    if (active === w.id) activate([...stack].reverse().find((id) => !get(id).win.float) || 0);
  }

  // ---- controls ----
  function buttonCreate(parent, label, fn, ud) {
    const w = make('button', 'button', parent);
    w.el.setAttribute('type', 'button');
    w.el.textContent = stripMnemonic(label);
    w.cb.click = { fn, ud };
    w.el.addEventListener('click', () => emit(w, 'click'));
    return w.id;
  }
  // "&Open" marks a mnemonic (Qt draws an underline with Alt), "&&" is a literal ampersand.
  const stripMnemonic = (s) => s.replace(/&(.)/g, '$1');

  function labelCreate(parent, text) {
    const w = make('label', 'div', parent);
    w.el.textContent = text;
    return w.id;
  }

  function watchNavKeys(id, fn, ud) {
    const w = get(id), first = !w.cb.nav;
    setCb(id, 'nav', fn, ud);
    if (!first) return;
    w.el.addEventListener('keydown', (e) => {
      const m = mods(e);
      let key = 0;
      if (e.key === 'Escape') key = KEY_ESCAPE;
      else if (e.key === 'Enter' && w.kind !== 'button') key = e.code === 'NumpadEnter' ? KEY_ENTER : KEY_RETURN;
      else if ((m & 2) && /^[\x20-\x7e]$/.test(e.key)) key = e.key.toUpperCase().charCodeAt(0);
      if (key) emit(w, 'nav', key, m);
    });
  }
  function watchFocus(id, fn, ud) {
    const w = get(id), first = !w.cb.focus;
    setCb(id, 'focus', fn, ud);
    if (!first) return;
    w.el.addEventListener('focusin', (e) => { if (!w.el.contains(/** @type {Node} */ (e.relatedTarget))) emit(w, 'focus', 1); });
    w.el.addEventListener('focusout', (e) => { if (!w.el.contains(/** @type {Node} */ (e.relatedTarget))) emit(w, 'focus', 0); });
  }

  // ---- public surface (used by dom_shim.cpp) ----
  const api = {
    async start(el) {
      desktop = el;
      measureBox = document.createElement('div');
      measureBox.className = 'shim-measure';
      desktop.append(measureBox);
      await document.fonts.load('13px "DejaVu Sans"');       // before Racket measures anything
      if (!document.fonts.check('13px "DejaVu Sans"')) throw new Error('font DejaVu Sans not loaded');
    },
    attach(module) { M = module; },

    windowCreate,
    windowContent: (id) => get(id).win.content,
    windowTitle(id, s) { const w = get(id); w.el.setAttribute('aria-label', s); /** @type {HTMLElement} */ (w.el.querySelector('.shim-title-text')).textContent = s; },
    windowStyle(id, flags) {
      const w = get(id);
      w.win.frameless = !!(flags & 1); w.win.float = !!(flags & 2);
      w.el.classList.toggle('shim-frameless', w.win.frameless);
      layoutWindow(w, w.x, w.y, w.w, w.h);
    },
    windowSize(id, width, height) { const w = get(id); requestGeometry(w, w.x, w.y, width, height); },
    windowLimits(id, minW, minH, maxW, maxH) {
      const w = get(id);
      w.win.min = [Math.max(1, minW), Math.max(1, minH)];
      w.win.max = [maxW < 0 ? Infinity : maxW, maxH < 0 ? Infinity : maxH];
      requestGeometry(w, w.x, w.y, w.w, w.h);
    },
    windowShow(id, on) { setWindowShown(get(id), !!on); },
    windowX: (id) => get(id).x,
    windowY: (id) => get(id).y,

    geometry(id, x, y, width, height) { const w = get(id); if (w.kind === 'window') requestGeometry(w, x, y, width, height); else place(w, x, y, width, height); },
    sizeHint,
    visible(id, on) { const w = get(id); if (w.kind === 'window') { setWindowShown(w, !!on); return; } w.hidden = !on; w.el.hidden = !on; },
    enabled(id, on) {
      const w = get(id);
      w.enabled = !!on;
      w.el.inert = !on;                                      // blocks mouse, focus and keyboard for the whole subtree
      w.el.setAttribute('aria-disabled', String(!on));
    },
    focus(id) {
      const w = get(id), sel = 'button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
      const t = w.el.matches(sel) ? w.el : /** @type {HTMLElement} */ (w.body.querySelector(sel));
      if (t) t.focus({ preventScroll: true });
    },
    screenX: (id, x) => Math.round(get(id).body.getBoundingClientRect().left + x),
    screenY: (id, y) => Math.round(get(id).body.getBoundingClientRect().top + y),
    remove,
    setCb, watchNavKeys, watchFocus,

    panelCreate(parent, border) { const w = make('panel', 'div', parent); w.el.classList.toggle('shim-border', !!border); return w.id; },
    buttonCreate,
    buttonLabel(id, s) { get(id).el.textContent = stripMnemonic(s); },
    labelCreate,
    labelText(id, s) { get(id).el.textContent = s; },
  };

  // Test hook, only with ?debug: the widget tree as plain data.
  if (new URLSearchParams(location.search).has('debug')) {
    const node = (w) => ({
      id: w.id, kind: w.kind, x: w.x, y: w.y, w: w.w, h: w.h, visible: isShown(w), enabled: w.enabled,
      ...(w.kind === 'window' ? { title: w.el.getAttribute('aria-label'), active: active === w.id } : {}),
      ...(w.kind === 'button' || w.kind === 'label' ? { text: w.el.textContent, clipped: w.el.scrollWidth > w.el.clientWidth || w.el.scrollHeight > w.el.clientHeight } : {}),
      focus: w.el.contains(document.activeElement),
      children: [...widgets.values()].filter((c) => c.parent === w.id).map(node),
    });
    /** @type {any} */ (window).__shim = { dump: () => [...widgets.values()].filter((w) => !w.parent).map(node), stack: () => [...stack] };
  }
  return api;
})();
