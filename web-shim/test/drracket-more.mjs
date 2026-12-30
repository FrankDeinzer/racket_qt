// More of DrRacket: replace all, debugger steps, Check Syntax tooltip and context menu, documentation, printing, Package Manager.
// Not here: opening a second file. That sometimes fails inside DrRacket itself, with Qt as well (HACKING §87); extras.mjs tests dropped files.
export const prog = 'drracket-main.rkt', query = '&max';

export async function run(t) {
  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 45000)));
  await t.sleep(2000);
  const cmd = 4, windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const all = async (kind) => { const out = []; const walk = (w) => { if (w.kind === kind) out.push(w); w.children.forEach(walk); }; (await t.dump()).forEach(walk); return out; };
  const key = (k, mods = 0) => t.key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), mods);
  const paste = async (s) => { await t.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(s)}); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`); await t.sleep(600); };
  const copyAll = async (x, y) => { await t.clickAt(x, y); await t.sleep(200); await key('a', cmd); await t.sleep(350); return t.js(`(() => { const d = new DataTransfer(); document.activeElement.dispatchEvent(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true })); return d.getData('text/plain'); })()`); };
  const item = async (menu, text) => { await t.click('.shim-menubar-item', menu); await t.sleep(400); const p = await t.js(`(() => { const e = [...document.querySelectorAll('.shim-menu-item')].find((e) => e.children[1]?.textContent === ${JSON.stringify(text)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 40, r.y + 9]; })()`); if (!p) throw new Error('no menu item ' + text); await t.clickAt(...p); await t.sleep(400); };
  const mouse = (type, x, y, button = 'none') => t.send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: button === 'none' ? 0 : 1 });
  await t.js(`window.__opened = []; window.open = (u) => { __opened.push(u); return null; }; window.__pr = []`);

  await t.clickAt(400, 250); await t.sleep(200); await key('a', cmd); await t.sleep(200); await t.key('Backspace', 'Backspace', 8);
  await paste('#lang racket\n(define (aa x)\n  (* x 7))\n(aa (string-length "123456"))\n');

  // ---- replace ----
  await key('f', cmd); await t.sleep(900); await paste('aa');
  await t.click('.shim-button', 'Show Replace'); await t.sleep(800);
  await t.clickAt(630, 769); await t.sleep(300); await paste('ff');
  await item('Edit', 'Replace All'); await t.sleep(500);
  t.check('replace all', (await copyAll(400, 250)) === '#lang racket\n(define (ff x)\n  (* x 7))\n(ff (string-length "123456"))\n', await copyAll(400, 250));
  await t.clickAt(400, 250); await t.key('ArrowDown', 'ArrowDown', 40);

  // ---- documentation ----
  await t.clickAt(110, 157); await t.sleep(300); await t.key('F1', 'F1', 112);
  t.check('F1 asks for the documentation of the word', !!(await t.until(async () => (await t.js('__opened')).some((u) => /search\/index\.html\?q=string-length$/.test(u)), 5000)), await t.js('__opened'));

  // ---- Check Syntax ----
  await t.clickAt(659, 63); await t.sleep(8000);
  for (let i = 0; i < 6; i++) { await mouse('mouseMoved', 100 + i, 157); await t.sleep(80); }
  t.check('Check Syntax: tooltip in its own small window', !!(await t.until(async () => (await windows()).some((w) => w.w < 300 && w.h < 40), 4000)));
  await mouse('mousePressed', 100, 157, 'right'); await mouse('mouseReleased', 100, 157, 'right'); await t.sleep(700);
  t.check('Check Syntax: context menu', (await t.js('__shim.menus()')).at(-1)?.items.some((i) => i.text === 'Jump to Binding Occurrence'));
  await t.key('Escape', 'Escape', 27); await t.sleep(300);

  // ---- debugger ----
  await t.clickAt(775, 63); await t.sleep(8000);
  for (let i = 0; i < 12; i++) { await t.clickAt(466, 95); await t.sleep(900); if (/x => 6/.test(await copyAll(1000, 600))) break; }
  t.check('debugger: stepped into the function, variable shown', /x => 6/.test(await copyAll(1000, 600)), await copyAll(1000, 600));
  await t.clickAt(413, 95); await t.sleep(2500);
  t.check('debugger: ran to the end', /42/.test(await copyAll(400, 600)));

  // ---- printing, packages ----
  await item('File', 'Print Definitions…').catch(() => item('File', 'Print…'));
  const sheets = await t.until(() => t.js(`document.querySelector('iframe.shim-print')?.contentDocument?.images.length`), 8000);
  t.check('print reaches the browser', sheets >= 1, sheets);
  await t.sleep(500);
  t.check('window usable after printing', (await windows())[0].enabled);
  await item('File', 'Package Manager…');
  t.check('Package Manager', !!(await t.until(async () => (await windows()).some((w) => w.title === 'Package Manager'), 8000)));
  await t.click('.shim-tab-text', 'Currently Installed'); 
  const names = async () => (await all('listtree')).map((l) => l.data.map((r) => r[2])).find((n) => n.length) || [];
  t.check('installed packages listed', !!(await t.until(async () => (await names()).length > 0, 8000)), await names());
  await t.click('.shim-list-title', 'Name'); await t.sleep(800);
  const sorted = await names();
  t.check('sorted by a click on the title', JSON.stringify(sorted) === JSON.stringify([...sorted].sort()), sorted);
  await t.shot('more');
}
