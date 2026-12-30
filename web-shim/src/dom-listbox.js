// List boxes for dom-shim.js: one column (QListWidget) and several columns with a header (QTreeWidget), contract of shim_list_box_* / shim_list_tree_*.
// Same rules as dom-controls.js: only user input fires callbacks, and it changes the state first.
// @ts-check
'use strict';

/**
 * @param {{make:Function, get:(id:number)=>any, emit:Function, focus:(id:number)=>void, startingWith:(items:string[], letter:string, from:number)=>number}} ctx
 */
const DomListbox = (ctx) => {
  const { make, get, emit } = ctx;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const plain = (e) => !e.ctrlKey && !e.altKey && !e.metaKey;

  // ---- rows and selection, common to both. mode: 0 one row, 1 every click toggles a row, 2 click selects, Ctrl/Cmd toggles, Shift extends ----
  const ROW = 18, MIN_ROWS = 6, HINT_W = 180;                              // as RacketListWidget::sizeHint; ROW must match dom-shim.css
  function listCreate(parent, mode, fn, ud, kind = 'listbox') {
    const w = make(kind, 'div', parent, kind === 'listbox' ? 'listbox' : 'grid');
    w.el.classList.add('shim-list');
    w.el.tabIndex = 0;
    w.el.setAttribute('aria-multiselectable', String(mode !== 0));
    w.hint = [HINT_W, MIN_ROWS * ROW + 2];
    /** cur: row for the keyboard; from: other end of a Shift selection; want: row to show once the list has a size */
    w.list = { mode, rows: w.el, head: null, items: [], sel: new Set(), cur: -1, from: -1, want: -1 };
    w.cb.change = { fn, ud };
    const l = w.list;
    new ResizeObserver(() => { if (l.want >= 0 && w.el.clientHeight) { const i = l.want; l.want = -1; reveal(w, i); } }).observe(w.el);
    // The desktop suppresses the default of mousedown, which would also stop the scroll bar in some browsers.
    w.el.addEventListener('mousedown', (e) => { if (e.target === w.el && (e.offsetX >= w.el.clientWidth || e.offsetY >= w.el.clientHeight)) e.stopPropagation(); });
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
      else if (e.key.length === 1 && e.key !== ' ') { const i = ctx.startingWith(l.items, e.key, l.cur); if (i >= 0) userRow(w, i, false, false, false); }
      else return;
      e.preventDefault();
    });
    return w.id;
  }
  const rowAt = (w, e) => { const r = /** @type {Element} */ (e.target).closest('.shim-row-item'); return r ? [...w.list.rows.children].indexOf(r) : -1; };
  const rowHeight = (w) => w.list.rows.firstElementChild?.offsetHeight || ROW;
  /** height for rows; the header stays on top while the rows scroll below it */
  const room = (w) => w.el.clientHeight - (w.list.head?.offsetHeight || 0);
  const visibleRows = (w) => Math.floor(room(w) / rowHeight(w));
  function reveal(w, i) {
    if (!w.el.clientHeight) { w.list.want = i; return; }
    const h = rowHeight(w), top = i * h;
    if (top < w.el.scrollTop) w.el.scrollTop = top;
    else if (top + h > w.el.scrollTop + room(w)) w.el.scrollTop = top + h - room(w);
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
    [...w.list.rows.children].forEach((r, i) => { r.setAttribute('aria-selected', String(w.list.sel.has(i))); r.classList.toggle('shim-current', i === w.list.cur); });
  }
  function addRow(w, s, ...parts) {
    const r = document.createElement('div');
    r.className = 'shim-row-item'; r.setAttribute('role', w.list.cols ? 'row' : 'option'); r.setAttribute('aria-selected', 'false');
    r.append(...(parts.length ? parts : [s]));
    w.list.items.push(s);
    w.list.rows.append(r);
  }

  // ---- several columns: `cols` and `data` use the program's column numbers, `order` lists them from left to right ----
  const HEAD = 22, COL_W = 100;                                           // HEAD must match dom-shim.css; QHeaderView's default section width
  function treeCreate(parent, mode, ncols, fn, ud) {
    const id = listCreate(parent, mode, fn, ud, 'listtree'), w = get(id), l = w.list;
    Object.assign(l, { head: document.createElement('div'), rows: document.createElement('div'), data: [], movable: false, clickable: false });
    l.cols = Array.from({ length: ncols }, () => newColumn(''));
    l.order = l.cols.map((_, i) => i);
    l.head.className = 'shim-list-head'; l.head.setAttribute('role', 'row');
    w.el.append(l.head, l.rows);
    headInput(w);
    showHead(w, true);
    drawColumns(w);
    return id;
  }
  const newColumn = (label) => ({ label, width: COL_W, min: 0, max: 10000 });
  function showHead(w, on) { w.list.head.hidden = !on; w.hint = [HINT_W, (on ? HEAD : 0) + 4 * ROW + 2]; }
  const cell = (s) => { const c = document.createElement('span'); c.className = 'shim-cell'; c.setAttribute('role', 'gridcell'); c.textContent = c.title = s; return c; };
  const cells = (w, row) => w.list.order.map((c) => cell(row[c] ?? ''));
  function setWidths(w) {
    const l = w.list;
    // as QHeaderView: the last column also takes the space that is left over
    w.el.style.setProperty('--cols', l.order.map((c, i) => (i === l.order.length - 1 ? `minmax(${l.cols[c].width}px, 1fr)` : l.cols[c].width + 'px')).join(' '));
    w.el.style.setProperty('--cols-min', l.cols.reduce((n, c) => n + c.width, 0) + 'px');
  }
  function drawColumns(w) {
    const l = w.list;
    setWidths(w);
    l.head.replaceChildren(...l.order.map((c) => {
      const h = document.createElement('span'), grip = document.createElement('span');
      h.className = 'shim-list-title'; h.setAttribute('role', 'columnheader'); h.textContent = l.cols[c].label; h.dataset.col = String(c);
      grip.className = 'shim-list-grip';
      h.append(grip);
      return h;
    }));
    l.data.forEach((row, i) => l.rows.children[i].replaceChildren(...cells(w, row)));
  }
  function moveColumn(w, from, to) {
    const { order } = w.list;
    if (from < 0 || from === to || to < 0 || to >= order.length) return;
    order.splice(to, 0, ...order.splice(from, 1));
    drawColumns(w);
  }
  const setWidth = (w, c, v) => { const k = w.list.cols[c]; k.width = clamp(v, k.min, k.max); setWidths(w); };
  /** Drag the edge of a title: width. Drag a title: move the column. Click: report the column. */
  function headInput(w) {
    const l = w.list;
    /** @type {{col:number, x:number, width:number, grip:boolean, moved:boolean}|null} */
    let drag = null;
    l.head.addEventListener('pointerdown', (e) => {
      const title = e.target.closest('.shim-list-title');
      e.stopPropagation();                                                // not a click on a row
      if (e.button !== 0 || !title) return;
      const col = Number(title.dataset.col);
      l.head.setPointerCapture(e.pointerId);
      drag = { col, x: e.clientX, width: title.offsetWidth, grip: e.target.classList.contains('shim-list-grip'), moved: false };
    });
    l.head.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true;
      if (drag.grip) { setWidth(w, drag.col, Math.round(drag.width + e.clientX - drag.x)); return; }
      if (!drag.moved || !l.movable) return;
      const at = l.order.indexOf(drag.col), mid = (i) => { const r = l.head.children[i].getBoundingClientRect(); return r.left + r.width / 2; };
      if (at > 0 && e.clientX < mid(at - 1)) moveColumn(w, at, at - 1);
      else if (at + 1 < l.order.length && e.clientX > mid(at + 1)) moveColumn(w, at, at + 1);
    });
    l.head.addEventListener('pointerup', () => { if (drag && !drag.grip && !drag.moved && l.clickable) emit(w, 'header', drag.col); drag = null; });
    l.head.addEventListener('pointercancel', () => { drag = null; });
  }

  return {
    dump: (w) => (!w.list ? {} : {
      labels: [...w.list.items], sel: [...w.list.sel].sort((a, b) => a - b), first: Math.floor(w.el.scrollTop / rowHeight(w)),
      ...(w.list.cols ? { data: w.list.data.map((r) => [...r]), order: [...w.list.order], cols: w.list.cols.map((c) => ({ ...c })), head: !w.list.head.hidden } : {}),
    }),
    api: {
      listCreate,
      listAppend(id, s) { addRow(get(id), s); },
      listClear(id) { const w = get(id); Object.assign(w.list, { cur: -1, from: -1, want: -1 }); w.list.items.length = 0; w.list.sel.clear(); w.list.rows.replaceChildren(); w.list.data?.splice(0); },
      listString(id, i, s) { const w = get(id); if (w.list.rows.children[i]) { w.list.items[i] = s; w.list.rows.children[i].textContent = s; } },
      listDelete(id, i) {
        const w = get(id), l = w.list;
        if (!w.list.rows.children[i]) return;
        w.list.rows.children[i].remove();
        l.items.splice(i, 1);
        l.data?.splice(i, 1);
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

      treeCreate,
      treeHead(id, on) { showHead(get(id), !!on); },
      treeMovable(id, on) { get(id).list.movable = !!on; },
      treeClickable(id, fn, ud) { const w = get(id); w.list.clickable = true; w.cb.header = { fn, ud }; w.list.head.classList.add('shim-clickable'); },
      treeTitle(id, c, s) { const w = get(id); if (w.list.cols[c]) { w.list.cols[c].label = s; drawColumns(w); } },
      treeSetWidth(id, c, v, min, max) { const w = get(id), k = w.list.cols[c]; if (k) { Object.assign(k, { min, max }); setWidth(w, c, v); } },
      /** which: 0 width, 1 minimum, 2 maximum */
      treeWidth(id, c, which) { const k = get(id).list.cols[c]; return k ? [k.width, k.min, k.max][which] : [0, 0, 10000][which]; },
      treeMove(id, c, to) { const w = get(id); moveColumn(w, w.list.order.indexOf(c), to); },
      treeColumnAt: (id, at) => get(id).list.order[at] ?? -1,
      treeAppend(id, s) { const w = get(id), row = [s]; w.list.data.push(row); addRow(w, s, ...cells(w, row)); },
      treeCell(id, i, c, s) {
        const w = get(id), l = w.list;
        if (!l.data[i] || !l.cols[c]) return;
        l.data[i][c] = s;
        if (c === 0) l.items[i] = s;
        const e = l.rows.children[i].children[l.order.indexOf(c)];
        e.textContent = e.title = s;
      },
      treeAddColumn(id, s) { const w = get(id), l = w.list; l.order.push(l.cols.length); l.cols.push(newColumn(s)); drawColumns(w); },
      treeDeleteColumn(id, c) {
        const w = get(id), l = w.list;
        if (!l.cols[c]) return;
        l.cols.splice(c, 1);
        l.order = l.order.filter((k) => k !== c).map((k) => (k > c ? k - 1 : k));
        l.data.forEach((row, i) => { if (row.length > c) row.splice(c, 1); l.items[i] = row[0] ?? ''; });
        drawColumns(w);
      },
    },
  };
};
