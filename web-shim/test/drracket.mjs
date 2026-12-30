// The real DrRacket on the DOM shim: start, type, run, REPL, tabs, find bar, a modal question.
export const prog = 'drracket-main.rkt';

export async function run(t) {
  await t.line(/DRRACKET-START/, 20000);
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible);
  const main = async () => (await windows()).find((w) => /Untitled/.test(w.title));
  t.check('main window', !!(await t.until(main, 40000)));
  await t.line(/DRRACKET-LOADED/, 20000);
  t.console.filter((l) => /LOADED/.test(l)).forEach((l) => console.log('INFO ' + l));
  await t.sleep(1500);
  const key = (k, mods = 0, text) => t.key(k, k.length === 1 ? 'Key' + k.toUpperCase() : k, { Enter: 13, Escape: 27, Tab: 9 }[k] ?? k.toUpperCase().charCodeAt(0), mods, text ?? (k === 'Enter' ? '\r' : undefined));
  const type = async (s) => { for (const c of s) { if (c === '\n') await key('Enter'); else await key(c, 0, c); await t.sleep(15); } };
  const cmd = 4;
  /** text of an editor, read the way a user would get it: select all, copy, look at the clipboard */
  const copyAll = async () => {
    await key('a', cmd); await t.sleep(350);
    return t.js(`(() => { const d = new DataTransfer(), e = new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); return d.getData('text/plain'); })()`);
  };
  const tabs = async () => { const all = []; const walk = (w) => { all.push(w); w.children.forEach(walk); }; walk(await main()); return all.find((w) => w.kind === 'tabpanel' && w.visible && w.labels.length); };

  // DrRacket's start-up code gives the focus to the REPL (main.rkt, make-basic), so click into the definitions like a user.
  const canvases = async () => { const all = []; const walk = (w) => { all.push(w); w.children.forEach(walk); }; walk(await main()); return all.filter((w) => w.kind === 'canvas' && w.visible && w.w > 300 && w.h > 150); };
  const defs = (await canvases())[0];
  await t.clickAt(...await t.js(`(() => { const r = document.querySelector('[data-shim-id="${defs.id}"]').getBoundingClientRect(); return [r.x + 200, r.y + r.height - 40]; })()`));
  await t.sleep(300);
  await type('(define (f x) (* x 7))\n(f 6)');
  await t.sleep(300);
  const text = await copyAll();
  t.check('typed into the definitions', /#lang racket\n\(define \(f x\) \(\* x 7\)\)\n\(f 6\)/.test(text), text);
  await key('r', cmd);                                                    // Run
  await t.sleep(6000);
  await t.shot('run');
  await type('(+ (f 1) 1000)\n');                                          // the REPL has the focus after Run
  await t.sleep(1500);
  const repl = await copyAll();
  t.check('Run printed 42', /\n42\n/.test(repl), repl);
  t.check('REPL evaluates', /1007/.test(repl), repl);

  await key('t', cmd); await t.sleep(2000);                          // New Tab
  let p = await tabs();
  t.check('second tab', p?.labels.length === 2, p?.labels);
  await t.shot('two-tabs');
  if (p) {
    const at = (i, part) => t.js(`(() => { const r = [...document.querySelectorAll('.shim-tab')].filter((e) => e.offsetParent)[${i}].querySelector('${part}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    await t.clickAt(...await at(0, '.shim-tab-text')); await t.sleep(1200);
    t.check('first tab selected again', (await tabs()).sel === 0);
    await t.clickAt(...await at(1, '.shim-tab-close')); await t.sleep(1200);
    t.check('empty tab closed without a question', !(await tabs()) && (await windows()).length === 1, (await windows()).map((w) => w.title));
  }
  await t.click('.shim-close'); await t.sleep(1200);                      // unsaved changes: DrRacket asks
  await t.shot('question');
  t.check('closing asks about unsaved changes', (await windows()).length === 2, (await windows()).map((w) => w.title));
}
