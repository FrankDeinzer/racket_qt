// Gate 1: window, label, button (qt-shim/wasm/test/hello-gui.rkt).
export const prog = 'hello-gui.rkt';
const find = (nodes, pred) => { for (const n of nodes) { if (pred(n)) return n; const c = find(n.children, pred); if (c) return c; } };
const kind = (d, k) => find(d, (n) => n.kind === k && n.visible);

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  t.check('window visible and active', !!(await t.until(async () => { const w = kind(await t.dump(), 'window'); return w && w.active; })));
  await t.sleep(300);
  let d = await t.dump(), w = kind(d, 'window');
  await t.shot('1-start');
  t.check('title', w.title === 'Racket GUI on Qt-WASM', w.title);
  t.check('size as requested', w.w === 420 && w.h === 240, [w.w, w.h]);
  t.check('title bar on screen', w.y >= 26, w.y);
  const label = () => t.dump().then((d) => kind(d, 'label'));
  for (const n of [kind(d, 'label'), kind(d, 'button')]) t.check(`${n.kind} "${n.text}" not clipped`, !n.clipped && n.w > 0 && n.h > 0, [n.x, n.y, n.w, n.h]);

  for (let i = 1; i <= 3; i++) { await t.click('.shim-button', 'Click me'); t.check(`CLICK ${i}`, !!(await t.line(new RegExp(`^CLICK ${i}$`), 3000))); }
  t.check('label follows', !!(await t.until(async () => (await label()).text === 'clicked 3 times', 3000)), (await label()).text);
  t.check('changed label not clipped', !(await label()).clipped);
  t.check('exactly three callbacks', t.console.filter((l) => l.startsWith('CLICK')).length === 3);

  // move by the title bar
  const at = [w.x + 150, w.y - 13];
  await t.drag(at, [at[0] + 200, at[1] + 120]);
  d = await t.dump(); let m = kind(d, 'window');
  t.check('move by title bar', m.x === w.x + 200 && m.y === w.y + 120 && m.w === w.w, [m.x, m.y]);
  // resize at the bottom right corner: Racket must lay out the children again
  const before = kind(d, 'button');
  await t.drag([m.x + m.w, m.y + m.h], [m.x + m.w + 100, m.y + m.h + 60]);
  t.check('resize', !!(await t.until(async () => { const r = kind(await t.dump(), 'window'); return r.w === m.w + 100 && r.h === m.h + 60; })));
  t.check('children reflow after resize', !!(await t.until(async () => kind(await t.dump(), 'button').x === before.x + 50)), [before.x, kind(await t.dump(), 'button').x]);
  // smaller than the content: stopped by the size limits
  m = kind(await t.dump(), 'window');
  await t.drag([m.x + m.w, m.y + m.h], [m.x + 5, m.y + 5]);
  await t.sleep(500);
  d = await t.dump(); m = kind(d, 'window');
  t.check('minimum size keeps content visible', !kind(d, 'button').clipped && !kind(d, 'label').clipped && m.w >= kind(d, 'button').w, [m.w, m.h]);
  t.check('off-screen drag keeps the title bar reachable', await (async () => { await t.drag([m.x + 60, m.y - 13], [m.x + 60, 1]); return kind(await t.dump(), 'window').y >= 26; })());

  // keyboard: the button keeps the focus after a click
  await t.key(' ', 'Space', 32, 0, ' ');
  t.check('Space presses the focused button', !!(await t.line(/^CLICK 4$/, 3000)));
  await t.key('Enter', 'Enter', 13, 0, '\r');
  t.check('Return presses the focused button', !!(await t.line(/^CLICK 5$/, 3000)));
  await t.shot('2-end');
  await t.click('.shim-close');
  t.check('close button hides the window', !!(await t.until(async () => !kind(await t.dump(), 'window'), 3000)));
}
