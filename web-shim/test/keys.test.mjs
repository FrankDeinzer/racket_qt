// node --test web-shim/test/keys.test.mjs -- KeyboardEvent -> (Qt key, character, modifiers), without a browser.
// The German events follow the UI Events specification and Chrome's documented behaviour; they were not recorded on a real keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// dom-keys.js is a classic browser script; .cjs makes node read it as such whatever package.json lies above
const copy = join(mkdtempSync(join(tmpdir(), 'dom-keys-')), 'dom-keys.cjs');
copyFileSync(new URL('../src/dom-keys.js', import.meta.url), copy);
const { translate, typed, isBrowserShortcut } = createRequire(import.meta.url)(copy);

const SHIFT = 1, CTRL = 2, ALT = 4, META = 8, Q = 0x01000000;
/** flags: s shift, c ctrl, a alt, m meta, g AltGraph */
const ev = (key, code = '', flags = '') => ({ key, code, shiftKey: flags.includes('s'), ctrlKey: flags.includes('c'), altKey: flags.includes('a'), metaKey: flags.includes('m'),
  getModifierState: (n) => n === 'AltGraph' && flags.includes('g') });
const mac = (...a) => translate(ev(...a), true), pc = (...a) => translate(ev(...a), false);
const cp = (c) => c.codePointAt(0);

test('plain characters', () => {
  for (const f of [mac, pc]) {
    assert.deepEqual(f('a', 'KeyA'), { key: 0x41, text: 0x61, mods: 0 });
    assert.deepEqual(f('A', 'KeyA', 's'), { key: 0x41, text: 0x41, mods: SHIFT });
    assert.deepEqual(f(' ', 'Space'), { key: 0x20, text: 0x20, mods: 0 });
    for (const c of ['ä', 'ß', '#', '^', '`', '~', '"', "'", '€', '𝔸']) assert.deepEqual(f(c), { key: cp(c), text: cp(c), mods: 0 });
  }
});

test('special keys', () => {
  const table = { Escape: 0x00, Tab: 0x01, Backspace: 0x03, Enter: 0x04, Insert: 0x06, Delete: 0x07, Home: 0x10, End: 0x11, ArrowLeft: 0x12, ArrowUp: 0x13, ArrowRight: 0x14,
    ArrowDown: 0x15, PageUp: 0x16, PageDown: 0x17, F1: 0x30, F5: 0x34, F12: 0x3b, F24: 0x47 };
  for (const [k, c] of Object.entries(table)) assert.deepEqual(pc(k, k), { key: Q + c, text: 0, mods: 0 }, k);
  assert.equal(pc('Enter', 'NumpadEnter').key, Q + 5);
  assert.equal(pc('Tab', 'Tab', 's').key, Q + 2);
  assert.equal(mac('Meta', 'MetaLeft', 'm').key, Q + 0x21);
  assert.equal(pc('Control', 'ControlLeft', 'c').key, Q + 0x21);
  for (const k of ['Dead', 'Process', 'Unidentified', 'AltGraph', 'AudioVolumeUp', 'F25']) { assert.equal(pc(k), null, k); assert.equal(mac(k), null, k); }
});

test('AltGr on German Windows: a character, not a chord', () => {
  for (const [c, code] of [['[', 'Digit8'], [']', 'Digit9'], ['{', 'Digit7'], ['}', 'Digit0'], ['\\', 'Minus'], ['|', 'IntlBackslash'], ['~', 'BracketRight'], ['@', 'KeyQ'], ['€', 'KeyE']])
    for (const flags of ['g', 'cag', 'ca']) assert.deepEqual(pc(c, code, flags), { key: cp(c), text: cp(c), mods: 0, input: true }, c + ' ' + flags);
});

test('Option on a German Mac: a character, not a chord', () => {
  for (const [c, code, flags] of [['[', 'Digit5', 'a'], [']', 'Digit6', 'a'], ['{', 'Digit8', 'a'], ['}', 'Digit9', 'a'], ['|', 'Digit7', 'a'], ['\\', 'Digit7', 'as'], ['@', 'KeyL', 'a']])
    assert.deepEqual(mac(c, code, flags), { key: cp(c), text: cp(c), mods: flags.includes('s') ? SHIFT : 0, input: true }, c);
});

test('chords', () => {
  assert.deepEqual(pc('s', 'KeyS', 'c'), { key: 0x53, text: 0, mods: CTRL, scan: 0x53 });
  assert.deepEqual(mac('s', 'KeyS', 'm'), pc('s', 'KeyS', 'c'));
  assert.deepEqual(mac('e', 'KeyE', 'c'), { key: 0x45, text: 0, mods: META, scan: 0x45 });
  assert.deepEqual(pc('Z', 'KeyZ', 'cs'), { key: 0x5a, text: 0, mods: CTRL | SHIFT, scan: 0x5a });
  assert.deepEqual(pc('x', 'KeyX', 'a'), { key: 0x58, text: 0, mods: ALT, scan: 0x58 });
  assert.deepEqual(pc('d', 'KeyD', 'ca'), { key: 0x44, text: 0, mods: CTRL | ALT, scan: 0x44 });
  assert.deepEqual(pc('+', 'BracketRight', 'c'), { key: 0x2b, text: 0, mods: CTRL });
  assert.deepEqual(mac('ç', 'KeyC', 'ma'), { key: 0x43, text: 0, mods: CTRL | ALT, scan: 0x43 });
  assert.equal(mac('Dead', 'KeyE', 'ma').key, 0x45);
});

test('clipboard chords are left to the browser', () => {
  for (const [k, op] of [['c', 'copy'], ['x', 'cut'], ['v', 'paste']]) {
    assert.equal(pc(k, '', 'c').clip, op);
    assert.equal(mac(k, '', 'm').clip, op);
    assert.equal(mac(k, '', 'c').clip, undefined);      // Ctrl+V on a Mac is an Emacs binding
    assert.equal(pc(k, '', 'cs').clip, undefined);
    assert.equal(pc(k).clip, undefined);
  }
  assert.equal(pc('Insert', '', 's').clip, 'paste');
  assert.equal(pc('Insert', '', 'c').clip, 'copy');
  assert.equal(pc('Delete', '', 's').clip, 'cut');
  assert.equal(pc('Delete').clip, undefined);
});

test('typed and browser shortcuts', () => {
  assert.deepEqual(typed(cp('é'), 0), { key: 0xe9, text: 0xe9, mods: 0 });
  for (const e of [ev('r', '', 'c'), ev('S', '', 'c'), ev('F5')]) assert.ok(isBrowserShortcut(e, false));
  for (const e of [ev('r'), ev('c', '', 'c'), ev('F12'), ev('r', '', 'm')]) assert.ok(!isBrowserShortcut(e, false));
});
