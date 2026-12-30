// Native controls for dom-shim.js, part 2: check box, radio box, choice, slider, list box, group box (contract of shim.cpp's Qt widgets).
// Same rules as dom-controls.js: only user input fires callbacks, and it changes the state first.
// @ts-check
'use strict';

/**
 * @param {{make:Function, get:(id:number)=>any, emit:Function, focus:(id:number)=>void, text:(label:string)=>string,
 *   popup:(items:string[], selected:number, rect:DOMRect, choose:(i:number)=>void)=>void}} ctx
 */
const DomLists = (ctx) => {
  const { make, get, emit } = ctx;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const span = (cls, text = '') => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  const plain = (e) => !e.ctrlKey && !e.altKey && !e.metaKey;

  // ---- check box and radio buttons: <button> elements, so that the browser handles clicks and the space key ----
  function toggleButton(el, cls, role, label) {
    el.setAttribute('type', 'button');
    el.setAttribute('role', role);
    el.setAttribute('aria-checked', 'false');
    el.append(span(cls), span('shim-toggle-text', ctx.text(label)));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });      // Return belongs to the dialog
  }
  const setChecked = (el, on) => el.setAttribute('aria-checked', String(!!on));
  const isChecked = (el) => el.getAttribute('aria-checked') === 'true';

  function checkCreate(parent, label, fn, ud) {
    const w = make('checkbox', 'button', parent);
    toggleButton(w.el, 'shim-check-mark', 'checkbox', label);
    w.label = w.el.lastElementChild;
    w.cb.click = { fn, ud };
    w.el.addEventListener('pointerdown', () => ctx.focus(w.id));
    w.el.addEventListener('click', () => { setChecked(w.el, !isChecked(w.el)); emit(w, 'click'); });
    return w.id;
  }

  function radioCreate(parent, horizontal, fn, ud) {
    const w = make('radiobox', 'div', parent, 'radiogroup');
    w.el.classList.toggle('shim-row', !!horizontal);
    w.cb.click = { fn, ud };
    w.radio = { sel: -1 };
    w.el.addEventListener('keydown', (e) => {
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], all = [...w.el.children], n = all.length;
      if (!dir || !plain(e)) return;
      e.preventDefault();
      const at = all.indexOf(document.activeElement);
      for (let k = 1; k < n; k++) { const i = (at + dir * k + n * k) % n; if (!all[i].disabled) { radioSelect(w, i); radioFocus(w, i); emit(w, 'click'); return; } }
    });
    return w.id;
  }
  /** Tab reaches only one button of the group: the selected one, or the first usable one. */
  function radioSelect(w, i) {
    const all = [...w.el.children];
    if (i >= all.length) return;
    w.radio.sel = i < 0 ? -1 : i;
    all.forEach((b, k) => setChecked(b, k === w.radio.sel));
    radioTab(w, i >= 0 ? i : all.findIndex((b) => !b.disabled));
  }
  const radioTab = (w, i) => [...w.el.children].forEach((b, k) => { b.tabIndex = k === i ? 0 : -1; });
  function radioFocus(w, i) { radioTab(w, i); ctx.focus(w.id); }
  function radioAppend(id, label) {
    const w = get(id), b = document.createElement('button'), i = w.el.children.length;
    b.className = 'shim-radio';
    toggleButton(b, 'shim-radio-mark', 'radio', label);
    b.addEventListener('pointerdown', () => { if (!b.disabled) radioFocus(w, i); });
    b.addEventListener('click', () => { radioSelect(w, i); emit(w, 'click'); });
    w.el.append(b);
    radioSelect(w, w.radio.sel);
  }

  // ---- choice: a button-like field; the list is a menu of dom-menus.js, so it takes no focus and closes like one ----
  function choiceCreate(parent, fn, ud) {
    const w = make('choice', 'div', parent, 'combobox');
    w.el.tabIndex = 0;
    w.el.setAttribute('aria-haspopup', 'listbox');
    // All labels lie on top of each other, only the selected one is visible: the field is as wide as its longest entry.
    w.el.append(span('shim-choice-text'), span('shim-choice-arrow', '\u25be'));
    w.cb.change = { fn, ud };
    w.choice = { items: [], sel: -1 };
    const c = w.choice;
    const user = (i) => { if (i !== c.sel && i >= 0 && i < c.items.length) { c.sel = i; drawChoice(w); emit(w, 'change'); } };
    const open = () => { if (c.items.length) ctx.popup(c.items, c.sel, w.el.getBoundingClientRect(), user); };
    w.el.addEventListener('pointerdown', (e) => { if (e.button === 0) { ctx.focus(w.id); open(); } });
    w.el.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) open();
      else if (e.altKey) return;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') user(c.sel + 1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') user(c.sel - 1);
      else if (e.key === 'Home') user(0);
      else if (e.key === 'End') user(c.items.length - 1);
      else if (e.key.length === 1) user(startingWith(c.items, e.key, c.sel));
      else return;
      e.preventDefault();
    });
    return w.id;
  }
  /** next entry after `from` that starts with the typed letter, or -1 */
  function startingWith(items, letter, from) {
    for (let k = 1; k <= items.length; k++) { const i = (from + k + items.length) % items.length; if (items[i].toLowerCase().startsWith(letter.toLowerCase())) return i; }
    return -1;
  }
  function drawChoice(w) {
    const { items, sel } = w.choice, box = w.el.firstElementChild;
    box.replaceChildren(...items.map((s, i) => { const t = span('', s); if (i !== sel) t.setAttribute('aria-hidden', 'true'); return t; }));
    w.el.setAttribute('aria-label', items[sel] ?? '');
  }

  // ---- slider: the value grows to the right or upwards ----
  const KNOB = 18;                                                       // wx/qt/slider.rkt places the number above a knob of this size
  function sliderCreate(parent, vertical, lo, hi, value, fn, ud) {
    const w = make('slider', 'div', parent, 'slider');
    w.el.tabIndex = 0;
    w.el.classList.add(vertical ? 'shim-vertical' : 'shim-horizontal');
    w.el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
    w.el.append(span('shim-slider-track'), span('shim-slider-knob'));
    w.slider = { vertical: !!vertical, lo, hi: Math.max(lo, hi), value };
    w.cb.change = { fn, ud };
    const s = w.slider;
    const user = (v) => { const old = s.value; setSlider(w, v); if (s.value !== old) emit(w, 'change'); };
    const at = (e) => {
      const r = w.el.getBoundingClientRect(), room = (vertical ? r.height : r.width) - KNOB, p = vertical ? r.bottom - e.clientY : e.clientX - r.left;
      return Math.round(s.lo + (s.hi - s.lo) * clamp((p - KNOB / 2) / Math.max(1, room), 0, 1));
    };
    w.el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; ctx.focus(w.id); w.el.setPointerCapture(e.pointerId); user(at(e)); });
    w.el.addEventListener('pointermove', (e) => { if (w.el.hasPointerCapture(e.pointerId)) user(at(e)); });
    w.el.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -Infinity, End: Infinity }[e.key];
      if (!d || !plain(e)) return;
      e.preventDefault();
      user(s.value + d);
    });
    setSlider(w, value);
    return w.id;
  }
  function setSlider(w, v) {
    const s = w.slider;
    s.value = clamp(v, s.lo, s.hi);
    const f = s.hi > s.lo ? (s.value - s.lo) / (s.hi - s.lo) : 0;
    w.el.lastElementChild.style[s.vertical ? 'bottom' : 'left'] = `calc(${f} * (100% - ${KNOB}px))`;
    for (const [k, x] of [['valuemin', s.lo], ['valuemax', s.hi], ['valuenow', s.value]]) w.el.setAttribute('aria-' + k, String(x));
  }

  // ---- list box, one column. mode: 0 one row, 1 every click toggles a row, 2 click selects, Ctrl/Cmd toggles, Shift extends ----
  const ROW = 18, MIN_ROWS = 6, HINT_W = 180;                              // as RacketListWidget::sizeHint; ROW must match dom-shim.css
  function listCreate(parent, mode, fn, ud) {
    const w = make('listbox', 'div', parent, 'listbox');
    w.el.tabIndex = 0;
    w.el.setAttribute('aria-multiselectable', String(mode !== 0));
    w.hint = [HINT_W, MIN_ROWS * ROW + 2];
    /** cur: row for the keyboard; from: other end of a Shift selection; want: row to show once the list has a size */
    w.list = { mode, items: [], sel: new Set(), cur: -1, from: -1, want: -1 };
    w.cb.change = { fn, ud };
    const l = w.list;
    new ResizeObserver(() => { if (l.want >= 0 && w.el.clientHeight) { const i = l.want; l.want = -1; reveal(w, i); } }).observe(w.el);
    // The desktop suppresses the default of mousedown, which would also stop the scroll bar in some browsers.
    w.el.addEventListener('mousedown', (e) => { if (e.target === w.el && e.offsetX >= w.el.clientWidth) e.stopPropagation(); });
    w.el.addEventListener('pointerdown', (e) => {
      ctx.focus(w.id);
      const i = rowAt(w, e);
      if (e.button === 0 && i >= 0) userRow(w, i, e.shiftKey, e.ctrlKey || e.metaKey, true);
    });
    w.el.addEventListener('dblclick', (e) => { if (rowAt(w, e) >= 0) emit(w, 'activate'); });
    w.el.addEventListener('keydown', (e) => {
      const n = l.items.length, page = Math.max(1, visibleRows(w) - 1);
      if (!n || !plain(e)) return;
      const to = { ArrowDown: l.cur + 1, ArrowUp: l.cur - 1, Home: 0, End: n - 1, PageDown: l.cur + page, PageUp: l.cur - page }[e.key];
      if (to !== undefined) userRow(w, clamp(to, 0, n - 1), e.shiftKey, false, false);
      else if (e.key === ' ' && l.cur >= 0) userRow(w, l.cur, false, l.mode === 2, true);
      else if (e.key.length === 1 && e.key !== ' ') { const i = startingWith(l.items, e.key, l.cur); if (i >= 0) userRow(w, i, false, false, false); }
      else return;
      e.preventDefault();
    });
    return w.id;
  }
  const rowAt = (w, e) => { const r = /** @type {Element} */ (e.target).closest('.shim-row-item'); return r ? [...w.el.children].indexOf(r) : -1; };
  const rowHeight = (w) => w.el.firstElementChild?.offsetHeight || ROW;
  const visibleRows = (w) => Math.floor(w.el.clientHeight / rowHeight(w));
  function reveal(w, i) {
    if (!w.el.clientHeight) { w.list.want = i; return; }
    const h = rowHeight(w), top = i * h;
    if (top < w.el.scrollTop) w.el.scrollTop = top;
    else if (top + h > w.el.scrollTop + w.el.clientHeight) w.el.scrollTop = top + h - w.el.clientHeight;
  }
  function userRow(w, i, extend, toggle, click) {
    const l = w.list, old = [...l.sel].sort().join();
    if (l.mode === 1) { if (click) { if (!l.sel.delete(i)) l.sel.add(i); } }
    else if (l.mode === 2 && toggle) { if (!l.sel.delete(i)) l.sel.add(i); l.from = i; }
    else if (l.mode === 2 && extend && l.from >= 0) { l.sel.clear(); for (let k = Math.min(i, l.from); k <= Math.max(i, l.from); k++) l.sel.add(k); }
    else { l.sel.clear(); l.sel.add(i); l.from = i; }
    l.cur = i;
    drawSelection(w);
    reveal(w, i);
    if ([...l.sel].sort().join() !== old) emit(w, 'change');
  }
  function drawSelection(w) {
    [...w.el.children].forEach((r, i) => { r.setAttribute('aria-selected', String(w.list.sel.has(i))); r.classList.toggle('shim-current', i === w.list.cur); });
  }
  function addRow(w, s) {
    const r = document.createElement('div');
    r.className = 'shim-row-item'; r.setAttribute('role', 'option'); r.setAttribute('aria-selected', 'false');
    r.textContent = s;
    w.list.items.push(s);
    w.el.append(r);
  }

  // ---- group box: frame and title; the content area is a child that Racket places inside the margins ----
  function groupCreate(parent, label) {
    const w = make('group', 'div', parent, 'group'), title = span('shim-group-title');
    w.el.append(title);
    const content = make('groupcontent', 'div', w.id);
    w.group = { title, content };
    groupLabel(w, label);
    return w.id;
  }
  function groupLabel(w, label) { const s = ctx.text(label); w.group.title.textContent = s; w.group.title.hidden = !s; w.el.setAttribute('aria-label', s); }

  return {
    dump: (w) => ({
      ...(w.kind === 'checkbox' ? { text: w.label.textContent, checked: isChecked(w.el) } : {}),
      ...(w.radio ? { labels: [...w.el.children].map((b) => b.textContent), sel: w.radio.sel } : {}),
      ...(w.choice ? { labels: [...w.choice.items], sel: w.choice.sel } : {}),
      ...(w.slider ? { value: w.slider.value, min: w.slider.lo, max: w.slider.hi } : {}),
      ...(w.list ? { labels: [...w.list.items], sel: [...w.list.sel].sort((a, b) => a - b), first: Math.floor(w.el.scrollTop / rowHeight(w)) } : {}),
      ...(w.group ? { text: w.group.title.textContent } : {}),
    }),
    api: {
      checkCreate,
      checkSet(id, on) { setChecked(get(id).el, on); },
      checkGet: (id) => (isChecked(get(id).el) ? 1 : 0),

      radioCreate, radioAppend,
      radioSet(id, i) { radioSelect(get(id), i); },
      radioGet: (id) => get(id).radio.sel,
      radioEnable(id, i, on) { const w = get(id), b = w.el.children[i]; if (b) { b.disabled = !on; if (w.radio.sel < 0) radioSelect(w, -1); } },
      /** -1 asks for the focused button, otherwise focuses one */
      radioFocus(id, i) { const w = get(id); if (i === -1) return Math.max(0, [...w.el.children].indexOf(document.activeElement)); if (w.el.children[i]) radioFocus(w, i); return i; },

      choiceCreate,
      choiceAppend(id, s) { const w = get(id); w.choice.items.push(s); if (w.choice.sel < 0) w.choice.sel = 0; drawChoice(w); },
      choiceClear(id) { const w = get(id); w.choice.items.length = 0; w.choice.sel = -1; drawChoice(w); },
      choiceDelete(id, i) {
        const w = get(id), c = w.choice;
        if (i < 0 || i >= c.items.length) return;
        c.items.splice(i, 1);
        if (i < c.sel || c.sel >= c.items.length) c.sel--;
        drawChoice(w);
      },
      choiceCount: (id) => get(id).choice.items.length,
      choiceSet(id, i) { const w = get(id); w.choice.sel = i >= 0 && i < w.choice.items.length ? i : -1; drawChoice(w); },
      choiceGet: (id) => get(id).choice.sel,

      sliderCreate,
      sliderSet(id, v) { setSlider(get(id), v); },
      sliderGet: (id) => get(id).slider.value,

      listCreate,
      listAppend(id, s) { addRow(get(id), s); },
      listClear(id) { const w = get(id); Object.assign(w.list, { cur: -1, from: -1, want: -1 }); w.list.items.length = 0; w.list.sel.clear(); w.el.replaceChildren(); },
      listString(id, i, s) { const w = get(id); if (w.el.children[i]) { w.list.items[i] = s; w.el.children[i].textContent = s; } },
      listDelete(id, i) {
        const w = get(id), l = w.list;
        if (!w.el.children[i]) return;
        w.el.children[i].remove();
        l.items.splice(i, 1);
        l.sel = new Set([...l.sel].filter((k) => k !== i).map((k) => (k > i ? k - 1 : k)));
        for (const k of ['cur', 'from']) if (l[k] > i || l[k] >= l.items.length) l[k]--;
        drawSelection(w);
      },
      listCount: (id) => get(id).list.items.length,
      listIsSelected: (id, i) => (get(id).list.sel.has(i) ? 1 : 0),
      listSelect(id, i, on) {
        const w = get(id), l = w.list;
        if (i < 0 || i >= l.items.length) return;
        if (on) { if (l.mode === 0) l.sel.clear(); l.sel.add(i); } else l.sel.delete(i);
        drawSelection(w);
      },
      listCurrent(id, i) { const w = get(id); if (i >= 0 && i < w.list.items.length) { w.list.cur = w.list.from = i; drawSelection(w); reveal(w, i); } },
      listSelectedCount: (id) => get(id).list.sel.size,
      listSelectedAt: (id, k) => [...get(id).list.sel].sort((a, b) => a - b)[k] ?? -1,
      listScroll(id, i) { const w = get(id); if (i >= 0 && i < w.list.items.length) reveal(w, i); },
      listFirst: (id) => { const w = get(id); return Math.floor(w.el.scrollTop / rowHeight(w)); },
      listVisible: (id) => { const w = get(id); return w.list.items.length ? Math.max(1, visibleRows(w)) : 0; },

      groupCreate,
      groupContent: (id) => get(id).group.content.id,
      groupTop: (id) => (get(id).group.title.hidden ? 5 : 20),
      groupLabel(id, s) { groupLabel(get(id), s); },
    },
  };
};
