// Every package of web-shim/packages.rktd in the real DrRacket: one program each.  What the image contains (/profile.json, written by
// tools/make-image.rkt) must work, everything else must be missing.  Usage with two halves in parallel: PART=0/2 and PART=1/2.
export const prog = 'drracket-main.rkt', query = '&max';
const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number);
const lib = (path, body) => ({ program: `#lang racket\n(require ${path})\n${body}\n`, path });
// package -> program (or a module path to require), and what its output must contain
const PROBES = {
  'drracket': [lib('drracket/check-syntax', '(list "syncheck" (procedure? make-traversal))'), /"syncheck" #t/],
  'htdp-lib': [lib('2htdp/image', '(list "w" (image-width (rectangle 7 9 "solid" "red")))'), /"w" 7/],
  'deinprogramm-tool': [{ program: '#lang deinprogramm/sdp/beginner\n(define zwei 2)\n(* 21 zwei)\n', path: 'deinprogramm/sdp/beginner' }, /\n42/],
  'picturing-programs': [lib('picturing-programs', '(list "w" (image-width (rotate-cw (rectangle 7 9 "solid" "red"))))'), /"w" 9/],
  'realm': [lib('(only-in realm/chapter2/source)', '(list "realm" 1)'), /"realm" 1/],
  'math-lib': [lib('math/matrix', '(list "m" (matrix->list (matrix* (matrix [[1 2] [3 4]]) (matrix [[5 6] [7 8]]))))'), /"m" \(19 22 43 50\)/],
  'plot-gui-lib': [lib('plot', '(list "p" (is-a? (plot-snip (function sin -3 3)) snip%))'.replace('snip%', '(dynamic-require (quote racket/snip) (quote snip%))')), /"p" #t/],
  'plot-compat': [lib('plot/compat', '(list "p" (procedure? line))'), /"p" #t/],
  'slideshow-lib': [lib('slideshow/pict', '(list "s" (pict-width (hc-append 3 (filled-rectangle 30 5) (disk 9))))'), /"s" 42/],
  'slideshow-plugin': [lib('(only-in slideshow/tool)', '(list "tool" 1)'), /"tool" 1/],
  'redex-gui-lib': [lib('redex', '(define-language L (e (+ e e) number) (E (+ E e) (+ number E) hole))\n(define r (reduction-relation L (--> (in-hole E (+ number_1 number_2)) (in-hole E ,(+ (term number_1) (term number_2))))))\n(list "r" (apply-reduction-relation* r (term (+ (+ 1 2) 39))))'), /"r" \(42\)/],
  'redex-examples': [lib('(only-in redex/examples/let-poly)', '(list "ex" 1)'), /"ex" 1/],
  'plai-lib': [{ program: '#lang plai\n(define-type Shape [circle (r number?)] [square (s number?)])\n(type-case Shape (square 42) [circle (r) 0] [square (s) s])\n', path: 'plai/main' }, /\n42/],
  'eopl': [{ program: '#lang eopl\n(define-datatype tree tree? (leaf (n number?)) (node (l tree?) (r tree?)))\n(define sum (lambda (t) (cases tree t (leaf (n) n) (node (l r) (+ (sum l) (sum r))))))\n(display (sum (node (leaf 40) (leaf 2))))\n', path: 'eopl/eopl' }, /\n42/],
  'lazy': [{ program: '#lang lazy\n(define nats (cons 0 (map add1 nats)))\n(! (list-ref nats 42))\n', path: 'lazy/lazy' }, /\n42/],
  'datalog': [{ program: '#lang datalog\nparent(john, douglas).\nparent(john, X)?\n', path: 'datalog/main' }, /parent\(john, douglas\)\.?\s*(>|$)/],
  'racklog': [lib('racklog', '(list "which" (%which (x) (%= x 42)))'), /"which" \(\(x \. 42\)\)/],
  'frtime': [{ program: '#lang frtime\n(define c (new-cell 2))\n(define d (* 21 c))\n(+ 0 (value-now d))\n', path: 'frtime/lang-core' }, /\n42/],
  'algol60': [{ program: '#lang algol60\nbegin\n  integer N;\n  N := 21;\n  printnln(2 * N)\nend\n', path: 'algol60/algol60' }, /\n42/],
  'swindle': [{ program: '#lang swindle\n(defclass <p> () (x :initarg :x :accessor p-x))\n(echo (p-x (make <p> :x 42)))\n', path: 'swindle/main' }, /\n42/],
  'r5rs-lib': [{ program: '#lang r5rs\n(display (list "r5" (+ 40 2)))\n', path: 'r5rs' }, /\(r5 42\)/],
  'srfi-lib': [lib('srfi/42', '(list "ec" (sum-ec (: i 10) i))'), /"ec" 45/],
  'typed-racket-compatibility': [{ program: '#lang typed-scheme\n(: f (Number -> Number))\n(define (f x) (* 2 x))\n(f 21)\n', path: 'typed-scheme' }, /42/],
  'data-enumerate-lib': [lib('data/enumerate/lib', '(list "e" (from-nat (cons/e natural/e natural/e) 0))'), /"e" \(0 \. 0\)/],
  'sequence-tools-lib': [lib('racket/list/grouping', '(list "g" 1)'), /"g" 1/],
  'preprocessor': [lib('preprocessor/mztext', '(list "t" (procedure? preprocess))'), /"t" #t/],
  'rackunit-plugin-lib': [lib('(only-in rackunit/tool)', '(list "tool" 1)'), /"tool" 1/],
  'contract-profile': [lib('contract-profile', '(list "c" (procedure? contract-profile-thunk))'), /"c" #t/],
  'optimization-coach': [lib('(only-in optimization-coach/tool)', '(list "tool" 1)'), /"tool" 1/],
  'future-visualizer': [lib('future-visualizer/trace', '(list "f" (procedure? timeline-events))'), /"f" #t/],
  // not usable in a browser: only in an image if another package depends on them
  'r6rs-lib': [lib('r6rs', '1')],   'sgl': [lib('sgl', '1')], 'games': [lib('games/main', '1')], 'readline-lib': [lib('readline', '1')], 'expeditor-lib': [lib('expeditor', '1')], 'xrepl-lib': [lib('xrepl', '1')],
  'cext-lib': [lib('dynext/main', '1')], 'make': [lib('make', '1')], 'slatex': [lib('slatex/slatex-wrapper', '1')], 'distributed-places-lib': [lib('racket/place/distributed', '1')], 'mysterx': [lib('mysterx', '1')],
};

export async function run(t) {
  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 45000)));
  const key = (k, mods = 0) => t.key(k, k.length === 1 ? 'Key' + k.toUpperCase() : k, { Backspace: 8 }[k] ?? k.toUpperCase().charCodeAt(0), mods);
  const canvases = () => t.js(`[...document.querySelectorAll('canvas')].filter((c) => c.offsetParent && c.clientWidth > 300 && c.clientHeight > 100).map((c) => { const r = c.getBoundingClientRect(); return [r.x + 90, r.y + r.height - 25]; })`);
  const copyAll = async () => { await key('a', 4); await t.sleep(200); return t.js(`(() => { const d = new DataTransfer(); document.activeElement.dispatchEvent(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true })); return d.getData('text/plain'); })()`); };
  await t.until(async () => (await canvases()).length > 1, 20000); await t.sleep(2500);
  const image = JSON.parse(await t.js(`new TextDecoder().decode(Module.FS.readFile('/profile.json'))`));
  const inside = new Set([...image.selected, ...image.dependencies]);
  console.log(`INFO profile ${image.profile}: ${inside.size} packages`);
  const unknown = image.listed.filter((p) => !PROBES[p]);
  t.check('a program for every listed package', !unknown.length, unknown);

  const evaluate = async (text, done) => {
    await t.clickAt(...(await canvases())[0]); await t.sleep(200); await key('a', 4); await t.sleep(100); await key('Backspace'); await t.sleep(200);
    await t.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(text)}); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
    await t.sleep(1200); const start = Date.now(); await key('r', 4); await t.sleep(700);
    let out = '';
    const ok = await t.until(async () => { await t.clickAt(...(await canvases()).at(-1)); out = await copyAll(); const o = out.split('memory limit')[1] ?? ''; if (done.test(o)) return true; await t.sleep(400); return false; }, 45000);
    return [!!ok, out.slice(0, 500), ((Date.now() - start) / 1000).toFixed(1)];
  };
  for (const [i, p] of image.listed.entries()) {
    if (i % parts !== part || !PROBES[p]) continue;
    const [{ program, path }, result] = PROBES[p];
    if (inside.has(p) && image.notUsable.includes(p)) console.log(`SKIP ${p}: a dependency, not usable in a browser`);
    else if (inside.has(p)) { const [ok, out, s] = await evaluate(program, result); t.check(`${p}: works`, ok, ok ? `${s} s` : out); if (!ok) await t.shot(p); }
    else { const [ok, out] = await evaluate(`#lang racket/base\n(require ${path})\n`, /collection not found|cannot open module file|no such file/); t.check(`${p}: not in the image`, ok, ok ? '' : out); }
  }
}
