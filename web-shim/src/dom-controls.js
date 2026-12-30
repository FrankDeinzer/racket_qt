// Native controls for dom-shim.js beyond button and label: gauge, tab panel (contract of shim.cpp's QProgressBar/QTabBar functions).
// Programmatic changes never fire a callback; user input changes the state first, then enqueues the callback, and Racket reads it back.
// @ts-check
'use strict';

/**
 * @param {{make:Function, get:(id:number)=>any, emit:Function, focus:(id:number)=>void, text:(label:string)=>string}} ctx
 */
const DomControls = (ctx) => {
  const { make, get, emit } = ctx;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

  // ---- gauge ----
  function gaugeCreate(parent, vertical, range, value) {
    const w = make('gauge', 'div', parent, 'progressbar');
    w.el.classList.add(vertical ? 'shim-vertical' : 'shim-horizontal');
    w.el.append(document.createElement('div'));
    w.gauge = { vertical: !!vertical, range, value };
    drawGauge(w);
    return w.id;
  }
  function drawGauge(w) {
    const g = w.gauge;
    g.range = Math.max(0, g.range);
    g.value = clamp(g.value, 0, g.range);
    w.el.firstElementChild.style[g.vertical ? 'height' : 'width'] = (g.range ? 100 * g.value / g.range : 0) + '%';
    w.el.setAttribute('aria-valuemax', String(g.range));
    w.el.setAttribute('aria-valuenow', String(g.value));
  }

  // ---- tab panel: a container with two children, the tab strip and one content area; Racket places both (wx/qt/tab-panel.rkt) ----
  function tabCreate(parent, fn, ud) {
    const w = make('tabpanel', 'div', parent), bar = make('tabbar', 'div', w.id, 'tablist'), content = make('tabcontent', 'div', w.id);
    w.inner = content.el;
    w.cb.change = { fn, ud };
    w.tabs = { bar, content, labels: [], sel: -1, closable: false, movable: false };
    bar.el.tabIndex = 0;
    tabInput(w);
    return w.id;
  }
  /** Labels change often in DrRacket (modified mark), so elements are reused; only their contents are updated. */
  function drawTabs(w) {
    const t = w.tabs, el = t.bar.el;
    while (el.children.length > t.labels.length) el.lastElementChild.remove();
    while (el.children.length < t.labels.length) {
      const tab = document.createElement('div'), text = document.createElement('span'), x = document.createElement('span');
      tab.className = 'shim-tab'; tab.setAttribute('role', 'tab');
      text.className = 'shim-tab-text';
      x.className = 'shim-tab-close'; x.textContent = '\u00d7';
      tab.append(text, x);
      el.append(tab);
    }
    t.labels.forEach((s, i) => {
      const tab = el.children[i], shown = ctx.text(s);
      if (tab.children[0].textContent !== shown) { tab.children[0].textContent = shown; tab.title = shown; }
      tab.children[1].hidden = !t.closable;
      tab.setAttribute('aria-selected', String(i === t.sel));
    });
  }
  function select(w, i) {
    w.tabs.sel = i;
    drawTabs(w);
    w.tabs.bar.el.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function userSelect(w, i) {
    if (i === w.tabs.sel || i < 0 || i >= w.tabs.labels.length) return;
    select(w, i);
    emit(w, 'change');
  }
  function move(w, from, to) {
    const t = w.tabs;
    t.labels.splice(to, 0, ...t.labels.splice(from, 1));
    if (t.sel === from) t.sel = to;
    else if (from < t.sel && to >= t.sel) t.sel--;
    else if (from > t.sel && to <= t.sel) t.sel++;
    drawTabs(w);
    emit(w, 'reorder', from, to);
  }
  function tabInput(w) {
    const t = w.tabs, el = t.bar.el;
    /** tab under the pointer and whether it is on the close button; the captured pointer always targets the strip, so ask the page */
    const under = (e) => {
      const hit = document.elementFromPoint(e.clientX, e.clientY), tab = hit?.closest('.shim-tab');
      return tab?.parentElement === el ? { i: [...el.children].indexOf(tab), close: !!hit?.closest('.shim-tab-close') } : { i: -1, close: false };
    };
    let closing = -1, dragged = -1;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const { i, close } = under(e);
      ctx.focus(t.bar.id);
      if (i < 0) return;
      el.setPointerCapture(e.pointerId);
      if (close) { closing = i; return; }
      userSelect(w, i);
      dragged = t.movable ? i : -1;
    });
    el.addEventListener('pointermove', (e) => {
      // Past the middle of a neighbour: swap with it. One step per event is enough, the next event continues.
      if (dragged < 0 || dragged >= t.labels.length) return;
      const middle = (i) => { const r = el.children[i].getBoundingClientRect(); return r.left + r.width / 2; };
      const to = dragged > 0 && e.clientX < middle(dragged - 1) ? dragged - 1 : dragged + 1 < t.labels.length && e.clientX > middle(dragged + 1) ? dragged + 1 : dragged;
      if (to !== dragged) { const from = dragged; dragged = to; move(w, from, to); }
    });
    const end = (e) => {
      const { i, close } = under(e);
      if (e.type === 'pointerup' && closing >= 0 && close && i === closing) emit(w, 'close', i, 0);   // Racket decides and calls delete
      closing = dragged = -1;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', (e) => { el.scrollLeft += e.deltaX || e.deltaY; }, { passive: true });
    el.addEventListener('keydown', (e) => {
      const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (dir && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); userSelect(w, t.sel + dir); }
    });
  }

  return {
    /** extra fields for the ?debug dump */
    dump: (w) => ({
      ...(w.gauge ? { value: w.gauge.value, range: w.gauge.range } : {}),
      ...(w.tabs ? { labels: w.tabs.labels.map(ctx.text), sel: w.tabs.sel } : {}),
    }),
    api: {
      gaugeCreate,
      gaugeRange(id, r) { const w = get(id); w.gauge.range = r; drawGauge(w); },
      /** like QProgressBar, ignores a value outside the range */
      gaugeValue(id, v) { const w = get(id); if (v < 0 || v > w.gauge.range) return; w.gauge.value = v; drawGauge(w); },
      gaugeGetRange: (id) => get(id).gauge.range,
      gaugeGetValue: (id) => get(id).gauge.value,

      tabCreate,
      tabBar: (id) => get(id).tabs.bar.id,
      tabContent: (id) => get(id).tabs.content.id,
      tabAppend(id, s) { const w = get(id); w.tabs.labels.push(s); if (w.tabs.sel < 0) w.tabs.sel = 0; drawTabs(w); },
      tabDelete(id, i) {
        const w = get(id), t = w.tabs;
        if (i < 0 || i >= t.labels.length) return;
        t.labels.splice(i, 1);
        if (i < t.sel || t.sel >= t.labels.length) t.sel--;        // the current tab's right neighbour takes over, or the last one
        drawTabs(w);
      },
      tabLabel(id, i, s) { const w = get(id); if (i < 0 || i >= w.tabs.labels.length) return; w.tabs.labels[i] = s; drawTabs(w); },
      tabSelect(id, i) { const w = get(id); if (i >= 0 && i < w.tabs.labels.length) select(w, i); },
      tabSelected: (id) => get(id).tabs.sel,
      tabCount: (id) => get(id).tabs.labels.length,
      tabOptions(id, closable, movable, closeFn, closeUd, moveFn, moveUd) {
        const w = get(id);
        Object.assign(w.tabs, { closable: !!closable, movable: !!movable });
        if (closeFn) w.cb.close = { fn: closeFn, ud: closeUd };
        if (moveFn) w.cb.reorder = { fn: moveFn, ud: moveUd };
        drawTabs(w);
      },
    },
  };
};
