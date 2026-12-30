// Printing for dom-shim.js (contract of shim_printer_*). The browser has the only print dialog: Racket's request for one is accepted at once,
// the pages are collected as pictures, and the end of the job hands them to the browser. "Page setup" is a small shim window.
// @ts-check
'use strict';

/**
 * @param {{get:(id:number)=>any, windowOf:(w:any)=>any, place:Function, api:()=>any, js:(f:Function)=>any, answer:(fn:number, ud:number, ok:number)=>void}} ctx
 */
const DomPrint = (ctx) => {
  /** width and height in mm; the index is the paper id of the contract */
  const PAPER = [null, ['A4', 210, 297], ['A3', 297, 420], ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6]];
  /** @type {Map<number, {paper:number, landscape:boolean, title:string, pages:Promise<Blob>[]}>} */
  const printers = new Map();
  // Far away from the widget numbers: the proxy layer releases all callbacks registered for a handle when a printer with that number goes away.
  let nextId = 0x40000000, frame = /** @type {HTMLIFrameElement|null} */ (null);

  /** One picture per sheet, at its real size. */
  function markup(job, urls) {
    const p = PAPER[job.paper] || PAPER[1], [w, h] = job.landscape ? [p[2], p[1]] : [p[1], p[2]];
    const title = job.title.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
    // Slightly less than the full height, otherwise rounding can add an empty sheet.
    return `<!doctype html><title>${title}</title><style>@page { size: ${w}mm ${h}mm; margin: 0 } body { margin: 0 }
      img { display: block; width: ${w}mm; height: ${Number(h) - 0.3}mm } img + img { break-before: page }</style>${urls.map((u) => `<img src="${u}">`).join('')}`;
  }
  async function print(job) {
    const urls = (await Promise.all(job.pages)).map((b) => URL.createObjectURL(b));
    if (!urls.length) return;
    frame?.remove();
    const f = frame = document.createElement('iframe');
    f.className = 'shim-print'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.addEventListener('load', () => {
      const w = /** @type {Window} */ (f.contentWindow);
      // Not removed when the call returns: some browsers print later. The next job or the end of printing cleans up.
      w.addEventListener('afterprint', () => setTimeout(() => { f.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); }, 1000));
      w.focus();
      w.print();
    });
    f.srcdoc = markup(job, urls);
    document.body.append(f);
  }

  function setup(id, parent, fn, ud) {
    const p = printers.get(id), api = ctx.api();
    const win = api.windowCreate(0, 0), w = ctx.get(win), body = ctx.get(api.windowContent(win));
    let finished = false;
    const done = (ok) => {
      if (finished) return;
      finished = true;
      if (ok && p) { p.paper = api.choiceGet(paper) + 1; p.landscape = api.choiceGet(turn) === 1; }
      api.remove(win);
      ctx.answer(fn, ud, ok ? 1 : 0);
    };
    api.windowTitle(win, 'Page Setup');
    if (parent) api.windowOwner(win, ctx.windowOf(ctx.get(parent)).id);
    const row = (h, x, y, ww, hh) => ctx.place(ctx.get(h), x, y, ww, hh);
    const choice = (label, items, sel, y) => {
      const c = api.choiceCreate(body.id, 0, 0);
      row(api.labelCreate(body.id, label), 14, y, 90, 26);
      items.forEach((s) => api.choiceAppend(c, s));
      api.choiceSet(c, sel);
      ctx.get(c).el.setAttribute('aria-label', label);
      row(c, 110, y, 176, 26);
      return c;
    };
    const paper = choice('Paper', PAPER.slice(1).map((e) => /** @type {any} */ (e)[0]), (p?.paper || 1) - 1, 14);
    const turn = choice('Orientation', ['Portrait', 'Landscape'], p?.landscape ? 1 : 0, 50);
    const cancel = api.buttonCreate(body.id, 'Cancel', 0, 0), ok = api.buttonCreate(body.id, 'OK', 0, 0);
    row(cancel, 98, 94, 90, 26); row(ok, 196, 94, 90, 26);
    ctx.get(cancel).cb.click = ctx.js(() => done(false));
    ctx.get(ok).cb.click = ctx.js(() => done(true));
    w.cb.close = ctx.js(() => done(false));
    w.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done(false);
      else if (e.key === 'Enter' && !/** @type {Element} */ (e.target).closest('.shim-button')) done(true);
      else return;
      e.preventDefault();
    });
    api.windowLimits(win, 300, 134, 300, 134);
    api.windowSize(win, 300, 134);
    api.windowShow(win, 1);
    api.focus(ok);
  }

  return {
    printerCreate() { printers.set(nextId, { paper: 1, landscape: false, title: '', pages: [] }); return nextId++; },
    printerDestroy(id) { printers.delete(id); },                          // a started job keeps its own pages
    printerSet(id, paper, landscape) { Object.assign(/** @type {any} */ (printers.get(id)), { paper: PAPER[paper] ? paper : 1, landscape: !!landscape }); },
    printerPaper: (id) => printers.get(id)?.paper ?? 0,
    printerLandscape: (id) => (printers.get(id)?.landscape ? 1 : 0),
    printerSetup: setup,
    printerBegin(id, title) { const p = printers.get(id); if (!p) return 0; p.title = title || 'Racket'; p.pages = []; return id; },
    /** opaque RGBA pixels, copied during the call; kept as PNG, because a sheet at 300 dpi takes 35 MB raw */
    printerPage(id, heap, ptr, width, height) {
      const c = document.createElement('canvas'), img = new ImageData(width, height);
      img.data.set(heap.subarray(ptr, ptr + width * height * 4));
      c.width = width; c.height = height;
      /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).putImageData(img, 0, 0);
      printers.get(id)?.pages.push(new Promise((ok, fail) => c.toBlob((b) => { c.width = c.height = 0; if (b) ok(b); else fail(new Error('printing: page too large')); }, 'image/png')));
    },
    printerEnd(id) { const p = printers.get(id); if (p) print({ ...p }).catch((e) => console.error(String(e))); },
  };
};
