// Menus for dom-shim.js: menu bars, drop-down menus, submenus, context menus (contract of shim.cpp's QMenuBar/QMenu/QAction functions).
// An open menu never takes the DOM focus: like a Qt popup it grabs keys and outside clicks, so Racket sees no focus change.
// @ts-check
'use strict';

/**
 * @param {{newId:()=>number, make:Function, emit:Function, desktop:()=>HTMLElement, relayout:(bar:any)=>void}} ctx
 */
const DomMenus = (ctx) => {
  const BAR_H = 24;            // must match .shim-menubar in dom-shim.css
  /** raw = label without mnemonic and shortcut, run = JavaScript handler instead of a Racket callback (both for choice lists)
   *  @typedef {{raw?:boolean, run?:()=>void, id:number, label:string, checkable:boolean, checked:boolean, enabled:boolean, sep:boolean, sub:number, cb:any}} Action */
  /** @typedef {{id:number, title:string, items:Action[], cb:any}} Menu */
  /** @type {Map<number, Menu>} */
  const menus = new Map();
  /** @type {Map<number, {action:Action, menu:Menu}>} */
  const actions = new Map();
  /** open menus, outermost first; `sel` = index of the highlighted item. @type {{menu:Menu, el:HTMLElement, sel:number}[]} */
  let open = [];
  /** the bar entry the open menu belongs to. @type {{bar:any, index:number}|null} */
  let from = null;
  let openedAt = 0, pressedInside = false, swallow = false;

  const menu = (id) => { const m = menus.get(id); if (!m) throw new Error('unknown menu ' + id); return m; };
  const action = (id) => { const a = actions.get(id); if (!a) throw new Error('unknown action ' + id); return a; };
  const usable = (a) => !a.sep && a.enabled;
  /** "&Open\tCtrl+O" -> text, shortcut hint, mnemonic letter; "&&" is a literal ampersand */
  function parse(label) {
    const [left, hint = ''] = label.split('\t');
    const m = /(?:^|[^&])(?:&&)*&([^&])/.exec(left);
    return { text: left.replace(/&(.)/g, '$1'), hint, key: m ? m[1].toLowerCase() : '' };
  }

  const show1 = (a) => (a.raw ? { text: a.label, hint: '', key: '' } : parse(a.label));

  function add(menuId, props) {
    const m = menu(menuId), a = { id: ctx.newId(), label: '', checkable: false, checked: false, enabled: true, sep: false, sub: 0, cb: {}, ...props };
    m.items.push(a);
    actions.set(a.id, { action: a, menu: m });
    render(m);
    return a.id;
  }
  /** Racket updates items while the menu is open (on-demand runs in its own thread), so every change is drawn again. */
  function render(m) {
    const o = open.find((x) => x.menu === m);
    if (!o) return;
    o.el.replaceChildren(...m.items.map((a, i) => {
      const row = document.createElement('div');
      row.dataset.shimId = String(a.id);
      if (a.sep) { row.className = 'shim-menu-sep'; row.setAttribute('role', 'separator'); return row; }
      const p = show1(a);
      row.className = 'shim-menu-item' + (i === o.sel ? ' shim-sel' : '');
      row.setAttribute('role', a.checkable ? 'menuitemcheckbox' : 'menuitem');
      row.setAttribute('aria-disabled', String(!a.enabled));
      if (a.checkable) row.setAttribute('aria-checked', String(a.checked));
      if (a.sub) row.setAttribute('aria-haspopup', 'menu');
      for (const [cls, text] of [['check', a.checked ? '\u2713' : ''], ['text', p.text], ['hint', a.sub ? '\u25b8' : p.hint]]) {
        const s = document.createElement('span');
        s.className = 'shim-menu-' + cls;
        s.textContent = text;
        row.append(s);
      }
      return row;
    }));
  }

  /** Opens at x/y; if there is no room, `flipX` is the left edge to end at and the menu opens upwards from `flipY`. */
  function show(m, x, y, flipX = x, flipY = y) {
    const el = document.createElement('div');
    el.className = 'shim-menu';
    el.setAttribute('role', 'menu');
    el.dataset.shimId = String(m.id);
    open.push({ menu: m, el, sel: -1 });
    render(m);
    ctx.desktop().append(el);
    const { width, height } = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    el.style.left = Math.max(0, x + width > W ? Math.min(flipX - width, W - width) : x) + 'px';
    el.style.top = Math.max(0, y + height > H ? Math.min(flipY - height, H - height) : y) + 'px';
    if (height > H) { el.style.height = H + 'px'; el.style.overflowY = 'auto'; }
    openedAt = performance.now();
    pressedInside = false;
    ctx.emit(m, 'show');
  }
  function closeDownTo(n) {
    while (open.length > n) { const o = /** @type {any} */ (open.pop()); o.el.remove(); ctx.emit(o.menu, 'hide'); }
    if (n === 0) setFrom(null);
  }
  const close = () => closeDownTo(0);
  function setFrom(f) {
    from?.bar.el.children[from.index]?.classList.remove('shim-sel');
    from = f;
    from?.bar.el.children[from.index]?.classList.add('shim-sel');
  }

  function select(level, index) {
    const o = open[level];
    if (o.sel === index && open.length <= level + 2) return;
    closeDownTo(level + 1);
    o.sel = index;
    [...o.el.children].forEach((c, i) => c.classList.toggle('shim-sel', i === index));
    o.el.children[index]?.scrollIntoView({ block: 'nearest' });
  }
  function openSub(level, first) {
    const o = open[level], a = o.menu.items[o.sel];
    if (!a || !a.sub || !a.enabled || open.length > level + 1) return;
    const r = o.el.children[o.sel].getBoundingClientRect();
    show(menu(a.sub), r.right, r.top - 4, r.left, r.bottom + 4);
    if (first) step(1);
  }
  function step(dir) {
    const level = open.length - 1, { menu: m, sel } = open[level], n = m.items.length;
    for (let k = 1, i = sel < 0 && dir < 0 ? n : sel; k <= n; k++) {
      i = (i + dir + n) % n;
      if (usable(m.items[i])) return select(level, i);
    }
  }
  function choose(level, index) {
    const a = open[level]?.menu.items[index];
    if (!a || !usable(a)) return;
    if (a.sub) { select(level, index); openSub(level, false); return; }
    close();                                                             // Qt hides the menus first, then triggers
    if (a.checkable) a.checked = !a.checked;
    if (a.run) a.run(); else ctx.emit(a, 'click');
  }

  /** The list of a choice control: same look and keys as a menu, below (or above) the control and at least as wide. */
  function popupList(labels, selected, r, chosen) {
    close();
    const m = { id: ctx.newId(), title: '', cb: {}, items: labels.map((label, i) => ({ id: ctx.newId(), label, raw: true, run: () => chosen(i), checkable: true, checked: i === selected, enabled: true, sep: false, sub: 0, cb: {} })) };
    show(m, r.left, r.bottom, r.right, r.top);
    open[0].el.style.minWidth = r.width + 'px';
    if (selected >= 0) select(0, selected);
  }

  // ---- menu bar ----
  function openFromBar(bar, index) {
    const m = menu(bar.menus[index].id), r = bar.el.children[index].getBoundingClientRect();
    close();
    setFrom({ bar, index });
    show(m, r.left, r.bottom, r.right, r.top);
  }
  function neighbour(dir) {
    if (!from) return;
    const { bar, index } = from, n = bar.menus.length;
    for (let k = 1, i = index; k <= n; k++) { i = (i + dir + n) % n; if (bar.menus[i].enabled) { openFromBar(bar, i); step(1); return; } }
  }
  function renderBar(bar) {
    bar.el.replaceChildren(...bar.menus.map((e) => {
      const b = document.createElement('div');
      b.className = 'shim-menubar-item';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('aria-haspopup', 'menu');
      b.setAttribute('aria-disabled', String(!e.enabled));
      b.textContent = parse(menu(e.id).title).text;
      return b;
    }));
    if (from?.bar === bar) close();
    ctx.relayout(bar);
  }
  function barCreate() {
    const bar = ctx.make('menubar', 'div', 0, 'menubar');
    bar.menus = [];
    const at = (e) => [...bar.el.children].indexOf(/** @type {Element} */ (e.target).closest('.shim-menubar-item'));
    bar.el.addEventListener('pointerdown', (e) => {
      const i = at(e);
      if (e.button !== 0 || i < 0) { close(); return; }
      if (from?.bar === bar && from?.index === i) { close(); return; }
      if (bar.menus[i].enabled) openFromBar(bar, i);
    });
    bar.el.addEventListener('pointermove', (e) => { const i = at(e); if (from?.bar === bar && i >= 0 && i !== from?.index && bar.menus[i].enabled) openFromBar(bar, i); });
    return bar.id;
  }

  // ---- input while a menu is open ----
  /** @returns {[number, number]|null} open menu and item under the event */
  function hit(e) {
    const level = open.findIndex((o) => o.el.contains(/** @type {Node} */ (e.target)));
    if (level < 0) return null;
    const row = /** @type {Element} */ (e.target).closest('.shim-menu > *');
    return [level, row ? [...open[level].el.children].indexOf(row) : -1];
  }
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  function install() {
    window.addEventListener('pointerdown', (e) => {
      swallow = false;
      if (!open.length) return;
      if (hit(e)) { pressedInside = true; return; }
      if (/** @type {Element} */ (e.target).closest('.shim-menubar') === from?.bar.el && from) return;
      close();                                                           // the click only dismisses the menu
      swallow = true;
      stop(e);
    }, true);
    for (const n of ['pointerup', 'click']) window.addEventListener(n, (e) => { if (swallow) stop(e); }, true);
    window.addEventListener('pointerup', (e) => {
      const h = open.length && hit(e);
      // Releasing the button that opened the menu must not choose the item that happens to be under the pointer.
      if (h && (pressedInside || performance.now() - openedAt > 350)) choose(h[0], h[1]);
    }, true);
    window.addEventListener('pointermove', (e) => {
      const h = open.length && hit(e);
      if (!h || h[1] < 0) return;
      const a = open[h[0]].menu.items[h[1]];
      select(h[0], usable(a) ? h[1] : -1);
      openSub(h[0], false);
    }, true);
    window.addEventListener('wheel', (e) => { if (open.length && !hit(e)) { close(); stop(e); } }, { capture: true, passive: false });
    window.addEventListener('blur', close);
    window.addEventListener('keyup', (e) => { if (open.length) stop(e); }, true);
    window.addEventListener('keydown', (e) => {
      if (!open.length) return;
      stop(e);
      const level = open.length - 1, o = open[level];
      if (e.key === 'ArrowDown') step(1);
      else if (e.key === 'ArrowUp') step(-1);
      else if (e.key === 'ArrowRight') { if (o.menu.items[o.sel]?.sub && o.menu.items[o.sel].enabled) openSub(level, true); else neighbour(1); }
      else if (e.key === 'ArrowLeft') { if (level > 0) closeDownTo(level); else neighbour(-1); }
      else if (e.key === 'Escape') closeDownTo(level);
      else if (e.key === 'Enter' || e.key === ' ') { if (o.sel >= 0) { const sub = o.menu.items[o.sel].sub; choose(level, o.sel); if (sub) step(1); } }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase(), raw = o.menu.items[0]?.raw, n = o.menu.items.length;
        if (raw) { for (let j = 1; j <= n; j++) { const at = (o.sel + j + n) % n; if (o.menu.items[at].label.toLowerCase().startsWith(k)) return select(level, at); } return; }
        const i = o.menu.items.findIndex((a) => usable(a) && parse(a.label).key === k);
        if (i >= 0) { choose(level, i); if (o.menu.items[i].sub) step(1); }
      }
    }, true);
  }

  return {
    install, close, popupList, BAR_H,
    dump: () => open.map((o) => ({ sel: o.sel, items: o.menu.items.map((a) => (a.sep ? '-' : { ...show1(a), enabled: a.enabled, checked: a.checked, sub: !!a.sub })) })),
    api: {
      menubarCreate: barCreate,
      menubarAdd(bar, id) { bar.menus.push({ id, enabled: true }); menu(id).cb.bar = bar; renderBar(bar); },
      menubarEnable(bar, pos, on) { if (bar.menus[pos]) { bar.menus[pos].enabled = !!on; renderBar(bar); } },
      menubarRemove(bar, pos) { if (bar.menus[pos]) { delete menu(bar.menus[pos].id).cb.bar; bar.menus.splice(pos, 1); renderBar(bar); } },
      menuCreate(title) { const id = ctx.newId(); menus.set(id, { id, title, items: [], cb: {} }); return id; },
      menuTitle(id, s) { const m = menu(id); m.title = s; if (m.cb.bar) renderBar(m.cb.bar); },
      menuCb(id, name, fn, ud) { menu(id).cb[name] = { fn, ud }; },
      menuPopup(id, x, y) { close(); show(menu(id), x, y); },
      menuSubmenu(id, label, sub) { menu(sub).title = label; return add(id, { label, sub }); },
      menuSeparator: (id) => add(id, { sep: true }),
      menuRemove(id, a) {
        const m = menu(id), i = m.items.findIndex((x) => x.id === a);
        if (i < 0) return;
        const o = open.findIndex((x) => x.menu === m);
        if (o >= 0) { closeDownTo(o + 1); open[o].sel = -1; }
        m.items.splice(i, 1);
        actions.delete(a);
        render(m);
      },
      actionCreate: (id, label, checkable, fn, ud) => add(id, { label, checkable: !!checkable, cb: fn ? { click: { fn, ud } } : {} }),
      actionLabel(id, s) { const x = action(id); x.action.label = s; render(x.menu); },
      actionEnabled(id, on) { const x = action(id); x.action.enabled = !!on; render(x.menu); },
      actionChecked(id, on) { const x = action(id); if (x.action.checkable) x.action.checked = !!on; render(x.menu); },
      actionIsChecked: (id) => (action(id).action.checked ? 1 : 0),
    },
  };
};
