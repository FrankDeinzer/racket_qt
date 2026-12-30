// File dialog for dom-shim.js over the module's in-memory file system (contract of shim_file_dialog_create_ex).
// It is an ordinary shim window whose callbacks are JavaScript functions, so placing, focus and stacking come for free.
// @ts-check
'use strict';

/**
 * @param {{get:(id:number)=>any, focus:(id:number)=>void, windowOf:(w:any)=>any, place:Function, api:()=>any, fs:()=>any, js:(f:Function)=>any,
 *   answer:(fn:number, ud:number, path:string|null)=>void}} ctx   js wraps a function so that it can stand in for a Racket callback
 */
const DomFiles = (ctx) => {
  const OPEN = 0, SAVE = 1, DIR = 2, MULTI = 3, W = 480, H = 360, BTN = 90;
  let last = '';                                                          // directory of the last successful choice
  const join = (dir, name) => (dir === '/' ? '/' + name : dir + '/' + name);

  /** "Racket (*.rkt *.scrbl);;Any (*.*)" -> [{label, match}] */
  function filters(text) {
    return text.split(';;').filter(Boolean).map((label) => {
      const globs = (/\(([^)]*)\)\s*$/.exec(label)?.[1] ?? '*').split(/\s+/).filter(Boolean);
      const all = globs.some((g) => g === '*' || g === '*.*');
      const res = globs.map((g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'));
      return { label, match: (n) => all || res.some((r) => r.test(n)) };
    });
  }

  function open(parent, mode, caption, directory, filename, extension, filterText, fn, ud) {
    const api = ctx.api(), FS = ctx.fs(), choices = filters(filterText);
    const kind = (path) => { try { const m = FS.stat(path).mode; return FS.isDir(m) ? 'dir' : 'file'; } catch { return ''; } };
    let dir = [directory, last, FS.cwd(), '/'].find((d) => d && kind(d) === 'dir'), entries = /** @type {{name:string, dir:boolean}[]} */ ([]), confirmed = '';

    const win = api.windowCreate(0, 0), w = ctx.get(win), body = ctx.get(api.windowContent(win));
    w.cb.close = ctx.js(() => done(null));
    w.cb.resize = ctx.js(() => layout());
    w.el.classList.add('shim-files');
    api.windowTitle(win, caption || ['Open', 'Save As', 'Choose Folder', 'Open Files'][mode]);
    if (parent) api.windowOwner(win, ctx.windowOf(ctx.get(parent)).id);
    const up = api.buttonCreate(body.id, '\u2191', 0, 0), where = api.labelCreate(body.id, ''), list = api.listCreate(body.id, mode === MULTI ? 2 : 0, 0, 0),
      status = api.labelCreate(body.id, ''), filter = choices.length > 1 ? api.choiceCreate(body.id, 0, 0) : 0,
      cancel = api.buttonCreate(body.id, 'Cancel', 0, 0), ok = api.buttonCreate(body.id, '', 0, 0);
    const input = document.createElement('input');
    input.className = 'shim-file-name'; input.type = 'text'; input.spellcheck = false; input.setAttribute('aria-label', 'File name');
    input.value = mode === SAVE ? filename || 'untitled' : '';
    if (mode === OPEN || mode === SAVE) body.el.append(input);
    // The desktop suppresses the default of mousedown; a text field needs it.
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('input', () => { confirmed = ''; verb(); });
    for (const c of choices) if (filter) api.choiceAppend(filter, c.label);

    ctx.get(up).cb.click = ctx.js(() => go(dir.replace(/\/[^/]*$/, '') || '/'));
    ctx.get(cancel).cb.click = ctx.js(() => done(null));
    ctx.get(ok).cb.click = ctx.js(() => accept());
    ctx.get(list).cb.change = ctx.js(() => { const e = picked()[0]; if (e && !e.dir) input.value = e.name; confirmed = ''; verb(); });
    ctx.get(list).cb.activate = ctx.js(() => { const e = picked()[0]; if (e?.dir) go(join(dir, e.name)); else accept(); });
    if (filter) ctx.get(filter).cb.change = ctx.js(() => go(dir));
    w.el.addEventListener('keydown', (e) => {
      const onButton = /** @type {Element} */ (e.target).closest('.shim-button');
      if (e.key === 'Escape') done(null);
      else if (e.key === 'Enter' && !onButton) { const p = picked()[0]; if (document.activeElement === ctx.get(list).el && p?.dir) go(join(dir, p.name)); else accept(); }
      else if (e.key === 'Backspace' && document.activeElement === ctx.get(list).el) go(dir.replace(/\/[^/]*$/, '') || '/');
      else return;
      e.preventDefault();
    });

    const picked = () => entries.filter((_, i) => api.listIsSelected(list, i));
    const verb = () => api.buttonLabel(ok, confirmed ? 'Replace' : ['Open', 'Save', 'Choose', 'Open'][mode]);
    const say = (s) => api.labelText(status, s);
    function layout() {
      const b = body, y = b.h - 34, row = (id, x, top, ww, h) => ctx.place(ctx.get(id), x, top, ww, h);
      row(up, 6, 6, 30, 24); row(where, 44, 6, b.w - 50, 24);
      const lower = mode === OPEN || mode === SAVE ? 32 : 0;
      row(list, 6, 36, b.w - 12, y - lower - 60);
      Object.assign(input.style, { left: '6px', top: (y - lower - 20) + 'px', width: (b.w - 12) + 'px' });
      row(status, 6, y - lower - 20 + (lower ? 28 : 0), b.w - 12, 18);
      if (filter) row(filter, 6, y + 4, b.w - 2 * BTN - 30, 26);
      row(cancel, b.w - 2 * BTN - 12, y + 4, BTN, 26); row(ok, b.w - BTN - 6, y + 4, BTN, 26);
    }
    function go(to) {
      dir = to;
      const show = choices[filter ? api.choiceGet(filter) : 0];
      try {
        entries = FS.readdir(dir).filter((n) => !n.startsWith('.')).map((name) => ({ name, dir: kind(join(dir, name)) === 'dir' }))
          .filter((e) => e.dir || (mode !== DIR && (!show || show.match(e.name))))
          .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
        say('');
      } catch { entries = []; say('This folder cannot be read.'); }
      api.listClear(list);
      for (const e of entries) api.listAppend(list, e.dir ? e.name + '/' : e.name);
      api.labelText(where, dir);
      confirmed = ''; verb();
    }
    function accept() {
      if (mode === MULTI) {
        const files = picked().filter((e) => !e.dir).map((e) => join(dir, e.name));
        if (files.length) done(files.join('\n')); else say('Choose at least one file.');
        return;
      }
      if (mode === DIR) { const e = picked()[0]; done(e ? join(dir, e.name) : dir); return; }
      let name = input.value.trim();
      if (!name) { say('Enter a file name.'); return; }
      let path = name.startsWith('/') ? name : join(dir, name);
      if (kind(path) === 'dir') { input.value = ''; go(path.replace(/\/+$/, '') || '/'); return; }
      if (mode === OPEN && !kind(path)) { say('There is no file with this name.'); return; }
      if (mode === SAVE) {
        if (extension && !/\.[^/.]+$/.test(name)) path += '.' + extension;
        if (kind(path.replace(/\/[^/]*$/, '') || '/') !== 'dir') { say('This folder does not exist.'); return; }
        if (kind(path) && confirmed !== path) { confirmed = path; verb(); say('This file already exists. Replace it?'); return; }
      }
      done(path);
    }
    let finished = false;
    function done(path) {
      if (finished) return;
      finished = true;
      if (path) last = mode === DIR ? path : path.split('\n')[0].replace(/\/[^/]*$/, '') || '/';
      api.remove(win);
      ctx.answer(fn, ud, path);
    }

    api.windowLimits(win, 360, 240, -1, -1);
    api.windowSize(win, W, H);
    go(dir);
    layout();
    api.windowShow(win, 1);
    if (input.isConnected) { input.focus(); input.setSelectionRange(0, input.value.replace(/\.[^.]*$/, '').length); } else ctx.focus(list);
  }
  return { open };
};
