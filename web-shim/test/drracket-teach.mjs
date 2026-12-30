// The teaching packages of the image in the real DrRacket: 2htdp/image, big-bang with key and tick, htdp/matrix, #lang htdp/bsl, plot.
// Every program runs under DrRacket's own memory limit.  INFO lines: seconds from Run to the end of the program, first run and second run.
export const prog = 'drracket-main.rkt', query = '&max';

export async function run(t) {
  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 45000)));
  await t.sleep(2000);
  const key = (k, mods = 0, text) => t.key(k, k.length === 1 ? 'Key' + k.toUpperCase() : k, { Enter: 13, Backspace: 8 }[k] ?? k.toUpperCase().charCodeAt(0), mods, text);
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible).map((w) => w.title);
  // left side: the teaching languages show a big label with an own menu at the lower right
  const canvases = () => t.js(`[...document.querySelectorAll('canvas')].filter((c) => c.offsetParent && c.clientWidth > 300 && c.clientHeight > 100).map((c) => { const r = c.getBoundingClientRect(); return [r.x + 90, r.y + r.height - 25]; })`);
  /** number of canvas pixels with (nearly) this colour */
  const pixels = (r, g, b) => t.js(`[...document.querySelectorAll('canvas')].filter((c) => c.offsetParent && c.width).reduce((n, c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - ${r}) < 12 && Math.abs(d[i + 1] - ${g}) < 12 && Math.abs(d[i + 2] - ${b}) < 12) n++; return n; }, 0)`);
  const copyAll = async () => { await key('a', 4); await t.sleep(300); return t.js(`(() => { const d = new DataTransfer(); document.activeElement.dispatchEvent(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true })); return d.getData('text/plain'); })()`); };
  const define = async (text) => {
    await t.clickAt(...(await canvases())[0]); await t.sleep(200); await key('a', 4); await t.sleep(100); await key('Backspace'); await t.sleep(200);
    await t.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(text)}); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`); await t.sleep(1500);
  };
  await t.until(async () => (await canvases()).length > 1, 20000); await t.sleep(2000);  // input before this is lost on a busy machine
  let n = 0;
  /** runs a #lang racket program and waits until its last form, which writes a file, has run */
  const program = async (body, ms = 60000) => {
    const f = `/tmp/done${++n}`;
    await define(`#lang racket\n${body}\n(with-output-to-file "${f}" (lambda () (display "ok")))\n`);
    const start = Date.now(); await key('r', 4);
    const ok = await t.until(() => t.js(`Module.FS.analyzePath('${f}').exists`), ms);
    const s = (Date.now() - start) / 1000; await t.js(`Module.FS.analyzePath('${f}').exists && Module.FS.unlink('${f}')`); await t.sleep(900);
    return ok ? s : null;
  };
  const twice = async (name, body) => {
    const a = await program(body);
    if (a === null) { t.check(`${name}: program ran`, false, (await copyAll()).slice(0, 600)); await t.shot(name); return false; }
    const start = Date.now(); await key('r', 4); await t.until(() => t.js(`Module.FS.analyzePath('/tmp/done${n}').exists`), 60000);
    console.log(`INFO ${name}: first run ${a.toFixed(1)} s, second run ${((Date.now() - start) / 1000).toFixed(1)} s`); await t.sleep(900); await t.shot(name);
    return true;
  };

  // Before the first Run: with several languages DrRacket starts with "No language chosen", without the tools of the language in the toolbar;
  // drracket-main.rkt sets "Determine language from source".  The Step button (left of Run) exists only in the teaching languages.
  await define('#lang htdp/bsl\n(define (twice x) (* 2 x))\n(+ 1 (twice 50))\n'); await t.sleep(2000);
  await t.clickAt(955, 63);
  const stepper = await t.until(async () => (await windows()).find((w) => /Stepper/.test(w)), 20000);
  const step = stepper && await t.until(async () => (await pixels(212, 159, 245)) > 200, 20000);  // the reduced expression
  await t.shot('stepper'); t.check('Stepper: window with the first step', !!step, await windows());
  if (stepper) await t.click('.shim-active .shim-close');
  await t.sleep(800);

  if (await twice('nothing', '(+ 1 2)')) t.check('nothing: baseline', true);

  if (await twice('image', '(require 2htdp/image)\n(overlay (circle 30 "solid" (color 250 10 20)) (rectangle 160 90 "solid" (color 20 30 240)))')) {
    const [red, blue] = [await pixels(250, 10, 20), await pixels(20, 30, 240)];
    t.check('2htdp/image: circle on a rectangle in the REPL', red > 2300 && red < 3200 && blue > 10000 && blue < 12500, [red, blue]);
  }
  // JPEG: a wrong result type in the binding of racket/draw ended the whole program (package-patches/draw-lib/jpeg-result-types.patch)
  if (await twice('jpeg', '(require racket/draw)\n(define b (read-bitmap (collection-file-path "xml-box.jpg" "icons")))\n(define o (open-output-bytes))\n(list "jpeg" (send b get-width) (send b save-file o (quote jpeg)))')) t.check('JPEG: loaded and saved', /"jpeg" 17 #t/.test(await copyAll()));
  if (await twice('matrix', '(require htdp/matrix)\n(define m (rectangle->matrix (list (list 11 22) (list 33 44))))\n(list "ref" (matrix-ref m 1 0) (matrix-rows m))')) t.check('htdp/matrix: values', /"ref" 33 2/.test(await copyAll()));
  const image = JSON.parse(await t.js(`new TextDecoder().decode(Module.FS.readFile('/profile.json'))`));
  if (!image.selected.includes('plot-gui-lib')) console.log(`SKIP plot: not in profile ${image.profile}`);
  else if (await twice('plot', '(require plot)\n(plot (function sin -3 3 #:color (list 230 20 30) #:width 3))')) { const c = await pixels(230, 20, 30); t.check('plot: curve in the REPL', c > 500, c); }

  // big-bang: the tick counts, a key adds 1000, q ends it
  await define('#lang racket\n(require 2htdp/universe 2htdp/image)\n(list "world" (big-bang 0 [name "bang"] [on-tick add1 1/10] [on-key (lambda (w k) (cond [(key=? k "a") (+ w 1000)] [(key=? k "q") (stop-with w)] [else w]))]\n  [to-draw (lambda (w) (overlay (text (number->string w) 24 "black") (rectangle 200 100 "solid" (color 40 200 90))))]))\n');
  let start = Date.now(); await key('r', 4);
  const open = await t.until(async () => (await windows()).includes('bang'), 60000);
  t.check('big-bang: window', !!open, await windows());
  if (open) {
    console.log(`INFO big-bang: window after ${((Date.now() - start) / 1000).toFixed(1)} s`);
    await t.sleep(1500); await t.shot('bang');
    const green = await pixels(40, 200, 90); t.check('big-bang: world drawn', green > 15000, green);
    await key('a', 0, 'a'); await t.sleep(500); await key('q', 0, 'q'); await t.sleep(1500); await t.shot('bang-end');
    if ((await windows()).includes('bang')) await t.click('.shim-active .shim-close').catch(() => {});
    await t.sleep(800); await t.clickAt(...(await canvases()).at(-1)); await t.sleep(200);
    const w = +(/"world" (\d+)/.exec(await copyAll())?.[1] ?? -1);
    t.check('big-bang: ticks and key arrived', w > 1003 && w < 1300, w);
  }

  await define('#lang htdp/bsl\n(define (twice x) (* 2 x))\n(check-expect (twice 21) 42)\n(twice 50)\n');
  start = Date.now(); await key('r', 4);
  let text = '';
  const done = await t.until(async () => { await t.sleep(700); text = await copyAll(); return /passed|failed|rror/.test(text); }, 60000);
  console.log(`INFO bsl: about ${((Date.now() - start) / 1000).toFixed(1)} s`); await t.shot('bsl');
  t.check('#lang htdp/bsl: value and test result', !!done && /100/.test(text) && /passed/.test(text), text.slice(0, 500));
  await define('#lang htdp/bsl\n(define (f x) (local [(define y 1)] (+ x y)))\n(f 1)\n'); await key('r', 4); await t.sleep(6000); await t.shot('bsl-error');
  await t.clickAt(...(await canvases()).at(-1)); await t.sleep(200);
  text = await copyAll(); t.check('#lang htdp/bsl: rejects what the language does not have', /local: this function is not defined/.test(text), text.slice(0, 400));
  t.check('no extra windows', (await windows()).length === 1, await windows());
}
