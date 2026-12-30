// Printing, page setup, pictures on the clipboard, files dropped on the page, bell, 'gl canvas.
export const prog = 'extras-probe.rkt';

export async function run(t) {
  // Every frame of the page: remember what would be printed.
  await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.print = () => { (top.__printed ||= []).push(document); };` });
  await t.send('Page.reload');
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 40000)));
  await t.sleep(500);
  const vals = () => t.console.filter((l) => /^(VAL|DROP) /.test(l));
  const expect = async (name, fn, ...want) => {
    const n = vals().length;
    await fn();
    await t.until(() => vals().length >= n + want.length, 6000);
    await t.sleep(200);
    const got = vals().slice(n);
    t.check(name, got.length === want.length && got.every((g, i) => (want[i] instanceof RegExp ? want[i].test(g) : g === want[i])), [got, want.map(String)]);
  };
  const button = (s) => () => t.click('.shim-button', s);
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const printed = (n) => t.until(() => t.js(`(window.__printed || []).length >= ${n}`), 8000);

  // ---- 'gl canvas: no context, still an ordinary canvas ----
  t.check('gl canvas says that there is no context', vals().includes('VAL gl (no-gl #f)'), vals());
  t.check('gl canvas paints', await t.js(`[...document.querySelectorAll('.shim-surface')].some((c) => { const p = c.getContext('2d').getImageData(5, 50, 1, 1).data; return p[0] === 255 && p[1] === 165 && p[2] === 0; })`));

  // ---- printing ----
  await expect('print returns to the program', button('Print'), 'VAL dc (#t (612 792))', 'VAL printed ()');
  t.check('browser asked to print once', !!(await printed(1)));
  const sheet = (job) => t.js(`(async () => { const d = window.__printed[${job}]; const out = []; for (const i of d.images) { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const at = (u, v) => [...x.getImageData(c.width * u | 0, c.height * v | 0, 1, 1).data].join(); out.push([c.width, c.height, at(0.2, 0.2), at(0.8, 0.8)]); } return [d.title, d.querySelector('style').textContent.match(/size: [^;]*/)[0], out]; })()`);
  const first = await sheet(0);
  t.check('two sheets with the right picture on white paper', JSON.stringify(first) === '["Racket","size: 215.9mm 279.4mm",[[2550,3300,"255,0,0,255","255,255,255,255"],[2550,3300,"0,0,255,255","255,255,255,255"]]]', first);
  t.check('window usable afterwards', (await windows())[0].enabled);
  await button('Print text')();
  t.check('an editor prints several sheets', !!(await printed(2)) && (await sheet(1))[2].length >= 2, (await sheet(1))[2].length);

  // ---- page setup ----
  await button('Setup')();
  t.check('page setup opens, owner locked', !!(await t.until(async () => { const w = await windows(); return w.length === 2 && w[1].title === 'Page Setup' && !w[0].enabled; }, 3000)));
  await t.shot('setup');
  await expect('Escape cancels', () => t.key('Escape', 'Escape', 27), 'VAL setup (#f)');
  await button('Setup')(); await t.sleep(500);
  await expect('close box cancels', () => t.click('.shim-active .shim-close'), 'VAL setup (#f)');
  await button('Setup')(); await t.sleep(500);
  const choose = async (field, text) => { await t.click(`.shim-active .shim-choice[aria-label="${field}"]`); await t.sleep(200); const p = await t.js(`(() => { const r = [...document.querySelectorAll('.shim-menu-item')].find((e) => e.textContent.includes(${JSON.stringify(text)})).getBoundingClientRect(); return [r.x + 40, r.y + 9]; })()`); await t.clickAt(...p); await t.sleep(200); };
  await choose('Paper', 'A4'); await choose('Orientation', 'Landscape');
  await expect('choice arrives in Racket', () => t.click('.shim-active .shim-button', 'OK'), /^VAL setup \(\("A4 .*" landscape\)\)$/);
  await expect('next job uses it', button('Print'), 'VAL dc (#t (842 595))', 'VAL printed ()');
  await printed(3);
  const third = await sheet(2);
  t.check('landscape sheets', third[1] === 'size: 297mm 210mm' && third[2][0][0] > third[2][0][1], third);

  // ---- pictures on the clipboard ----
  await expect('no picture at first', button('Get pic'), 'VAL pic (#f)');
  await expect('putting a picture removes the text', button('Put pic'), 'VAL put ("")');
  await expect('picture comes back unchanged', button('Get pic'), 'VAL pic ((4 2 #t))');
  await expect('text removes the picture', button('Put text'), 'VAL text ("words" #f)');
  await expect('a picture replaces the text', button('Put pic'), 'VAL put ("")');
  await button('Put text')(); await t.sleep(300);
  await t.js(`document.querySelector('.shim-editor, .shim-keys').focus()`);
  const paste = (body) => t.js(`(async () => { const d = new DataTransfer(); ${body}; document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  await expect('pasting a picture from outside inserts it', () => paste(`const c = document.createElement('canvas'); c.width = 3; c.height = 2; const x = c.getContext('2d'); x.fillStyle = 'red'; x.fillRect(0, 0, 3, 2); x.fillStyle = 'blue'; x.fillRect(2, 1, 1, 1);
    d.items.add(new File([await new Promise((ok) => c.toBlob(ok))], 'image.png', { type: 'image/png' }))`), 'VAL snips (((3 2 (255 255 0 0 255 255 0 0 255 255 0 0 255 255 0 0 255 255 0 0 255 0 0 255))))');
  await expect('unreadable picture changes nothing', () => paste(`d.items.add(new File(['no'], 'x.png', { type: 'image/png' }))`));

  // ---- files dropped on the page ----
  const drop = (sel, files) => t.js(`(() => { const d = new DataTransfer(); for (const [n, s] of ${JSON.stringify(files)}) d.items.add(new File([s], n)); const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(), x = ${JSON.stringify(sel)} === '#desktop' ? r.right - 9 : r.x + r.width / 2, y = ${JSON.stringify(sel)} === '#desktop' ? r.bottom - 9 : r.y + r.height / 2;
    const e = document.elementFromPoint(x, y), over = new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }), drop = new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }); e.dispatchEvent(over); const m = !!document.querySelector('.shim-drop'); e.dispatchEvent(drop); return [over.defaultPrevented, drop.defaultPrevented, m, !!document.querySelector('.shim-drop')]; })()`);
  const canvases = (n) => `.shim-canvas:nth-of-type(${n})`;
  await expect('drop on the canvas', () => drop(canvases(2), [['a.rkt', 'one']]), 'DROP canvas /dropped/a.rkt "one"');
  await expect('same name again, two files, elsewhere in the window', () => drop('.shim-title-text', [['a.rkt', 'two'], ['Übung 1.rkt', 'ü']]), 'DROP frame /dropped/a-2.rkt "two"', 'DROP frame /dropped/Übung 1.rkt "ü"');
  await expect('path in the name', () => drop(canvases(2), [['../../etc/x', 'q']]), /^DROP canvas \/dropped\/[^/]+ "q"$/);
  let outside;
  await expect('a missed drop reaches nobody', async () => { outside = await drop('#desktop', [['z', 'z']]); });
  t.check('and never leaves the page', outside[0] && outside[1] && !outside[2], outside);
  await button('No drop')(); await t.sleep(200);
  await expect('switched off again', () => drop('.shim-title-text', [['b', 'b']]));

  await button('Bell')(); await t.sleep(300);
  t.check('bell', (await t.js('__shim.stats.bells')) === 1);

  // Last, because it replaces the page: does the browser really make one sheet per picture?
  const html = await t.js(`(async () => { const d = window.__printed[2]; let s = d.documentElement.outerHTML; for (const i of d.images) { const b = await (await fetch(i.src)).blob(); const u = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); s = s.replace(i.getAttribute('src'), u); } return s; })()`);
  await t.send('Page.navigate', { url: 'about:blank' }); await t.sleep(300);
  const { frameTree } = await t.send('Page.getFrameTree');
  await t.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html }); await t.sleep(500);
  const pdf = Buffer.from((await t.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true })).data, 'base64').toString('latin1');
  const boxes = pdf.match(/\/MediaBox\s*\[[^\]]*\]/g) || [];
  t.check('the PDF has two A4 sheets in landscape', (pdf.match(/\/Type\s*\/Page\b(?!s)/g) || []).length === 2 && /0 0 84\d(\.\d+)? 59\d/.test(boxes[0] || ''), boxes);
}
