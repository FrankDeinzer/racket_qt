// Gate 3 with Windows events: AltGr as Ctrl+Alt, dead keys without composition, Ctrl instead of Cmd.
import { scenario } from './phase3.mjs';
export const prog = 'keys-probe.rkt';
export const platform = 'Win32';
export const run = (t) => scenario(t, false);
