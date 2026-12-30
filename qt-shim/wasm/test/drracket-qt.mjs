// The real DrRacket on Qt-WASM: typing, Run, menu, copy and paste, second file, printing.  Results are read from files the programs write.
// usage: node web-shim/tools/drive.mjs <qt-build> qt-shim/wasm/test/drracket-qt.mjs <out-dir>
// <qt-build>/index.html must be racketqt_wasm.html with `globalThis.Module = ` in front of `await qtLoad` (HACKING §87, "Emscripten 5.0.5").
export const prog = 'drracket-main.rkt', query = '&max';
const CMD = 4;
export async function run(t) {
  const NAMED = { '\n': ['Enter', 'Enter', 13, '\r'], '(': ['(', 'Digit9', 57], ')': [')', 'Digit0', 48] };
  const type = async (s) => { for (const c of s) { const [k, code, vk, text = c] = NAMED[c] ?? [c, /[a-z]/i.test(c) ? 'Key' + c.toUpperCase() : '', c.toUpperCase().charCodeAt(0)]; await t.key(k, code, vk, 0, text); await t.sleep(25); } };
  const chord = async (c, commands) => {
    await t.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Meta', code: 'MetaLeft', windowsVirtualKeyCode: 91, modifiers: CMD });
    await t.key(c, 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0), CMD, undefined, commands);
    await t.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Meta', code: 'MetaLeft', windowsVirtualKeyCode: 91, modifiers: 0 }); await t.sleep(700);
  };
  const file = (p) => t.js(`(() => { try { return Module.FS.readFile(${JSON.stringify(p)}, { encoding: 'utf8' }); } catch { return null; } })()`);
  const wrote = async (name, p, text) => { const v = await t.until(async () => { const x = await file(p); return x === text && x; }, 25000); await t.shot(p.slice(5)); t.check(name, v === text, v ?? await file(p)); };
  const RUN = [1000, 38], EDITOR = [500, 300];
  const program = (p, e) => `(with-output-to-file "${p}" (lambda () (display ${e})) #:exists 'append)`;

  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 60000))); await t.sleep(5000);
  await t.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  await t.clickAt(...EDITOR); await type(program('/tmp/r1', '(+ 40 2)')); await t.clickAt(...RUN);
  await wrote('typing and Run', '/tmp/r1', '42');

  await t.clickAt(...EDITOR); await chord('a', ['selectAll']); await type('#lang racket\n' + program('/tmp/r2', '1'));
  await t.key('Home', 'Home', 36, 8); await t.sleep(300); await chord('c', ['copy']); await t.key('End', 'End', 35); await type('\n');
  await chord('v', ['paste']); await type('\n'); await chord('v', ['paste']); await t.clickAt(...RUN);
  await wrote('copy, paste twice, Run', '/tmp/r2', '111');

  await t.js(`Module.FS.writeFile('/tmp/two.rkt', ${JSON.stringify('#lang racket/base\n' + program('/tmp/r3', '(* 6 7)') + '\n')})`);
  await t.clickAt(23, 11); await t.sleep(900); await t.shot('menu'); await t.key('Escape', 'Escape', 27); await t.sleep(400);
  await t.clickAt(...EDITOR); await chord('o'); await t.sleep(1500); await t.shot('open'); await t.clickAt(550, 519); await type('/tmp/two.rkt\n'); await t.sleep(4000); await t.shot('opened');
  await t.clickAt(...RUN); await wrote('second file opened, Run', '/tmp/r3', '42');

  await t.clickAt(...EDITOR); await chord('p'); await t.sleep(3000); await t.shot('print');
  await t.clickAt(570, 402); await t.key('End', 'End', 35); await type('p.pdf'); await t.clickAt(608, 447);
  const size = () => t.js(`(() => { try { const b = Module.FS.readFile('/tmp/p.pdf'); return new TextDecoder().decode(b.slice(0, 5)) === '%PDF-' ? b.length : 0; } catch { return 0; } })()`);
  await t.until(size, 15000); await t.sleep(1000); await t.shot('printed'); const n = await size(); t.check('printed into a PDF file', n > 5000, n);
}
