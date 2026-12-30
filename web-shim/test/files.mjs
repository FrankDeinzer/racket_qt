// File dialogs over the in-memory file system, pictures on controls, maximizing (test/files-probe.rkt).
export const prog = 'files-probe.rkt';

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.sleep(400);
  const lines = () => t.console.filter((l) => /^(FILE|VAL) /.test(l));
  const expect = async (name, fn, ...want) => {
    const n = lines().length;
    await fn();
    await t.until(() => lines().length >= n + want.length, 2500);
    await t.sleep(150);
    const got = lines().slice(n), ok = JSON.stringify(got) === JSON.stringify(want);
    t.check(name, ok, ok ? '' : [got, want]);
  };
  const VK = { Enter: 13, Escape: 27, ArrowDown: 40 };
  const key = (k, mods = 0) => t.key(k, k, VK[k] ?? k.toUpperCase().charCodeAt(0), mods, k.length === 1 ? k : k === 'Enter' ? '\r' : undefined);
  const type = async (s) => { await t.js(`document.querySelector('.shim-file-name').select()`); await t.send('Input.insertText', { text: s }); };
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const dialog = async () => { const w = (await windows()).find((x) => x.title !== 'files'); if (!w) return null; const all = []; const walk = (x) => { all.push(x); x.children.forEach(walk); }; walk(w); return { ...w, list: all.find((x) => x.kind === 'listbox').labels, texts: all.filter((x) => x.kind === 'label').map((x) => x.text), buttons: all.filter((x) => x.kind === 'button').map((x) => x.text) }; };
  const open = async (b) => { await t.click('.shim-button', b); const d = await t.until(dialog, 3000); await t.sleep(150); return d ?? dialog(); };
  const row = async (s, clicks = 1, modifiers = 0) => { const [x, y] = await t.at('.shim-files .shim-row-item', s); for (let c = 1; c <= clicks; c++) for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: c, modifiers }); await t.sleep(80); };
  const press = (s) => t.click('.shim-files .shim-button', s);

  // ---- open ----
  let d = await open('Open');
  await t.shot('open');
  t.check('folders first, filtered', JSON.stringify(d.list) === '["empty/","sub/","a.rkt","b.rkt"]', d.list);
  t.check('title, folder, owner locked', d.title === 'Pick one' && d.texts[0] === '/tmp/w' && (await windows()).find((w) => w.title === 'files').enabled === false);
  await expect('Cancel', () => press('Cancel'), 'FILE open #f');
  t.check('owner active and usable again', (await windows()).every((w) => w.title === 'files' && w.active && w.enabled));
  await open('Open');
  await expect('double click', () => row('b.rkt', 2), 'FILE open "/tmp/w/b.rkt"');
  await open('Open');
  await row('sub/', 2);
  t.check('folder entered', (await dialog()).texts[0] === '/tmp/w/sub', (await dialog()).texts);
  await expect('click and Open, name with umlauts', async () => { await row('\u00fcml\u00e4ut.rkt'); await press('Open'); }, 'FILE open "/tmp/w/sub/\u00fcml\u00e4ut.rkt"');
  await open('Open');
  await expect('missing file stays open', async () => { await type('nope.rkt'); await key('Enter'); });
  t.check('and says so', /no file/.test((await dialog())?.texts.join() ?? ''));
  await expect('typed name', async () => { await type('a.rkt'); await key('Enter'); }, 'FILE open "/tmp/w/a.rkt"');
  await open('Open');
  await expect('Escape', () => key('Escape'), 'FILE open #f');
  await open('Open');
  await t.click('.shim-files .shim-choice'); await t.click('.shim-menu-item .shim-menu-text', 'Any (*.*)'); await t.sleep(150);
  t.check('other filter shows all files', (await dialog()).list.includes('notes.txt'), (await dialog()).list);
  await press('\u2191'); await t.sleep(150);
  t.check('parent folder', (await dialog()).texts[0] === '/tmp' && (await dialog()).list.includes('w/'));
  await expect('window closed', () => t.click('.shim-files .shim-close'), 'FILE open #f');

  // ---- save ----
  await open('Save');
  await expect('suggested name', () => key('Enter'), 'FILE save "/tmp/w/new.rkt"');
  await open('Save');
  await expect('existing file asks first', async () => { await type('a.rkt'); await key('Enter'); });
  d = await dialog();
  t.check('Replace offered', !!d && d.buttons.includes('Replace') && /already exists/.test(d.texts.join()), d?.texts);
  await expect('Replace', () => press('Replace'), 'FILE save "/tmp/w/a.rkt"');

  // ---- folder, several files ----
  await open('Dir');
  await expect('choose folder', async () => { await row('sub/'); await press('Choose'); }, 'FILE dir "/tmp/w/sub"');
  await open('Many');
  await expect('several files', async () => { await row('a.rkt'); await row('notes.txt', 1, 4); await press('Open'); }, 'FILE many ("/tmp/w/a.rkt" "/tmp/w/notes.txt")');

  // ---- pictures ----
  const pics = await t.js(`[...document.querySelectorAll('.shim-button > canvas, .shim-label > canvas')].map((c) => [c.width, c.height, [...c.getContext('2d').getImageData(10, 6, 1, 1).data], c.nextSibling === null])`);
  t.check('pictures with their colours', pics.length === 3 && pics[0][2].join() === '255,0,0,255' && pics[1][2].join() === '0,0,255,255' && pics[2][2][1] > 100, pics);
  t.check('label colour', (await t.js(`getComputedStyle([...document.querySelectorAll('.shim-label')].find((e) => e.textContent === 'colour')).color`)) === 'rgb(160, 32, 240)');
  await expect('picture button', () => t.click('.shim-button > canvas'), 'VAL picture-button');

  // ---- maximize ----
  const [iw, ih] = await t.js('[innerWidth, innerHeight]');
  await expect('maximize from the program', () => t.click('.shim-button', 'Max'), `VAL max #t ${iw} ${ih - 26}`);
  await t.shot('max');
  await expect('and back', () => t.click('.shim-button', 'Max'), 'VAL max #f 520 300');
  await t.click('.shim-max'); await t.sleep(200);
  t.check('maximize button', (await windows())[0].maximized && (await windows())[0].w === iw);
  await t.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 700, deviceScaleFactor: 1, mobile: false }); await t.sleep(300);
  t.check('follows the browser window', (await windows())[0].w === 900 && (await windows())[0].h === 674, [(await windows())[0].w, (await windows())[0].h]);
  await t.click('.shim-max'); await t.sleep(200);
  t.check('restored', (await windows())[0].w === 520 && !(await windows())[0].maximized);
}
