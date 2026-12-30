// Gate 4: menus and modal dialogs (test/web-spike.rkt).
export const prog = 'web-spike.rkt';

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.sleep(500);
  const notes = () => t.console.filter((l) => l.startsWith('NOTE ')).map((l) => l.slice(5));
  /** runs fn, waits for the expected notes and compares them exactly */
  const expect = async (name, fn, ...want) => {
    const n = notes().length;
    await fn();
    await t.until(() => notes().length >= n + want.length, 2500);
    await t.sleep(150);
    // wx/qt also refreshes the menus from a timer, so extra demand notes may come at any time
    const got = notes().slice(n).filter((x, i, all) => x !== '(demand)' || (want.includes(x) && all.indexOf(x) === i));
    t.check(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : [got, want]);
  };
  const key = (k, mods = 0, text) => t.key(k, k.length === 1 ? 'Key' + k.toUpperCase() : k, { Escape: 27, Enter: 13, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowRight: 39, ArrowLeft: 37 }[k] ?? k.toUpperCase().charCodeAt(0), mods, text ?? (k === 'Enter' ? '\r' : undefined));
  const type = async (s) => { for (const c of s) await key(c, 0, c); };
  const open = () => t.js('__shim.menus()');
  const bar = (s) => t.click('.shim-menubar-item', s);
  const item = async (s) => { const p = await t.js(`(() => { const e = [...document.querySelectorAll('.shim-menu-item')].find((e) => e.children[1].textContent === ${JSON.stringify(s)}); const r = e.getBoundingClientRect(); return [r.x + 30, r.y + 8]; })()`); await t.clickAt(...p); };
  const state = async () => { const n = t.console.length; await t.until(() => t.console.slice(n).filter((l) => l.startsWith('STATE')).length >= 2); const m = /^STATE \d+ (#[tf]) (#[tf]) (".*")$/.exec(t.console.filter((l) => l.startsWith('STATE')).at(-1)); return { focus: m[1] === '#t', check: m[2] === '#t', text: JSON.parse(m[3]) }; };
  const ticks = () => t.console.filter((l) => l.startsWith('TICK')).length;
  const kinds = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const cmd = 4;

  // ---- menu bar with the mouse ----
  t.check('editor has the focus', (await state()).focus);
  await bar('File');
  t.check('menu open, shortcut shown', /O$/.test((await open())[0]?.items[0].hint ?? ''), (await open())[0]?.items[0]);
  await t.shot('menu');
  await expect('click on an item', () => item('Open…'), '(open)');
  t.check('the window shows it too', !!(await t.until(() => t.js(`[...document.querySelectorAll('.shim-label')].some((e) => e.textContent.endsWith(': (open)'))`))));
  await t.shot('status');
  t.check('menu closed again', (await open()).length === 0);
  await bar('File'); await expect('check item', () => item('Wrap'), '(wrap #t)');
  t.check('check state in Racket', (await state()).check);
  await bar('File'); t.check('check mark shown', (await open())[0].items[2].checked);
  await expect('submenu', async () => { await item('Recent'); t.check('submenu open', (await open()).length === 2); await item('two.rkt'); }, '(recent 2)');
  t.check('editor kept the focus', (await state()).focus);

  // ---- on-demand while the menu is open ----
  await expect('demand callback runs', () => bar('Edit'), '(demand)');
  t.check('item disabled without text', (await open())[0].items[0].enabled === false);
  await expect('disabled item does nothing', () => item('Needs text'));
  t.check('and the menu stays open', (await open()).length === 1);
  await key('Escape');
  await type('hi');
  await bar('Edit'); await t.until(async () => (await open())[0].items[0].enabled);
  t.check('item enabled with text', (await open())[0].items[0].enabled);
  await expect('enabled item works', () => item('Needs text'), '(late)');

  // ---- keyboard ----
  await bar('File');
  await expect('arrows skip separators, Return chooses', async () => { for (let i = 0; i < 2; i++) await key('ArrowDown'); await key('Enter'); }, '(wrap #f)');
  await bar('File');
  await expect('Right opens the submenu', async () => { await key('ArrowUp'); await key('ArrowRight'); await key('ArrowDown'); await key('Enter'); }, '(recent 2)');
  await bar('File'); await key('ArrowRight');
  t.check('Right moves to the next menu', (await open())[0]?.items[1].text === 'Always');
  await key('ArrowUp'); await expect('Up wraps to the last item', () => key('Enter'), '(always)');
  await bar('File'); await expect('mnemonic', () => key('w', 0, 'w'), '(wrap #t)');
  await expect('shortcut without opening the menu', () => key('o', cmd), '(open)');

  // ---- dismissing ----
  const [cx, cy] = await t.js(`(() => { const r = document.querySelectorAll('.shim-canvas')[1].getBoundingClientRect(); return [r.x + 200, r.y + 40]; })()`);
  await bar('File');
  await expect('click outside only closes the menu', () => t.clickAt(cx, cy));
  t.check('closed', (await open()).length === 0);
  await expect('next click arrives', () => t.clickAt(cx, cy), '(canvas-click)');
  await bar('File'); await expect('click on a button only closes the menu', () => t.click('.shim-button', 'Dialog…'));
  t.check('no dialog opened', (await kinds()).length === 1);
  await bar('File'); await bar('File');
  t.check('second click on the title closes', (await open()).length === 0);
  await bar('File'); await key('Escape'); await bar('File'); await expect('menu usable after Escape', () => item('Open…'), '(open)');
  t.check('keys did not leak into the editor', (await state()).text === 'hi', (await state()).text);

  // ---- context menu ----
  const right = async () => { for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x: cx, y: cy, button: 'right', clickCount: 1 }); await t.until(async () => (await open()).length === 1); };
  await expect('context menu item', async () => { await right(); await item('First'); }, '(ctx-first)', '(popdown menu-popdown)');
  await expect('context menu submenu', async () => { await right(); await item('More'); await item('Deep'); }, '(ctx-deep)', '(popdown menu-popdown)');
  await expect('context menu dismissed', async () => { await right(); await key('Escape'); }, '(popdown menu-popdown-none)');
  await expect('context menu again', async () => { await right(); await item('First'); }, '(ctx-first)', '(popdown menu-popdown)');

  // ---- modal dialog ----
  await t.click('.shim-canvas'); t.check('focus back in the editor', (await state()).focus);
  const start = async () => { await t.click('.shim-button', 'Dialog…'); await t.until(async () => (await kinds()).length === 2); await t.sleep(300); };
  await expect('dialog opens', start, '(dialog-open)');
  let w = await kinds();
  t.check('main window locked, dialog active', !w[0].enabled && w[1].enabled && w[1].active && w[1].title === 'Login', w.map((x) => [x.title, x.enabled, x.active]));
  const mid = (x) => x.x + x.w / 2;
  t.check('dialog centred over its owner', Math.abs(mid(w[0]) - mid(w[1])) <= 1 && w[1].y > w[0].y, w.map((x) => [x.x, x.y, x.w, x.h]));
  await expect('canvas of the main window does not react', () => t.clickAt(20, cy));
  await expect('menu bar does not react', () => bar('File'));
  t.check('no menu opened', (await open()).length === 0);
  const t0 = ticks(); await t.sleep(1000); t.check('timer keeps running', ticks() - t0 >= 3, ticks() - t0);
  await expect('typing goes to the first field, Tab to the second', async () => { await type('ab'); await key('Tab'); await t.sleep(150); await type('c'); },
    '(a "a" text-field)', '(a "ab" text-field)', '(b "c" text-field)');
  await t.shot('dialog');
  const focused = () => t.js(`document.activeElement.textContent`);
  await key('Tab'); t.check('Tab to the buttons', (await t.until(async () => (await focused()) === 'Ask')) === true, await focused());
  // headless Chrome has no toolbar to tab into, so also check that the browser's own Tab handling is off
  t.check('Tab on a button is handled by the window', await t.js(`(() => { const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }), b = document.activeElement; b.dispatchEvent(e); const moved = document.activeElement !== b; b.focus(); return e.defaultPrevented && moved; })()`));
  for (let i = 0; i < 3; i++) { await key('Tab'); await t.sleep(100); }
  await expect('Tab wraps around inside the dialog', () => type('x'), '(a "abx" text-field)');

  // ---- dialog on top of the dialog ----
  await t.click('.shim-button', 'Ask'); await t.until(async () => (await kinds()).length === 3); await t.sleep(200);
  w = await kinds();
  t.check('only the message box is enabled', w.map((x) => x.enabled).join() === 'false,false,true', w.map((x) => [x.title, x.enabled]));
  const icon = await t.js(`(() => { const r = document.querySelector('.shim-icon').getBoundingClientRect(); return [r.width, r.height]; })()`);
  t.check('message box icon is round', icon[0] === 48 && icon[1] === 48, icon);
  await t.shot('nested');
  await expect('message box answers', () => t.click('.shim-button', 'Yes'), '(box yes)');
  w = await kinds();
  t.check('first dialog enabled again, main still locked', w.map((x) => x.enabled).join() === 'false,true' && w[1].active, w.map((x) => [x.title, x.enabled]));
  await t.clickAt(w[1].x + 150, w[1].y + 15); await t.sleep(200);
  await expect('Return presses the default button', () => key('Enter'), '(dialog ok "abx" "c")');
  w = await kinds();
  t.check('main window free again', w.length === 1 && w[0].enabled && w[0].active);

  await expect('dialog again', start, '(dialog-open)');
  await expect('Escape cancels', () => key('Escape'), '(dialog closed "" "")');
  await expect('dialog third time', start, '(dialog-open)');
  await expect('Escape from a button cancels too', async () => { await key('Tab'); await key('Tab'); await t.sleep(200); await key('Escape'); }, '(dialog closed "" "")');

  // ---- opened with the focus in the editor, by the title of the menu; afterwards the focus is there again ----
  await t.click('.shim-canvas'); await type('!');
  t.check('editor usable', (await state()).text.includes('!'));
  await t.js(`[...document.querySelectorAll('.shim-button')].find((b) => b.textContent === 'Dialog…').click()`);
  await t.until(async () => (await kinds()).length === 2); await t.sleep(300);
  t.check('editor lost the focus to the dialog', !(await state()).focus);
  await key('Escape'); await t.until(async () => (await kinds()).length === 1); await t.sleep(200);
  t.check('focus returns to the editor', (await state()).focus);
  await type('?');
  t.check('and typing works', (await state()).text.includes('?'), (await state()).text);
}
