// Compiles single package modules for the image with the Racket of the image itself (same version, same target machine), for when the
// host Racket of that version is not at hand and the documented build (HACKING §85.4) cannot run. Nothing outside the listed .zo files changes.
//   cp web-shim/tools/compile-in-image.rkt <build>/prog/
//   MODULES='<source.rkt>=<path of the module in the image>=<output.zo>;...' node web-shim/tools/drive.mjs <build> web-shim/tools/compile-in-image.mjs <out-dir>
// Then copy the .zo files into the compiled/ directories of a copy of the image tree and build with -DIMAGE_TREE=<copy>.
import { readFileSync, writeFileSync } from 'node:fs';
export const prog = 'compile-in-image.rkt';
const jobs = (process.env.MODULES || '').split(';').filter(Boolean).map((j) => j.split('='));

export async function run(t) {
  await t.line(/^READY/, 60000);
  for (const [i, j] of jobs.entries()) await t.js(`Module.FS.writeFile('/tmp/s${i}.rkt', Uint8Array.from(atob('${readFileSync(j[0]).toString('base64')}'), (c) => c.charCodeAt(0)))`);
  await t.js(`Module.FS.writeFile('/tmp/go', ${JSON.stringify('(' + jobs.map((j, i) => `("/tmp/s${i}.rkt" "${j[1]}" "/tmp/o${i}.zo")`).join(' ') + ')')})`);
  t.check('compiled', jobs.length > 0 && !!(await t.line(/^COMP-DONE/, 70000)), t.console.filter((l) => /^(READY|COMPILED)/.test(l)));
  for (const [i, j] of jobs.entries()) writeFileSync(j[2], Buffer.from(await t.js(`(() => { let s = ''; for (const c of Module.FS.readFile('/tmp/o${i}.zo')) s += String.fromCharCode(c); return btoa(s); })()`), 'base64'));
}
