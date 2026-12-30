// Gate 2, part 2: mouse, scrolling, selection, focus and exact pixels (test/editor-probe.rkt).
export const prog = 'editor-probe.rkt';
const all = (nodes, pred) => nodes.flatMap((n) => [...(pred(n) ? [n] : []), ...all(n.children, pred)]);

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.until(async () => (await t.js('__shim.stats.blits')) >= 2);
  await t.sleep(600);
  const canvases = await t.js(`[...document.querySelectorAll('.shim-canvas')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })`);
  const [[mx, my], [ex, ey, ew, eh]] = canvases;
  let n = 0;
  const state = async () => { await t.click('.shim-button', 'Report'); n++; await t.until(() => t.console.filter((l) => l.startsWith('STATE')).length >= n); return t.console.filter((l) => l.startsWith('STATE')).at(-1).match(/^STATE "(.*)" (\d+) (\d+) (\d+)$/).slice(1).map((x, i) => (i ? Number(x) : x)); };
  const px = (x, y) => t.js(`[...document.querySelector('.shim-surface').getContext('2d').getImageData(${x}, ${y}, 1, 1).data]`);

  t.check('opaque colour exact', String(await px(20, 20)) === '255,0,0,255', await px(20, 20));
  t.check('blended colour (blue 50% on white)', Math.abs((await px(60, 20))[0] - 127) <= 1 && (await px(60, 20))[2] === 255, await px(60, 20));
  t.check('focus set before show arrives', t.console.includes('FOCUS #t'));

  await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx + 5, y: my + 5 });
  await t.clickAt(mx + 30, my + 10);
  for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x: mx + 50, y: my + 12, button: 'right', clickCount: 1 });
  await t.sleep(300);
  const mouse = t.console.filter((l) => l.startsWith('MOUSE'));
  // Only the flag of the button that changed: wx/qt/canvas.rkt inverts the other two on release (same with Qt-WASM, report 2026-12-30).
  const seen = mouse.filter((l) => /-(down|up) /.test(l)).map((l) => { const [, type, x, y, l_, , r] = l.split(' '); return `${type} ${x},${y} ${type.startsWith('left') ? l_ : r}`; });
  t.check('mouse events in order', mouse[0].startsWith('MOUSE enter') && seen.join(' | ') === 'left-down 30,10 #t | left-up 30,10 #f | right-down 50,12 #t | right-up 50,12 #f', seen);

  // typing at the start, then the caret keys
  await t.clickAt(ex + 200, ey + 8);
  for (const ch of 'abc') await t.key(ch, 'Key' + ch.toUpperCase(), ch.toUpperCase().charCodeAt(0), 0, ch);
  await t.key('ArrowLeft', 'ArrowLeft', 37);
  await t.key('Backspace', 'Backspace', 8);
  await t.key('X', 'KeyX', 88, 8, 'X');
  await t.sleep(400);
  let s = await state();
  t.check('typing, arrow, backspace, shift', s[0] === 'aXc' && s[1] === 2 && s[2] === 2, s);

  // drag selection inside line 2
  await t.drag([ex + 8, ey + 24], [ex + 120, ey + 24]);
  s = await state();
  t.check('drag selects text', s[2] > s[1], s);
  // a drag that ends over the other canvas belongs to the canvas it started in (pointer capture) ; above the editor = end of line 1
  const ups = () => t.console.filter((l) => l.startsWith('MOUSE left-up')).length, ups0 = ups();
  await t.drag([ex + 100, ey + 100], [mx + 100, my + 20]);
  s = await state();
  t.check('drag out of the canvas keeps its target', ups() === ups0 && s[1] === 3 && s[2] > 40, [ups() - ups0, s]);
  t.check('visible at the top before scrolling', s[3] === 0, s[3]);

  // wheel: one notch, then many small trackpad deltas that add up to one notch
  const wheel = (dy) => t.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: ex + 100, y: ey + 60, deltaX: 0, deltaY: dy });
  await wheel(100); await t.sleep(300);
  const one = (await state())[3];
  for (let i = 0; i < 10; i++) await wheel(10);
  await t.sleep(300);
  const two = (await state())[3];
  t.check('wheel scrolls down', one > 0, one);
  t.check('ten small deltas equal one notch', two === 2 * one, [one, two]);
  await wheel(-300); await t.sleep(300);
  t.check('wheel scrolls back to the top', (await state())[3] === 0);

  // scrollbar: thumb to the bottom, then a page up in the trough
  const bar = async () => all(await t.dump(), (w) => w.kind === 'scrollbar' && w.visible && w.vertical)[0];
  const box = () => t.js(`(() => { const b = [...document.querySelectorAll('.shim-vertical')].find((e) => e.offsetParent), r = b.getBoundingClientRect(), h = b.firstChild.getBoundingClientRect(); return [r.x + r.width / 2, r.top, r.bottom, h.top, h.bottom]; })()`);
  const v = await box();
  t.check('thumb is shorter than the trough', v[4] - v[3] < (v[2] - v[1]) / 2, v);
  await t.drag([v[0], (v[3] + v[4]) / 2], [v[0], v[2] + 50]);
  await t.sleep(300);
  let b = await bar();
  t.check('thumb drag reaches the end', b.value === b.max && b.max > 0, [b.value, b.max]);
  const bottom = (await state())[3];
  t.check('editor followed the thumb', bottom > 100, bottom);
  await t.clickAt(v[0], v[1] + 5); await t.sleep(300);
  t.check('click in the trough pages up', (await state())[3] < bottom);

  // focus: the Report button took it, a click brings it back
  t.check('button click takes the focus', t.console.filter((l) => l.startsWith('FOCUS')).at(-1) === 'FOCUS #f');
  await t.clickAt(ex + 60, ey + 40); await t.sleep(200);
  t.check('click returns the focus', t.console.filter((l) => l.startsWith('FOCUS')).at(-1) === 'FOCUS #t');
  t.check('text cursor over the editor', (await t.js(`getComputedStyle(document.elementFromPoint(${ex + 60}, ${ey + 40})).cursor`)) === 'text');

  // resize: the canvas follows
  const w = all(await t.dump(), (x) => x.kind === 'window')[0];
  await t.drag([w.x + w.w, w.y + w.h], [w.x + w.w + 150, w.y + w.h + 80]);
  t.check('surface follows the resize', !!(await t.until(() => t.js(`document.querySelectorAll('.shim-surface')[1].width === ${ew + 150}`))), ew);
  // typing on a large surface
  const before = await t.js('({ ...__shim.stats, latency: __shim.stats.latency.length })'), from = t.console.length;
  await t.clickAt(ex + 60, ey + 40);
  for (let i = 0; i < 30; i++) { await t.key('m', 'KeyM', 77, 0, 'm'); await t.sleep(40); }
  await t.sleep(400);
  const st = await t.js('__shim.stats'), ms = t.console.slice(from).map((l) => /^KEY #\\m ([\d.]+) ms$/.exec(l)).filter(Boolean).map((m) => Number(m[1]));
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], nb = st.blits - before.blits;
  t.check('typing on a large editor: on-char median <= 5 ms', ms.length === 30 && med(ms) <= 5, { n: ms.length, median: med(ms), max: Math.max(...ms) });
  console.log(`INFO ${ew + 150}x${eh + 80}: key to pixels median ${med(st.latency.slice(before.latency)).toFixed(1)} ms; per blit convert ${((st.convertMs - before.convertMs) / nb).toFixed(2)} ms, copy ${((st.copyMs - before.copyMs) / nb).toFixed(2)} ms`);
  await t.shot('editor');
}
