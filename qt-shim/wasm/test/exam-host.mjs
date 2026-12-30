// The exam page (tools/exam-host.html) with DrRacket on Qt-WASM: copy from Racket to "Abgabe" and back.
// usage: node web-shim/tools/drive.mjs <dir> qt-shim/wasm/test/exam-host.mjs <out-dir>; <dir> is a Qt build with exam-host.html as index.html
export const prog = 'x', query = '&max';
const CMD = 4;
export async function run(t) {
  t.check('loaded in the frame', !!(await t.line(/DRRACKET-LOADED/, 60000))); await t.sleep(5000);
  await t.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  const type = async (s) => { for (const c of s) { await t.key(c === '\n' ? 'Enter' : c, c === '\n' ? 'Enter' : '', c === '\n' ? 13 : c.toUpperCase().charCodeAt(0), 0, c === '\n' ? '\r' : c); await t.sleep(35); } };
  const chord = async (c, cmd) => { await t.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Meta', code: 'MetaLeft', windowsVirtualKeyCode: 91, modifiers: CMD });
    await t.key(c, 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0), CMD, undefined, [cmd]);
    await t.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Meta', code: 'MetaLeft', windowsVirtualKeyCode: 91, modifiers: 0 }); await t.sleep(800); };
  const EDITOR = [500, 300], ta = () => t.js("document.getElementById('ta').value");
  await t.clickAt(...EDITOR); await type('(+ 1 2)'); await chord('a', 'selectAll'); await chord('c', 'copy');
  await t.click('#t2'); await t.sleep(400); await t.click('#ta'); await chord('v', 'paste'); await t.shot('abgabe');
  const v = await ta(); t.check('Racket to Abgabe', v.trim() === '#lang racket\n(+ 1 2)', v);
  await t.js("document.getElementById('ta').value = ''"); await t.send('Input.insertText', { text: '#lang racket\n(string-append "ab" "gabe")\n' }); await chord('a', 'selectAll'); await chord('c', 'copy');
  const read = () => t.js("navigator.clipboard.readText().catch((e) => 'ERR ' + e.message)");
  const clip = await read(); t.check('Abgabe copied to the browser clipboard', clip === await ta() && clip.length > 10, clip);
  await t.click('#t1'); await t.sleep(600); await t.clickAt(...EDITOR); await chord('a', 'selectAll');
  // DevTools keys do not make Chrome fire `paste` on a non-editable target (serve-and-run.mjs, PASTE_EVENT): fire it with the browser clipboard's text
  await t.click('#t1'); await t.sleep(400);
  await t.js(`(() => { const dt = new DataTransfer(); dt.setData('text/plain', ${JSON.stringify(clip)}); document.getElementById('racket').contentDocument.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })()`);
  await chord('v', 'paste'); await t.sleep(500); await t.clickAt(1000, 70); await t.sleep(4000); await t.shot('zurueck');
  // read the result back through the page: copy the REPL
  await t.clickAt(500, 650); await chord('a', 'selectAll'); await chord('c', 'copy'); await t.click('#t2'); await t.sleep(400); await t.click('#ta'); await chord('a', 'selectAll'); await chord('v', 'paste');
  const w = await ta(); t.check('Abgabe to Racket, Run, REPL to Abgabe', /"abgabe"/.test(w), w);
}
