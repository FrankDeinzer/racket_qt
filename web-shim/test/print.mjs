// What is on the printed sheets: size, program text next to the line numbers, a picture, every page (HACKING §87: output was 72/300 of its size).
import { writeFileSync } from 'node:fs';
export const prog = 'print-probe.rkt';

// Ink of the sheets in points (72 per inch): bounding boxes of all marks, of the picture (teal) and of the red squares, and lines of program text: rows of green numbers, one number per line.
const MEASURE = `(async () => {
  const d = [...document.querySelectorAll('iframe.shim-print')].at(-1).contentDocument, out = [];
  for (const i of d.images) {
    await i.decode();
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0);
    const p = x.getImageData(0, 0, c.width, c.height).data, k = 72 / 300, box = () => [1e9, 1e9, -1, -1], b = { all: box(), teal: box(), red: box() }, rows = new Set();
    const add = (q, X, Y) => { q[0] = Math.min(q[0], X); q[1] = Math.min(q[1], Y); q[2] = Math.max(q[2], X); q[3] = Math.max(q[3], Y); };
    for (let Y = 0; Y < c.height; Y++) for (let X = 0; X < c.width; X++) {
      const o = 4 * (Y * c.width + X), r = p[o], g = p[o + 1], l = p[o + 2]; if (r > 200 && g > 200 && l > 200) continue;
      add(b.all, X, Y); if (r < 40 && g > 90 && l > 90) add(b.teal, X, Y); else if (r > 200 && g < 60 && l < 60) add(b.red, X, Y); else if (g > r + 50 && g > l + 50) rows.add(Y);
    }
    let lines = 0; for (const Y of rows) if (!rows.has(Y - 1)) lines++;
    out.push({ w: Math.round(c.width * k), h: Math.round(c.height * k), textLines: lines, ...Object.fromEntries(Object.entries(b).map(([n, q]) => [n, q[2] < 0 ? null : [q[0] * k, q[1] * k, (q[2] + 1) * k, (q[3] + 1) * k].map(Math.round)])) });
  }
  return out;
})()`;

export async function run(t) {

  t.check('started', !!(await t.line(/^FRAME-SHOWN/, 45000)));
  await t.sleep(500);
  const sheets = async (button, n) => {
    const before = t.console.filter((l) => /^PRINTED/.test(l)).length;
    await t.click('.shim-button', button);
    await t.until(() => t.console.filter((l) => /^PRINTED/.test(l)).length > before, 20000);
    await t.until(async () => (await t.js(`[...document.querySelectorAll('iframe.shim-print')].at(-1)?.contentDocument?.images.length || 0`)) >= n, 10000);
    await t.sleep(300);
    return t.js(MEASURE);
  };
  const near = (a, b, tol = 2) => a && a.every((v, i) => Math.abs(v - b[i]) <= tol);

  const ed = await sheets('Editor', 3);
  const png = await t.js(`[...document.querySelectorAll('iframe.shim-print')].at(-1).contentDocument.images.length`);
  for (let i = 0; i < png; i++) writeFileSync(`${process.argv[4]}/sheet${i + 1}.png`, Buffer.from((await t.js(`(async () => { const i = [...document.querySelectorAll('iframe.shim-print')].at(-1).contentDocument.images[${i}], c = document.createElement('canvas'); c.width = i.naturalWidth / 3; c.height = i.naturalHeight / 3; const x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL(); })()`)).split(',')[1], 'base64'));
  t.check('editor: more than one sheet, Letter', ed.length >= 2 && ed.every((s) => s.w === 612 && s.h === 792), ed);
  t.check('first page: picture in full size', !!ed[0].teal && Math.abs(ed[0].teal[2] - ed[0].teal[0] - 200) <= 2 && Math.abs(ed[0].teal[3] - ed[0].teal[1] - 60) <= 2, ed[0].teal);
  t.check('first page: program text next to the line numbers', ed[0].textLines >= 30, ed[0].textLines);
  t.check('first page: filled down to the bottom', ed[0].all?.[3] > 600, ed[0].all);
  t.check('second page: program text, same size', ed[1]?.textLines >= 30 && ed[1].all[3] > 600, ed[1]);
  t.check('all 101 lines with a number printed once', ed.reduce((n, s) => n + s.textLines, 0) === 101, ed.map((s) => s.textLines));

  const sc = await sheets('Scaled', 2);
  t.check('drawing without a transformation: 72 pt are 1 inch', near(sc[0].red, [72, 72, 144, 144]), sc[0]);
  t.check('drawing after set-scale 2: scaled once', near(sc[1]?.red, [144, 144, 288, 288]), sc[1]);
}
