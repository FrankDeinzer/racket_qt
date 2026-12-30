// DrRacket filling the page (?max): find bar, a GUI program with its own window, an error, Macro Stepper, typing latency.
export const prog = 'drracket-main.rkt', query = '&max';

export async function run(t) {
  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 45000)));
  await t.sleep(2000);
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const VK = { Enter: 13, Backspace: 8 }, cmd = 4;
  const key = (k, mods = 0, text) => t.key(k, k.length === 1 ? 'Key' + k.toUpperCase() : k, VK[k] ?? k.toUpperCase().charCodeAt(0), mods, text ?? (k === 'Enter' ? '\r' : undefined));
  const paste = async (s) => { await t.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(s)}); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`); await t.sleep(600); };
  const copyAll = async () => { await key('a', cmd); await t.sleep(350); return t.js(`(() => { const d = new DataTransfer(); document.activeElement.dispatchEvent(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true })); return d.getData('text/plain'); })()`); };
  const [main] = await windows(), [iw, ih] = await t.js('[innerWidth, innerHeight]');
  t.check('fills the page', main.w === iw && main.h === ih - 26, [main.w, main.h]);

  await t.clickAt(400, 250); await t.sleep(200);                          // definitions
  await key('a', cmd); await t.sleep(200); await key('Backspace');
  await paste('#lang racket/gui\n(define-syntax-rule (sw a b) (list b a))\n(define f (new frame% [label "Mine"] [width 300] [height 200]))\n(new button% [parent f] [label "Hit"] [callback (lambda (b e) (printf "hit ~a\\n" (sw 1 2)))])\n(send f show #t)\n(car 1)\n');
  await t.js('__shim.stats.latency.length = 0');
  for (const c of ';; typing speed test') { await key(c, 0, c); await t.sleep(90); }
  const lat = (await t.js('__shim.stats.latency')).sort((a, b) => a - b);
  console.log(`INFO key to pixels: median ${lat[lat.length >> 1]?.toFixed(1)} ms, max ${lat.at(-1)?.toFixed(1)} ms (n=${lat.length})`);
  t.check('typing shows up quickly', lat.length > 10 && lat[lat.length >> 1] < 100);

  await key('f', cmd); await t.sleep(900); await paste('send'); await t.sleep(700);
  const labels = await t.js(`[...document.querySelectorAll('.shim-label')].filter((e) => e.offsetParent && /Match|\\/[0-9]/.test(e.textContent)).map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, r.top, r.bottom]; })`);
  t.check('find bar counts, texts do not overlap', labels.length === 2 && /1$/.test(labels[0][0]) && labels[0][2] <= labels[1][1] && labels.every(([, top, bottom]) => bottom - top >= 10), labels);

  await t.clickAt(500, 330); await key('r', cmd);
  t.check('program window', !!(await t.until(async () => (await windows()).some((w) => w.title === 'Mine'), 20000)));
  await t.sleep(1200); await t.click('.shim-button', 'Hit'); await t.sleep(700);
  await t.click('.shim-active .shim-close'); await t.sleep(500);
  t.check('program window closed', (await windows()).length === 1);
  await t.clickAt(400, 640); await t.sleep(300);
  const repl = await copyAll();
  t.check('error message and output of the button', /car: contract violation/.test(repl) && /hit \(2 1\)/.test(repl), repl);

  await t.clickAt(891, 63);                                               // toolbar button, drawn by DrRacket on a canvas
  const stepper = await t.until(async () => (await windows()).find((w) => /Macro stepper/.test(w.title)), 15000);
  t.check('Macro Stepper', !!stepper);
  t.check('its buttons show pictures', !!(await t.until(() => t.js(`document.querySelectorAll('.shim-active .shim-button > canvas').length >= 4`), 4000)));
  await t.shot('tools');
}
