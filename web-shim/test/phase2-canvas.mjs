// Gate 2, part 1: drawing, typing and latency (qt-shim/wasm/test/canvas-editor.rkt, the program Qt-WASM was measured with).
export const prog = 'canvas-editor.rkt';
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  t.check('painted', !!(await t.line(/^PAINT 1/)));
  t.check('programmatic refresh repaints', !!(await t.line(/^REFRESH-REQUESTED/, 9000)));
  await t.sleep(500);
  const text = 'the quick brown fox jumps over the lazy dog (define x 42) ';
  for (const ch of text) { await t.key(ch, '', ch.toUpperCase().charCodeAt(0), 0, ch); await t.sleep(40); }
  await t.sleep(500);
  const keys = t.console.map((l) => /^KEY (#\\.*) ([\d.]+) ms$/.exec(l)).filter(Boolean);
  const got = keys.map((k) => (k[1] === '#\\space' ? ' ' : k[1].slice(2))).join('');
  t.check('every key arrives in order', got === text, got === text ? '' : got);
  const ms = keys.map((k) => Number(k[2])), s = await t.js('__shim.stats');
  t.check('on-char median <= 5 ms', median(ms) <= 5, { median: median(ms), max: Math.max(...ms), n: ms.length });
  console.log(`INFO key to pixels: median ${median(s.latency).toFixed(1)} ms, max ${Math.max(...s.latency).toFixed(1)} ms (n=${s.latency.length}); per blit: convert ${(s.convertMs / s.blits).toFixed(2)} ms, copy ${(s.copyMs / s.blits).toFixed(2)} ms (${s.blits} blits)`);
  console.log(`INFO on-paint: ${t.console.filter((l) => l.startsWith('PAINT')).map((l) => l.split(' ')[2]).join(' / ')} ms`);
  await t.shot('canvas');
}
