// Drives one Racket program on the DOM shim in headless Chrome with real browser input (DevTools protocol, Node built-ins only).
// usage: node drive.mjs <build-dir> <test.mjs> <out-dir>     (several runs in parallel are fine, ports are chosen freely)
// The test module exports `prog` (file name), `run(t)` and optionally `platform` (navigator.platform) and `query` (more URL parameters, e.g. '&max'); t.check() records results, exit code 1 if one failed.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [DIR, TEST, OUT] = process.argv.slice(2).map((p) => resolve(p));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.ttf': 'font/ttf' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { prog, run, platform, query = '' } = await import(pathToFileURL(TEST));

mkdirSync(OUT, { recursive: true });
const profile = join(OUT, 'profile');
rmSync(profile, { recursive: true, force: true });
const server = createServer((req, res) => {
  const p = join(DIR, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(DIR) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream', 'Content-Length': statSync(p).size, 'Cache-Control': 'no-store',
    'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
  createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

// own process group, so that Chrome's helpers are killed too, however node ends
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1100,900', 'about:blank'],
  { stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch {} };
process.on('exit', kill);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(130));

const consoleLines = [];
let failed = 0;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pending.get(d.id)?.(d); pending.delete(d.id); }
    else if (d.method === 'Runtime.consoleAPICalled') consoleLines.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    else if (d.method === 'Runtime.exceptionThrown') consoleLines.push('EXC ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
  };
  const send = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++id, (d) => (d.error ? bad(new Error(method + ': ' + d.error.message)) : ok(d.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
  let mx = 1, my = 1;
  const glide = async (x, y, buttons = 0) => {
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', mx + (x - mx) * i / 6, my + (y - my) * i / 6, { buttons, button: buttons ? 'left' : 'none' });
    [mx, my] = [x, y];
  };
  const t = {
    send, js, sleep, console: consoleLines,
    dump: () => js('window.__shim.dump()'),
    check(name, ok, detail = '') { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))}`); },
    /** waits until fn() is truthy and returns that value, or undefined after the time limit */
    async until(fn, ms = 5000) { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const v = await fn(); if (v) return v; } },
    line: (re, ms) => t.until(() => consoleLines.find((l) => re.test(l)), ms),
    /** centre of the visible element for a CSS selector and optional text */
    async at(sel, text) {
      const p = await js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.offsetParent !== null && !e.closest('.shim-measure')
        && (${JSON.stringify(text ?? null)} === null || e.textContent === ${JSON.stringify(text ?? null)})); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      if (!p) throw new Error(`no visible element ${sel} ${text ?? ''}`);
      return p;
    },
    async clickAt(x, y) { await glide(x, y); await mouse('mousePressed', x, y, { button: 'left', clickCount: 1, buttons: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); },
    async click(sel, text) { await t.clickAt(...await t.at(sel, text)); },
    async drag([x0, y0], [x1, y1]) { await glide(x0, y0); await mouse('mousePressed', x0, y0, { button: 'left', clickCount: 1, buttons: 1 }); await glide(x1, y1, 1); await mouse('mouseReleased', x1, y1, { button: 'left', clickCount: 1 }); },
    /** commands: editor commands of the browser, e.g. ['copy'], which headless Chrome does not derive from the chord */
    async key(key, code, vk, modifiers = 0, text, commands) {
      await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers, text, commands });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers });
    },
    async shot(name) { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, name + '.png'), Buffer.from(s.data, 'base64')); },
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });   // headless pages are unfocused until the first click
  if (platform) await send('Emulation.setUserAgentOverride', { userAgent: await js('navigator.userAgent'), platform });
  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html?debug&prog=${prog}${query}` });
  await run(t);
  const exc = consoleLines.filter((l) => /^EXC |START-FAILED|context\.\.\.:/.test(l));
  t.check('no exceptions', exc.length === 0, exc.slice(0, 3));
  const stubs = consoleLines.filter((l) => l.startsWith('STUB ')).map((l) => l.slice(10));
  console.log(`stubs called: ${stubs.length ? stubs.join(' ') : 'none'}`);
} catch (e) { failed++; console.log('FAIL driver: ' + e.message + '\n' + consoleLines.slice(-15).join('\n')); }
writeFileSync(join(OUT, 'console.txt'), consoleLines.join('\n') + '\n');
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
