// KeyboardEvent -> what shim_key_cb_t carries: a Qt::Key code, the typed character and the modifier bits (contract of wx/qt/key-map.rkt).
// Pure functions without DOM access, so `node --test` can check them (docs/2026-12-30_prompt.md, phase 3).
// @ts-check
'use strict';

const DomKeys = (() => {
  const SHIFT = 1, CTRL = 2, ALT = 4, META = 8;
  const SPECIAL = {
    Escape: 0x00, Tab: 0x01, Backspace: 0x03, Enter: 0x04, Insert: 0x06, Delete: 0x07, Pause: 0x08, Home: 0x10, End: 0x11, ArrowLeft: 0x12, ArrowUp: 0x13,
    ArrowRight: 0x14, ArrowDown: 0x15, PageUp: 0x16, PageDown: 0x17, Shift: 0x20, Control: 0x21, Meta: 0x22, Alt: 0x23, CapsLock: 0x24, ContextMenu: 0x55,
  };

  /** Qt's convention, which wx/qt expects: on a Mac, Cmd is Control and the Ctrl key is Meta. */
  const modifiers = (e, isMac) =>
    (e.shiftKey ? SHIFT : 0) | ((isMac ? e.metaKey : e.ctrlKey) ? CTRL : 0) | (e.altKey ? ALT : 0) | ((isMac ? e.ctrlKey : e.metaKey) ? META : 0);

  /**
   * @param {{key:string, code:string, shiftKey:boolean, ctrlKey:boolean, altKey:boolean, metaKey:boolean, getModifierState:(m:string)=>boolean}} e
   * @param {boolean} isMac
   * @returns {{key:number, text:number, mods:number}|null}  null: not for Racket (dead key, composition, unknown key)
   */
  function translate(e, isMac) {
    let mods = modifiers(e, isMac);
    const k = e.key;
    if (Object.hasOwn(SPECIAL, k)) {
      let code = SPECIAL[k];
      if (k === 'Enter' && e.code === 'NumpadEnter') code = 0x05;
      if (k === 'Tab' && e.shiftKey) code = 0x02;                       // Qt::Key_Backtab
      if (isMac && (k === 'Meta' || k === 'Control')) code = k === 'Meta' ? 0x21 : 0x22;
      return { key: 0x01000000 + code, text: 0, mods };
    }
    const f = /^F([1-9]|1\d|2[0-4])$/.exec(k);
    if (f) return { key: 0x01000030 + Number(f[1]) - 1, text: 0, mods };
    if ([...k].length !== 1) return null;                                // 'Dead', 'Process', 'Unidentified', media keys ...

    // Modifiers that only served to reach the character are not part of the chord. AltGr: browsers report AltGraph, some also
    // (or only) Ctrl+Alt; Ctrl+Alt+<letter/digit> stays a chord. Mac: Option composes characters unless Cmd or Ctrl is held too.
    const altGr = !isMac && (e.getModifierState('AltGraph') || (e.ctrlKey && e.altKey && !/^[a-z0-9]$/i.test(k)));
    if (altGr) mods &= ~(CTRL | ALT);
    else if (isMac && e.altKey && !e.metaKey && !e.ctrlKey) mods &= ~ALT;

    const cp = /** @type {number} */ (k.codePointAt(0));
    const upper = /^[a-z]$/.test(k) ? cp - 32 : cp;                      // Qt names letter keys by their capital
    return { key: upper, text: mods & (CTRL | ALT | META) ? 0 : cp, mods };
  }
  return { modifiers, translate };
})();
if (typeof module !== 'undefined') module.exports = DomKeys;
