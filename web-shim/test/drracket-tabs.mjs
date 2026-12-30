// Opens many files in DrRacket, each in a new tab: no internal error, and the tools of the language stay in the toolbar.
// Without package-patches/drracket-core-lib this fails now and then (two threads instantiate one module, HACKING §87), therefore many tabs.
export const prog = 'drracket-main.rkt', query = '&max';
const TABS = 20;

export async function run(t) {
  t.check('loaded', !!(await t.line(/DRRACKET-LOADED/, 45000)));
  await t.sleep(2000);
  const windows = async () => (await t.dump()).filter((w) => w.kind === 'window' && w.visible).map((w) => w.title);
  // an unchanged first tab would be reused
  await t.clickAt(400, 250); await t.sleep(200);
  await t.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', '#lang racket\\n(+ 1 2)\\n'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  await t.sleep(1000);
  let opened = 0, errors = 0;
  for (let i = 0; i < TABS; i++) {
    await t.js(`(() => { const d = new DataTransfer(); d.items.add(new File(['#lang racket\\n(* 6 ${i})\\n'], 'tab${i}.rkt')); document.elementFromPoint(400, 400).dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); })()`);
    if (await t.until(async () => (await windows()).some((w) => w.startsWith(`tab${i}.rkt`)), 8000)) opened++;
    await t.sleep(1200);
    if ((await windows()).includes('DrRacket Internal Error')) { errors++; await t.shot(`error${errors}`); await t.click('.shim-active .shim-button', 'OK').catch(() => {}); await t.sleep(300); }
  }
  await t.sleep(1500); await t.shot('end');
  t.check('every file opened', opened === TABS, opened);
  t.check('no internal error', errors === 0, `${errors} of ${TABS}`);
  const lang = t.console.filter((l) => /binding is missing|invariant broken|re-define a constant/.test(l)).length;
  t.check('no failed access to the language', lang === 0, lang);
}
