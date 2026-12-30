// Gate 3 in the browser (Mac events): composition, Option, shortcuts, clipboard events. phase3-win.mjs runs the same with Windows events.
// Synthetic input: this proves the page's handling, not that a real keyboard and operating system produce these events.
export const prog = 'keys-probe.rkt';
export const run = (t) => scenario(t, true);

export async function scenario(t, mac) {
  const CMD = mac ? 4 : 2, SHIFT = 8, ALT = 1;
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  t.check('platform', (await t.js('navigator.platform')).startsWith(mac ? 'Mac' : 'Win'));
  await t.sleep(500);
  const text = () => { const l = t.console.filter((l) => l.startsWith('TEXT')).at(-1); return l ? JSON.parse(l.slice(5)) : ''; };
  const expect = async (name, want) => { await t.until(() => text() === want, 1500); await t.sleep(80); t.check(name, text() === want, text() === want ? '' : [text(), want]); };
  const chord = async (ch, extra = 0, cmd) => { await t.key(extra & SHIFT ? ch.toUpperCase() : ch, 'Key' + ch.toUpperCase(), ch.toUpperCase().charCodeAt(0), CMD | extra, undefined, cmd && [cmd]); };
  const keysAfter = async (fn) => { const n = t.console.length; await fn(); await t.sleep(200); return t.console.slice(n).filter((l) => l.startsWith('KEY')).map((l) => l.slice(4)); };
  const type = async (s) => { for (const c of s) await t.key(c, '', c.toUpperCase().charCodeAt(0), 0, c); };
  const clear = async () => { await chord('a'); await t.key('Backspace', 'Backspace', 8); await expect('cleared', ''); };

  // characters composed with Option / AltGr
  const special = mac ? [['[', 'Digit5'], ['{', 'Digit8'], ['|', 'Digit7'], ['@', 'KeyL']] : [['[', 'Digit8'], ['{', 'Digit7'], ['\\', 'Minus'], ['@', 'KeyQ']];
  for (const [c, code] of special) await t.key(c, code, code.charCodeAt(code.length - 1), mac ? ALT : ALT | 2, c);
  await expect(mac ? 'Option characters' : 'AltGr characters', special.map((s) => s[0]).join(''));
  t.check('no modifiers with them', t.console.includes('KEY #\\[ '), t.console.filter((l) => l.startsWith('KEY')));
  await type('aä#');
  await expect('order kept', special.map((s) => s[0]).join('') + 'aä#');
  await clear();

  // dead keys
  if (mac) {
    const compose = async (mark, code, key, result) => {
      await t.send('Input.imeSetComposition', { text: mark, selectionStart: 1, selectionEnd: 1 });
      await t.send('Input.insertText', { text: result });
    };
    await compose('´', 'Equal', 'e', 'é'); await expect('dead key composes é', 'é');
    await compose('^', 'Backquote', ' ', '^'); await compose('`', 'Equal', ' ', '`'); await expect('^ and ` via space', 'é^`');
    await t.send('Input.imeSetComposition', { text: 'に', selectionStart: 1, selectionEnd: 1 }); await t.sleep(150);
    t.check('unfinished composition stays out of the editor', text() === 'é^`', text());
    await t.send('Input.insertText', { text: '日本' }); await expect('input method commits several characters', 'é^`日本');
  } else {
    const dead = () => t.key('Dead', 'Equal', 221);
    await dead(); await t.key('é', 'KeyE', 69, 0, 'é'); await expect('dead key composes é', 'é');
    await dead(); await t.key('`', 'Space', 32, 0, '`'); await expect('` via space', 'é`');
    await dead(); await t.key('x', 'KeyX', 88, 0, '´x'); await expect('mark that does not combine', 'é`´x');
    await type('y'); await expect('typing goes on', 'é`´xy');
  }
  t.check('textarea left empty', (await t.js(`[...document.querySelectorAll('.shim-keys')].every((k) => k.value === '')`)));
  await clear();

  // undo, and redo through the other Shift level
  await type('ab'); await expect('typed', 'ab');
  await chord('z'); await t.sleep(200); const undone = text();
  await chord('z', SHIFT); await expect('Ctrl+Shift+Z redoes', 'ab');
  t.check('Ctrl+Z undoes', undone !== 'ab', undone);
  t.check('Ctrl+Shift+Z inserts nothing', !text().includes('Z'));

  // clipboard: the chord alone must reach Racket only through the event; SEB sends the event without a keydown
  const fire = (type, data) => t.js(`(() => { const d = new DataTransfer(); ${data === undefined ? '' : `d.setData('text/plain', ${JSON.stringify(data)});`}
    const e = new ClipboardEvent('${type}', { clipboardData: d, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); return [d.getData('text/plain'), e.defaultPrevented]; })()`);
  await chord('a'); await t.sleep(350);
  t.check('copy event answered with the selection', String(await fire('copy')) === 'ab,true');
  await fire('cut'); await expect('cut event empties the editor', '');
  await fire('paste', 'x\r\ny'); await expect('paste event, line ends normalized', 'x\ny');
  let ks = await keysAfter(() => fire('paste'));
  t.check('paste without text does nothing', ks.length === 0, ks);

  // the same through real chords and the system clipboard of the browser
  await t.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  await chord('a'); await t.sleep(350);
  ks = await keysAfter(() => chord('c', 0, 'copy'));
  t.check('chord reaches Racket exactly once', ks.filter((k) => k.startsWith('#\\c')).length === 1, ks);
  t.check('system clipboard has the text', (await t.js('navigator.clipboard.readText()')) === 'x\ny');
  await t.key('ArrowRight', 'ArrowRight', 39);
  await chord('v', 0, 'paste'); await expect('paste chord', 'x\nyx\ny');
  await t.click('.shim-button', 'Set'); await t.line(/^SET/);
  t.check('programmatic copy reaches the browser', !!(await t.until(async () => (await t.js('navigator.clipboard.readText()')) === 'from racket', 2000)));

  // shortcuts the browser must not see, on the editor and on a button
  await t.js(`window.__left = []; window.addEventListener('keydown', (e) => { if (!e.defaultPrevented) __left.push(e.key); })`);
  for (const where of ['button', 'editor']) {
    if (where === 'editor') await t.click('.shim-canvas');
    for (const c of 'srfpod') await chord(c);
    await t.key('F5', 'F5', 116);
  }
  t.check('browser shortcuts suppressed', (await t.js('__left')).length === 0, await t.js('__left'));
  await t.sleep(400);
  const tab = await keysAfter(() => t.key('Tab', 'Tab', 9));
  t.check('Tab goes to the editor', tab[0]?.startsWith('#\\tab'), tab);
  await t.shot('keys');
}
