// Check box, radio box, choice, slider, list box, group box (test/lists-probe.rkt): mouse and keyboard, one callback per change.
export const prog = 'lists-probe.rkt';

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.sleep(400);
  const lines = () => t.console.filter((l) => /^(NOTE|VAL) /.test(l));
  const expect = async (name, fn, ...want) => {
    const n = lines().length;
    await fn();
    await t.until(() => lines().length >= n + want.length, 2500);
    await t.sleep(120);
    const got = lines().slice(n), ok = JSON.stringify(got) === JSON.stringify(want);
    t.check(name, ok, ok ? '' : [got, want]);
  };
  const find = async (kind) => { const all = []; const walk = (w) => { all.push(w); w.children.forEach(walk); }; (await t.dump()).forEach(walk); return all.filter((w) => w.kind === kind); };
  const VK = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, PageDown: 34, Escape: 27, Enter: 13, ' ': 32 };
  const key = (k, mods = 0) => t.key(k, k === ' ' ? 'Space' : k, VK[k] ?? k.toUpperCase().charCodeAt(0), mods, k.length === 1 ? k : k === 'Enter' ? '\r' : undefined);
  const rowAt = (list, i) => t.js(`(() => { const r = document.querySelectorAll('.shim-listbox')[${list}].children[${i}].getBoundingClientRect(); return [r.x + 30, r.y + 9]; })()`);
  const mouse = async ([x, y], mods, clicks = 1) => { for (let c = 1; c <= clicks; c++) for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: c, modifiers: mods }); };
  const row = async (list, i, mods = 0, clicks = 1) => mouse(await rowAt(list, i), mods, clicks);
  const shift = 8, meta = 4;

  // ---- check box, radio box ----
  await t.shot('lists');
  t.check('group title', (await find('group'))[0].text === 'Group & more', (await find('group'))[0].text);
  await expect('check box click', () => t.click('.shim-toggle-text', 'Check'), 'NOTE (check #t)');
  await expect('check box space', () => key(' '), 'NOTE (check #f)');
  await expect('Return does not toggle', () => key('Enter'));
  t.check('first radio selected', (await find('radiobox'))[0].sel === 0);
  await expect('radio click', () => t.click('.shim-toggle-text', 'Blue'), 'NOTE (radio 2)');
  await expect('radio arrow wraps', () => key('ArrowDown'), 'NOTE (radio 0)');

  // ---- choice ----
  const field = () => t.click('.shim-choice');
  const entry = (s) => t.js(`(() => { const e = [...document.querySelectorAll('.shim-menu-item')].find((e) => e.children[1].textContent === ${JSON.stringify(s)}).getBoundingClientRect(); return [e.x + 40, e.y + 9]; })()`);
  await expect('opening the list is silent', field);
  t.check('list open with all entries', JSON.stringify((await t.js('__shim.menus()'))[0]?.items.map((i) => i.text)) === '["one","two & a half","three, the longest"]');
  await t.shot('choice');
  await expect('choose with the mouse', async () => t.clickAt(...await entry('two & a half')), 'NOTE (choice 1 "two & a half")');
  await expect('same entry again is silent', async () => { await field(); await t.clickAt(...await entry('two & a half')); });
  await expect('Escape keeps the selection', async () => { await field(); await key('ArrowDown'); await key('Escape'); });
  await expect('open, letter, Return', async () => { await key(' '); await key('o'); await key('Enter'); }, 'NOTE (choice 0 "one")');
  await expect('arrow without opening', () => key('ArrowDown'), 'NOTE (choice 1 "two & a half")');

  // ---- slider ----
  const knob = async () => t.at('.shim-slider-knob');
  await expect('slider key', async () => { const p = await knob(); await t.clickAt(...p); await key('ArrowRight'); }, 'NOTE (slider 1)');
  const p = await knob(), n0 = lines().length;
  await t.drag(p, [p[0] + 1000, p[1] + 50]); await t.sleep(200);
  const drags = lines().slice(n0);
  t.check('slider drag ends at the maximum', drags.length > 0 && drags.at(-1) === 'NOTE (slider 10)' && drags.every((l, i) => i === 0 || l !== drags[i - 1]), drags);
  await expect('slider Home', () => key('Home'), 'NOTE (slider -10)');

  // ---- list boxes ----
  await expect('single: click', () => row(0, 2), 'NOTE (single list-box (2))');
  await expect('single: click again is silent', () => row(0, 2));
  await expect('single: Shift does not extend', () => row(0, 4, shift), 'NOTE (single list-box (4))');
  await expect('single: arrow', () => key('ArrowDown'), 'NOTE (single list-box (5))');
  await expect('single: End scrolls', () => key('End'), 'NOTE (single list-box (39))');
  t.check('last row visible', (await find('listbox'))[0].first > 20, (await find('listbox'))[0].first);
  await expect('single: Home', () => key('Home'), 'NOTE (single list-box (0))');
  await expect('double click', () => row(0, 1, 0, 2), 'NOTE (single list-box (1))', 'NOTE (single list-box-dclick (1))');
  await expect('multiple: click', () => row(1, 1), 'NOTE (multiple list-box (1))');
  await expect('multiple: Cmd adds', () => row(1, 3, meta), 'NOTE (multiple list-box (1 3))');
  await expect('multiple: Shift extends', () => row(1, 1, shift), 'NOTE (multiple list-box (1 2 3))');
  await expect('multiple: click reduces', () => row(1, 0), 'NOTE (multiple list-box (0))');
  await expect('multiple: Shift+arrow', () => key('ArrowDown', shift), 'NOTE (multiple list-box (0 1))');
  await expect('extended: clicks toggle', async () => { for (const i of [1, 4, 1]) { await row(2, i); await t.sleep(150); } }, 'NOTE (extended list-box (1))', 'NOTE (extended list-box (1 4))', 'NOTE (extended list-box (4))');

  // ---- changes by the program: no callback ----
  await expect('program', () => t.click('.shim-button', 'Program'), 'VAL program (#t 0 "four" 7 (39) "row 1" 40 1 "changed")');
  const [c] = await find('checkbox'), [r] = await find('radiobox'), [h] = await find('choice');
  t.check('shown', c.text === 'Renamed' && c.checked && r.sel === 0 && h.labels[h.sel] === 'four', [c, r.sel, h]);
  await expect('disabled radio button', () => t.click('.shim-toggle-text', 'Green'));
  await expect('scrolling', () => t.click('.shim-button', 'Scroll'), ...[`VAL first ${(await find('listbox'))[0].first}`, 'VAL first 0 #t']);
}
