// Phase 5: which parts of the kitchen sink still need a real implementation? Reports only; nothing is expected to pass.
// The unmodified shim stops at the first missing widget (tab-panel%); the count in the report used a copy that tolerates null handles.
export const prog = 'kitchen-sink.rkt';
export async function run(t) {
  const done = await t.line(/^CHK-ALL-DONE/, 40000);
  const chk = t.console.filter((l) => /^CHK .* (OK|FAIL)/.test(l));
  console.log(`INFO finished: ${done || 'no'}; CHK OK ${chk.filter((l) => / OK/.test(l)).length}, FAIL ${chk.filter((l) => / FAIL/.test(l)).length}`);
  for (const l of chk.filter((l) => / FAIL/.test(l))) console.log('INFO ' + l);
  if (!done) console.log('INFO last lines:\n' + t.console.slice(-12).join('\n'));
  await t.shot('kitchen');
}
