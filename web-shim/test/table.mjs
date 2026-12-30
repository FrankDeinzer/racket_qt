// list-box% with several columns: contents, selection, header (click, drag, width), scrolling below a fixed header.
export const prog = 'table-probe.rkt';

export async function run(t) {
  t.check('frame shown', !!(await t.line(/^FRAME-SHOWN/, 30000)));
  await t.sleep(400);
  const notes = () => t.console.filter((l) => l.startsWith('NOTE '));
  const expect = async (name, fn, ...want) => {
    const n = notes().length;
    await fn();
    await t.until(() => notes().length >= n + want.length, 2500);
    await t.sleep(120);
    const got = notes().slice(n);
    t.check(name, JSON.stringify(got) === JSON.stringify(want), [got, want]);
  };
  const lists = async () => { const all = []; const walk = (w) => { all.push(w); w.children.forEach(walk); }; (await t.dump()).forEach(walk); return all.filter((w) => w.kind === 'listtree'); };
  const box = (sel, list = 0) => t.js(`(() => { const r = document.querySelectorAll('.shim-listtree')[${list}].querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
  const title = (n) => box(`.shim-list-title:nth-child(${n})`), cell = (r, c, list = 0) => box(`.shim-row-item:nth-child(${r}) > .shim-cell:nth-child(${c})`, list);
  const mouse = (type, x, y, modifiers = 0, buttons = 1) => t.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
  const click = async ([x, y], mods = 0) => { await mouse('mousePressed', x + 20, y + 9, mods); await mouse('mouseReleased', x + 20, y + 9, mods, 0); };
  const drag = async (x0, y, x1) => { await mouse('mousePressed', x0, y); for (let i = 1; i <= 8; i++) await mouse('mouseMoved', x0 + (x1 - x0) * i / 8, y); await mouse('mouseReleased', x1, y, 0, 0); await t.sleep(150); };
  const button = (s) => () => t.click('.shim-button', s);
  const aligned = async (list, rows) => { for (const r of rows) for (let c = 1; c <= 2; c++) { const a = await box(`.shim-list-title:nth-child(${c})`, list), b = await cell(r, c, list); if (Math.abs(a[0] - b[0]) > 0.5 || Math.abs(a[2] - b[2]) > 0.5) return false; } return true; };

  let [l, p] = await lists();
  t.check('rows and cells', JSON.stringify(l.data) === '[["b","2","two"],["a","10","a long remark that does not fit"],["c","3","three"]]', l.data);
  t.check('titles', l.head && l.cols.map((c) => c.label).join() === 'Name,Size,Note');
  t.check('no header without the style', !p.head);
  t.check('columns line up with the titles', await aligned(0, [1, 2, 3]));
  t.check('last column takes the rest', Math.abs((await title(3))[0] + (await title(3))[2] - (await box('.shim-list-head'))[0] - (await box('.shim-list-head'))[2]) < 1);
  await t.shot('table');

  await expect('click selects', async () => click(await cell(1, 1)), 'NOTE (list-box (0))');
  await expect('click in another column, same row: silent', async () => click(await cell(1, 2)));
  await expect('Cmd click adds', async () => click(await cell(3, 1), 4), 'NOTE (list-box (0 2))');
  await expect('arrow key', () => t.key('ArrowUp', 'ArrowUp', 38), 'NOTE (list-box (1))');
  await expect('letter jumps in the first column', () => t.key('c', 'KeyC', 67, 0, 'c'), 'NOTE (list-box (2))');
  await expect('click on a title', async () => click(await title(2)), 'NOTE (column 1)');
  await expect('title click leaves the selection', button('Select'), 'NOTE (sel (2))');

  const [x, y, w] = await title(1);
  await expect('dragging the edge is silent', () => drag(x + w - 2, y + 9, x + w + 38));
  await expect('new width', button('State'), 'NOTE (order (0 1 2) width (140 0 10000) cell ("b" "a" "c"))');
  await expect('width from the program, with limits', button('Width'), 'NOTE (order (0 1 2) width (150 50 200) cell ("b" "a" "c"))');
  const [x1, y1, w1] = await title(1);
  await drag(x1 + w1 - 2, y1 + 9, x1 + w1 + 298);
  await expect('dragging respects the limits', button('State'), 'NOTE (order (0 1 2) width (200 50 200) cell ("b" "a" "c"))');
  t.check('still lined up', await aligned(0, [1, 3]));
  const a = await title(1), b = await title(2);
  await expect('dragging a title is silent', () => drag(a[0] + 20, a[1] + 9, b[0] + b[2] - 5));
  await expect('column moved', button('State'), 'NOTE (order (1 0 2) width (200 50 200) cell ("b" "a" "c"))');
  await expect('click reports the program\'s column number', async () => click(await title(1)), 'NOTE (column 1)');
  await expect('order from the program', button('Order'), 'NOTE (order (2 0 1) width (200 50 200) cell ("b" "a" "c"))');
  t.check('cells follow', (await t.js(`[...document.querySelector('.shim-listtree .shim-row-item').children].map((e) => e.textContent).join()`)) === 'two,b,2');
  await button('Cell')(); await t.sleep(200);
  [l] = await lists();
  t.check('one cell and one title changed', l.data[1][2] === 'changed' && l.cols[1].label === 'Bytes', l.data);
  await button('Add')(); await t.sleep(300);
  [l] = await lists();
  t.check('row and column added, row deleted', JSON.stringify(l.data) === '[["a","10","changed"],["c","3","three"],["d",null,null,"x"]]' && l.cols.length === 4 && l.sel.join() === '1', [l.data, l.sel]);
  await expect('column deleted', button('Drop col'), 'NOTE (order (1 0 2) width (200 50 200) cell ("a" "c" "d"))');
  [l] = await lists();
  t.check('data moved with it', l.data[0][1] === 'changed' && l.cols.map((c) => c.label).join() === 'Name,Note,New', l.data);

  await button('Last')(); await t.sleep(300);
  [, p] = await lists();
  t.check('scrolled to the end, selection reported', p.sel.join() === '39' && p.first > 25, [p.first, notes().at(-1)]);
  await t.shot('table-end');
}
