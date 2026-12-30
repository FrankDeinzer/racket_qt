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
   *   cb:Object<string,Cb>, x:number, y:number, w:number, h:number, win?:any, cv?:any, sb?:any, inner?:HTMLElement,
   *   gauge?:any, tabs?:any, choice?:any, slider?:any, list?:any, radio?:any, group?:any, label?:any, text?:any, hint?:number[]}} Widget  hint = fixed natural size, inner = content area whose input is not the widget's own (tab panel) */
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
    if (c?.js) c.js(...ints);                                            // the file dialog's own widgets
    else if (c?.fn) M['_dom_call_' + ints.length](c.fn, c.ud, ...ints);
  };

  const mods = (e) => DomKeys.modifiers(e, isMac);
  /** last known pointer position, buttons (1 left, 2 middle, 4 right) and modifiers, for shim_get_mouse_state */
  const pointer = { x: 0, y: 0, buttons: 0, mods: 0, caps: false };
  const buttonBit = (b) => (b === 1 ? 2 : b === 2 ? 4 : 1);
  const buttonBits = (b) => (b & 1) | (b & 2 ? 4 : 0) | (b & 4 ? 2 : 0);   // MouseEvent.buttons: 2 = right, 4 = middle

  // ---- widgets ----
  /** @returns {Widget} */
  function make(kind, tag, parent, role) {
    const id = nextId++;
    const el = document.createElement(tag);
    el.className = 'shim-w shim-' + kind;
    el.dataset.shimId = String(id);
    el.dataset.shimKind = kind;
    if (role) el.setAttribute('role', role);
    /** @type {Widget} */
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

  /** Like QWidget's show/resize events: every canvas that became visible or changed its size repaints. */
  function expose(w) {
    if (!isShown(w)) return;
    if (w.cv) emit(w, 'expose');
    for (const c of widgets.values()) if (c.parent === w.id && !c.hidden) expose(c);
  }
  function setShown(w, on) {
    if (on === !w.hidden) return;
    w.hidden = !on;
    w.el.hidden = !on;
    if (on) expose(w);
  }

  function place(w, x, y, width, height) {
    const resized = w.w !== width || w.h !== height;
    Object.assign(w, { x, y, w: Math.max(0, width), h: Math.max(0, height) });
    Object.assign(w.el.style, { left: x + 'px', top: y + 'px', width: w.w + 'px', height: w.h + 'px' });
    if (resized && w.sb) layoutThumb(w);
    if (resized && w.cv && isShown(w)) emit(w, 'expose');
  }

  /** Natural size in whole pixels, independent of whether the widget is visible. */
  function sizeHint(id) {
    const { hint } = get(id);
    if (hint) return hint;
    if (get(id).sb) return [14, 14];                          // thickness, as in dom-shim.css
    const c = /** @type {HTMLElement} */ (get(id).el.cloneNode(true));
    c.hidden = false;
    c.removeAttribute('data-shim-id');
    Object.assign(c.style, { left: '0', top: '0', width: 'max-content', height: 'max-content' });
    measureBox.appendChild(c);
    const r = c.getBoundingClientRect();
    c.remove();
    if (get(id).kind === 'menubar') return [Math.ceil(r.width), barHeight(get(id))];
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

  // ---- menus (dom-menus.js); a menu bar takes its height from the client area of its window, as in QMainWindow ----
  const menus = DomMenus({
    newId: () => nextId++, make, emit, desktop: () => desktop,
    relayout: (bar) => { if (bar.parent) { const w = get(bar.parent); layoutWindow(w, w.x, w.y, w.w, w.h); } },
  });
  const barHeight = (bar) => (bar && bar.menus.length ? menus.BAR_H : 0);

  // ---- windows: x/y is the origin of the client area, w/h its size (the title bar is outside, as in shim.cpp) ----
  function windowCreate(fn, ud) {
    const w = make('window', 'div', 0, 'dialog');
    w.hidden = true; w.el.hidden = true;
    w.win = { frameless: false, float: false, normal: null, full: false, min: [1, 1], max: [Infinity, Infinity], content: 0, bar: 0, owner: 0, placed: false, cascadedFrom: 0 };
    w.cb.close = { fn, ud };
    const title = document.createElement('div');
    title.className = 'shim-title';
    title.innerHTML = '<span class="shim-title-text"></span><button class="shim-max" tabindex="-1" aria-label="Maximize">\u25a1</button><button class="shim-close" tabindex="-1" aria-label="Close">\u00d7</button>';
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
    w.el.addEventListener('keydown', (e) => tabKey(w, e));
    title.addEventListener('pointerdown', (e) => { if (!(/** @type {Element} */ (e.target).closest('button'))) dragWindow(e, w, ''); });
    const toggleMax = () => { if (w.win.max[0] === Infinity && w.win.max[1] === Infinity) fill(w, !w.win.normal, false); };
    title.addEventListener('dblclick', (e) => { if (!(/** @type {Element} */ (e.target).closest('button'))) toggleMax(); });
    /** @type {HTMLElement} */ (title.querySelector('.shim-max')).addEventListener('click', toggleMax);
    /** @type {HTMLElement} */ (title.querySelector('.shim-close')).addEventListener('click', () => emit(w, 'close'));
    w.el.addEventListener('pointerdown', () => raise(w), true);
    desktop.append(w.el);
    layoutWindow(w, 0, 0, 1, 1);
    return w.id;
  }

  /** Applies a requested geometry within the limits. @returns whether [position, size] differ from the request */
  function layoutWindow(w, x, y, width, height) {
    const { min, max, frameless, float } = w.win;
    const top = frameless || w.win.full ? 0 : TITLE_H;
    const cw = clamp(width, min[0], max[0]), ch = clamp(height, min[1], max[1]);
    // Keep the title bar reachable; frameless windows (tooltips) may be anywhere.
    const cx = frameless || float ? x : clamp(x, 40 - cw, window.innerWidth - 40);
    const cy = frameless || float ? y : clamp(y, top, window.innerHeight - 10);
    Object.assign(w, { x: cx, y: cy, w: cw, h: ch });
    Object.assign(w.el.style, { left: cx + 'px', top: (cy - top) + 'px', width: cw + 'px', height: (ch + top) + 'px' });
    const c = get(w.win.content);
    const bar = widgets.get(w.win.bar), bh = barHeight(bar);
    if (bar) place(bar, 0, top, cw, bh);
    if (c.w !== cw || c.h !== ch - bh || c.y !== top + bh) place(c, 0, top + bh, cw, Math.max(1, ch - bh));
    return [cx !== x || cy !== y, cw !== width || ch !== height];
  }
  /** Maximized: fills the page below the title bar; full screen: also without title bar. `normal` keeps the geometry to return to. */
  function fill(w, on, full) {
    if (on && !w.win.normal) w.win.normal = [w.x, w.y, w.w, w.h];
    const [x, y, width, height] = on ? [0, full ? 0 : TITLE_H, window.innerWidth, window.innerHeight - (full ? 0 : TITLE_H)] : w.win.normal || [w.x, w.y, w.w, w.h];
    if (!on) w.win.normal = null;
    w.win.full = on && full;
    w.win.placed = true;
    w.el.classList.toggle('shim-maximized', !!on);
    w.el.classList.toggle('shim-full', w.win.full);
    const old = [w.x, w.y, w.w, w.h];
    layoutWindow(w, x, y, width, height);
    if (old[0] !== w.x || old[1] !== w.y) emit(w, 'move', w.x, w.y);
    if (old[2] !== w.w || old[3] !== w.h) emit(w, 'resize', w.w, w.h);
  }
  const refill = () => { for (const w of widgets.values()) if (w.win?.normal) fill(w, true, w.win.full); };
  function requestGeometry(w, x, y, width, height) {
    if (w.win.normal) {
      // Racket confirms the maximized size with a call of its own; any other size applies when the window is restored.
      if (width !== w.w || height !== w.h) w.win.normal = [x, y, width, height];
      fill(w, true, w.win.full);
      return;
    }
    const [moved, resized] = layoutWindow(w, x, y, width, height);
    if (moved) emit(w, 'move', w.x, w.y);
    if (resized) emit(w, 'resize', w.w, w.h);
  }

  function dragWindow(e, w, edge) {
    if (e.button !== 0 || w.win.normal || (edge && (w.win.frameless || w.win.float))) return;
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
    if (w) { w.el.classList.add('shim-active'); emit(w, 'activate', 1); restoreFocus(w); }
  }

  // ---- focus: each window remembers its focus widget (as QWidget::focusWidget), also when it is set before the window is shown ----
  const FOCUSABLE = 'button:not([tabindex="-1"]),input,select,textarea,[tabindex]:not([tabindex="-1"])';
  const windowOf = (w) => { while (w.parent) w = get(w.parent); return w; };
  function focusTarget(w) {
    if (w.cv) return w.cv.policy === 'none' ? null : w.cv.keys;
    return w.el.matches(FOCUSABLE) ? w.el : /** @type {HTMLElement|null} */ (w.body.querySelector(FOCUSABLE));
  }
  function focus(id) {
    const w = get(id), t = focusTarget(w), win = windowOf(w);
    if (!t) return;
    win.win.focus = id;
    if (isShown(w) && active === win.id) t.focus({ preventScroll: true });
  }
  function restoreFocus(win) {
    const w = widgets.get(win.win.focus);
    if (w && isShown(w) && !win.el.contains(document.activeElement)) focus(w.id);
  }
  /** Tab from a native control (a canvas hands Tab to Racket): stay inside the window, in creation order like Qt. */
  function tabKey(w, e) {
    if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const all = /** @type {HTMLElement[]} */ ([...w.body.querySelectorAll(FOCUSABLE)]).filter((el) => el.offsetParent !== null && !el.closest('[inert]'));
    const i = all.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  }
  /** The window manager's job: Racket has not asked for a position (wx/qt's `center` does nothing), so dialogs go over their owner, others cascade. */
  /** ?max: the first window with a menu bar (DrRacket's main window, not its splash screen) fills the page */
  let startMaximized = new URLSearchParams(location.search).has('max');
  function firstPlace(w) {
    w.win.placed = true;
    if (startMaximized && w.win.bar) { startMaximized = false; fill(w, true, false); return; }
    const o = widgets.get(w.win.owner), a = widgets.get(active);
    if (o && !o.hidden) { centre(w, o); return; }
    layoutWindow(w, a ? a.x + 24 : 0, a ? a.y + 24 : 0, w.w, w.h);
    emit(w, 'move', w.x, w.y);
    w.win.cascadedFrom = active;
  }
  function centre(w, over) {
    layoutWindow(w, Math.round(over.x + (over.w - w.w) / 2), Math.round(over.y + (over.h - w.h) / 3), w.w, w.h);
    emit(w, 'move', w.x, w.y);
  }
  /** Without shim_window_set_owner (older wx/qt): a window that is locked right after another one was opened from it is that one's owner. */
  function lockedBy(w) {
    const d = widgets.get(active);
    if (d && d.win.cascadedFrom === w.id) { d.win.cascadedFrom = 0; centre(d, w); }
  }
  function setWindowShown(w, on) {
    if (on === !w.hidden) return;
    if (!w.win.float) menus.close();
    if (on && !w.win.placed) firstPlace(w);
    setShown(w, on);
    if (on) { raise(w); return; }
    stack = stack.filter((id) => id !== w.id);
    if (active === w.id) activate([...stack].reverse().find((id) => !get(id).win.float && get(id).enabled) || 0);
  }

  // ---- controls ----
  function buttonCreate(parent, label, fn, ud) {
    const w = make('button', 'button', parent);
    w.el.setAttribute('type', 'button');
    w.text = document.createTextNode(stripMnemonic(label));
    w.el.append(w.text);
    w.cb.click = { fn, ud };
    w.el.addEventListener('click', () => emit(w, 'click'));
    return w.id;
  }
  /** @returns a <canvas> with the picture; bytes A, R, G, B with straight alpha, as from bitmap%'s get-argb-pixels */
  function picture(heap, ptr, width, height) {
    const c = document.createElement('canvas'), img = new ImageData(width, height);
    for (let i = 0; i < width * height * 4; i += 4) { img.data[i] = heap[ptr + i + 1]; img.data[i + 1] = heap[ptr + i + 2]; img.data[i + 2] = heap[ptr + i + 3]; img.data[i + 3] = heap[ptr + i]; }
    c.width = width; c.height = height;
    /** @type {any} */ (c.getContext('2d')).putImageData(img, 0, 0);
    return c;
  }
  // "&Open" marks a mnemonic (Qt draws an underline with Alt), "&&" is a literal ampersand.
  const stripMnemonic = (s) => s.replace(/&(.)/g, '$1');

  const controls = DomControls({ make, get, emit, focus, text: stripMnemonic });
  const lists = DomLists({ make, get, emit, focus, text: stripMnemonic, popup: menus.popupList });

  const files = DomFiles({ get, focus, windowOf, place, api: () => api, fs: () => M.FS, js: (f) => ({ js: f }),
    answer(fn, ud, path) {
      let p = 0;
      if (path !== null) { const n = path.length * 4 + 1; p = M._malloc(n); M.stringToUTF8(path, p, n); }
      M._dom_call_s(fn, ud, p);                                          // the proxy layer copies the string
      if (p) M._free(p);
    } });
  let displayCb = /** @type {any} */ (null);

  function labelCreate(parent, text) {
    const w = make('label', 'div', parent);
    w.el.textContent = text;
    return w.id;
  }

  // ---- canvas: a <canvas> that Racket blits into, plus a hidden <textarea> that receives the keyboard (needed for dead keys/IME) ----
  function canvasCreate(parent, fn, ud) {
    const w = make('canvas', 'div', parent);
    const surface = document.createElement('canvas'), keys = document.createElement('textarea');
    surface.className = 'shim-surface';
    surface.width = surface.height = 1;
    keys.className = 'shim-keys';
    keys.tabIndex = -1;
    for (const [k, v] of Object.entries({ autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Editor' })) keys.setAttribute(k, v);
    w.el.append(surface, keys);
    w.cv = { surface, keys, ctx: surface.getContext('2d'), image: null, dirty: false, policy: 'click', wheel: [0, 0], dead: false };
    w.cb.expose = { fn, ud };

    const mouse = (type, e, buttons) => {
      const r = surface.getBoundingClientRect();
      emit(w, 'mouse', type, Math.floor(e.clientX - r.left), Math.floor(e.clientY - r.top), buttons, mods(e));
    };
    surface.addEventListener('pointerdown', (e) => {
      if (w.cv.policy !== 'none') focus(w.id);
      surface.setPointerCapture(e.pointerId);                            // a drag keeps reporting outside the canvas
      mouse(0, e, buttonBit(e.button));
    });
    // With one button held, further buttons arrive as pointermove with a changed `buttons`; mousedown/up would need no such care, but no capture.
    let held = 0;
    surface.addEventListener('pointerdown', (e) => { held = buttonBits(e.buttons); });
    surface.addEventListener('pointermove', (e) => {
      const now = buttonBits(e.buttons), changed = now ^ held;
      if (held && now && changed) for (const b of [1, 2, 4]) if (changed & b) mouse(now & b ? 0 : 1, e, b);
      held = now;
      mouse(2, e, now);
    });
    surface.addEventListener('pointerup', (e) => { held = 0; mouse(1, e, buttonBit(e.button)); });
    surface.addEventListener('pointercancel', (e) => { for (const b of [1, 2, 4]) if (held & b) mouse(1, e, b); held = 0; });
    w.el.addEventListener('pointerenter', (e) => mouse(3, e, 0));
    w.el.addEventListener('pointerleave', () => emit(w, 'mouse', 4, 0, 0, 0, 0));
    w.el.addEventListener('wheel', (e) => { if (w.cb.wheel) { e.preventDefault(); e.stopPropagation(); wheel(w, e); } }, { passive: false });

    keys.addEventListener('keydown', (e) => key(w, 0, e));
    keys.addEventListener('keyup', (e) => key(w, 1, e));
    // Text that only the browser can compose (AltGr, Option, dead keys, input methods): whatever ends up in the textarea was typed.
    let composing = false;
    const flush = () => {
      const text = keys.value;
      keys.value = '';
      for (const c of text) if (c >= ' ') sendKey(w, 0, DomKeys.typed(/** @type {number} */ (c.codePointAt(0)), pointer.mods & 1));
    };
    keys.addEventListener('compositionstart', () => { composing = true; });
    keys.addEventListener('compositionend', () => { composing = false; w.cv.dead = false; flush(); });
    keys.addEventListener('input', () => { if (!composing) flush(); });
    return w.id;
  }
  function key(w, type, e) {
    if (e.isComposing || e.keyCode === 229) return;                      // 229: the key belongs to an input method (Safari ends a composition so)
    if (e.key === 'Dead') { if (type === 0) w.cv.dead = true; return; }
    const k = DomKeys.translate(e, isMac);
    if (!k) return;
    if (type === 0 && k.clip) return;                                    // comes back as copy/cut/paste event, see clipboard below
    if (type === 0 && k.key < 0x01000000) {
      const afterDead = w.cv.dead && k.text;
      w.cv.dead = false;
      if (k.input || afterDead) return;                                  // comes back as text, see flush()
    }
    e.preventDefault();
    sendKey(w, type, k);
  }
  function sendKey(w, type, k) {
    if (type === 0) { stats.keys++; stats.keyAt = performance.now(); }
    emit(w, 'key', type, k.key, k.text, k.mods | (k.scan || 0) << 8);
  }

  // ---- clipboard ----
  // Racket reads and writes `clip`. The browser hands out the system clipboard only during a copy/cut/paste event and wants the answer at
  // once, but Racket copies later in its own thread: answer from `selection`, which Racket keeps up to date, then send Racket the key.
  // Safe Exam Browser delivers only these events, no keydown (HACKING §85.18).
  let clip = '', selection = '';
  const CLIP_KEYS = { copy: 0x43, cut: 0x58, paste: 0x56 };
  function clipboardEvent(e) {
    const own = document.activeElement?.closest('.shim-canvas'), w = own instanceof HTMLElement ? get(Number(own.dataset.shimId)) : null;
    if (!w || !e.clipboardData) return;                                  // not ours, e.g. a text field of the surrounding page
    e.preventDefault();
    if (e.type === 'paste') {
      const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
      if (!text) return;
      clip = text;
    } else if (selection) {
      e.clipboardData.setData('text/plain', selection);
      clip = selection;
    }
    sendKey(w, 0, { key: CLIP_KEYS[e.type], text: 0, mods: 2 });
  }
  function clipboardWrite(text) {
    if (text === clip) return;                                           // Racket's own copy after a copy event: already there
    clip = text;
    // Edit menu: no event to answer. Works in a normal browser shortly after a click, not with SEB's private clipboard.
    navigator.clipboard?.writeText(text).catch(() => {});
  }

  // Qt reports 120 per wheel notch, racket/gui scrolls at least one step per event. Trackpads send many small pixel deltas: collect
  // them until a notch (100 px) is full. dx keeps the browser's sign (right = positive), which wx/qt maps to 'wheel-right.
  function wheel(w, e) {
    const unit = e.deltaMode === 1 ? 100 / 3 : e.deltaMode === 2 ? 300 : 1, acc = w.cv.wheel, out = [0, 0];
    [e.deltaX * unit, e.deltaY * unit].forEach((d, i) => {
      if (d && Math.sign(d) !== Math.sign(acc[i])) acc[i] = 0;
      acc[i] += d;
      out[i] = Math.trunc(acc[i] / 100);
      acc[i] -= out[i] * 100;
    });
    if (out[0] || out[1]) emit(w, 'wheel', out[0] * 120, -out[1] * 120, mods(e));
  }

  /** Copies converted RGBA pixels out of the (shared) WASM memory; drawn with the next frame. */
  const stats = { blits: 0, convertMs: 0, copyMs: 0, keys: 0, keyAt: 0, /** @type {number[]} */ latency: [] };
  function blit(id, heap, ptr, width, height, convertMs) {
    const t0 = performance.now(), c = get(id).cv;
    if (!c.image || c.image.width !== width || c.image.height !== height) c.image = new ImageData(width, height);
    c.image.data.set(heap.subarray(ptr, ptr + width * height * 4));
    stats.blits++; stats.convertMs += convertMs; stats.copyMs += performance.now() - t0;
    c.dirty = true;
  }
  const repaints = new Set();
  function repaint(id) {
    if (repaints.size === 0) requestAnimationFrame(() => {
      for (const i of repaints) {
        const c = widgets.get(i)?.cv;
        if (!c || !c.dirty) continue;
        c.dirty = false;
        if (c.surface.width !== c.image.width || c.surface.height !== c.image.height) { c.surface.width = c.image.width; c.surface.height = c.image.height; }
        c.ctx.putImageData(c.image, 0, 0);
        if (stats.keyAt) { stats.latency.push(performance.now() - stats.keyAt); stats.keyAt = 0; }
      }
      repaints.clear();
    });
    repaints.add(id);
  }

  // ---- scrollbar ----
  function scrollbarCreate(parent, vertical, fn, ud) {
    const w = make('scrollbar', 'div', parent, 'scrollbar');
    const thumb = document.createElement('div');
    thumb.className = 'shim-thumb';
    w.el.append(thumb);
    w.el.classList.add(vertical ? 'shim-vertical' : 'shim-horizontal');
    w.el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
    w.sb = { vertical: !!vertical, thumb, max: 0, page: 1, step: 1, value: 0 };
    w.cb.change = { fn, ud };
    const s = w.sb, along = (e) => (s.vertical ? e.clientY : e.clientX);
    const user = (v) => { const old = s.value; scrollValue(w, v); if (s.value !== old) emit(w, 'change'); };
    w.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || s.max === 0) return;
      const r = thumb.getBoundingClientRect(), p0 = along(e), start = s.vertical ? r.top : r.left, len = s.vertical ? r.height : r.width;
      if (p0 < start || p0 > start + len) { user(s.value + (p0 < start ? -s.page : s.page)); return; }
      const v0 = s.value, room = (s.vertical ? w.h : w.w) - len;
      w.el.setPointerCapture(e.pointerId);
      const move = (m) => { if (room > 0) user(Math.round(v0 + (along(m) - p0) * s.max / room)); };
      const end = () => { for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) w.el.removeEventListener(/** @type {any} */ (n), /** @type {any} */ (f)); };
      w.el.addEventListener('pointermove', move); w.el.addEventListener('pointerup', end); w.el.addEventListener('pointercancel', end);
    });
    w.el.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); user(s.value + Math.sign(e.deltaY || e.deltaX) * Math.max(3 * s.step, 1)); }, { passive: false });
    return w.id;
  }
  function scrollValue(w, v) { w.sb.value = clamp(v, 0, w.sb.max); layoutThumb(w); }
  function layoutThumb(w) {
    const { vertical, thumb, max, page, value } = w.sb, room = vertical ? w.h : w.w;
    const len = Math.min(room, Math.max(18, room * page / (max + page))), at = max ? (room - len) * value / max : 0;
    Object.assign(thumb.style, vertical ? { top: at + 'px', height: len + 'px' } : { left: at + 'px', width: len + 'px' });
    thumb.hidden = max === 0;
    w.el.setAttribute('aria-valuemax', String(max));
    w.el.setAttribute('aria-valuenow', String(value));
  }

  // ---- mouse cursors: a handle is an index into this list ----
  const CURSORS = { arrow: 'default', cross: 'crosshair', hand: 'pointer', ibeam: 'text', watch: 'wait', blank: 'none', 'size-n/s': 'ns-resize', 'size-e/w': 'ew-resize',
    'size-ne/sw': 'nesw-resize', 'size-nw/se': 'nwse-resize', 'arrow+watch': 'progress' };
  const cursorList = ['default'];

  /** A tab panel must not report keys and focus changes of the controls inside it. */
  const owns = (w, node) => !!node && w.el.contains(node) && !w.inner?.contains(node);
  function watchNavKeys(id, fn, ud) {
    const w = get(id), first = !w.cb.nav;
    setCb(id, 'nav', fn, ud);
    if (!first) return;
    w.el.addEventListener('keydown', (e) => {
      const k = DomKeys.translate(e, isMac);
      if (!k || !owns(w, e.target)) return;
      const enter = k.key === KEY_RETURN || k.key === KEY_ENTER, chord = (k.mods & 2) && k.key >= 0x20 && k.key <= 0x7e;
      if (k.key === KEY_ESCAPE || chord || (enter && w.kind !== 'button')) emit(w, 'nav', k.key, k.mods);
    });
  }
  function watchFocus(id, fn, ud) {
    const w = get(id), first = !w.cb.focus;
    setCb(id, 'focus', fn, ud);
    if (!first) return;
    w.el.addEventListener('focusin', (e) => { if (owns(w, e.target) && !owns(w, e.relatedTarget)) emit(w, 'focus', 1); });
    w.el.addEventListener('focusout', (e) => { if (owns(w, e.target) && !owns(w, e.relatedTarget)) emit(w, 'focus', 0); });
  }

  // ---- public surface (used by dom_shim.cpp) ----
  const api = {
    async start(el) {
      desktop = el;
      measureBox = document.createElement('div');
      measureBox.className = 'shim-measure';
      desktop.append(measureBox);
      menus.install();                                       // before the listeners below: an open menu comes first
      // Focus never follows the browser's default (Safari does not focus buttons, a click on a label would drop the focus): do it here.
      desktop.addEventListener('mousedown', (e) => e.preventDefault());
      desktop.addEventListener('pointerdown', (e) => {
        const b = /** @type {Element} */ (e.target).closest('button.shim-button');
        if (b instanceof HTMLElement) focus(Number(b.dataset.shimId));
      });
      desktop.addEventListener('focusin', (e) => {
        const own = /** @type {Element} */ (e.target).closest('.shim-w');
        if (own instanceof HTMLElement) { const w = get(Number(own.dataset.shimId)); windowOf(w).win.focus = w.id; }
      });
      for (const n of ['copy', 'cut', 'paste']) document.addEventListener(n, clipboardEvent);
      // WebKit offers copy/cut without a browser selection only if these are claimed.
      for (const n of ['beforecopy', 'beforecut']) document.addEventListener(n, (e) => { if (document.activeElement?.closest('.shim-canvas')) e.preventDefault(); });
      window.addEventListener('resize', () => { refill(); if (displayCb) emit(displayCb, 'change'); });
      window.addEventListener('keydown', (e) => { if (DomKeys.isBrowserShortcut(e, isMac)) e.preventDefault(); });
      desktop.addEventListener('contextmenu', (e) => e.preventDefault());
      const track = (e) => { Object.assign(pointer, { x: Math.floor(e.clientX), y: Math.floor(e.clientY), buttons: buttonBits(e.buttons), mods: mods(e), caps: e.getModifierState('CapsLock') }); };
      for (const n of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(n, track, true);
      for (const n of ['keydown', 'keyup']) window.addEventListener(n, (e) => { pointer.mods = mods(e); pointer.caps = /** @type {KeyboardEvent} */ (e).getModifierState('CapsLock'); }, true);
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
    maximize(id, on) { const w = get(id); if (!!on !== !!w.win.normal || w.win.full) fill(w, !!on, false); },
    isMaximized: (id) => (get(id).win.normal && !get(id).win.full ? 1 : 0),
    fullscreen(id, on) { const w = get(id); if (!!on !== w.win.full) fill(w, !!on, !!on); },
    isFullscreen: (id) => (get(id).win.full ? 1 : 0),
    onDisplayChange(fn, ud) { displayCb = fn ? { cb: { change: { fn, ud } } } : null; },
    reparent(id, parent, on) { const w = get(id); w.parent = parent; get(parent).body.appendChild(w.el); setShown(w, !!on); },
    fileDialog: files.open,
    windowOwner(id, owner) { get(id).win.owner = owner; },
    windowX: (id) => get(id).x,
    windowY: (id) => get(id).y,

    geometry(id, x, y, width, height) { const w = get(id); if (w.kind === 'window') { w.win.placed = true; w.win.cascadedFrom = 0; requestGeometry(w, x, y, width, height); } else place(w, x, y, width, height); },
    sizeHint,
    visible(id, on) { const w = get(id); if (w.kind === 'window') { setWindowShown(w, !!on); return; } setShown(w, !!on); },
    enabled(id, on) {
      const w = get(id);
      w.enabled = !!on;
      w.el.inert = !on;                                      // blocks mouse, focus and keyboard for the whole subtree
      w.el.setAttribute('aria-disabled', String(!on));
      if (w.kind === 'window' && !on) { menus.close(); lockedBy(w); }
      // A file dialog closes before Racket unlocks its owner, so nothing is active then.
      if (w.kind === 'window' && on && !widgets.has(active) && !w.hidden && !w.win.float) activate(w.id);
      if (w.kind === 'window' && on && active === w.id) restoreFocus(w);
    },
    focus,
    screenX: (id, x) => Math.round(get(id).body.getBoundingClientRect().left + x),
    screenY: (id, y) => Math.round(get(id).body.getBoundingClientRect().top + y),
    remove,
    setCb, watchNavKeys, watchFocus,

    ...controls.api,
    ...lists.api,
    ...menus.api,
    menubarAdd: (bar, id) => menus.api.menubarAdd(get(bar), id),
    menubarEnable: (bar, pos, on) => menus.api.menubarEnable(get(bar), pos, on),
    menubarRemove: (bar, pos) => menus.api.menubarRemove(get(bar), pos),
    windowMenubar(id, barId) {
      const w = get(id), bar = get(barId);
      if (w.win.bar && w.win.bar !== barId) remove(w.win.bar);
      w.win.bar = barId;
      bar.parent = id;
      w.el.insertBefore(bar.el, get(w.win.content).el);
      layoutWindow(w, w.x, w.y, w.w, w.h);
    },

    panelCreate(parent, border) { const w = make('panel', 'div', parent); w.el.classList.toggle('shim-border', !!border); return w.id; },
    buttonCreate,
    /** also for check boxes, see wx/qt/check-box.rkt */
    buttonLabel(id, s) { const w = get(id); (w.label || w.text).textContent = stripMnemonic(s); },
    buttonIcon(id, heap, ptr, width, height, right) {
      const w = get(id), c = width > 0 && height > 0 && ptr ? picture(heap, ptr, width, height) : null;
      w.el.replaceChildren(...(!c ? [w.text] : right ? [w.text, c] : [c, w.text]));
      w.el.classList.toggle('shim-with-icon', !!c);
    },
    clipboardWrite, clipboardRead: () => clip, setSelection(text) { selection = text; },
    canvasCreate, blit, repaint,
    canvasPolicy(id, policy) { const c = get(id).cv; if (c.policy === 'none') return; c.policy = policy; c.keys.tabIndex = policy === 'tab' ? 0 : -1; },
    width: (id) => get(id).w,
    height: (id) => get(id).h,
    scrollbarCreate,
    scrollRange(id, max, page, step) { const w = get(id); Object.assign(w.sb, { max: Math.max(0, max), page: Math.max(1, page), step: Math.max(1, step) }); scrollValue(w, w.sb.value); },
    scrollValue(id, v) { scrollValue(get(id), v); },
    scrollGet: (id) => get(id).sb.value,
    cursorCreate: (name) => cursorList.push(CURSORS[name] || 'default') - 1,
    cursorPicture: (heap, ptr, width, height, x, y) => cursorList.push(`url(${picture(heap, ptr, width, height).toDataURL()}) ${x} ${y}, default`) - 1,
    cursorSet(id, c) { const w = get(id); w.el.style.cursor = c < 0 ? '' : cursorList[c] || 'default'; },
    pointerX: () => pointer.x,
    pointerY: () => pointer.y,
    pointerFlags: () => pointer.buttons | (pointer.mods << 3) | (pointer.caps ? 0x80 : 0),

    labelCreate,
    labelText(id, s) { get(id).el.textContent = s; },
    labelPicture(id, heap, ptr, width, height) { get(id).el.replaceChildren(...(width > 0 && height > 0 && ptr ? [picture(heap, ptr, width, height)] : [])); },
    labelColor(id, css) { get(id).el.style.color = css; },
    /** kind: 0 question/app, 1 warning, 2 error */
    labelIcon(id, kind) { const { el } = get(id); el.textContent = ['?', '!', '\u00d7'][kind] || '?'; el.classList.add('shim-icon', 'shim-icon-' + kind); },
    font(id, face, size, isPixels, bold, italic, underline) {
      const generic = { Monospace: 'monospace', Serif: 'serif', 'Sans Serif': 'sans-serif', Cursive: 'cursive', Fantasy: 'fantasy' }[face];
      Object.assign(get(id).el.style, {
        ...(face ? { fontFamily: (generic || JSON.stringify(face)) + ', "DejaVu Sans"' } : {}), ...(size > 0 ? { fontSize: size + (isPixels ? 'px' : 'pt'), lineHeight: '1.25' } : {}),
        fontWeight: bold ? 'bold' : 'normal', fontStyle: italic ? 'italic' : 'normal', textDecoration: underline ? 'underline' : 'none',
      });
    },
  };

  // Test hook, only with ?debug: the widget tree as plain data.
  if (new URLSearchParams(location.search).has('debug')) {
    const node = (w) => ({
      id: w.id, kind: w.kind, x: w.x, y: w.y, w: w.w, h: w.h, visible: isShown(w), enabled: w.enabled,
      ...(w.kind === 'window' ? { title: w.el.getAttribute('aria-label'), active: active === w.id, maximized: !!w.win.normal, full: w.win.full } : {}),
      ...(w.kind === 'button' || w.kind === 'label' ? { text: w.el.textContent, clipped: w.el.scrollWidth > w.el.clientWidth || w.el.scrollHeight > w.el.clientHeight } : {}),
      focus: w.el.contains(document.activeElement),
      ...(w.sb ? { max: w.sb.max, page: w.sb.page, value: w.sb.value, vertical: w.sb.vertical } : {}),
      ...controls.dump(w),
      ...lists.dump(w),
      children: [...widgets.values()].filter((c) => c.parent === w.id).map(node),
    });
    /** @type {any} */ (window).__shim = { dump: () => [...widgets.values()].filter((w) => !w.parent).map(node), stack: () => [...stack], stats, menus: menus.dump };
  }
  return api;
})();
