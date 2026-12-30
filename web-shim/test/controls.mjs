// Gauge and tab panel (test/controls-probe.rkt): user input reaches Racket once, programmatic changes do not.
export const prog = 'controls-probe.rkt';

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.sleep(400);
  const lines = () => t.console.filter((l) => /^(NOTE|VAL) /.test(l) && !/tabs-focus/.test(l));
  const expect = async (name, fn, ...want) => {
    const n = lines().length;
    await fn();
    await t.until(() => lines().length >= n + want.length, 2500);
    await t.sleep(150);
    const got = lines().slice(n), ok = JSON.stringify(got) === JSON.stringify(want);
    t.check(name, ok, ok ? '' : [got, want]);
  };
  const find = async (kind) => { const all = []; const walk = (w) => { all.push(w); w.children.forEach(walk); }; (await t.dump()).forEach(walk); return all.filter((w) => w.kind === kind); };
  const tabs = async () => (await find('tabpanel'))[0];
  const button = (s) => t.click('.shim-button', s);
  const tab = (i, part = '.shim-tab-text') => t.js(`(() => { const r = document.querySelectorAll('.shim-tab')[${i}].querySelector('${part}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const key = (k, vk, text) => t.key(k, k, vk, 0, text);

  // ---- gauge ----
  const [g, v] = await find('gauge');
  t.check('gauges have a natural size', g.w > 200 && g.h >= 14 && v.h >= 60 && v.w >= 14, [g.w, g.h, v.w, v.h]);
  await expect('gauge value and range', () => button('Gauge'), 'VAL gauge (25 50)', 'VAL shrunk (20 20)');
  const fill = await t.js(`[...document.querySelectorAll('.shim-gauge > div')].map((e) => { const p = e.parentElement, a = e.getBoundingClientRect(), b = p.getBoundingClientRect(); return [a.width / b.width, a.height / b.height, a.bottom - b.bottom]; })`);
  t.check('gauges drawn full', fill[0][0] > 0.95 && fill[1][1] > 0.9 && fill[1][2] > -3, fill);

  // ---- tabs with the mouse ----
  let p = await tabs();
  t.check('labels without mnemonic marks', JSON.stringify(p.labels) === '["One","Two","Three & more"]', p.labels);
  t.check('first tab selected, strip above the content', p.sel === 0 && p.children[0].h > 20 && p.children[1].y === p.children[0].h && p.children[1].h > 100);
  await expect('click selects', async () => t.clickAt(...await tab(1)), 'NOTE (tab 1 "Two")');
  await expect('click on the selected tab is silent', async () => t.clickAt(...await tab(1)));
  t.check('the strip has the focus', (await tabs()).children[0].focus);
  await expect('arrow key', () => key('ArrowRight', 39), 'NOTE (tab 2 "Three && more")');
  await expect('no wrap at the end', () => key('ArrowRight', 39));
  await t.shot('tabs');

  // ---- focus reports come from the strip only ----
  const focusNotes = () => t.console.filter((l) => /tabs-focus/.test(l));
  t.check('focus reported once', JSON.stringify(focusNotes()) === '["NOTE (tabs-focus #t)"]', focusNotes());
  await t.clickAt(...await t.at('.shim-tabcontent .shim-surface'));
  await t.sleep(200);
  await key('x', 88, 'x'); await key('ArrowLeft', 37); await key('y', 89, 'y');
  await expect('typing in the content goes to the editor, tabs stay', () => button('Text'), 'VAL text "yx"');
  t.check('leaving reported once, the content does not count', JSON.stringify(focusNotes()) === '["NOTE (tabs-focus #t)","NOTE (tabs-focus #f)"]', focusNotes());
  await t.clickAt(...await t.at('.shim-tabcontent .shim-surface')); await t.sleep(250);
  t.check('focus from a button into the content does not count either', focusNotes().length === 2, focusNotes());
  await expect('a key in the content is reported once', () => key('Escape', 27), 'NOTE (escape)');
  await t.clickAt(...await tab(0)); await t.sleep(200);
  await expect('Escape in the strip reaches Racket', () => key('Escape', 27), 'NOTE (escape)');
  await expect('back to the third tab', async () => t.clickAt(...await tab(2)), 'NOTE (tab 2 "Three && more")');

  // ---- reorder ----
  await expect('drag the third tab to the front', async () => { const a = await tab(2), b = await tab(0); await t.drag(a, [b[0] - 15, b[1]]); }, 'NOTE (reorder (0 2 1))', 'NOTE (reorder (1 0 2))');
  p = await tabs();
  t.check('order and selection moved along', p.labels[0] === 'Three & more' && p.sel === 0, [p.labels, p.sel]);

  // ---- close: Racket decides ----
  await expect('close button', async () => t.clickAt(...await tab(1, '.shim-tab-close')), 'NOTE (close 1)', 'NOTE (left 2 0)');
  await expect('released elsewhere: not closed', async () => { const a = await tab(1, '.shim-tab-close'); await t.drag(a, [a[0], a[1] + 80]); });
  t.check('tab removed', JSON.stringify((await tabs()).labels) === '["Three & more","Two"]', (await tabs()).labels);

  // ---- from the program: no callback ----
  await expect('append and select', () => button('Append'), 'VAL appended 2');
  await expect('rename', () => button('Rename'), 'VAL renamed "Renamed"');
  p = await tabs();
  t.check('shown', JSON.stringify(p.labels) === '["Renamed","Two","New"]' && p.sel === 2, [p.labels, p.sel]);
  await expect('close the selected last tab', async () => t.clickAt(...await tab(2, '.shim-tab-close')), 'NOTE (close 2)', 'NOTE (left 2 1)');
  await expect('replace all', () => button('Set'), 'VAL set (2 0)');
}
