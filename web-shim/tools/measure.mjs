// Compares browser builds: starts each one several times in headless Chrome, in turn, one browser at a time, and prints median and range.
// usage: node measure.mjs <runs> <console-regexp> <url-query> <out-dir> <build-dir>...
//   start:   node web-shim/tools/measure.mjs 5 DRRACKET-LOADED 'prog=drracket-main.rkt&max' <out> <build> <build>
//   compute: node web-shim/tools/measure.mjs 5 BENCH-END 'prog=bench.rkt' <out> <build> <build>
// Measures the time from navigation to the console line, the peak resident memory of the page's process, and every "BENCH <name> <ms>" line.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const [RUNS, UNTIL, QUERY, OUT, ...DIRS] = process.argv.slice(2);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let chrome;
const kill = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch {} };
process.on('exit', kill);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(130));

async function once(dir) {
  const server = createServer((req, res) => {
    const p = join(dir, normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!p.startsWith(dir) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream', 'Content-Length': statSync(p).size, 'Cache-Control': 'no-store', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
    createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const profile = join(resolve(OUT), 'measure-profile');
  rmSync(profile, { recursive: true, force: true });
  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1100,900', 'about:blank'], { stdio: 'ignore', detached: true });
  const portFile = join(profile, 'DevToolsActivePort');
  while (!existsSync(portFile)) await sleep(50);
  await sleep(1500);   // Chrome's own start-up work
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok) => { ws.onopen = ok; });
  const result = {};
  let done; const finished = new Promise((r) => { done = r; });
  const until = new RegExp(UNTIL);
  let start;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.method !== 'Runtime.consoleAPICalled') return;
    result['first line s'] ??= (performance.now() - start) / 1000;   // download, file system and boot files are done
    for (const line of d.params.args.map((a) => a.value ?? '').join(' ').split('\n')) {
      const b = /BENCH (\S+) ([\d.]+)/.exec(line);
      if (b) result[b[1] + ' ms'] = Number(b[2]);
      if (until.test(line)) { result['from navigation s'] ??= (performance.now() - start) / 1000; const own = /LOADED (\d+)/.exec(line); if (own) result['in Racket s'] ??= Number(own[1]) / 1000; done(); }
    }
  };
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
  start = performance.now();
  ws.send(JSON.stringify({ id: 2, method: 'Page.navigate', params: { url: `http://127.0.0.1:${server.address().port}/index.html?${QUERY}` } }));
  let peak = 0, over = false;
  const sample = () => { for (const l of execFileSync('ps', ['-axo', 'pgid=,rss=,command='], { maxBuffer: 1 << 26 }).toString().split('\n')) { const [, g, r, c] = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l) ?? []; if (Number(g) === chrome.pid && c.includes('--type=renderer')) peak = Math.max(peak, Number(r) / 1024); } };
  const timer = (async () => { while (!over) { sample(); await sleep(200); } })();
  const ok = await Promise.race([finished.then(() => true), sleep(90000).then(() => false)]);
  if (ok) await sleep(4000);   // the window is still being built
  over = true; await timer; result['memory peak MB'] = peak;
  ws.close(); kill(); server.closeAllConnections(); server.close(); await sleep(500);
  if (!ok) throw new Error(`${dir}: no line /${UNTIL}/ within 90 s`);
  return result;
}

const all = new Map(DIRS.map((d) => [d, []]));
for (let i = 0; i < Number(RUNS); i++) for (const d of DIRS) all.get(d).push(await once(resolve(d)));
for (const [d, rs] of all) {
  console.log(d);
  for (const k of Object.keys(rs[0])) {
    const v = rs.map((r) => r[k]).sort((a, b) => a - b), f = (x) => x.toFixed(x < 100 ? 2 : 0);
    console.log(`  ${k.padEnd(18)} median ${f(v[v.length >> 1])}   range ${f(v[0])} – ${f(v.at(-1))}   (n=${v.length})`);
  }
}
process.exit(0);
