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

  /** Printable character -> the key event Racket expects for it. Qt names letter keys by their capital. */
  const typed = (cp, mods) => ({ key: cp >= 0x61 && cp <= 0x7a ? cp - 32 : cp, text: cp, mods });

  /** cut/copy/paste chords, including the old Windows ones. The browser turns them into clipboard events, which must not be prevented. */
  function clipboardChord(e, isMac) {
    if (e.altKey || (isMac ? e.ctrlKey : e.metaKey)) return null;
    const main = isMac ? e.metaKey : e.ctrlKey;
    if (main && !e.shiftKey) {
      const op = { c: 'copy', x: 'cut', v: 'paste' }[e.key.toLowerCase()];
      if (op) return op;
      if (!isMac && e.key === 'Insert') return 'copy';
    }
    if (!isMac && !main && e.shiftKey) return { Insert: 'paste', Delete: 'cut' }[e.key] || null;
    return null;
  }

  /**
   * `input: true` means: the character was composed with AltGr, Option or a dead key. Only the browser knows what comes out, so the
   * caller must let the key through and take the text from the <textarea>.  `scan` (letter chords only) identifies the key for shim_key_keysym.
   * @param {{key:string, code:string, shiftKey:boolean, ctrlKey:boolean, altKey:boolean, metaKey:boolean, getModifierState:(m:string)=>boolean}} e
   * @param {boolean} isMac
   * @returns {{key:number, text:number, mods:number, input?:boolean, clip?:string, scan?:number}|null}  null: not for Racket (dead key, unknown key)
   */
  function translate(e, isMac) {
    let mods = modifiers(e, isMac);
    let k = e.key;
    const clip = clipboardChord(e, isMac);
    if (Object.hasOwn(SPECIAL, k)) {
      let code = SPECIAL[k];
      if (k === 'Enter' && e.code === 'NumpadEnter') code = 0x05;
      if (k === 'Tab' && e.shiftKey) code = 0x02;                       // Qt::Key_Backtab
      if (isMac && (k === 'Meta' || k === 'Control')) code = k === 'Meta' ? 0x21 : 0x22;
      return { key: 0x01000000 + code, text: 0, mods, ...(clip ? { clip } : {}) };
    }
    const f = /^F([1-9]|1\d|2[0-4])$/.exec(k);
    if (f) return { key: 0x01000030 + Number(f[1]) - 1, text: 0, mods };

    // Modifiers that only served to reach the character are not part of the chord. AltGr: browsers report AltGraph, some also
    // (or only) Ctrl+Alt; Ctrl+Alt+<letter/digit> stays a chord. Mac: Option composes characters unless Cmd or Ctrl is held too.
    const single = [...k].length === 1;
    const altGr = !isMac && (e.getModifierState('AltGraph') || (e.ctrlKey && e.altKey && single && !/^[a-z0-9]$/i.test(k)));
    const option = isMac && e.altKey && !e.metaKey && !e.ctrlKey;
    if (altGr) mods &= ~(CTRL | ALT);
    if (option) mods &= ~ALT;
    const chord = mods & (CTRL | ALT | META);
    // Cmd+Option+C arrives as 'ç' (or as a dead key): the chord is meant for the key, so fall back to its position.
    const pos = /^Key([A-Z])$/.exec(e.code);
    if (chord && isMac && e.altKey && pos && !/^[\x20-\x7e]$/.test(k)) k = pos[1];
    if ([...k].length !== 1) return null;                                // 'Dead', 'Process', 'Unidentified', media keys ...

    const ev = typed(/** @type {number} */ (k.codePointAt(0)), mods);
    if (!chord) return altGr || option ? { ...ev, input: true } : ev;
    return { ...ev, text: 0, ...(clip ? { clip } : {}), ...(ev.key >= 0x41 && ev.key <= 0x5a ? { scan: ev.key } : {}) };
  }

  /** Browser shortcuts that would leave, reload or cover the page. Used where no widget consumed the key. */
  const isBrowserShortcut = (e, isMac) => /^F(1|3|5|6|7)$/.test(e.key) || ((isMac ? e.metaKey : e.ctrlKey) && /^[dfghjklopqrsu]$/i.test(e.key));

  return { modifiers, translate, typed, isBrowserShortcut };
})();
if (typeof module !== 'undefined') module.exports = DomKeys;
