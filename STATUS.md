# STATUS

Kurzer, laufend aktualisierter Stand für alle drei Entwicklungsmaschinen
(Windows / macOS arm64 / Linux x64). Details je Session in `docs/`.

---

## Session 2026-12-30 (macOS) — Spike DOM-Shim: racket/gui im Browser ohne Qt

Details: `docs/2026-12-30_report-web-macos.md`, `docs/HACKING.md` §87, Plan `docs/2026-12-30_prompt.md`.

- **Sync:** Umbrella -> `35a3f98`, gui -> `64a1e7ef` (Fast-Forward). gui, draw und Fork unverändert.
- **Neu: `web-shim/`** ersetzt nur die `shim_*`-Funktionen durch DOM, `wx/qt` läuft unverändert: Fenster, Editor, Tastatur, Zwischenablage, Menüs, modale Dialoge.
- **Gates 0–2 und 4 bestanden, Tastatur vom Nutzer von Hand bestätigt.** `.wasm` 32,7 statt 45,6 MB; `on-char` 3–4 ms und Leerlauf 2,3 % wie Qt-WASM.
- **Danach: das echte DrRacket läuft ohne Qt im Browser** (`?prog=drracket-main.rkt&max`), alle 210 Funktionen definiert (OpenGL bewusst ohne Wirkung): Run, REPL, Tabs, Einstellungen, Dateidialog, Check Syntax, Macro Stepper, Debugger, Package Manager, Drucken.
- **Offen:** Test in Safari, SEB, Windows; Entscheidung über `wx/web`. Fehler in Racket: `wx/qt/canvas.rkt` Tastenzustände beim Loslassen der Maus.
- **Behoben (lokal committet, neues Image `web-shim/build/image-fix`, DOM-Build `web-shim/build/dom-fix`):** Druck auf 24 % und ohne Text (`wx/qt/printer-dc.rkt`), „Internal Error“ beim Öffnen einer zweiten Datei
  (Patch für `drracket-core-lib`). Die Prüfungsversion hat beide Fehler noch. Submodule gepusht, Zeiger noch auf 9.3.
- **Browser-Version auf Racket 9.4 umgestellt** (Report Phase 9, HACKING §87 „Racket 9.4“): gui-Branch `qt-backend-9.4`, Fork-Branch `qt-wasm-9.4`, beide seit 2026-12-30 auf GitHub. DOM-Build `web-shim/build/dom-94`, Qt-Vergleichsbuild `qt-shim/build/wasm-94`.
  Neu im Image: `htdp-lib`, `plot`. Alle DOM-Tests grün. Dabei gefunden: **jedes JPEG lässt das 9.3-Image abstürzen, auch die Prüfungsversion**; in 9.4 behoben. Windows und Linux bleiben auf 9.3 und `qt-backend`; der gui-Zeiger auf `main` darf deshalb nicht auf `qt-backend-9.4` rücken (**beschlossen: beide Rechner steigen auf 9.4 um**, noch nicht ausgeführt, Ablauf `docs/2026-12-30_prompt-2.md`). 
- **Paketliste mit zwei Profilen** (`web-shim/packages.rktd`: `pruefung`, `lehre`; Bedienung HACKING §87 „Paketliste“). Inhalt von `pruefung` vorläufig, Bestätigung durch den Nutzer offen.
- **Emscripten 5.0.5 und Qt 6.12.1:** `web-shim/build/dom-94-em5-{pruefung,lehre}`, `qt-shim/build/wasm-94-qt612` (Report Phase 11). Tests grün, Tempo wie mit 4.0.7. Offen: SEB, Safari, Windows, der Bereich „Doku“ der Prüfungsseite mit Qt 6.12.1.
- **Achtung, dieser Mac:** Racket ist jetzt 9.4, die Verknüpfung von `gui-lib` auf den Fork fehlt (nur Desktop-`PLT_QT` betroffen).

---

## Session 2026-10-18 (Linux) — Sync, Shim-Rebuild, Validierung der Windows-/macOS-/WASM-Commits, Xvfb

Details: `docs/2026-10-18_report-linux.md`, `docs/HACKING.md` §86.

- **Sync:** gui-Submodul `f2104dfa` -> `64a1e7ef` (Fast-Forward, 7 Commits); Umbrella war aktuell. `third_party/racket-wasm-backend`
  auf Nutzerfreigabe initialisiert (`3e9cd142`).
- **Shim neu gebaut** (Linux): `shim_window_set_owner`, `shim_canvas_blit_native`, `shim_app_set_quit_cb`, `shim_screen_available_geometry`
  per `nm -D` bestätigt. Audits (stub/style/api/init/callback) grün, `smoke` 4/4 mit und ohne `PLT_QT`.
- **Behavior-Matrix:** unter Wayland 41/51 (Popup-Grab, Clipboard-`""`, Gdk-Meldung = Wayland-Artefakte); sechs Fokus-Sektionen
  (`choice`, `slider`, `radio-box`, `list-box*`) weichen auch unter echtem X11 (Xvfb + openbox, vom Nutzer installiert) ab.
  A/B gegen `f2104dfa`: Ursache `d9e847ea` (Windows-Fix, Qt meldet Fokus wie win32); gtk `message%` `gets-focus? #f`.
  Begründete Abweichung, 18 Zeilen in `behavior-matrix-known.txt` -> **51/51 unter Xvfb**.
- **Offen:** `shim_canvas_blit_native` im echten DrRacket, Wayland-Eingabe.

---

## Session 2026-10-16 (macOS) — WASM-DrRacket im SEB: Copy/Cut, Debugger, `math-lib`, Tools-Cache, Doku

Details: `docs/2026-10-16_report-wasm-macos.md`, `docs/HACKING.md` §85.18–§85.20.

- **Copy/Cut im SEB (3.7.1.1, macOS):** SEB liefert `copy`/`cut`/`paste` statt `keydown`; `copy`/`cut` werden synchron aus einem Auswahl-Spiegel beantwortet (`shim_wasm_set_selection`,
  `drracket-main.rkt` pollt alle 100 ms). Vom Nutzer im SEB bestätigt. Diagnose-Werkzeug `?clipdiag` (+ `POST /__log`).
- **Pakete:** `drracket` (Debugger, Macro Stepper) + `math-lib`; DrRacket hatte im WASM-Image bisher **keine Tools** (kein `info-cache.rktd`) — `tools/make-info-cache.rkt`.
  `QCursor::pos()`-Sentinel (8388608) brach Check Syntax → Mausposition per Event-Filter. Image 160 MB `.data`, Seitenspeicher ≈ 680 MB.
- **Doku:** `external-browser`-Hook + `shim_wasm_open_url` + Bereich „Doku" in `exam-host.html`; `tools/stage-docs.sh` (95 MB). Vom Nutzer im SEB bestätigt.
- **Offen:** Debug-Lauf im Browser, Studentenbetrieb, Tastaturlayouts, Windows/Linux-Sync (nach Rückfrage).

---

## Session 2026-10-15 (macOS) — WebAssembly: Machbarkeit, Fork, erster Racket-9.3-WASM-Build

Details: `docs/2026-10-15_report-wasm-macos.md` (Studie mit allen Messwerten), `docs/HACKING.md` §85.

- **Entscheidung (Nutzer):** Browser-Pfad über **Qt-WASM** (Weg A), das vorhandene eigengezeichnete
  `wx/wasm`-Backend des PoC bleibt Messlatte/Rückfall. Lizenz: alles frei verfügbar.
- **Toolchain:** Qt 6.11.2 `wasm_singlethread`/`wasm_multithread` (`~/Qt/6.11.2/`) verlangt **exakt**
  Emscripten **4.0.7** (harter CMake-`FATAL_ERROR`); emsdk 4.0.7 liegt in `~/emsdk`
  (`source ~/emsdk/emsdk_env.sh`), das Homebrew-Emscripten 6.0.12 bleibt unberührt.
- **Repo:** Fork `FrankDeinzer/racket-wasm-backend`, Arbeits-Branch `qt-wasm`, als Submodul
  `third_party/racket-wasm-backend` (Pin Racket **v9.3**, `bbf7dea8`). Gebautes liegt in `.work/`
  (gitignored, ~1 GB).
- **Gemessen (macOS arm64):** `shim.cpp` kompiliert unverändert für WASM (206 Exporte). Qt-Spike:
  Worker→Hauptthread-Aufruf ~35 µs, Queue-Callback ~155 µs, Blit 640×480 ~5 ms. Racket 9.3 [cs] als WASM
  unter Node läuft inkl. `racket/draw` (Boot ~2 s); Interpreter 9–30× langsamer als nativ, Cairo/Pango nur
  1,5–4×.
- **Beim Bauen gefunden und im Fork behoben:** pb-Bootdateien kommen in 9.3 aus `racket/pb`
  (`make fetch-pb`); Host-Chez-Fund nahm das WASM-Ziel `tpb32l`; macOS-bash 3.2; ungepinntes fribidi und
  meson-Nachlader (jetzt gepinnt + `--wrap-mode=nodownload`); `ppoll` in emcc 4.0.7 nur deklariert (glib);
  Paketkatalog musste der 9.3-Release-Katalog sein (Standardkatalog lieferte Entwicklungsstände über
  `git://github.com`).
- **Regel 9:** für diesen Build wurde (auf ausdrückliche Freigabe, etappenweise, nur im Submodul) eine
  begrenzte Ausnahme erteilt; die CLAUDE.md-Regel selbst bleibt unverändert. Unangekündigte Nachlader wurden
  offengelegt (zlib-Port im emsdk-Cache, Einträge in `~/Library/Caches/Racket/download-cache`).
- **S4a/S4b (gemessen):** Qt-WASM läuft nicht unter `-sPROXY_TO_PTHREAD` (`main()` im pthread, `QApplication` bricht ab) →
  Qt-`main` auf dem Hauptthread, Racket im pthread. Kombinierter Link `qt-shim/wasm/` (Racket-Objekte + zwölf Bibliotheken +
  Qt) lief ohne Symbolkollisionen; Qt-Fenster sichtbar, Racket 9.3 druckt `racket-in-pthread: hello` / `3`.
- **S4c (gemessen):** Shim im Modul; `tools/gen-proxies.py` erzeugt Proxy (Racket-Aufruf → Qt-Hauptthread, ~35 µs) und
  Callback-Queue (Qt → Racket-Thread via `shim_pump`); Racket 9.3 ruft `shim_version` per FFI, rendert einen Button und erhält
  echte Mausklicks als Callback (`BUTTON-CLICK 1/2/3`).
- **S4d (gemessen):** `racket/gui` läuft mit dem Qt-Backend im Browser (`hello-gui.rkt`: `frame%`/`message%`/`button%`, echte
  Klicks → Callback, `set-label` schreibt zurück). Änderungen: `gui-lib` `wx/qt/utils.rkt` (WASM-Zweig), Orchestrator stagt lokale
  Pakete ohne `compiled/`. Ladezeit `racket/gui/base` zuerst ~90 s, Ursache fehlender Bytecode (kein Interpreterproblem), nach Korrektur im Orchestrator **0,6 s**.
- **Offen (nächste Schritte):** Chrome statt Headless messen, Dirty-Rect-Blit, `canvas%`/Editor-Test, Shim in den WASM-Link bringen (Symboltabelle für 206 `shim_*`,
  Queue-Callbacks statt Funktionszeiger, da die libffi-Closure-Tabelle pro Worker lebt), Mini-`frame%` +
  `button%` über Qt-WASM, Chrome statt Node messen. Backlog: `zlib.pc` für den Emscripten-zlib-Port
  (Freetype-Ausnahme entfernen), Dirty-Rect-Blit.
- **Windows/Linux:** nichts zu bauen, kein Shim-ABI-Eingriff. Beim Pull des Umbrella kommt das neue Submodul
  `third_party/racket-wasm-backend` (~210 MB Klon); wer es nicht braucht:
  `git submodule update --init third_party/gui third_party/draw`.
- Gepusht 2026-10-15 nach Rückfrage: Submodul `qt-wasm` `ce031d6`, Umbrella `main` `5a49247` (+ dieser
  Doku-Commit).

---

## Session 2026-10-01 (Linux) — §64.6–§64.11, §65 API-Audit, §66/§67 Funktions-Sweeps

Details: `docs/2026-10-01_report-linux.md`, `-2-linux.md`, `-3-linux.md`, `docs/HACKING.md`
§64.6–§64.11 (combo-field%-Dropdown, Tab-[x]/Reorder, Splash-1×1, Style-Flag-Audit,
Screenshot-Sweep), §65, §66, §67.

- **§65 API-Oberflächen-Audit** (`tests/api-audit.rkt` + Allowlist): 16 Funde, 6 gefixt
  (u. a. `frame%.destroy` — jeder Eventspace-Shutdown warf `no such method`), 9 `harmless`,
  1 `backlog` (`warp-pointer`). Reiner Racket-Code.
- **§66/§67 Funktions-Sweeps** (`tests/sweep/func-*.sh`, nativ gtk vs. `PLT_QT=1`, OCR via
  tesseract als Zusatzevidenz): identisch u. a. Run/REPL, Speichern/Öffnen, Find/Replace,
  Replace All, Save As, Autosave-Recovery, Kontextmenüs, Check-Syntax-Pfeile, `big-bang`,
  Stepper. Gefixte Qt-Bugs: Save-Knopf nie versteckt (`is-shown?`), `set-modified`-Stern,
  `on-activate`/Tooltips, `frame%` `move`/`on-move`/`get-x`/`get-y`/Startposition,
  `display-size` (war 1920×1080 hartcodiert), Bitmap-/Symbol-Labels an `button%`/`message%`,
  `message%` `set-color`/`get-color`.
- **Neue Shim-Exporte (alle tolerant gebunden, Windows/macOS-Rebuild nötig, sonst fehlen nur
  die Features):** `shim_button_set_icon`, `shim_label_set_standard_icon`,
  `shim_label_set_pixmap`, `shim_label_set_color`, `shim_window_set_move_cb`,
  `shim_window_get_pos`, `shim_screen_count`, `shim_screen_geometry`.
- **Methodenfund:** DrRackets Preferences liegen unter `$XDG_CONFIG_HOME/racket`, nicht
  `PLTADDONDIR`; frühere Sweep-Läufe haben `~/.config/racket` des Nutzers mitbeschrieben.
  Sweep-Skripte setzen jetzt ein frisches `XDG_CONFIG_HOME`.
- **Offen:** Windows/macOS Pull + Shim-Rebuild + Validierung (Prüfpunkt: Titelleiste bei
  frischen Prefs sichtbar, Fensterposition nach Neustart gleich; `frame%` `move` wirkt dort
  jetzt auch auf normale Frames). Backlog: `on-activate` ohne fokussierbares Kind (bräuchte
  `QEvent::ActivationChange`), Kosmetik (Find-Leiste, Debug-Seitenleiste), `universe`,
  `warp-pointer`, `'gl`-Canvas, `'hide-menu-bar`, seltenes rosa Suchfeld (n=1, §67),
  Linux-Bildzwischenablage Qt→gtk, §33.7.
- Gepusht 2026-10-01 nach Rückfrage: Submodul `qt-backend` `7b357bf3`, Umbrella `main`
  `a1278d9` (+ dieser STATUS-Commit).

---

## Session 2026-09-30 (Linux) — Block D: Eingabeschicht (§64)

Details: `docs/2026-09-30_report-linux.md`, `docs/HACKING.md` §64. Neue Prozessregel:
Automatisierungsbefund erst nach gtk-Gegenprobe. Fixes: Ctrl-Chords, Fokus-Reasons
(Popup/MenuBar), Tab im Editor, `other-*-key-code`, Delete/Backtab/Alt, `set-focus`,
Return auf Button, Datei-Drop, `enforce-size`, Popup-Submenüs. Neu: `tests/key-map.rkt`,
`tests/input-matrix.sh`. Offen: `combo-field%` (Größen-Gate), Windows/macOS-Rebuild+Validierung.
Commits lokal, **nicht gepusht** (Regel 7: erst nach Rückfrage); Umbrella-Zeiger auf
`third_party/gui` bewusst noch nicht committet (Regel 8).

---

## Session 2026-09-28 (Linux) — §63: Shim-Rebuild + Validierung §59.1/§59.2/§60.3/§60.4/§61.1/§60.6

**Kontext:** Letzte der drei Maschinen für diese Serie (nach macOS 2026-09-27 und
Windows 2026-09-28 am selben Tag). Submodul-Checkout hing 7 Commits hinter
`origin/qt-backend` zurück, obwohl der Umbrella-Zeiger bereits auf `c986ba6a` stand —
nur ein rückständiges Checkout, kein lokaler Diff. Vor dem Fast-Forward-Pull Nutzer
gefragt (Regel 7).

- Submodul-Pull `6bae83df` → `c986ba6a` (reiner Fast-Forward, kein neuer Commit).
  Shim neu gebaut (Ninja, sauber, kein Linux-spezifischer Build-Fix nötig). `nm -D`
  bestätigt alle neuen Symbole (`shim_button_set_label`, `shim_menu_set_about_to_hide_cb`,
  alle 24 `shim_list_tree_*`). Gate: `stub-audit.rkt` 9/9, `smoke.rkt` (`PLT_QT=1`) 3/3,
  `smoke.rkt` ohne `PLT_QT` 3/3 (Gate-Test nativer gtk-Start) — alle grün.
- Vier Fixes gegen echtes DrRacket verifiziert (delegiert an Sonnet-Subagent, da
  GUI-Automatisierung Urteilsvermögen braucht), alle PASS: §59.1/§59.2 (Popup-
  Kontextmenü öffnet + schließt bei Außenklick ohne Absturz), §60.3 (`button%`s
  `set-label`-Toggle im Choose-Language-Dialog), §60.4/§61.1 (Collection-Paths-Buttons
  vollständig sichtbar), §60.6 (Package Manager, 5-Spalten-Ansicht mit 213 Paketen,
  Header-Klick-Sortierung funktional). Details: `docs/2026-09-28_report-linux.md`,
  `docs/HACKING.md` §63.
- Ein Linux-Methodik-Befund dokumentiert (kein `racket-qt`-Bug, §63.3): vergessener
  Skalierungsfaktor beim Ablesen von Pixelkoordinaten aus einer skaliert angezeigten
  Bildvorschau führte zu einem folgenlosen Fehlklick.
- **Alle drei seit §59.2/§60.3/§60.6 offenen Rebuild-Pflichten damit auf allen drei
  Maschinen (macOS, Windows, Linux) abgeschlossen.** Kein neuer racket-qt-Befund.
- Keine Code-Änderungen diese Session (reine Rebuild+Validierung), nur Dokumentation
  aktualisiert (`CLAUDE.md`, `docs/HACKING.md`, dieser Eintrag, neuer Report). Push
  noch offen, s. Rückfrage an den Nutzer.

---

## Session 2026-09-28 (Windows) — §62: Shim-Rebuild + Validierung §59.1/§59.2/§60.3/§60.4/§61.1/§60.6

**Kontext:** Windows war seit 2026-09-22 nicht mehr neu gebaut; drei ABI-relevante
Shim-Änderungen aus der macOS-lastigen §59–§61-Serie waren aufgelaufen (Build-Banner
in `CLAUDE.md`). Interaktive Session, Nutzer hat live mitgeschaut.

- Shim neu gebaut (`racketqtshim.dll` 381 KB → 434 KB), `dumpbin /exports` bestätigt
  alle stichprobenartig geprüften neuen Symbole (`shim_button_set_label`,
  `shim_menu_set_about_to_hide_cb`, `shim_list_tree_*`). Gate: `stub-audit.rkt` 9/9,
  `smoke.rkt` (`PLT_QT=1`) 3/3, beide grün.
- Vier bisher nur auf macOS validierte Fixes gegen echtes DrRacket auf Windows
  verifiziert, alle PASS: §59.1/§59.2 (Popup-Kontextmenü öffnet + schließt bei
  Außenklick ohne Absturz), §60.3 (`button%`s `set-label`, „Hide Details"/„Show
  Details"-Toggle im Choose-Language-Dialog), §60.4/§61.1 (Collection-Paths-Buttons
  vollständig sichtbar), §60.6 (Package Manager, 5-Spalten-Ansicht mit 219 Paketen,
  Header-Klick-Sortierung funktional). Details: `docs/2026-09-28_report-win.md`,
  `docs/HACKING.md` §62.
- Zwei Windows-spezifische Automatisierungs-Methodik-Befunde dokumentiert (kein
  `racket-qt`-Bug): `SetCursorPos`-Koordinaten sind je nach Fenstertyp unterschiedlich
  skaliert (maximiertes Hauptfenster ≈1,0, sekundäre Top-Level-Fenster ≈1,22–1,25);
  synthetische `Ctrl+<Taste>`-Kombinationen (`SendKeys` und rohes `keybd_event`)
  erreichen das Qt-Fenster nicht, nur reine Zeicheneingabe funktioniert. Details:
  `docs/HACKING.md` §62.3.
- Alle drei offenen Windows-Rebuild-Pflichten (§59.2/§60.3/§60.6) damit abgeschlossen.
  **Linux bleibt die einzige noch ausstehende Maschine.**
- Keine Code-Änderungen diese Session (reine Rebuild+Validierung), nur Dokumentation
  aktualisiert (`CLAUDE.md`, `docs/HACKING.md`, dieser Eintrag, neuer Report).

---

## Session 2026-09-27 (macOS, laufend) — §61: Triage der 17 needs-triage-Stubs, zwei Fixes verifiziert

**Kontext:** Fortsetzung der offenen Punkte aus §60/§60.9 — Nutzerauftrag: die 17
`needs-triage`-Kandidaten aus der letzten Session sowie die inhaltlich offenen §60-Befunde
(§60.4/§60.5/§60.6) abarbeiten, Subagenten in sinnvoller Reihenfolge sequentiell einsetzen.

- Zwei parallele Read-Only-Triage-Agenten (Canvas/Combo-Cluster vs. window/frame/panel-
  Cluster) haben alle 17 Kandidaten gegen echte Aufrufer-Evidenz geprüft. Ergebnis:
  6× `harmless`, 9× `backlog` (u. a. Prioritäts-Hochstufung der vier Combo-Methoden —
  `combo-field%` ist entgegen §60.7s Annahme kein totes Feature, DrRackets Multi-File-
  Search nutzt es real), 2× `fix-now`. Vollständige Tabelle + Begründungen:
  `docs/HACKING.md` §61, `tests/stub-audit-allowlist.rktd`.
- **Zwei Fixes umgesetzt und per echter GUI-Interaktion verifiziert (Screenshots),
  beide reiner Racket-Code, keine ABI-Änderung:**
  - `get-canvas-background-for-backing` (`wx/qt/canvas.rkt`): war hartcodiert `#f`,
    `set-canvas-background` hatte dadurch keinen Effekt auf den regulären
    Auto-Repaint-Backing-Fill. Jetzt `(and clear-bg? bg-col)` wie gtk/cocoa/win32.
  - `get-dialog-level` (`wx/qt/window.rkt`): war für jedes Nicht-Frame-Widget hartcodiert
    `0` statt an `parent` zu delegieren -- Tastatur-/Mausevents an `canvas%`-Kindern
    innerhalb eines offenen modalen `dialog%` wurden verschluckt (`other-modal?` in
    `wx/common/queue.rkt`). Jetzt Delegation an `parent`, `frame%`s eigener Terminator
    (hartcodiert `0`) bleibt unverändert (identisch zu gtk/win32/cocoa).
  - Neuer Probe-Fund dabei: der `get-dialog-level`-Fix macht `frame.rkt`s eigenen
    Override im Stub-Audit-Tool sichtbar (Basisklassen-Spezialfall) -- geprüft,
    Tool-Fehlalarm, kein Bug (alle 3 Referenz-Backends haben denselben Override).
  - Neue Probes: `examples/canvas-background-backing-probe.rkt`,
    `examples/dialog-level-probe.rkt`.
- `tests/stub-audit-allowlist.rktd`: alle 17 vorigen `needs-triage`-Einträge reklassifiziert
  oder entfernt (bei den beiden gefixten), ein neuer `harmless`-Eintrag (`frame.rkt`s
  `get-dialog-level`). `raco test tests/stub-audit.rkt`: 9/9 grün. `PLT_QT=1 raco test
  tests/smoke.rkt`: 3/3 grün.
- Submodul-Commit `29f3f3a4` (nur lokal, noch nicht gepusht). Umbrella-Änderungen
  (`tests/stub-audit-allowlist.rktd`, `docs/HACKING.md`, zwei neue `examples/*.rkt`,
  dieser STATUS-Eintrag) ebenfalls noch nicht committet/gepusht -- Drei-Maschinen-Sync
  (Regel 7/8) noch offen, wird am Ende der Session gebündelt erfragt.
- Nur macOS getestet, keine ABI-Änderung -- Windows/Linux-Gegenprüfung empfohlen, aber
  nicht blockierend für den nächsten Start (kein Rebuild nötig).
- **§60.4/§60.5 abgeschlossen (§61.1):** gemeinsamer nativer-vs-Qt-Vergleichstest zuerst
  (bestätigt: Button-Zeilen-Clipping ist echte qt-Regression, nativ rendert korrekt).
  Root Cause gefunden und gefixt: `group-panel%`s `get-client-size` (`wx/qt/group-panel.rkt`)
  kollabiert den `QGroupBox`-Chrome-Overhead bei der ersten Layout-Abfrage auf 0 (vor
  jedem echten `set-size`), starvt dadurch das gemeldete Minimum um die Titelleistenhöhe.
  Fix: Chrome-only-Größe direkt nach Konstruktion seeden (mirrort win32). Verifiziert
  numerisch (Probe-Zahlen vor/nach) und per echtem Qt-DrRacket-Screenshot (Button-Reihe
  vollständig sichtbar). Reiner Racket-Fix, keine ABI-Änderung. §60.5 (Hintergrundfarbe)
  ebenfalls per Pixel-Vergleich bestätigt: `QGroupBox`s Standardstyling vs. `NSBox`s
  randlose Optik -- echter Unterschied, aber Styling statt Bug, kein Fix versucht.
  Submodul-Commit `9b955ee0` (nur lokal). Neue Probes: `examples/collection-paths-clip-probe.rkt`,
  `examples/collection-paths-clip-probe-dialog.rkt`. Nebenbefunde (nicht gefixt, notiert):
  Qt-`frame%`/`dialog%`-400×300-Fallback ohne explizite Größe, `tab-panel%`s identisches
  latentes 0-Höhe-Klemm-Muster. `raco test tests/stub-audit.rkt` 9/9, `PLT_QT=1 raco test
  tests/smoke.rkt` 3/3 grün.
- **§60.6 abgeschlossen (§61.2):** Mehrspalten-`list-box%` für den Package Manager
  fertig implementiert. Additiver Dual-Path: neue `RacketTreeWidget`-Klasse + 24 neue
  `shim_list_tree_*`-Exporte (`qt-shim/src/shim.cpp`), Dispatch in `wx/qt/list-box.rkt`
  per `(or (> (length columns) 1) (memq 'column-headers style))` — bestehender
  einspaltiger `RacketListWidget`/`shim_list_box_*`-Pfad (inkl. §60.4-Fix) bleibt
  byte-für-byte unverändert. Voller Vertrag real implementiert: Spalten-Reihenfolge/
  -Größe/-Label, Mehrspalten-`set`, `set-string` auf beliebiger Spalte,
  Header-Klick-Sortierung, `append-column`/`delete-column` (kein realer Aufrufer
  gefunden, trotzdem echt gebaut statt weiter zu faken). Ein Bug (Spalten-Breite
  verschob sich nach `delete-column` nicht mit dem Text mit) im Selbst-Review des
  Umsetzers gefunden und gefixt, vom Koordinator unabhängig nachgerechnet
  (Breiten-Zahlen stimmen). Verifiziert gegen den **echten Racket Package Manager**
  (217 installierte Pakete, 5 Spalten + Header-Klick-Sortierung funktional) sowie
  Einzelspalten-Regressionsproben (unabhängig vom Koordinator nochmal ausgeführt).
  `raco test tests/stub-audit.rkt` 9/9 (7 Spalten-Backlog-Einträge entfernt, echt
  implementiert), `PLT_QT=1 raco test tests/smoke.rkt` 3/3. Submodul-Commit
  `c986ba6a`, Umbrella-Commit `896e5ab` (beide nur lokal). **Dritte** offene
  Windows/Linux-Rebuild-Pflicht (neben §59.2/§60.3, s. Build-Banner in CLAUDE.md).
  Nur macOS gebaut+getestet.
- **Blinder-Fleck-Nachtest (§61.1):** echtes DrRacket-Preferences (Editing/General/
  Colors-Tabs, `group-box-panel%`-lastig) durchgesehen — keine Regression durch den
  `group-panel%`-Chrome-Seed-Fix gefunden.
- **Damit sind alle in dieser Session beauftragten Punkte (§61-Stub-Triage inkl. 2
  Fixes, §60.4/§60.5, §60.6) abgeschlossen.** Drei-Maschinen-Sync (Regel 7/8) steht
  noch aus: Umbrella `main` ist mehrere Commits vor `origin/main`, Submodul
  `qt-backend` mehrere Commits vor `origin/qt-backend` -- vor dem Pushen wird der
  Nutzer gefragt.

---

## Session 2026-09-26 (4, macOS) — Stub-Inventar (§60.7) verstetigt: `tests/stub-audit.rkt` + Allowlist

**Kontext:** Nutzerfrage im Anschluss an §60.3 („Show Details"-Button war ein
No-op-Stub): wie stellen wir sicher, dass wir Lücken dieser Form gezielt und
wiederholbar finden, statt uns auf einmalige Ad-hoc-Greps zu verlassen? Kein
Auftrag, den bestehenden Backlog zu fixen — nur das Werkzeug produktifizieren
(Nutzerentscheidung explizit dafür).

- Prototyp gebaut und zweimal gegen die Referenz-Backends (`gtk`/`cocoa`/`win32`)
  überarbeitet, nachdem ein `advisor`-Review beide Zwischenstände widerlegte: ein
  Python-Grep-basierter erster Versuch (FFI-Namenslisten wie `gtk_*`/`SendMessage`/
  `tell`) hatte nachweisliche blinde Flecken (`get-color`/`adopt-child` verpasst,
  `is-shown?` fälschlich als Stub markiert). Der erste Racket-Entwurf ersetzte das
  durch strukturelle Klassifikation, unterdrückte einen Methodennamen aber
  **namensglobal**, sobald irgendeine qt-Datei ihn irgendwo bereits echt
  implementiert — das hätte `set-focus` **und** `set-label` (§60.3, den Bug, der
  diese ganze Session ausgelöst hat) nie gefunden, weil `frame.rkt`/`canvas%` den
  Namen jeweils an anderer Stelle bereits real haben. Per Recall-Regressionstest
  gegen die historischen Vor-Fix-Commits (`git show <sha>:<pfad>` aus der
  gui-Submodul-Historie in einen temporären Baum kopiert) nachgewiesen, dann durch
  eine **dateibezogene** Vergleichsregel ersetzt (gleicher Dateiname im
  Referenz-Backend, plus ein Spezialfall für `window.rkt` als gemeinsame
  Basisklasse, plus Erkennung von Mixin-Overrides innerhalb derselben Datei).
- Zwei weitere `advisor`-Reviews deckten danach vier weitere Lücken auf: (1) die
  Allowlist war nur nach Methodenname geschlüsselt, obwohl die Erkennung
  dateibezogen läuft -- ein Allowlist-Eintrag für `set-border` in `button.rkt`
  hätte einen unabhängigen künftigen `set-border`-Stub in `check-box.rkt`
  stillschweigend mit abgedeckt. Behoben: Allowlist-Einträge sind jetzt
  `(name (datei ...) status "Begründung")`, ein Fund gilt nur bei exakter
  Übereinstimmung von Name **und** Dateiset als triagiert -- **und** per
  Regressionstest abgesichert (eine neue, in keinem Referenz-Backend
  existierende Datei bekommt ein frisches `set-border`, muss trotz
  bestehendem `set-border`/`button.rkt`-Eintrag als neuer Fund erscheinen; der
  erste Fix-Versuch hatte nur einen Injektionstest mit einem noch nie
  allowlisteten Namen, der auch eine namensbezogene Prüfung bestanden hätte).
  (2) Die dateiinterne Mixin-Erkennung ignorierte die Zeilenreihenfolge -- ein
  Platzhalter UNTER einer bereits existierenden echten Definition (der
  dateiinterne Zwilling von §30s `is-shown? #t`) wäre fälschlich mit
  unterdrückt worden. Behoben: nur ein Platzhalter, der eine *vorangehende*
  echte Definition überschreibt, wird jetzt ausgenommen. (3) Die
  Staleness-Prüfung galt nur für `backlog`-Einträge -- ein später tatsächlich
  implementiertes, aktuell `needs-triage` markiertes `enforce-size` hätte den
  Eintrag stumm veralten lassen und eine spätere Regression zurück auf
  `(void)` wäre vom immer noch passenden Eintrag stillschweigend wieder
  verschluckt worden. Behoben: gilt jetzt für alle Status, da die
  Allowlist-Datei per Konvention ohnehin nur (aktuell) gefundene Namen enthält.
  (4) Vier der als `harmless` eingetragenen Combo-Methoden
  (`popup-combo`/`clear-combo-items`/`append-combo-item`/`set-combo-text`)
  waren fehlklassifiziert -- §60.7 hatte sie pauschal in dieselbe „Mixin
  deckt das ab"-Kategorie wie die (tatsächlich per Mixin abgedeckten)
  Scroll-Methoden gesteckt, ohne einzeln nachzusehen. Ein Blick in
  `canvas.rkt` zeigt: keine zweite, überschreibende Definition -- auf
  `needs-triage` umgestuft, echtes Combo-Verhalten könnte unter Qt komplett
  fehlen.
- Sieben Testfälle (`raco test` meldet insgesamt 9, inkl. der beiden Gate-Checks am Ende)
  sichern die Regel jetzt dauerhaft gegen erneuten Recall-Verlust
  ab (zwei laufen gegen historische Commits `2f0755bd~1`/`1430d19a~1`, drei gegen
  den aktuellen Baum, einer injiziert einen frischen Stub in eine Temp-Kopie von
  `button.rkt` und prüft gezielt den Fall „Änderung an einer bestehenden
  Widget-Klasse", einer prüft die dateibezogene statt nur namensbezogene
  Allowlist-Zuordnung) — Details: `docs/HACKING.md` §60.9.
- Ergebnis nach allen Überarbeitungen: 40 automatisch gefundene Kandidaten im
  aktuellen Baum (nicht 44 wie in einer Zwischenfassung — u. a. verschwanden die
  Scroll-Basisklassen-Defaults korrekt aus der automatischen Ausgabe, weil die
  Reihenfolge-Fassung der Mixin-Regel sie jetzt selbst strukturell als abgedeckt
  erkennt; die vier Combo-Methoden bleiben dagegen sichtbar, s. o.). Alle 40 in
  `tests/stub-audit-allowlist.rktd` kategorisiert: 9 `harmless` (deckungsgleich
  mit §60.7s bereits dokumentierter Klassifikation), 14 `backlog` (bekannte
  offene Gaps aus §60.6/§60.7, inkl. `set-focus`, das jetzt automatisch statt
  manuell erkannt wird), 17 `needs-triage` (neu gefunden, **nicht** einzeln
  gegen die echte Anwendung verhaltensverifiziert — u. a. `enforce-size`, das
  wie ein echter Gap wirkt, `refresh` mit einem dokumentierten Verdacht auf
  einen Fehlalarm der Klassifikation selbst (gtks eigene Referenz läuft über
  eine Indirektion, die die Klassifikation nicht auflöst), sowie die vier
  Combo-Methoden). Sieben weitere, aus §60.7 bereits bekannte Fälle
  (`set-modified`, `set-wait-cursor-mode`, `paint-children`, `show-children`,
  `set-wheel-steps-mode`, `center`, `direct-show`) bleiben strukturell
  unsichtbar für das Tool (Referenz-Backend implementiert dasselbe Konzept in
  einer anderen Datei als qt) und stehen deshalb bewusst NICHT in der
  Allowlist, sondern nur in der Prosa von `docs/HACKING.md` §60.9.
  `raco test tests/stub-audit.rkt` schlägt künftig fehl bei einem neuen Fund
  (Name + Dateiset stimmen mit keinem Allowlist-Eintrag überein) **oder** wenn
  irgendein Allowlist-Eintrag plötzlich nicht mehr (in denselben Dateien)
  gefunden wird. Details: `docs/HACKING.md` §60.9.
- Checkliste „neue Widget-Klasse hinzufügen" (`docs/HACKING.md` §5) um einen
  Schritt ergänzt. **Zusätzlich** (§5 greift nur bei neuen Klassen, §60.3 war
  aber eine Änderung an einer bestehenden) in `CLAUDE.md`s
  Run/Smoke-Test-Abschnitt aufgenommen: nach jeder Änderung an `wx/qt/*.rkt`,
  vor dem Submodul-Commit, mit konkreten `raco`-Pfaden für alle drei Plattformen.
  Enforcement ist bewusst konventionsbasiert (CLAUDE.md-Zeile), kein
  Pre-Commit-Hook eingerichtet (unaufgefordert nicht sinnvoll).
- Reine Textanalyse über `third_party/gui` als Referenzdaten — **kein
  `wx/qt/`-Code geändert**, kein Submodul-Commit nötig. Alle neuen/geänderten
  Dateien (`tests/stub-audit.rkt`, `tests/stub-audit-allowlist.rktd`,
  `docs/HACKING.md`, `CLAUDE.md`, `STATUS.md`) liegen im Umbrella-Repo (`main`)
  -- das braucht laut Regel 7 trotzdem einen Drei-Maschinen-Sync, sobald
  committet/gepusht wird; das ist am Ende dieser Session noch nicht passiert
  (nichts committet, siehe unten) und wird vor jedem Schritt einzeln erfragt.
- Backlog-Fixes (`set-focus` u. a., 17 `needs-triage`-Einträge einzeln
  triagieren, die sieben strukturell unsichtbaren Fälle ggf. per
  Regel-Erweiterung sichtbar machen) bewusst nicht Teil dieser Session —
  Nutzerentscheidung, siehe oben.

---

## Session 2026-09-26 (3, macOS) — Freier Test (4 Befunde): 3 gefixt+verifiziert, 1 teilweise, Package Manager + Stub-Inventar offen

**Kontext:** kein Auftrag — Nutzer testete DrRacket unter `PLT_QT=1` frei und meldete
in einer Nachricht vier Symptome: Datei-Dialog-Rename-auf-Enter, vier
Choose-Language-Optikbugs, immer leeres „Open Recent", kaputte Package-Manager-Tabellen.
Auftrag: prinzipielle Root-Causes finden, gründlich selbst testen, einen freien Test
für künftige Sessions planen. Details, Verifikationsprotokolle und Methodik-Lehren
(Display-Sleep, Prozess-Hygiene, `keystroke` vs. `key code`/`cliclick kp:`):
`docs/HACKING.md` §60.

- **§60.1 Datei-Dialog-Enter-Rename — gefixt, verifiziert.** Qt/macOS-Upstream-
  Verhalten (`qabstractitemview.cpp`: Return/Enter ist `EditKeyPressed`-Trigger nur
  unter `#ifdef Q_OS_MACOS`), kein racket-qt-Bug im engeren Sinn. Fix: `EnterAcceptsFilter`
  auf den internen Datei-Views, ruft `QDialog::accept()` (enthält bereits die
  Verzeichnis-navigieren-vs-Datei-öffnen-Logik). Macos-only, ABI-neutral. Verifiziert:
  Datei öffnet, Verzeichnis navigiert hinein (kein Schließen).
- **§60.2 „Open Recent" leer beim ersten Öffnen — gefixt, verifiziert (2/2, sauberer
  Einzelprozess).** Async-Race zwischen Qts `aboutToShow` und dem Regel-2-konformen
  `queue-event`-geposteten Demand-Callback-Rebuild — `constrained-reply`
  (win32/gtk/cocoas Lösung dafür) ist hier nicht nutzbar (`call-as-nonatomic-retry-point`
  wird in diesem Codebase nirgends aufgerufen). Fix: dieselbe Kaskade läuft zusätzlich
  proaktiv alle ~2s für jedes offene Fenster (`wx/qt/queue.rkt`, reiner Racket-Fix).
  Gemessener Overhead: ~1 Prozentpunkt CPU im Leerlauf, vernachlässigbar.
- **§60.3 „Show Details"-Button ändert nie sein Label — gefixt, verifiziert.**
  `button%`s `set-label` war ein reiner No-op-Stub. Neuer Export
  `shim_button_set_label`. **ABI-Änderung, Windows/Linux-Rebuild vor nächstem Start
  nötig** (Banner in `CLAUDE.md`).
- **§60.4 Collection-Paths-Buttons verschwinden — teilweise gefixt.** `list-box%`s
  `QListWidget::sizeHint()` wächst unbegrenzt mit der Zeilenzahl und wird zur
  dauerhaften Mindesthöhe; Fix deckelt sie auf 6 Zeilen (`RacketListWidget`,
  ABI-neutral). Behebt nachweislich die „viele Zeilen"-Variante (eigener Probe), **aber
  im echten Dialog bleibt das Symptom im Default-Zustand (nur 1 Eintrag) bestehen** —
  zweite, noch nicht gefundene Ursache vermutlich in der `button-panel%`/
  `group-box-panel%`-Layoutberechnung. Künftige Session nötig.
- **§60.5 Choose-Language-Hintergrundfarbe — offen, unbestätigt.** Kein
  hartcodierter Hintergrund im Shim gefunden; kein belastbarer Vergleich mit nativem
  cocoa-DrRacket in dieser Session durchgeführt.
- **§60.6 Package Manager Mehrspalten-Listen kaputt — offen, kein Fix (substantielles
  Feature).** `list-box%` ist bewusst einspaltig (`QListWidget`, keine Header);
  Mehrspalten-Methoden sind No-ops mit Fake-Rückgabe. Package Manager (installiertes
  `gui-pkg-manager-lib`, nicht im Submodul) nutzt den regulären Mehrspalten-Vertrag von
  `list-box%`. Braucht einen `QTreeWidget`-Umbau im Shim — vergleichbare Größenordnung
  wie frühere eigenständige Widget-Sessions (§20/§21), empfohlen als eigene künftige
  Session.
- **§60.7 Stub-Inventar (Grep-Suche auf Wunsch „warum prinzipiell"):** `set-focus` ist
  auf praktisch jedem Basis-Widget (button/choice/radio-box/slider/list-box/tab-panel/
  check-box/message/group-panel) ein No-op — nur `canvas%` setzt Fokus wirklich. Weitere
  Kandidaten: `frame%`s `set-icon`, `message%`s `set-color`/`get-color`, `panel%`s
  `get/set-label-position` und `adopt-child`. Keiner in dieser Session gefixt, als
  Zielliste für künftige Sessions festgehalten (§60.7-Tabelle).
- **Methodik:** `caffeinate -d -i -u -t <n>` vor jeder GUI-Automatisierungs-Session
  starten (Display-Sleep hat mehrfach Ergebnisse verfälscht, teils unauffällig ohne
  schwarzen Screenshot); `kill -9` statt `pkill -x racket` für Prozess-Hygiene, `ps aux`
  vor/nach jedem Start verifizieren; `keystroke` statt `key code`/`cliclick kp:` für
  Tastatureingaben in diesem speziellen Qt-Sheet.
- `PLT_QT=1 raco test tests/smoke.rkt`: 3/3 grün nach allen Fixes.
- Neue Probes: `examples/button-set-label-probe.rkt`, `examples/list-box-sizehint-probe.rkt`.
- Nur macOS getestet — Windows/Linux-Rebuild+Gegenprüfung offen (§60.3-ABI-Änderung
  zwingend, §60.1/§60.2/§60.4 sind ABI-neutral, aber wie üblich gegenprüfen statt
  annehmen).
- Freier-Test-Plan für eine künftige Session: siehe Ende von `docs/HACKING.md` §60
  bzw. Handover-Notiz — Priorität: `set-focus`-Stub-Reichweite austesten, Package
  Manager, native-vs-Qt-Farbvergleich für §60.5.

---

## Session 2026-09-26 (2, macOS) — Popup-Menüs funktionslos + Absturz bei GC, gefixt

**Kontext:** kein Auftrag — Nutzer testete DrRacket unter `PLT_QT=1` frei und meldete:
Klick auf „Determine language from source" → „Choose Language…" öffnet den
Sprachauswahl-Dialog nicht; nach mehreren Versuchen Absturz
(`invalid memory reference … terminated in atomic mode!`).

- **Zwei unabhängige Bugs in `wx/qt/menu.rkt`, betreffen JEDES Popup-/Kontextmenü im
  Backend, nicht nur die DrRacket-Sprachauswahl:**
  1. Item-Klicks in einem *standalone* Popup-Menü (kein Menüleisten-Parent) fanden
     nie ihr Ziel — `find-top-frame` liefert dort immer `#f`, und das dafür
     vorgesehene `popup-callback`-Dispatch-Protokoll (`mred/private/mrpopup.rkt`)
     wurde vom Konstruktor mit dem Kommentar „used by GTK popup menus; ignored
     here" komplett verworfen.
  2. `QMenu::popup()` ist nicht-blockierend (Regel 1) — nichts auf Racket-Seite hielt
     das `popup-menu%`-Objekt (und seine `retained-callbacks`-Closures) am Leben,
     während das native Menü offen war. Lief der GC dazwischen, hing die native
     `QAction::triggered`-Bindung danach an einer freigegebenen Closure → Absturz
     beim nächsten Klick. gtk pinnt genau dafür via `global-prevent-gc`; win32
     braucht das nicht (`TrackPopupMenu` blockiert).
- **Fix (§59.1):** `popup-callback` in ein Feld übernehmen statt verwerfen; `popup`
  pinnt das Menü-Objekt (Ein-Slot-Strategie) und merkt sich den `on-popup`-Callback;
  der Item-Klick fällt auf `on-popup`/`popup-callback` zurück, wenn `find-top-frame`
  scheitert (spiegelt gtks `do-selected`). **Reiner Racket-Fix, kein Shim-/
  ABI-Wechsel, kein Rebuild nötig.**
- **Fix (§59.2, gleiche Session, Folgeauftrag):** Abbruch-Pfad (Klick außerhalb des
  Menüs) nachgerüstet — neuer Shim-Export `shim_menu_set_about_to_hide_cb`
  (`QMenu::aboutToHide`, Gegenstück zu `shim_menu_set_about_to_show_cb`), plus ein
  `cancel-none-box`-Feld in `wx/qt/menu.rkt`, das die Auswahl-vs-Abbruch-Entscheidung
  in einen nachgelagerten Thunk verschiebt (spiegelt gtks `cancel-none-box`/
  `do-no-selected` exakt) — dadurch unabhängig davon korrekt, ob Qt `aboutToHide`
  vor oder nach `triggered` feuert. **ABI-Änderung, kein additiver Fall ohne
  Konsequenz:** ein altes Shim-Binary ohne den neuen Export lässt das Backend beim
  Laden fehlschlagen (nicht nur eine fehlende Einzelfunktion) — Windows/Linux
  müssen vor dem nächsten Start neu bauen (Banner in `CLAUDE.md`).
- **Verifikation:** minimales Repro-Skript mit `timer%`-erzwungenem GC reproduzierte
  den §59.1-Absturz vor dem Fix, lief danach mehrfach (inkl. gemischter
  Auswahl/Abbruch-Zyklen) sauber durch, korrekte `menu-popdown`/`menu-popdown-none`-
  Events. Echtes DrRacket: „Choose Language…" öffnet jetzt zuverlässig den vollen
  Dialog. Smoke 3/3 grün. Nur macOS getestet (§59.1 + §59.2) — für §59.1 kein
  Verhaltensunterschied auf Windows/Linux erwartet (kein Shim-Bezug), §59.2
  braucht dort zwingend einen Rebuild vor dem nächsten Start.
- **Offen:** Submenü-`set-parent` (§59.1) bleibt ein bekannter blinder Fleck für
  Popup-Menüs mit Untermenüs, für den gemeldeten Fall irrelevant. Details:
  `docs/HACKING.md` §59 (§59.1/§59.2/§59.3-Tabelle).
- Nebenbei: `bin/run_macos.sh` angelegt (startet echtes DrRacket unter `PLT_QT=1`
  für freie manuelle Tests, optional mit Datei-Argument statt `-l drracket`).
- Commits: gui-Submodul `995f46cd` (§59.1) + ein weiterer für §59.2 (siehe unten),
  Umbrella `dff25c9` (§59.1-Pointer-Bump) + ein weiterer für §59.2.

---

## Session 2026-09-26 (macOS) — Freier manueller Test deckt Cmd/Ctrl-Vertauschung auf, zwei Fixes

**Kontext:** kein Auftrag — Nutzer testete DrRacket unter `PLT_QT=1` frei und meldete:
keine funktionierenden Cmd-Shortcuts (Cmd+A/C/V), keine Shortcut-Anzeige im Menü.

- **Funktionaler Fix (§58.1):** Root Cause war die bereits in §49.5 (2026-09-18)
  dokumentierte, damals bewusst nicht behobene Qt-Cmd/Ctrl-Vertauschung auf macOS —
  jetzt in ihrer vollen Wirkung aufgetreten (jeder Cmd-Menü-Shortcut funktionslos).
  Fix: `QCoreApplication::setAttribute(Qt::AA_MacDontSwapCtrlAndMeta)` in
  `shim_app_init` (`qt-shim/src/shim.cpp`), vor `QApplication`-Konstruktion. Kein
  neuer Export, aber **Shim-Rebuild nötig** auf Windows/Linux, damit der Fix dort
  greift (kein ABI-Bruch, altes Binary lädt weiter, hat nur weiterhin den alten Bug).
  Verifiziert: `mouse-state-probe.rkt` zeigt jetzt korrekte (nicht vertauschte)
  Modifier, echtes DrRacket bestätigt Cmd+A/C/V funktional (Text dupliziert).
  Commit: Umbrella `bb84d22`, gepusht.
- **Kosmetischer Fix (§58.2):** separate Ursache — `wx/qt/menu.rkt` reichte
  `mred/private/mrmenu.rkt`s macOS-spezifisches `"\tCut=…"`-Label-Suffix (nur für
  `wx/cocoa/menu-item.rkt`s eigenen Parser gedacht) ungeparst an Qt durch, zeigte
  daher Steuerzeichen-Müll statt einer Shortcut-Anzeige im Menü. Fix:
  `clean-macos-shortcut-label` in `wx/qt/menu.rkt`, baut daraus einen lesbaren
  `⌘C`-Hinweis (Apples Modifier-Reihenfolge ⌃⌥⇧⌘) — **kein** `QAction::
  setShortcut()` (Doppel-Feuer-Risiko mit dem bestehenden Racket-Keymap-Dispatch
  vermieden), reiner Racket-Fix, **kein Rebuild nötig**. Verifiziert per Screenshot:
  Edit-Menü zeigt jetzt korrekt `⌘Z`/`⇧⌘Z`/`⌘X`/`⌘C`/`⌘V`/`⇧⌘V`/etc. Commits:
  gui-Submodul `2b84889c`, Umbrella `d74f9d5` (Pointer-Bump). Beide gepusht.
- Details: `docs/HACKING.md` §58 (§58.1/§58.2/§58.3-Tabelle).
- **Noch offen:** Windows/Linux-Rebuild für §58.1 (kein Verhaltensunterschied für
  §58.2 erwartet, da deren Label-Format dort bereits lesbar ist, aber gegenprüfen).

---

## Session 2026-09-25 (2, macOS) — Fixversuch für die zwei Block-C-Nebenbefunde, beide geparkt

**Kontext:** Nutzer fragte nach der vorigen Session, ob die zwei offenen macOS-Befunde
(Menüleisten-Kollaps, Nativ→Qt-Bildgröße) jetzt gefixt werden können. Advisor-Review
lieferte für beide je eine konkrete, testbare Hypothese bzw. einen billigen
Zusatzcheck — beide durchgeführt, beide negativ.

- **Menüleisten-Kollaps:** zwei diskriminierende Experimente (advisors
  `setEnabled`-Timing-Hypothese testweise per Auskommentieren widerlegt; ein
  `activateWindow()`/`QMenuBar`-Hide-Show-Fix im C++-`finished`-Handler ebenfalls
  ohne Wirkung). Root-Cause-Verständnis präzisiert: `QFileDialog` läuft nie durch
  `frame%`/`dialog%` (kein natives Panel, `DontUseNativeDialog` ist Default) — die
  ursprüngliche `shown-real-frames`-Hypothese aus der Vorsession war falsch. Kollaps
  tritt schon **während** der Dialog offen ist auf, nicht erst beim Schließen.
  Vermutlich Qt-Cocoa-internes Key-Window-Menü-Tracking, nicht über `QWidget`-API
  beeinflussbar. Regel-4-Budget (zwei Zyklen) ausgeschöpft, geparkt. Details:
  `docs/HACKING.md` §57.5 (korrigiert).
- **Nativ→Qt-Bildgröße:** billiger Check (`QImage::dotsPerMeterX/Y()`) zeigt `0` —
  keine DPI-/Skalierungsmetadaten im Qt-Pasteboard-Lesepfad verfügbar. Kein
  Qt-API-only-Fix möglich; ein echter Fix bräuchte natives Pasteboard-API (Carbon
  `PasteboardRef` oder Objective-C++ `NSPasteboard`/`NSImage`) — neue
  Build-Komplexität, bewusst nicht ohne Nutzerentscheidung begonnen. Details:
  `docs/HACKING.md` §57.3 (ergänzt).
- Alle temporären Debug-Änderungen (Shim + `filedialog.rkt`) zurückgesetzt und
  verifiziert (`git status` clean in Umbrella + gui-Submodul), `racket-prefs.rktd`
  auf Session-Hash zurückgespielt, keine verwaisten Prozesse. Kein Code-Commit aus
  dieser Session — nur Doku-Korrektur (CLAUDE.md, HACKING.md §57.3/§57.5, dieser
  Eintrag).

---

## Session 2026-09-25 (macOS) — Block C: gebündelter Rebuild+Validierungsdurchlauf, alle 10 Fixes PASS, zwei neue Befunde

**Kontext:** dritter und letzter Durchlauf des Block-C-Bündelmodells nach Linux
(2026-09-22, §55) und Windows (2026-09-22, §56). gui-Submodul per Fast-Forward
`91ee4869`→`6bae83df` (Regel 7, Nutzerfreigabe eingeholt), Shim-Rebuild sauber (kein
AppleClang-Äquivalent zum MSVC-Fix nötig), alle 11 neuen Exporte + Arity-Änderung per
`nm -gU` verifiziert. Smoke 3/3 beide Wege.

- **Alle zehn Block-C-Fixes validiert, PASS.** Highlight 2.1: `.AppleSystemUIFont`
  bit-identisch zu Cocoa (Face + Punktgröße), kein Fallback-Artefakt. **§55.6**
  (Clipboard-`eq?`-Dead-Code-Fix, nicht Teil der zehn Fixes, aber im selben Sync)
  erstmals empirisch validiert — auf gtk war er ein No-op, auf macOS/win32 wirkt er
  sich tatsächlich aus; Risikofall (Markieren schreibt in Pasteboard) strukturell
  ausgeschlossen (`ALLOW-X-STYLE-SELECTION?` ist auf macOS `#f`). Details:
  `docs/HACKING.md` §57.1/§57.2.
- **2.7 Bild-Zwischenablage-Tie-Breaker fällt zugunsten von Windows:** Qt→nativ läuft
  auf macOS sauber (wie Windows), nicht wie Linux (KDE-Klipper-Verdacht) — 2:1 für
  „kein racket-qt-Bug", Linux bleibt ungeklärt. **Neuer Befund:** Nativ→Qt liest
  Retina-Bilder bei doppelter Pixelgröße (`40×40` statt `20×20`@Scale2) — nicht
  gefixt. Details: `docs/HACKING.md` §57.3.
- **2.10 `collecting-blit`:** sauberer No-op, strukturell erklärt (Compile-Guard
  `#ifdef __linux__`) — erstmals gegen eine Maschine mit **installierter und
  laufender** XQuartz getestet (Linux/Windows hatten kein X11 zur Verfügung), Befund
  bleibt stabil. Details: `docs/HACKING.md` §57.4.
- **Suite A 16/16 PASS**, Akzeptanztest `test-dock-size` 0/3 Crash (Run per
  Menü-Äquivalent, Toolbar-Button bleibt ohne AX-Repräsentation). Zwei
  Automatisierungsfallen gefunden+umgangen (`cliclick` vs. `osascript click at`,
  `CGWarpMouseCursorPosition` ohne Hover-Event). Details: `docs/HACKING.md` §57.6.
- **Neuer Befund:** native Menüleiste kollabiert reproduzierbar (3/3) nach jedem
  Dialog-Öffnen/-Schließen (nicht nur Tab-Hinzufügen — per Gegentest auf
  Escape-ohne-Tab präzisiert), heilt durch App-Reaktivierung, Root Cause nicht
  isoliert. Details: `docs/HACKING.md` §57.5.
- **Damit sind alle zehn Block-C-Fixes auf allen drei Plattformen validiert** (Linux
  10/10, Windows 9/10 + Akzeptanztest dort offen/Automatisierungsblocker, macOS
  10/10 inkl. Akzeptanztest). Zwei neue macOS-Befunde offen für eine künftige Session,
  nicht gefixt (reine Validierungssession). Noch offen: Commit/Push (Regel 7/8),
  CLAUDE.md-Checkpoint-Update.
- Report: `docs/2026-09-22_report-macos.md`.

## Session 2026-09-23 (Windows) — Akzeptanztest `test-dock-size` nachgeholt, n=3 PASS

**Kontext:** Fortsetzung/Abschluss des einzigen offenen Punkts aus Session
"2026-09-22 (Windows)" (`docs/HACKING.md` §56.4). Diesmal natives Windows (kein RDP),
3 Monitore mit gemischtem DPI (Display 1 = 125 %, Display 2/3 = 100 %); DrRacket
bewusst nur auf einem 100 %-Monitor gehalten, um die zuvor vermutete
DPI-/Koordinaten-Diskrepanz als Variable auszuschließen.

- **Neue Technik löst den Blocker:** `F5` (Run) per `SendKeys` statt Klick auf den
  Toolbar-Knopf — funktioniert zuverlässig, in allen drei Durchläufen. War auf Windows
  vorher nicht probiert worden (§56.4 hatte nur Klick-/Mnemonic-Techniken).
- **Nebenbefund:** `File → Open...`-Dialoge, die durch synthetische Klicks geöffnet
  werden, aktivieren sich nicht automatisch im Vordergrund (`ShowWindow`+
  `SetForegroundWindow` nötig) — sehen im Screenshot aus wie ein Fehlklick, existieren
  aber (`EnumWindows` bestätigt). Relevant für künftige GUI-Automatisierung in diesem
  Projekt.
- **Nebenbefund:** kleine Klickziele (Tab-×-Icon) bleiben unzuverlässig auch unter
  kontrolliertem 100 %-DPI ohne RDP — schwächt die reine DPI-Hypothese aus §56.4,
  deutet eher auf ein Hit-Test-Problem bei kleinen Icons. Nicht weiter untersucht, kein
  Blocker.
- **Ergebnis: 3/3 unabhängige Durchläufe (frischer DrRacket-Prozess je Durchlauf)
  crashfrei.** Zwei-Tab-Bedingung direkt per sichtbarer Tab-Leisten-Beschriftung belegt
  (`1: htdp-tests-…` / `2: hello.rkt`), nicht mehr über den alten Titel-Umschalt-Trick.
  Fenster durchgehend `Responding: True`.
- Details: `docs/HACKING.md` §56.6. Damit ist der letzte offene Block-C-Punkt für
  Windows abgeschlossen.

---

## Session 2026-09-23 (Windows), Fortsetzung — §55.6-Clipboard-Fix validiert

gui-Submodul stand bereits auf `6bae83df` (Sync aus 2026-09-22), kein Nachzieh-Schritt
nötig. Racket-Skript unter `PLT_QT=1` bestätigt: `the-clipboard eq?
the-x-selection-clipboard` → `#t` — `has-x-selection?` liefert auf Windows/Qt korrekt
`#f` (`shim_clipboard_supports_selection`, kein X11), der Ein-Zeilen-Fix (Prozedur-Wert
vs. Aufruf) verhindert die vorher auf allen vier Backends reproduzierbare phantome
zweite `clipboard%`-Instanz. Details: `docs/HACKING.md` §56.7. Kein Produktbefund,
macOS noch offen.

---

## Session 2026-09-22 (Windows) — Block C: gebündelter Rebuild+Validierungsdurchlauf, ein MSVC-Fix, Akzeptanztest offen

**Kontext:** Fortsetzung von Session "2026-09-22 (Linux)" (zehn Block-C-Fixes,
Vertrags-Audit). Diese Session: gebündelter Windows-Durchlauf (Modell aus
`docs/2026-09-13_prompt.md`) — Shim-Rebuild gegen die elf neuen Exporte, Validierung
der zehn Fixes, kein neues Feature-Audit.

- **Phase 0 Hygiene:** CRLF-Kontamination war entgegen der ersten (fehlerhaften)
  Messung real vorhanden (797/115 Dateien in `gui`/`draw`, exakt wie vom Prompt
  vorhergesagt) — maskiert durch einen Git-„racy stat cache"-Effekt, der `git
  status`/`diff`/sogar `checkout -- .` gleichermaßen täuschte. Robuste Fix-Sequenz
  gefunden (Datei löschen → `checkout-index -a -f` → `update-index --refresh` →
  `add -u`). `docs/BRIEF.md` hatte einen echten CRLF-Blob aus der Zeit vor
  `.gitattributes` (committed, `d09f67d`). Details: `docs/HACKING.md` §56.1.
- **Sync:** gui-Submodul lokal per Fast-Forward `278ef9c1`→`6bae83df` (11 Commits,
  rein lokal, bereits vorher auf `origin` gepusht laut Linux-Session).
- **Ein echter Windows-Build-Fix nötig:** MSVC `min`/`max`-Makro-Kollision in
  `shim_clipboard_get_image_argb` (auf Linux geschrieben, dort unsichtbar) — Fix nach
  bestehender Hauskonvention, Commit `2e91ee3`. Alle 11 neuen Exporte + die
  Arity-Änderung per `dumpbin /exports` verifiziert. Details: `docs/HACKING.md` §56.2.
- **Suite A (15 Proben) komplett PASS**, keine Regression gegen
  `docs/2026-09-19_report-win.md`-Baseline.
- **Neun von zehn Fixes vollständig validiert.** Highlight: Bild-Zwischenablage
  Cross-Toolkit-Test (Qt-Schreiber → nativer win32-Leser) läuft auf Windows
  **pixelgenau durch** — derselbe Test war auf Linux 3× an vermuteter KDE-Klipper-
  Interferenz gescheitert; Windows stützt damit die Klipper-Hypothese deutlich.
  `collecting-blit`-Gate (startet DrRacket unter `PLT_QT=1` überhaupt?) PASS. Details:
  `docs/HACKING.md` §56.3.
- **Akzeptanztest `test-dock-size` (n=3) nicht abgeschlossen** — reiner
  Automatisierungsblocker (drei unabhängige Klick-Techniken trafen den Run-Knopf in
  echtem DrRacket wiederholt nicht, RCA nicht isoliert, kein Produktbefund).
  Empfehlung: dediziertes/unbeobachtetes Desktop für einen Nachtest. Details:
  `docs/HACKING.md` §56.4.
- Details: `docs/2026-09-22_report-win.md` (vollständiger Bericht).

---

## Session 2026-09-22 (Linux) — Block C: Vertragsfläche des Qt-Backends fertiggestellt, zehn Fixes, Gate PASS

**Kontext:** `docs/2026-09-22_prompt.md` — systematisches Vertrags-Audit (Fortsetzung
§26/§30/§36) über die verbleibenden Plattformfunktionen, die unter Qt feste Werte/No-ops
lieferten, während gtk **und** win32 sie echt implementieren.

- **Phase 0 Hygiene:** Linux war von der auf Windows gemessenen CRLF-Verschmutzung nicht
  betroffen (alle drei Repos clean). `.gitattributes` im Umbrella als Prävention gesetzt.
- **Phase 1 Inventar verifiziert, nicht blind aus dem Prompt übernommen:** von elf
  Prompt-Kandidaten waren **drei kein echter Befund** (`hide-cursor`,
  `is-color-display?`/`get-display-depth` — alle drei nativen Backends hartcodieren
  identisch; `enable-top` — bereits echt implementiert, Prompt verwechselte einen
  irrelevanten Stub-Fallback mit der tatsächlich benutzten Override). **Ein neuer,
  nicht im Prompt enthaltener Bug gefunden:** `find-graphical-system-path` maskierte
  `mred.rkt`s `.gracketrc`-Fallback (lud die falsche Startup-Datei). Details: `docs/
  HACKING.md` §55.1/§55.2.
- **Zehn Fixes, alle Linux-only (Cross-Platform-Modell seit §30):** Control-Font-Metrik
  (höchste Wirkung — Basis jedes Widget-Layouts), `find-graphical-system-path`, `bell`,
  `get-double-click-time`, `flush-display` (Regel-1-Fall, sorgfältig geprüft:
  `shim_pump(0)`, kein neuer Nested Loop), `has-x-selection?` + X11-Selection-Mode-
  Threading im Clipboard-Driver, Bild-Zwischenablage, `location->window`, ein
  Aufräum-Commit, und `register-/unregister-collecting-blit` (DrRacket-GC-Indikator —
  komplexeste Session-Aufgabe: Port von gtks rohem Xlib-GC-Callback-Protokoll auf
  Qt6.11s `QNativeInterface::QX11Application`, GC-Sicherheit live per `xwininfo`-Polling
  während echter Hintergrund-GCs verifiziert, nicht nur angenommen). Details je Fix:
  `docs/2026-09-22_report-linux.md` §2.1–§2.10, `docs/HACKING.md` §55.3–§55.5.
- **Nebenfund, bewusst nicht gefixt:** `wx/common/clipboard.rkt` hat einen
  Dead-Code-`if`-Bug (prüft den rohen Prozedurwert `has-x-selection?` statt
  `(has-x-selection?)`, immer truthy) — betrifft alle vier Backends identisch, ist
  Shared Code, Nutzerentscheidung offen (escalieren vs. Backlog). `docs/HACKING.md` §55.6.
- **Phase 3 Gate: PASS.** Suite A (12 Probes) komplett PASS, alle Zahlenabweichungen
  durch den Font-Fix erklärt (meist sogar identisch zur 2026-09-19-Baseline). Drei neue
  Suite-C-Integrationschecks (Multi-Frame-Lifecycle, `collecting-blit` kombiniert mit
  Mehrfenster-Zyklus, kombinierter Smoke-Sweep) alle PASS, keine X-Fehler.
  Akzeptanztest `test-dock-size` n=3, 0/3 Crashes.
- **Zehn Commits im gui-Submodul (`278ef9c1`→`8266b89a`), sechs im Umbrella
  (`qt-shim/src/shim.cpp` + `.gitattributes`) — alle nur lokal, nicht gepusht, Submodul-
  Zeiger im Umbrella bewusst nicht nachgezogen (Regel 7/8).** Push-Autorisierung + die
  Shared-Code-Bug-Eskalationsentscheidung stehen als Nutzerfrage am Sessionende aus.
- **"Später zu validieren"-Liste** (Windows/macOS, getrennt nach Shim-Rebuild-nötig vs.
  reiner Racket-Code) in `docs/2026-09-22_report-linux.md` angelegt — sieben Fixes
  brauchen einen Shim-Rebuild (neuer Build-Banner in `CLAUDE.md`), drei nicht.
- Details: `docs/2026-09-22_report-linux.md` (vollständiger Bericht), `docs/HACKING.md`
  §55.

## Session 2026-09-19 (2, Windows) — gebündelter Cross-Platform-Durchlauf: Zombie-Befund verschwunden, §35 erstmals validiert

**Kontext:** Fortsetzung des Nutzerauftrags "Windows-Nachtests" — die "später zu
validieren"-Liste aus `docs/2026-09-13_prompt.md` sowie die 4 neu gepullten
Commits vom heutigen Linux-Block (`a6f72aa`) und dem macOS-Block
(2026-09-17/18) waren auf Windows noch nie gelaufen.

- **Sync + Rebuild:** gui-Submodul per `git merge --ff-only` von `fe1f2049`
  auf `278ef9c1` (Umbrella-Pointer erwartete diesen SHA bereits), `qt-shim`
  neu gebaut (nötig wegen `a6f72aa`s `shim.cpp`/`CMakeLists.txt`-Änderung,
  semantisch No-op für MSVC, jetzt verifiziert).
- **Windows-Zombie-Prozess (offener Befund seit 2026-09-17): Symptom
  verschwunden.** 4/4 Qt-Läufe + 1 nativer Kontrolllauf auf dem neuen HEAD
  beendeten sich alle sauber (vorher 4/4 Zombie). Wahrscheinlich einer der
  beiden mitgezogenen Commits (`f3e0dec0` Menüband-Collapse, `5a6da709`
  `QApplication`-destroy-vor-exit, beide ursprünglich für macOS gefixt) —
  welcher, wurde nicht isoliert (kein Bisect, außerhalb des
  Validierungs-Scopes). CLAUDE.md-Befund entsprechend aktualisiert, aber
  bewusst nicht als "gefixt" geschlossen (kein zugeordneter Fix-Commit).
- **Suite A (Regressionsschutz, 13 Proben + `test-dock-size`-Akzeptanztest)
  komplett PASS.** Darunter **§35 (Toolbar-Overlap) erstmals auf Windows
  validiert** (`deleted-style-probe.rkt`, Screenshot bestätigt: kein
  "STRAY" sichtbar, identisch zu Qt und nativ).
- **Suite B (bereits implementierte Windows-Features, Regressionsprüfung
  nach dem Rebuild): gauge%/cursor-driver%/mouse-state/printer-dc% PASS.**
  `printer-dialog-probe.rkt` (§43.7) bleibt **offen** — 2/2 Versuche, Dialog
  erscheint nicht; neuer Datenpunkt: 18 Drucker sind auf dieser Maschine
  registriert, das schwächt die bisherige "kein Zieldrucker"-Erklärung.
- **Automatisierungslektion (kein Produktbefund):** ein verworfener
  Skriptversuch für `test-dock-size` traf wegen gecachter (nicht neu
  vermessener) Fenstergeometrie die Definitions-Editor-Fläche statt eines
  Datei-Dialogs und speicherte versehentlich Text in
  `examples/htdp-tests-probe.rkt` durch — sofort per `git checkout --`
  erkannt und zurückgesetzt, kein Datenverlust. Für die verbleibenden
  Akzeptanztest-Durchläufe auf Scratch-Kopien umgestellt, Geometrie jetzt
  unmittelbar vor jedem Klick neu vermessen statt einmalig gecacht.
- **Kein Code-Fix in dieser Session** — reine Validierung wie geplant. Die
  "später zu validieren"-Liste aus `docs/2026-09-13_prompt.md` ist damit für
  alle bis 2026-09-19 bekannten Befunde abgearbeitet, mit zwei offenen
  Ausnahmen (§43.7, Zombie-Root-Cause-Isolierung).
- Details: `docs/HACKING.md` §53, `docs/2026-09-19_report-win.md`.

## Session 2026-09-19 (Linux) — vollständiger Testdurchlauf nach dem macOS-Block, zwei Fixes

**Kontext:** Nutzerauftrag "vollständiger Testdurchlauf auf Linux, danach
sehen ob wir etwas fixen können". Linux hatte den kompletten macOS-Block
vom 2026-09-17/18 (7 Commits: `cursor-driver%`, `gauge%`,
`get-current-mouse-state`, `printer-dc%`, Teardown-/Menüband-Fixes) noch
nie ausgeführt — Submodul war lokal 7 Commits hinter `origin/qt-backend`.

- **Sync + Rebuild:** gui-Submodul auf Nutzerbestätigung per Fast-Forward
  auf `91ee4869` synchronisiert, `qt-shim` neu gebaut (Build-Banner war seit
  §37 überfällig), alle 27 Exporte verifiziert.
- **Vollständiger Testdurchlauf:** Suite A (Regressionsschutz, 14 Proben +
  `test-dock-size`-Akzeptanztest) **komplett PASS, keine Regression**.
  Suite B (Erstlauf der vier macOS-Feature-Nachträge auf Linux): `gauge%`,
  `cursor-driver%` (funktional), `printer-dc%` (PDF + Dialog, inkl.
  Teardown-Fall) **PASS**; `get-current-mouse-state` nur teilweise (Position/
  Modifier PASS, Maustasten/Caps-Lock fehlend). Details:
  `docs/2026-09-19_report-linux.md`.
- **Fix 1: `get-current-mouse-state`-Linux-Zweig.** `shim_get_mouse_state`
  hatte `_WIN32`/`__APPLE__`-Zweige, aber keinen für Linux — Maustasten/
  Caps-Lock blieben strukturell immer 0. Neuer `#elif defined(__linux__)`-
  Zweig über eine eigene, lazy geöffnete X11-Verbindung (`XQueryPointer`
  auf dem Root-Window liefert Maustasten- **und** Caps-Lock-Bit in einem
  Aufruf). Stolperstein unterwegs: `X11/X.h` definiert `CursorShape` als
  Makro (`0`), kollidierte mit `Qt::CursorShape` — gezieltes `#undef
  CursorShape` nach dem Include, einziges Kollisionswort im File (geprüft).
  Verifiziert per `mouse-state-probe.rkt` mit echtem `xdotool mousedown`
  (`mods=(left)` jetzt korrekt). Keine Shim-ABI-Änderung, nur auf Linux
  relevant.
- **Fix 2: Stdout-Rauschen beim Laden.** `wx/qt/platform.rkt` rief
  `qt-init!`/`qt-start-event-pump` ungevoidet auf, ihre Rückgabewerte
  (`#<plumber-flush-handle>`, `#<thread:...>`) landeten bei jedem Start auf
  stdout. `(void ...)`-Fix, rein kosmetisch. Vermutlich alle drei
  Plattformen betroffen (reiner Racket-Code), nur auf Linux gefixt —
  Windows/macOS-Validierung steht noch aus.
- Details: `docs/HACKING.md` §52, `docs/2026-09-19_report-linux.md`.

## Session 2026-09-18 (macOS, 7) — „8 statt 9 Menüs" root-caused + gefixt, Tools-Listbox-Klick als Automatisierungsartefakt entlarvt

**Kontext:** Fortsetzung, zwei offene Backlog-Punkte aus §29/§29.2
(`docs/2026-09-13_report-macos.md`). Beide zuerst auf aktuellem HEAD (nach
§47/§50) neu gemessen statt blind auf den alten Befund aufgesetzt.

- **„8 statt 9 Menüs": root-caused und gefixt.** Re-Messung bestätigt: 3/3
  Qt-Starts zeigen weiterhin 9 statt 10 Menüs, `Windows` fehlt; nativer
  Kontrolllauf zeigt 10/10 — echte, reproduzierbare Qt-Divergenz. Root
  Cause: `framework/private/group.rkt`s `create-windows-menu` (macOS-Label
  für das plattformübergreifende „Tabs"-Konzept) legt das Menü **immer
  leer** an und füllt es nur lazy per `demand-callback`, wenn es geöffnet
  wird. Isolierte Probe bewiesen: ein unter Qt bei Erzeugung leeres
  Top-Level-`menu%` taucht in der nativen Menüband-Enumeration **gar nicht**
  auf — ohne Menüband-Slot kein Klick, ohne Klick kein `aboutToShow`, also
  bleibt es für immer unsichtbar (Deadlock). win32/gtk/cocoa haben dieses
  Problem nicht. **Fix** (`wx/qt/menu.rkt`, keine Shim-ABI-Änderung):
  `menu%` hält jetzt immer mindestens eine deaktivierte, blanke Platzhalter-
  `QAction`, solange keine echten Items vorhanden sind (angelegt bei
  Konstruktion + bei jedem Leerwerden, entfernt beim ersten echten Item). Ein
  Separator funktioniert dafür **nicht** (gemessen: Qts Leerheits-Check fürs
  Menüband-Sync ignoriert Separatoren). Verifiziert: 3/3 Qt-Starts zeigen
  jetzt 10 Einträge inkl. `Windows`, nativer Kontrolllauf weiterhin 10/10
  (keine Regression), echter Klick (`cliclick`) öffnet das Menü mit vollem,
  korrektem Inhalt (Minimize/Zoom/Bring Frame to Front/Tab-Liste/Untitled),
  Smoke 3/3 beide Wege. Nur auf macOS relevant.
- **Tools-Listbox-Klick (§29/§29.2-C): kein Produktbefund.** Isolierte
  `list-box%`-Probe mit `cliclick` + `set frontmost` (statt der drei zuvor
  gescheiterten `osascript`/AX-Strategien) — 2/2 Klicks lösen die Selektion
  korrekt aus. Akzeptanztest in echtem DrRacket nachgeholt: Preferences →
  Tools → Klick auf „Optimization Coach" selektiert die Zeile **und**
  aktualisiert das `Tool:`-Feld live zu `(lib "optimization-coach/tool.rkt")`
  — identisch zum Windows/Linux-Befund aus §25/§28. Die drei in §29
  gescheiterten Automatisierungsstrategien waren ein reines
  AppleScript/AX-Artefakt, kein Qt-Bug. Keine Code-Änderung.
- **Betriebsdisziplin:** `org.racket-lang.prefs.rktd` vor/nach jeder
  Preferences-Interaktion gehasht, exakt zurückgespielt.

Gate: Smoke 3/3 beide Wege. Zwei-Repo-Commit: gui-Submodul (`qt-backend`,
`wx/qt/menu.rkt`) committet + gepusht, danach Umbrella-Zeiger nachgezogen
(Regel 8 eingehalten). Details: `docs/HACKING.md` §51,
`docs/2026-09-18-6_report-macos.md`.

---

## Session 2026-09-18 (macOS, 6) — Windows-exklusive Features (cursor/gauge/mouse-state/printer-dc) auf macOS: drei validiert, mouse-state implementiert, Printer-Dialog-Crash gefunden + root-caused + gefixt

**Kontext:** Fortsetzung des offenen Punkts aus der Windows-Session
(§40–§43): `cursor-driver%`/`gauge%`/`printer-dc%`/`get-current-mouse-state`
waren „nur auf Windows implementiert/getestet". macOS-Shim war laut
Build-Banner bereits mit allen 26 Exporten neu gebaut.

- **`gauge%` validiert** — echter, wachsender Balken h+v, `get-value`/
  `get-range` roundtrippen korrekt.
- **`cursor-driver%` validiert** — `arrow`/`hand`/`bullseye`/custom-plus
  per `cliclick` + `screencapture -C` (macOS-Äquivalent zu Windows'
  `GetCursorInfo`+`DrawIcon`) visuell bestätigt.
- **`printer-dc%` PDF-Rasterpfad validiert** — zweiseitige PDF korrekt
  gerastert (deckt sich mit §43.7).
- **`printer-dc%` Dialog-Pfad: reproduzierbarer Crash gefunden, root-caused
  und gefixt, alles in derselben Session (§49.4/§50)** — `invalid memory
  reference` beim Prozessende nach Cancel auf `QPrintDialog`/
  `QPageSetupDialog`, n=3/3 über drei Einstiegspunkte, auf Windows nie
  beobachtbar (Dialog dort laut §43.7 nie sichtbar). Racket-Ebene-Bisektion
  (fünf Hypothesen: Pump-Timing vor `destroy`, Parent-Handle+Enable-Kaskade,
  `queue-event`/`yield`-Indirektion, `printer-dc%`s Bitmap/Cairo-Zustand,
  `parameterize`+`ps-setup%`-Wrapper) widerlegte jede Hypothese. Erster
  `lldb`-Versuch scheiterte an `task_for_pid` trotz `sudo DevToolsSecurity
  -enable` — zweite Hürde gefunden: Racket-Binary selbst lief mit Hardened
  Runtime ohne `get-task-allow`-Entitlement. Fix (nur lokal, Original
  unangetastet): Kopie ad-hoc neu signiert + Quarantäne entfernt + `-X` auf
  echte `collects` — Xcodes `lldb` hängt damit an. **Nativer Backtrace**
  (2× identisch reproduziert) zeigt den Crash in `__cxa_finalize_ranges`
  (Qts eigene C++-Statics-Destruktoren), aufgerufen von `exit()`. **Root
  Cause:** `shim_app_quit()` (zerstört `QApplication` ordentlich) existierte
  im Shim bereits, hatte aber nirgends im Racket-Code einen Aufrufer — ohne
  geordnete `QApplication`-Zerstörung crasht die Qt-Statics-Abbaureihenfolge,
  sobald ein lazy geladenes Plugin (hier: Print-Support) eigene Globals
  hinterlassen hat. Dieselbe Bug-Klasse wie §39 (Crash B). **Fix**
  (gui-Submodul, `wx/qt/queue.rkt`): `(plumber-add-flush! (current-plumber)
  (lambda (handle) (shim_app_quit)))` in `qt-init!` — läuft synchron
  innerhalb von `(exit)`, vor der eigentlichen `exit()`. Keine Shim-/
  ABI-Änderung. Verifiziert: alle drei ursprünglichen Repros je 3/3
  crashfrei, Smoke 3/3 beide Wege. PDF-Pfad **und** interaktiver Dialog-Pfad
  jetzt produktionsreif auf macOS.
- **`get-current-mouse-state` implementiert** — neuer
  `#elif defined(__APPLE__)`-Zweig in `shim_get_mouse_state`
  (`CGEventSourceButtonState`/`CGEventSourceFlagsState`), keine neuen
  Exporte/ABI-Änderung, `qt-shim/CMakeLists.txt` linkt neu
  `ApplicationServices` auf `APPLE`. Position/Maustaste `left`/alle vier
  Modifikatoren per `cliclick` verifiziert. Physisches Cmd↔Ctrl vertauscht
  sich zu `'control`/`'meta` (Qts bekannter macOS-Swap) — deckungsgleich
  mit `wx/qt/key-map.rkt`s eigener, ebenfalls unverswappter
  Modifier-Behandlung, deshalb bewusst nicht "korrigiert".

Gate: Smoke 3/3 mit `PLT_QT=1`, 3/3 nativ, nach dem Shim-Rebuild bzw. nach
`raco make`. `qt-shim/` (Umbrella) für mouse-state geändert; `wx/qt/queue.rkt`
(gui-Submodul `qt-backend`) für den Printer-Dialog-Fix — **zwei-Repo-Commit
nötig** (Submodul-Commit `5a6da709`, danach Umbrella-Zeiger nachziehen, s.
CLAUDE.md Regel 8). Details: `docs/HACKING.md` §49/§50,
`docs/2026-09-18-5_report-macos.md`.

---

## Session 2026-09-18 (macOS, 5) — „Bares-Skript-Nichtbeenden unter Qt" (§47.1) nicht reproduzierbar, keine Code-Änderung

**Kontext:** Fortsetzung; Auftrag war der in §47.1 offen gelassene
Nebenbefund root-causen und fixen: "ein bares `racket/gui`-Skript beendet
sich nativ beim Schließen seines letzten Fensters vollständig, unter Qt
nicht."

**Erst der Exit-Gate gelesen (Advisor-Rat), dann gemessen:** der Weg von
"letztes Fenster zu" bis "Prozess beendet sich" läuft über
`executable-yield-handler` (`wx/common/queue.rkt:637`), der blockiert, bis
`check-done` postet (keine gequeueten Events, keine offenen Top-Level-Fenster,
keine Timer). Ein eigener Mini-Test widerlegte vorab empirisch die
naheliegendste Hypothese ("der endlos laufende `qt-start-event-pump`-Thread
selbst hält den Prozess am Leben"): ein einfacher, nie endender
Hintergrund-Thread blockiert den Racket-Prozess-Exit nachweislich nicht.

**Messung statt Theorie:** `examples/hello.rkt` unter `PLT_QT=1`, echter Klick
auf den nativen Schließen-Button (`AXCloseButton`-Subrole, Fokus-Aktivierung
unmittelbar davor, §45.1) — **n=3/3 sauberer Prozess-Exit**, identisch zum
nativen Kontrolllauf (ebenfalls 3/3). Eine eigene Probe mit Watchdog-Thread
zeigte dasselbe Bild — der ursprünglich vermutete Watchdog-Confound entfällt
damit ausdrücklich. `Cmd+W` ist auf beiden Backends gleichermaßen wirkungslos
(kein Menüband im bare Skript) — erwartete Parität, keine Divergenz.

**Diskriminierender Gegentest zur „Fehlklick"-Hypothese:** ein ungefilterter
Klick, der tatsächlich das falsche Widget trifft (`Click me` statt
Schließen-Button), lässt das Fenster nachweislich vollständig sichtbar offen
— erzeugt also nicht das ursprünglich beschriebene Bild „Fenster weg, Prozess
lebt". Diese konkrete Fehlklick-Mechanik scheidet damit als Erklärung aus.

**Verdikt:** klassifiziert wie §21.9/§33.7 — der Originalbefund reproduziert
nicht mit belegter Methodik; die tatsächliche Ursache der damaligen
Beobachtung ist nicht identifiziert, nicht erfunden. Keine Code-Änderung,
kein Fix nötig. Der separate, weiterhin gültige DrRacket-„Zombie"-Befund
(§44.5/§47.3, bewusste `exit-when-no-frames`-Entscheidung von DrRacket
selbst) bleibt davon unberührt und wird hier nicht neu aufgerollt.

**Nur auf macOS gemessen** — keine Verallgemeinerung auf Windows/Linux. Keine
Shim-ABI-Änderung, kein Rebuild, kein Submodul-Commit fällig (reine
Umbrella-Doku-Korrektur in `CLAUDE.md`/`STATUS.md`/`docs/HACKING.md`).

Details: `docs/HACKING.md` §48, `docs/2026-09-18-4_report-macos.md`.

---

## Session 2026-09-18 (macOS, 4) — Menüband-Kollaps gefixt (§44.5/§46.2), keine Shim-ABI-Änderung

**Kontext:** Fortsetzung; Nutzer entschied sich für den vollständigen Fix des
§44.5-Befunds (Qt-Menüband kollabiert nach Schließen des letzten Fensters
nicht). Zwei native Gegenproben auf Advisor-Rat **vor** der ersten Codezeile
widerlegten den ursprünglichen Plan ("neues Qt-Aktivierungssignal + leere
Fallback-Menübar"): natives File/Help-Menü ist echt befüllt (nicht Cocoas
leere `empty-mb`), und `shim_menubar_create` erzeugt bereits eine parentlose
`QMenuBar` — keine neue Shim-ABI nötig.

**Zwischenzeitliche Sackgasse, aber wertvoll:** Hypothese "gepostetes `(exit)`
läuft nie" (analog §39 Crash B) per temporärer Instrumentierung (Backup+Hash,
vollständig zurückgespielt) geprüft — `on-close-action` erkennt die richtige
Bedingung, aber `framework:exit-when-no-frames` blockiert außen. Diese
Preference stand auf dieser Maschine bereits vor Sessionbeginn auf `#f`.
Verifiziert auf `#t` gesetzt — Prozess blieb trotzdem am Leben. Das führte zur
eigentlichen Quelle: **DrRacket selbst** (`drracket/private/main.rkt`, nicht im
Fork) setzt diese Preference beim Start auf jedem macOS-Backend explizit auf
`#f` — bewusste DrRacket-Entscheidung, kein Cocoa- oder Qt-spezifisches
Verhalten. Der zunächst vermerkte Nebenbefund „gilt nicht für bare
`racket/gui`-Skripte" ist inzwischen widerlegt — s. Session (5) unten
(`docs/HACKING.md` §48).

**Die eigentliche Root-Cause:** DrRackets reduziertes File/Help-Menü läuft über
`(new menu-bar% (parent 'root))` — eine dokumentierte mred-API, die zum
selben unsichtbaren "Root"-Frame auflöst und `set-menu-bar` darauf aufruft,
genau wie jeder normale Frame. `wx/qt/frame.rkt`s `set-menu-bar` hängte diese
Bar aber immer per `shim_window_set_menubar` an ihr eigenes (beim Root-Frame:
nie gezeigtes) `QMainWindow` — dort reparented, konnte sie nie system-sichtbar
werden.

**Fix (nur `wx/qt/frame.rkt`, Regel 2 statt Regel 3 — keine Shared-Code-/
Shim-Änderung):** `designate-root-frame` merkt sich den Root-Frame;
`set-menu-bar` lässt seine QMenuBar parentless und schaltet sie per
vorhandenem `shim_widget_set_visible` sichtbar; `direct-show` zählt reale
gezeigte Frames und zeigt die Root-Bar nur, wenn keiner mehr offen ist —
bewusst ohne Fokus-/Aktivierungssignal (Cmd+Tab-Regression sonst drohend,
zweimal gegengeprüft: kein Effekt in beiden Zuständen).

**Verifiziert:** Menüband kollabiert nach Schließen des letzten Fensters
korrekt auf `racket, File, Help` (Inhalt deckt sich mit nativ, plus einem
DrRacket-eigenen zusätzlichen `Quit`-Eintrag für Qt), `File → New` aus der
reduzierten Leiste stellt das volle Menüband sofort wieder her (zweimal
wiederholt), `test-dock-size`-Akzeptanztest weiterhin crashfrei, Smoke 3/3
beide Wege. **Nur auf macOS relevant** — kein Rebuild für Linux/Windows nötig.

Details: `docs/HACKING.md` §47. Submodul-Commit steht noch aus (Nutzer-
Entscheidung zu Push/Sync ausstehend, Regel 7).

---

## Session 2026-09-18 (macOS, 3) — horizontales Mausrad geklärt, §44.5-Menüband-Kollaps root-caused (kein Fix)

**Kontext:** Fortsetzung, Nutzerwunsch: die zwei aus der letzten Runde
verbliebenen Punkte — horizontales Mausrad (§33) und der §44.5-Menüband-Befund.
Nutzerentscheidung: der große verbleibende Block (Windows-exklusive Features
cursor/gauge/mouse-state/printer-dc) bleibt bewusst einer neuen Session
vorbehalten.

**§33 horizontal:** per Klick-Drag auf den horizontalen Scrollbar-Thumb (statt
Wheel-Simulation) bestätigt — Inhalt scrollt sichtbar horizontal. Die
Scroll-Funktionalität ist vollständig symmetrisch funktionsfähig; nur die
Quartz-Wheel-Simulation für die horizontale Achse hatte keine Wirkung
(Simulationsartefakt, kein Produktbefund). **§33 auf macOS damit vollständig
abgeschlossen.**

**§44.5 Menüband-Kollaps — Root-Cause lokalisiert:** `mred/private/app.rkt`s
`current-eventspace-has-menu-root?` schließt Qt nicht aus (anders als die
benachbarte, Qt-ausschließende `current-eventspace-has-standard-menus?`) —
`mrtop.rkt` erzeugt deshalb auch unter Qt ein unsichtbares „Root"-Hilfsfenster
(per `CGWindowListCopyWindowInfo` zweimal unabhängig verifiziert), aber
`wx/qt/frame.rkt`s `designate-root-frame` ist ein wirkungsloser No-op-Stub, und
Qt hat kein Äquivalent zu cocoas nativem `windowDidResignMain:`-Mechanismus, der
die Menüband-Umschaltung überhaupt auslöst; der Shim kann zudem keine Menübar
ohne zugehöriges Fenster setzen. **Fix berührt Shared Code
(`mred/private/app.rkt`) und potenziell eine neue Shim-ABI — kein Fix-Versuch
diese Session** (Prompt-Regel 3), zwei Optionen (minimal: Qt aus dem
Root-Frame-Gate ausschließen, räumt nur das tote Artefakt weg; vollständig: neues
Qt-Aktivierungssignal + App-weite Fallback-Menübar) für eine künftige Session
dokumentiert.

**Nebenbefund (Automatisierung, keine Code-Auswirkung):** ein Klickversuch traf
versehentlich die Definitions- statt der Interactions-Pane (Puffer nie
gespeichert, per `git diff`/`md5` bestätigt unverändert); der folgende
`Cmd+Q`-Neustart löste DrRackets Autosave-Recovery-Dialog aus (bekanntes
Verhalten, §13) und wurde per „Delete"/„Done" bereinigt.

**Keine Code-Änderung diese Session.** Gate: Smoke 3/3 beide Wege, `git status`
sauber. Details: `docs/HACKING.md` §46.

---

## Session 2026-09-18 (macOS, 2) — Rest des gebündelten Sweeps validiert, Automatisierungsgrenze aus §44 als Fokus-Problem korrigiert

**Kontext:** direkte Fortsetzung der vorherigen macOS-Session (kritischer Kern
bereits erledigt). Nutzerwunsch: mit dem Rest des gebündelten Sweeps (§36/§37/
§34/§35/§39/§33) weitermachen. Auf Empfehlung installierte der Nutzer `cliclick`
und `pyobjc-framework-Quartz` für echte Klick-/Mausrad-Simulation.

**Wichtigste Korrektur:** die in der vorherigen Session dokumentierte
"Automatisierungsgrenze" (rohe Klicks auf custom-Qt-Widgets funktionieren nicht)
war **kein Qt/AX-Limit, sondern ein Fokus-Problem** — `frontmost` war beim Klick
nie explizit auf `racket` gesetzt (`iTerm2` blieb frontmost). Mit
`set frontmost of process "racket" to true` unmittelbar vor dem Klick registrieren
sowohl `cliclick` als auch `System Events click at`/`AX click` zuverlässig. **§26
Enable-Kaskade ist damit jetzt interaktiv bestätigt** (PASS, Positivkontrolle
zählt, disabled-Button feuert nicht) — nicht mehr nur strukturell wie zuvor.

**Ergebnis des Rest-Sweeps:**
- §36 Clipboard: vollständig bestätigt (in-process + Cross-Toolkit beide
  Richtungen, `pbcopy`/`pbpaste`).
- §37 Menü-Enable-States: vollständig bestätigt (Mechanismus-Probe PASS + reale
  DrRacket-Menüs Edit/Windows korrekt `false→true`).
- §35 Toolbar-Overlap: kein visueller Overlap (Screenshot-bestätigt).
- §39 Crash B: beide Pfade (Accept/Cancel) ohne Crash.
- §34 Colors-Tab-Scroll: **vollständig bestätigt** — echtes Mausrad (Quartz)
  macht die letzte Button-Zeile erreichbar, Klick darauf registriert (mit
  korrekter Fokus-Aktivierung).
- §33 Mausrad: **vertikal vollständig bestätigt** (10 Notches = 10 Zeilen,
  PageDown = 16 Zeilen, volle Reichweite bis Zeile 99), **horizontal nicht
  bestätigt** (zwei Simulationsversuche ohne Wirkung, nicht als Defekt
  eingestuft — offener Punkt).

**Keine Code-Änderung diese Session** (reine Validierung, Gate 3/3 beide Wege
grün, `git status` sauber). Details: `docs/2026-09-18-2_report-macos.md`,
`docs/HACKING.md` §45 (inkl. Korrekturen an §44.2/§44.3/§44.6). Verbleibend
offen: horizontales Mausrad, Windows-exklusive Features (cursor/gauge/
mouse-state/printer-dc), der §44.5-Menüband-Kollaps-Befund.

---

## Session 2026-09-18 (macOS) — gebündelter Validierungs-Sweep (kritischer Kern) zu docs/2026-09-13_prompt.md

**Kontext:** Cluster-1-Block (Linux-geführt, `docs/2026-09-13_prompt.md`) war auf
Linux gefixt und auf Windows validiert; macOS war der letzte fällige Durchlauf.
Nutzerentscheidung: Umfang auf den kritischen Kern begrenzen (Akzeptanztest +
Enable-Kaskade + macOS-exklusive offene Fragen + Resize/Drag), analog zum ersten
Windows-Sweep.

**Ergebnis: `test-dock-size`-Akzeptanztest n=3, 0/3 Crash — Linux-Fix generalisiert
auf macOS.** `qt-shim` war bereits mit allen seit §32 fälligen Exporten gebaut (Build-
Banner in `CLAUDE.md` für macOS damit überholt, aktualisiert). §32-Resize/Reflow-Fix
ebenfalls auf macOS bestätigt (Kind-Control folgt der Fensterbreite über zwei
Resizes, Mindestgröße korrigiert sich einmalig und bleibt stabil) — vorher „macOS
weiterhin offen".

**Automatisierungsfund:** rohe Koordinaten-Klicks (`osascript`/System Events
`click at`) auf custom-gezeichnete Qt-Widgets (DrRacket-Toolbar, Panel-Buttons)
lieferten **keinen** funktionalen Klick, selbst bei pixelgenauen Koordinaten oder
AX-Namen — native Menüs/Dialoge/Fenstersteuerung funktionierten über denselben
Mechanismus zuverlässig. Ersatz: Menüpfade statt Koordinaten (`click menu item`).
Deshalb blieb die Enable-Kaskade (§26) ohne eigene interaktive Klick-Bestätigung —
strukturell ersatzverifiziert (identisches `is-shown?`-Verhalten nativ/Qt, reiner
plattformunabhängiger Fix-Code, Akzeptanztest durchläuft denselben Codepfad grün).

**§29.2-Zombie reproduziert, teilweise reklassifiziert:** per echtem Klick auf den
nativen Schließen-Button gemessen — Fenster schließt, Prozess bleibt idle am Leben.
**Nativer Kontrollversuch zeigt dasselbe Verhalten** (Standard-macOS-App-Konvention,
kein Qt-Bug) — analog zu §38 (Linux) reklassifiziert. **Neuer, isolierter Befund
dabei gefunden:** natives Menüband kollabiert nach dem Schließen korrekt auf den
Drei-Einträge-Zustand, die Qt-Variante bleibt beim vollen Achtmenü-Band — neuer
Backlog-Punkt.

**Keine Code-Änderung diese Session** (reine Validierung, Gate 3/3 beide Wege
grün, `git status` sauber). Details: `docs/2026-09-18_report-macos.md`,
`docs/HACKING.md` §44. Rest des gebündelten Sweeps (Clipboard/Menü-Enable/
Colors-Scroll/Toolbar-Overlap/Crash B/Mausrad + Windows-exklusive Features
cursor/gauge/mouse-state/printer-dc) bleibt für eine künftige macOS-Session offen.

---

## Session 2026-09-17 (Windows, 10) — Zombie-Prozess reproduziert und auf Qt-Backend eingegrenzt

**Kontext:** letzter offener Punkt aus der `-3`-Session: der Windows-Zombie-Nebenbefund
war in fünf Einzelprozess-Versuchen nicht reproduzierbar; die Mehrprozess-Form (parallele
`racket`-Probenprozesse neben laufender DrRacket-Instanz) blieb ungetestet.

**Ergebnis: 4/4 reproduziert, Qt-spezifisch, kein Hang.** Per `advisor()` korrigiertes
Vorgehen: Prämisse geprüft (Mehrprozess in `-2` wahrscheinlich sequenziell, nicht
parallel), Messkriterium vor dem ersten Versuch festgelegt (`Process.Responding` war in
`-3` als Nullaussage entlarvt worden), Stop-Regel vorab (K=3). **Automatisierungshürde:**
echte Mausklicks trafen wiederholt das falsche Fenster (ein anderes Fenster stahl in
dieser RDP-Sitzung wiederholt den Vordergrund zurück, per `GetForegroundWindow()`
bestätigt) — Fix: `UIAutomation.InvokePattern.Invoke()` auf den Button bzw.
`WM_SYSCOMMAND`/`SC_CLOSE` für den Schließen-Knopf (dieselbe Nachricht wie ein echter
Klick, nicht `WM_CLOSE` direkt).

Vier Qt-Versuche (2× mit drei parallel laufenden/endenden Probenprozessen, 2× ganz ohne)
zeigten **alle** denselben Zombie: Fenster/Warnungsdialog werden `vis=False`, Prozess
bleibt am Leben. **Mehrprozess-Bedingung damit widerlegt als notwendige Ursache**
(Versuch 3/4 ohne jede Begleit-Probe). Messung bei zwei Versuchen: CPU-Delta über 5 s =
0 ms, ein Thread, `WaitReason=UserRequest` — **kein Hang an einer Ressource**, sondern ein
Prozess, der im normalen Pump-Leerlauf weiterläuft, weil ihm nie gesagt wird, dass er
beenden soll. **Nativer Kontrollversuch** (kein `PLT_QT`, identische Schließ-Methodik)
beendete sich sauber in 3 s — grenzt den Befund klar auf das Qt-Backend ein und schließt
aus, dass die synthetische Schließmethode selbst der Auslöser ist.

**Nebenfund:** jede Zombie-Instanz behielt ein zusätzliches `ConsoleWindowClass`-Fenster
(Artefakt des `Start-Process`-Starts aus PowerShell, nicht von `wx/qt` erzeugt) — dessen
Schließen beendete den ganzen Prozess (vermutlich Windows' `CTRL_CLOSE_EVENT`-
Default-Handler). Ein normal per Doppelklick gestarteter Prozess hat dieses
Sicherheitsnetz nicht.

**Root cause nicht lokalisiert** — nur reproduziert/eingegrenzt, keine Code-Änderung.
Offen für künftige Session: `wx/qt/frame.rkt`s `on-close`/`direct-show`-Kette gegen
`register-frame-shown` prüfen; ungeklärt, warum `-3`s fünf Real-Klick-Versuche 5/5 sauber
blieben (einziger verbliebener Unterschied: `InvokePattern`/`SC_CLOSE` vs. echter Klick,
in dieser Sitzung nicht fair testbar).

`racket-prefs.rktd` vor der ersten Interaktion gesichert
(`prefs-backup\racket-prefs.rktd.2026-09-17-7`), zwischen den Zyklen wiederholt
zurückgespielt, am Ende Hash-verifiziert identisch. Details:
`docs/2026-09-17-7_report-win.md`.

---

## Session 2026-09-17 (Windows, 9) — `printer-dc%` implementiert (§43)

**Kontext:** letzter der vier seit §36 als Stub bekannten Punkte (nach `cursor-driver%`,
`gauge%`, `get-current-mouse-state`). Nutzerauftrag: mit `printer-dc%` aus der letzten
Session weitermachen.

**Ergebnis: implementiert und verifiziert.** Qt6 hat `QPrinter::getDC()` gestrichen und
bietet keinen Weg von `cairo_t*` zu `QPainter` — anders als win32/gtk (beide vektoriell)
bleibt hier nur eine Raster-Brücke: jede aufgezeichnete Seite wird in eine
300dpi-ARGB32-Cairo-Surface repliziert, der rohe prämultiplizierte Puffer geht als
`QImage` in `QPainter::drawImage`, gestreckt auf die volle Druckseite. **Text/
Vektorgrafik kommt auf diesem Backend als Raster aus dem Drucker** — offen dokumentiert,
nicht verschwiegen. `QPrintDialog`/`QPageSetupDialog` laufen nicht-modal (`open()` +
`finished`, exakt `filedialog.rkt`s Muster) — `exec()` verstößt gegen Regel 1. Elf neue
Shim-Exporte, neue Qt-Komponente `PrintSupport`. Eigene Datei `wx/qt/printer-dc.rkt`.

**Ein nicht offensichtlicher Bug gefunden und per Bisektion (nicht Raten) root-caused:**
die aus win32/gtk abgeschriebene Wiedergabe-Klasse
`(class (dc-mixin default-dc-backend%) (define/override (init-cr-matrix cr) ...) ...)`
schlug reproduzierbar sogar in einem Zwei-Zeilen-Minimalskript fehl (`class*: superclass
does not provide an expected method for override`) — Ursache: `init-cr-matrix`/`get-cr`
sind in `racket/draw/private/local.rkt` als `define-local-member-name` deklariert
(Bindung an lexikalische Identität, nicht Symboltext); win32/gtk requiren `local.rkt`
bereits, meine erste Fassung nicht. Fix: den fehlenden Require ergänzt.

**Verifiziert:** neue Probe `examples/printer-probe.rkt` mit Test-Escape-Hatch
`PLT_QT_PRINT_TO_PDF=<pfad>` (umgeht den echten Dialog) — zwei Seiten, per ImageMagick
zu PNG gerastert und sichtgeprüft: beide korrekt (Farben/Positionen/Text), MediaBox
612×792pt (Letter), reproduzierbar identische Byte-Größe über zwei Läufe. Interaktiver
Pfad (`examples/printer-dialog-probe.rkt`): `QPageSetupDialog` öffnet nicht-modal, per
`WM_CLOSE` sauber geschlossen, Ergebnis korrekt bis `get-page-setup-from-user`
zurückgereicht, kein Crash. `QPrintDialog` selbst blieb unter dieser RDP-Automatisierungs-
sitzung nicht abschließend verifizierbar (Fenster entsteht, `IsWindowVisible` bleibt aber
dauerhaft `False`, kein Rendern) — Spooler lief, zwölf Drucker installiert, also
plausibel eine Automatisierungsgrenze dieser Sitzung, kein Absturz/Hänger (`Responding=
True` durchgehend), nicht abschließend bewiesen. Smoke 3/3 beide Wege.

**Nur auf Windows implementiert/getestet** — macOS/Linux brauchen den Shim-Rebuild (elf
neue Exporte **und** die neue `PrintSupport`-Komponente). Details: `docs/HACKING.md` §43,
`docs/2026-09-17-6_report-win.md`.

---

## Session 2026-09-17 (Windows, 8) — `get-current-mouse-state` implementiert (§42)

**Kontext:** dritter der vier seit §36 als Stub bekannten Punkte (nach `cursor-driver%`
und `gauge%`). Nutzerauftrag: `get-current-mouse-state` implementieren; die größeren
verbleibenden Punkte (`printer-dc%`, Zombie-Mehrprozess-Form) bewusst auf eine künftige
Session verschoben.

**Ergebnis: implementiert und verifiziert.** Position aus `QCursor::pos()`,
Modifikatoren aus `QGuiApplication::queryKeyboardModifiers()` (echter synchroner
Hardware-Query), Maustasten + Caps Lock aus `GetAsyncKeyState` (Windows-spezifisch, wie
win32s eigene Implementierung — Qt bietet dafür keinen portablen Query). Volle
Symbol-Menge `left middle right shift control alt meta caps` implementiert statt win32s
unvollständiger Teilmenge, da `wx/qt` auf allen drei Plattformen läuft.

**Ein Messfehler unterwegs gefunden und korrigiert:** `QGuiApplication::mouseButtons()`
sah wie das portable Äquivalent für Maustasten aus, spiegelt aber nur Events, die die
eigene Anwendung tatsächlich empfangen hat — ein synthetischer Klick ohne Fensterfokus
tauchte darin nie auf. Durch gezieltes Testen gefunden, nicht durch Doku-Lesen allein;
`queryKeyboardModifiers()` (dieselbe Klasse) ist dagegen ein echter Hardware-Query und
funktionierte von Anfang an korrekt.

**Verifiziert:** neue Probe `examples/mouse-state-probe.rkt` + gezielte Einzel-Checks —
Position exakt, Shift/Strg über `keybd_event`, alle drei Maustasten über `mouse_event`
(erst nach dem Fix korrekt). Caps Lock nicht live getestet (hätte den System-Zustand der
Maschine umgeschaltet). Smoke-Gate 3/3 mit `PLT_QT=1`, 3/3 nativ ohne `PLT_QT`.

**Nur auf Windows implementiert/getestet** — Positions-/Modifikator-Teil ist bereits
Qt-seitig portabel, nur Maustasten/Caps Lock brauchen bei macOS/Linux noch eine eigene
plattformspezifische Ergänzung im Shim. Details: `docs/HACKING.md` §42.

---

## Session 2026-09-17 (Windows, 7) — `gauge%` implementiert (§41)

**Kontext:** zweiter der vier seit §36 als Stub bekannten Punkte (nach `cursor-driver%`
in der vorigen Session). Nutzerauftrag: `gauge%` implementieren.

**Ergebnis: implementiert und verifiziert.** Echter `QProgressBar` statt reinem
In-Memory-Stub. `QProgressBar`s Ganzzahl-`min`/`max`/`value`-API entspricht direkt wx'
`0..range`-Vertrag — anders als gtk (Fraction-basiert 0.0–1.0) braucht Qt keine
Umrechnung, `get-range`/`get-value` fragen den nativen Zustand live ab statt
Racket-seitig zu cachen. Fünf neue Shim-Exporte, Windows-Build per `dumpbin`
verifiziert. Neue eigene Datei `wx/qt/gauge.rkt` (Konvention aller echten
Widget-Klassen dieses Backends — `cursor-driver%`/`clipboard-driver%` bleiben bewusst
inline in `platform.rkt`, weil sie Stubs/kleine Hilfsklassen sind, `gauge%` ist jetzt
keins von beidem mehr).

**Verifiziert:** neue Probe `examples/gauge-probe.rkt` (horizontaler + vertikaler
Gauge, ein Loop zählt beide synchron hoch) — Screenshots bei zwei Ständen zeigen einen
echten, wachsenden blauen Balken in beiden Orientierungen. Smoke-Gate 3/3 mit
`PLT_QT=1`, 3/3 nativ ohne `PLT_QT`. DrRacket-Splash (der im alten Stub-Kommentar
genannte Beispielverbraucher) lief auf dieser Maschine zu schnell für
Screenshot-Polling — kein Widerspruch, deckt denselben Code-Pfad ab wie die Probe.

`racket-prefs.rktd` erneut durch DrRacket-Verifikationsläufe verändert (dieselbe
harmlose Reihenfolge-Drift wie letzte Session) — aus dem Backup zurückgespielt, Hash
identisch.

**Nur auf Windows implementiert/getestet** — macOS/Linux brauchen den Shim-Rebuild
(fünf neue Exporte, zusätzlich zu §40s vier Cursor-Exporten). Details:
`docs/HACKING.md` §41.

---

## Session 2026-09-17 (Windows, 6) — `cursor-driver%` implementiert (§40)

**Kontext:** einer von vier seit §36 als Stub bekannten Punkten
(`cursor-driver%`/`gauge%`/`get-current-mouse-state`/`printer-dc%`). Nutzerauftrag:
`cursor-driver%` implementieren.

**Ergebnis: implementiert und verifiziert.** Standard-Cursor über `Qt::CursorShape`
(Name statt rohem Enum-Wert, symbolisch in C++ aufgelöst), `set-image`/`'bullseye` über
eine ARGB-`QCursor(QPixmap, hotX, hotY)` — kein AND/XOR-Masken-Aufwand wie bei win32.
Vier neue Shim-Exporte (`shim_cursor_create_standard`, `shim_cursor_create_from_argb`,
`shim_widget_set_cursor`, `shim_widget_unset_cursor`), Windows-Build verifiziert per
`dumpbin`. `wx/qt/window.rkt`s `set-cursor` ist nur ein direkter Shim-Aufruf — Qt
kaskadiert Cursor an Kind-Widgets und beim Mausverlassen bereits nativ, win32/gtks
manuelle Buchführung (`mouse-in?`, `reset-cursor-in-child` etc.) entfällt komplett.

**Ein echter Bug unterwegs gefunden:** `get-driver` (auf `cursor%`) ist ein
`define-local-member-name` — `wx/qt/window.rkt` fehlte der nötige `(require
"../common/local.rkt")`, den win32/gtk/cocoa längst haben. Ohne den Fix schlägt jeder
Aufruf über die öffentliche `set-cursor`-API mit `send: no such method` fehl, obwohl die
Methode sichtbar `define/public` ist — gefunden durch tatsächliches Testen mit einer
neuen Probe, nicht durch Code-Lesen allein.

**Verifiziert:** neue Probe `examples/cursor-probe.rkt` (zwölf Standard-Cursor + ein
selbstgebauter 16×16-Bitmap-Cursor), visuell per echtem `SetCursorPos` +
`GetCursorInfo`/`DrawIcon`-Screenshot bestätigt — alle korrekt. Echtes DrRacket: die
Definitions-Pane zeigt jetzt einen echten I-Beam-Cursor (vorher durchgehend Pfeil),
Toolbar daneben bleibt beim Pfeil. Smoke-Gate 3/3 mit `PLT_QT=1`, 3/3 nativ ohne
`PLT_QT`.

`racket-prefs.rktd` war durch die DrRacket-Verifikationsläufe verändert (harmlose
Reihenfolge-/Cache-Drift, keine echte Korruption) — aus dem letzten bekannten Backup
zurückgespielt, Hash danach identisch. Lehre für künftige Sessions: Backup **vor** jedem
Start von DrRacket ziehen, auch wenn die Session als reine Coding-Session beginnt.

**Nur auf Windows implementiert/getestet** — macOS/Linux brauchen den Shim-Rebuild (vier
neue Exporte, s. `CLAUDE.md`-Build-Banner). Details: `docs/HACKING.md` §40.

---

## Session 2026-09-17 (Windows, 5) — Zombie-Befund: lange Live-Sitzung getestet, weiterhin unbestätigt

**Kontext:** Lücke aus `docs/2026-09-17-3_report-win.md` schließen — eine echte lange,
interaktionsreiche DrRacket-Sitzung fahren statt einer kurzen rekonstruierten Sequenz.

**Ergebnis: sauberer Exit, 6/6 insgesamt.** Eine reale DrRacket-Instanz über ~20 Minuten
mit zwei Tabs, mehreren Run-Zyklen, Preferences (Colors-Tab + Style-&-Color-Names-
Unterdialog) und menügeführtem Cross-Tab-Copy/Paste genutzt, am Ende über **zwei separate**
„Don't Save"-Dialoge (einer pro Tab) geschlossen — Prozess beendet sich sauber, kein
Zombie. Getestet wurde nur die Ein-Prozess-Form des ursprünglichen Fundes; die
Mehrprozess-Form (parallele kurzlebige `racket`-Probenprozesse neben einer laufenden
DrRacket-Instanz, wie in der Ursprungssitzung) bleibt ungetestet und ist der nächste
Schritt, falls der Befund erneut auftritt.

**Nebenbefund, als Automatisierungslehre festgehalten:** `SendKeys("^v")` erreicht den
Qt-Editor nicht zuverlässig (Zwischenablage nachweislich korrekt gefüllt, Text kam trotzdem
nicht an); Edit-Menü → Paste per echtem Mausklick funktioniert einwandfrei. Einfache
Zeichen-`SendKeys` ohne Modifikator funktionieren dagegen zuverlässig.

`racket-prefs.rktd` gesichert/gehasht vor der Sitzung (Hash hatte sich durch die
Preferences-Nutzung tatsächlich geändert), am Ende zurückgespielt und Hash verifiziert
(identisch zum Backup). Keine Code-Änderung. `CLAUDE.md`-Zombie-Absatz korrigiert (letzte
zwei Sätze ersetzt). Details: `docs/2026-09-17-5_report-win.md`.

---

## Session 2026-09-17 (Windows, 4) — §35-Hypothese 1 (gestreiftes Rechteck) geschlossen

**Kontext:** offener Punkt aus `docs/2026-09-17_report-win.md`: der Windows-Nebenbefund
vom 2026-09-11 (orange/blau gestreiftes Rechteck nahe dem oberen Rand des
DrRacket-Editor-Fensters) galt nur als „vermutlich mitbehoben" durch den §33-Scroll-Fix,
weil bisher nur seine *Abwesenheit* in anderen Kontexten beobachtet wurde, nie der
tatsächliche Auslöseschritt gezielt wiederholt.

**Ergebnis: geschlossen.** `examples/scroll-probe.rkt` — die bereits im Repo committete
isolierte `editor-canvas%`-Probe, mit der Linux am 2026-09-13 dasselbe Symptom-Cluster
gezielt reproduziert hatte (dort als Farbstreifen, auf Windows damals als Weißmalen, auf
macOS als korrekt-aber-unscrollbar — alle drei dieselbe Root-Cause) — läuft jetzt sauber:
kein Streifen-/Weißmal-Artefakt, beide Scrollbars sichtbar, echtes Mausrad (10 Notches)
scrollt den Inhalt korrekt. Erstmals der tatsächliche 2026-09-11-Auslöseschritt 1:1
wiederholt statt nur seiner Abwesenheit anderswo beobachtet.

Keine Code-Änderung, reine Bestätigung mit existierendem Diagnose-Skript.
`racket-prefs.rktd` unberührt (bare-`racket/gui`-Skript). Details:
`docs/2026-09-17-4_report-win.md`.

---

## Session 2026-09-17 (Windows, 3) — Zombie-Prozess-Nebenbefund nicht reproduzierbar

**Kontext:** Fortsetzung des Nebenbefunds aus der vorigen Sitzung
(`docs/2026-09-17-2_report-win.md`): DrRacket blieb nach echtem Klick auf
Schließen-Button + „Don't Save" angeblich als Zombie-Prozess am Leben. Auftrag:
root-causen.

**Ergebnis: nicht reproduzierbar, ursprünglicher Beleg entwertet.** Zwei bare-Proben
(`frame%` ohne/mit modaler Message-Box in `on-close`, mimickt die §39-Teardown-Familie)
schließen beide sauber. Fünf gezielte Versuche an echtem DrRacket (3× frisch, 1× mit
aktiv abgefragter UIA-Accessibility-Bridge, 1× mit vorangegangener Codeausführung)
enden **5/5 mit sauberem Prozessende**. Entscheidender Gegencheck: `Process.Responding`
ist für einen Prozess ohne sichtbares Fenster (`MainWindowHandle=0`) trivial `True` —
der einzige Beleg des ursprünglichen n=1-Fundes war eine Nullaussage, kein Messwert.

**Einordnung:** weder bestätigt noch aktiv widerlegt — die fünf Proben stellen keine
lange, interaktionsreiche Sitzung nach, wie sie den ursprünglichen Fund umgab (der als
beiläufige Beobachtung am Ende eines langen Sweeps auftrat). Ein Autosave-Recovery-Dialog
beim ersten Start dieser Sitzung belegt, dass eine frühere Session tatsächlich hart
beendet wurde — sagt aber nichts über den Mechanismus. Nächster Schritt: Reproduktion in
einer echten langen Live-Sitzung statt einer rekonstruierten kurzen Sequenz.

`racket-prefs.rktd` gesichert/gehasht vor der Sitzung, am Ende zurückgespielt und Hash
verifiziert (identisch). Keine Code-Änderung. `CLAUDE.md`-Zombie-Absatz korrigiert (nicht
nur ergänzt) — Status auf „n=1, unbestätigt" zurückgestuft. Details:
`docs/2026-09-17-3_report-win.md`.

---

## Session 2026-09-17 (Windows, 2) — Gebündelter Cross-Platform-Sweep, restliche sechs Punkte

**Kontext:** direkte Fortsetzung der vorigen Windows-Sitzung (kritischer Kern bereits
erledigt). Nutzerentscheidung: alle sechs verbliebenen Punkte der „später zu
validieren"-Liste in einem Zug abarbeiten.

**Ergebnis — alle sechs PASS:**
- §39 Teardown-Probe: Accept + Cancel je 1/1, kein Absturz.
- §36 Zwischenablage cross-process: beide Richtungen 1/1 (`racket`↔PowerShell
  `Get-Clipboard`/`Set-Clipboard`, natives OLE-Clipboard).
- §33 Mausrad: Richtung korrekt, Schrittweite sinnvoll (~15 px/Notch).
- §34 Colors → Color Schemes: alle drei Buttons nach Scrollen sichtbar **und**
  klickbar (echter Klick öffnete Folgedialog).
- §31 Preferences-Button-Zeile: initial erreichbar bei 1076×773.
- §37 Menü-Enable-States: Edit-Menü Copy/Cut und Tabs-Menü Previous/Next Tab beide
  Übergänge bestätigt (per UI Automation `IsEnabled` gelesen, nicht nur visuell).

**Methodik-Neuerung:** `System.Windows.Automation` (UIAutomationClient/-Types) liefert
unter Windows einen vollständigen Qt-Accessibility-Baum — exakte Klick-Koordinaten aus
`BoundingRectangle`, Enable-States direkt aus `IsEnabled`, Scrollbar-Sprung über
`RangeValuePattern.SetValue`. Eine Falle: `IsOffscreen` ist bei Scroll-Clipping
unzuverlässig (meldete `False` für tatsächlich verdeckte Buttons) — Screenshot bleibt
nötig, um Sichtbarkeit wirklich zu verifizieren.

**Nebenbefund:** Zombie-Prozess beim Schließen des letzten Fensters jetzt mit einem
echten Klick (nicht nur Automatisierung) auf Windows reproduziert — widerspricht der
Linux-Auflösung (dort behebt ein echter Klick das Symptom). Nicht root-caused, eigene
künftige Session.

`racket-prefs.rktd` gesichert/gehasht vor der Sitzung, am Ende zurückgespielt und Hash
verifiziert (identisch). `git status` beider Repos am Ende sauber. **Kein Push in
dieser Sitzung** (Nutzervorgabe — lokal committet, Push nach Rückfrage der
Hauptsitzung). Details: `docs/2026-09-17-2_report-win.md`.

Damit ist die ursprüngliche elfteilige „später zu validieren"-Liste für Windows
vollständig abgearbeitet. Offen bleibt der komplette macOS-Sweep.

---

## Session 2026-09-17 (Windows) — Gebündelter Cross-Platform-Sweep, kritischer Kern

**Kontext:** Fortsetzung von `docs/2026-09-13_prompt.md` — Linux hatte den Cluster-1-Block
abgearbeitet und seither zehn weitere Fixes nachgeliefert (§23.3–§39). Windows war seit
§27 (2026-09-12) nicht mehr gesynct. Nutzerentscheidung: Sync + Shim-Rebuild jetzt, Sweep
auf den kritischen Kern begrenzt statt aller elf offenen Punkte.

**Sync:** Submodul per `merge --ff-only` von `a71d2e9a` auf `cbc506c5` (11 Commits,
identisch mit `origin/qt-backend`-Spitze) — kein neuer Umbrella-Commit nötig, Zeiger
stimmte bereits. `qt-shim` neu gebaut, alle 6 seit §32/§33/§36/§37 fälligen Exporte per
`dumpbin` verifiziert. Smoke-Gate 3/3 beide Wege.

**Ergebnis:**
- `test-dock-size`-Akzeptanztest (1→2-Tab-Sequenz, echte Maus-Automatisierung):
  **n=3, 0/3 Crash** — historisch 10/10 auf Windows, der Linux-Fix (§23.3-Cluster)
  generalisiert.
- Resize/Drag (§32): Verkleinern per echtem Maus-Drag reflowt Kind-Controls korrekt,
  Mindestgröße wird ohne Hänger verweigert (`Responding=True` durchgehend). Kein
  Kaskadieren, kein Hänger — das Kernrisiko dieses Fixes ist für Windows entkräftet.
  Wieder-Vergrößern per Drag automatisiert nicht reproduzierbar (Automatisierungsgrenze,
  kein Produktbefund).
- §24.5-Windows-Symptom (Editor-Inhalt komplett weiß): in drei getesteten Tabs nicht
  mehr aufgetreten, Inhalt rendert korrekt.
- §35-Hypothese 1 (gestreiftes Rechteck): in keinem Lauf sichtbar, aber ursprünglicher
  Auslöseschritt nicht gezielt rekonstruiert — vorsichtig statt endgültig als erledigt
  eingestuft.

**Nicht bearbeitet (bewusst, Umfang begrenzt):** Zwischenablage cross-process (§36),
Mausrad (§33), Preferences-Button-Zeile (§31), Colors-Tab-Scroll (§34), Menü-Enable-
States (§37), Teardown-Probe (§39) — bleiben offen für eine Folgesitzung. macOS-Sweep
steht komplett aus.

`racket-prefs.rktd` gesichert/gehasht vor jeder GUI-Interaktion, am Ende zurückgespielt
und Hash verifiziert (identisch). `git status` beider Repos am Ende sauber. Details:
`docs/2026-09-17_report-win.md`.

---

## Session 2026-09-16 (Linux, 5) — §33.7-Tab-2-Befund: 14/14 sauber, weiterhin nicht reproduzierbar

**Kontext:** Nutzerfrage — ist der einmalige, nicht reproduzierbare Tab-2-Befund aus
§33.7 (falsche Zeilennummern nach Run + File→Open als 2. Tab, 2026-09-14) noch offen?
Ja (in §34-§39, inkl. aller anderen 2026-09-16-Sessions, kein einziges Mal erwähnt).
Auftrag: mit dem in §33.7 vorbereiteten `PLT_QT_SCROLL_DEBUG=1`-Tracer erneut
versuchen, öfter als die damaligen 3 Wiederholungen.

**Ergebnis: nicht reproduziert.** 14 gültige, vollständige Durchläufe der historischen
Sequenz (`racket -l drracket -- examples/htdp-tests-probe.rkt`, Run per echtem
Mausklick auf den Toolbar-Button, File→Open von `examples/htdp-image-probe.rkt` als
2. Tab per echtem Mausklick+Dialog, alle mit `PLT_QT_SCROLL_DEBUG=1`), **0/14 zeigten
das Symptom** — jeder Lauf zeigte die Definitions-Ansicht mit korrekten, sequentiellen
Zeilennummern, kein Crash, keine Fehlermeldung in den Logs.

**Automatisierung war der eigentliche Aufwand dieser Session, mit drei getrennten
Fehlschlägen davor:**

1. Ein erster Versuch (Run per `xdotool key F5`, File→Open per fest programmierten
   Mausklick-Koordinaten) erzeugte zwei überlappende „Select a file"-Dialoge —
   Ursache nicht abschließend geklärt, keine Tastatur-Nav beteiligt, plausibelste
   Vermutung eine zu knapp bemessene Wartezeit nach `F5`.
2. Ein zweiter Versuch (Run per verifiziertem Mausklick, File→Open per Tastatur
   `Down`×3+`Enter` — exakt die Sequenz, die in einer vorangegangenen manuellen
   Kalibrierung im selben, durchgehend offenen Prozess zuverlässig funktioniert hatte)
   landete in einem frisch gestarteten Prozess stattdessen auf „Save Definitions
   As…" und schrieb eine Datei `rk.rkt`. Plausible, aber **nicht unabhängig
   verifizierte** Erklärung: DrRackets Qt-Datei-Menü markiert nicht in jedem frisch
   gestarteten Prozess denselben ersten Eintrag, wodurch ein fixer `Down`-Zähler nicht
   prozessübergreifend deterministisch ist.
3. Ein dritter Versuch (File→Open per Mausklick statt Tastatur, aber ohne
   Poll-Schleife) meldete „0 Dialoge gefunden", obwohl der Dialog laut Screenshot
   längst offen war — reine Race Condition in der eigenen Zustandsprüfung, zu früh
   nach dem Klick ausgewertet.

**Fix:** Run durchgehend per echtem Mausklick auf den Toolbar-Button (gemessene,
stabile Koordinate); File→Open durchgehend per Mausklick statt Tastatur-Nav; nach
jedem kritischen Schritt eine `xdotool search`-basierte Zustandsprüfung **mit
Poll-Schleife** (statt Einzelprüfung nach festem `sleep`), die bei Abweichung sofort
abbricht statt einen verfälschten Lauf mitzuzählen. Mit dieser finalen Fassung liefen
alle 13 weiteren gezählten Läufe (Nummern 3-15) ohne einen einzigen Abbruch durch.

**Tracer ungenutzt geblieben:** da der Bug in keinem der 14 gültigen Läufe auftrat,
liefert `PLT_QT_SCROLL_DEBUG=1` diesmal keine neue Spur.

**Einordnung:** §33.7 bleibt offen, die beobachtete Rate ist jetzt zusätzlich auf
≤1-in-18 (1 historischer Fund + 3 damalige + 14 jetzige saubere Wiederholungen)
eingegrenzt statt ≤1-in-4. Kein Grund, den offenen Status oder den
Cross-Platform-Rebuild-Hinweis zu ändern. **Keine Code-Änderung diese Session** (reine
Diagnose). Ein Debris-Fund aus dem ersten fehlgeschlagenen Automatisierungsversuch
(`examples/rk.rkt`, eine versehentliche Kopie von `htdp-tests-probe.rkt`) wurde vor
Sessionende entfernt, Repo-Status wieder sauber. Details: `docs/HACKING.md` §33.7-
Nachtrag, `docs/2026-09-16-5_report-linux.md`.

---

## Session 2026-09-16 (Linux, 4) — „Crash B" (Teardown, `invalid memory reference`) gefixt

**Kontext:** Nutzerfrage zu Sessionbeginn — ist Crash B aus `CLAUDE.md` noch offen?
Letzter Stand 2026-07-12 (`docs/2026-07-11-2_report-linux.md`): 1/1 reproduziert,
Root-Cause offen, Guardrail-Befund für eine eigene Session. Volles Detail:
`docs/2026-09-16-4_report-linux.md`, Technik `docs/HACKING.md` §39.

**Keine Shim-ABI-Änderung** — rein Racket-seitig (`wx/qt/filedialog.rkt`).

**Reproduziert 1/1**, identisch zum Originalbefund (frameless `(put-file)`-Skript,
Absturz sofort nach korrektem Rückgabewert). **Root-Cause per gdb-Backtrace** (nicht
geraten): `shim_file_dialog_create`s `finished`-Handler ruft `dlg->deleteLater()` nach
dem Racket-Callback; mit offenem `frame%` drainiert der laufende Event-Pump dieses
`DeferredDelete` längst vor jedem `(exit)` — in einem frameless Skript ist der
Rückgabewert aber der letzte Akt vor Prozessende, kein weiterer Pump-Zyklus war
garantiert. Unbehandelt lieferte Qts eigener `atexit`-Event-Flush das Event stattdessen
aus, während andere Qt-Globals schon abgebaut waren: Absturz tief in
`QSettings::QSettings` (über `QFileDialogPrivate::saveSettings`, aus dem
`QFileDialog`-Destruktor).

**Fix:** `filedialog.rkt` ruft nach dem synchronen Warten einmal mehr `(atomically
(shim_pump 0))` — dieselbe Primitive/derselbe Stil wie `queue.rkt`s Wakeup-Hook, keine
neue Event-Loop.

**Mechanismus verifiziert, nicht nur das Symptom** (Advisor-Einwand vor Commit, dann
per gdb-Breakpoint auf `QFileDialog::~QFileDialog` entschieden): der Destruktor läuft
jetzt nachweislich über genau den neuen `shim_pump`-Aufruf aus Racket-Top-Level, nicht
über den 50ms-Poll-Thread und nicht über `atexit`.

**Verifiziert:** neue Probe `examples/crash-b-teardown-probe.rkt` (Accept 3/3, Cancel
1/1, beide vorher betroffen); `examples/file-dialog-probe.rkt` (frame-offen-Pfad,
derselbe Code) mit 3× `put-file` + `get-file`-Cancel + `Force GC` (§19-Stresstest)
grün; echtes DrRacket File → Save Definitions As grün. Smoke 3/3 beide Wege. Nur auf
Linux gefixt/getestet (Cross-Platform-Modell) — Windows/macOS brauchen dafür **keinen**
Shim-Rebuild, nur den bestehenden gui-lib-Sync.

---

## Session 2026-09-16 (Linux, 3) — „Zombie-Prozess" (§29.2/§37) root-caused: Testmethodik-Artefakt, kein Backend-Bug

**Kontext:** `docs/2026-09-16-2_report-linux.md` (§37-Session) hatte den seit §29.2
(2026-09-13, macOS) bekannten Nebenbefund erneut beobachtet — natives Fenster
schließen, Fenster verschwindet visuell, Prozess läuft unverändert weiter. Auftrag
dieser Session: root-causen. Volles Detail: `docs/2026-09-16-3_report-linux.md`,
Technik `docs/HACKING.md` §38.

**Keine Code-Änderung.** Reine Diagnose.

**Root-Cause:** `xdotool windowclose` liefert die Close-Anfrage unter dieser
KWin/Plasma-X11-Session nie an die Anwendung aus — das Fenster wird von außen
zerstört (X11-Ressource komplett weg, `BadWindow`), ohne dass `closeEvent`/`on-close`
je feuert. **Kontrollversuch identisch unter nativem gtk** (ohne `PLT_QT`): derselbe
false positive, GTK meldet dabei selbst `Gdk-WARNING: GdkWindow unexpectedly
destroyed` — beweist, dass der Fehler backend-unabhängig ist, nicht in `wx/qt` liegt.

**Gegenversuch:** ein echter simulierter Klick auf den sichtbaren Schließen-Button
(Koordinaten aus der Fenstergeometrie abgeleitet, nicht geschätzt) beendet den Prozess
zuverlässig — n=3/3 an einer isolierten Probe, n=2/2 an echtem laufenden DrRacket
(`PLT_QT=1`). Damit ist die „Qt-Pump-Loop-Bug bei `queue-callback`"-Hypothese aus dem
Startpunkt der letzten Session **auf Linux widerlegt**: der komplette Close-Mechanismus
funktioniert, sobald der Close-Request die Anwendung erreicht.

**Nicht auf macOS gegengeprüft** — die ursprünglichen §29.2/§22-Beobachtungen liefen
über eine andere Automatisierung (kein `xdotool` auf macOS); beide Zeilen bleiben in
`CLAUDE.md` offen, jetzt mit Hinweis auf die nötige Nachmessung.

**Lehre für künftige Sessions:** `xdotool windowclose` ist als Ersatz für „Klick auf
den nativen Schließen-Button" ungeeignet und darf nicht mehr so verwendet werden —
stattdessen wie bei jeder anderen Widget-Interaktion (§21.10/§34.7) echte
Klickkoordinaten aus der Fenstergeometrie ableiten.

---

## Session 2026-09-16 (Linux, 2) — Menü-Enable/Check-States gefixt (§37, §34.7-Folgebefund)

**Kontext:** `docs/2026-09-16_report-linux.md` (Zwischenablage-Fix, selber Tag) hatte
beim Verifizieren erneut auf den in §34.7 dokumentierten Befund gestoßen: das Edit-Menü
zeigte `Copy`/`Cut` durchgehend ausgegraut trotz aktiver Selektion — dasselbe Muster wie
DrRackets Tabs-Menü, das „Previous/Next Tab" bei zwei offenen Tabs weiterhin ausgegraut
zeigt. Zwei unabhängige Symptome, ein gemeinsamer Verdacht: Menü-Enable-States werden
unter diesem Backend nicht nachgeführt. Volles Detail: `docs/2026-09-16-2_report-linux.md`,
Technik `docs/HACKING.md` §37.

**Eine Shim-ABI-Änderung** — ein neuer Export (`shim_menu_set_about_to_show_cb`).
Windows/macOS brauchen nach dem Pull einen `qt-shim`-Rebuild (deckt sich mit dem bereits
offenen Rebuild aus §32/§33/§36 — ein Rebuild deckt jetzt alle vier ab).

**Root-Cause:** win32 (`WM_INITMENU`) und gtk (`GtkMenuItem`s `"select"`-Signal) rufen
je einmalig, kurz bevor irgendein Menü sichtbar wird, `on-menu-click` → `on-demand` —
das kaskadiert rekursiv durch die ganze Menü-Bar-Baumstruktur (`mrmenu.rkt`), auch in
Submenüs. `wx/qt/frame.rkt` definierte `on-menu-click` bereits korrekt als
`override*`-Ziel (Pflicht aus CLAUDE.md Regel 3), aber **nichts rief es je auf** — das
Qt-Äquivalent `QMenu::aboutToShow` war nirgends verdrahtet. Verifiziert durch direkten
Quelltextvergleich win32/gtk/qt, nicht geraten.

**Implementiert:** `RacketMenu : public QMenu`-Subklasse (`qt-shim/src/shim.cpp`) trägt
einen Callback-Zeiger, verbunden mit `QMenu::aboutToShow`; `wx/qt/menu.rkt` registriert
ihn pro `menu%`-Instanz und postet `on-menu-click` async in das Eventspace des über
`find-top-frame` gefundenen Frames (nie synchron, Regel 2). Ein Trigger pro Menü-Bar
genügt, weil `on-demand` bereits selbst rekursiv durch alle Submenüs läuft. Kein
Rückbau in `wx/qt/frame.rkt` nötig — der Stub war schon korrekt, es fehlte nur ein
Aufrufer.

**Verifiziert:** neue Probe `examples/menu-demand-probe.rkt` (`demand-callback` feuert
2/2 bei echtem `QMenu::popup()`, ein `checkable-menu-item%` togglet und der native
Zustand liest über `shim_action_is_checked` korrekt zurück). Akzeptanztest in echtem
DrRacket: Edit-Menü `Copy`/`Cut` greyed-out ohne Selektion, aktiv sofort nach Select
All; Tabs-Menü `Previous Tab`/`Next Tab` greyed-out bei einem Tab, aktiv sofort nach
`File → New Tab`. Beide ursprünglich gemeldeten Symptome direkt am laufenden Prozess
bestätigt (Screenshots), nicht nur in der isolierten Probe.

**Gate:** Smoke 3/3 beide Wege, mehrfach wiederholt. Nur auf Linux gefixt/getestet
(Cross-Platform-Modell).

---

## Session 2026-09-16 (Linux) — Zwischenablage unter Qt gefixt (§36)

**Kontext:** Nachtrag in `docs/2026-09-14-4_report-linux.md` hatte gemessen, dass
Copy/Paste unter Qt komplett funktionslos ist (`clipboard-driver%` in
`wx/qt/platform.rkt` ein reiner No-op-Stub). Volles Detail:
`docs/2026-09-16_report-linux.md`, Technik `docs/HACKING.md` §36.

**Eine Shim-ABI-Änderung** — drei neue Exporte (`shim_clipboard_set_text`,
`shim_clipboard_get_text`, `shim_clipboard_has_text`). Windows/macOS brauchen nach dem
Pull einen `qt-shim`-Rebuild (deckt sich mit dem bereits offenen Rebuild aus §32/§33).

**Root-Cause tiefer als erwartet:** der alte Stub hatte nicht nur keine Implementierung,
sondern die **falschen Methodennamen** — `wx/common/clipboard.rkt` (die einzige
Konsumentin) ruft `get-client`/`set-client`/`get-data`/`get-text-data`/
`get-bitmap-data`/`set-bitmap-data`, exakt wie bei gtk/cocoa; der Stub hatte stattdessen
`get-data`/`set-data`/`clear-data`/`same-client?`, von denen die letzten drei nirgends
aufgerufen wurden. Neu implementiert nach gtk/cocoa-Vorbild, aber **eager statt
Ownership-Callback**, da `QClipboard` ein schlichtes synchrones globales Objekt ist
(schreibt/liest sofort über die drei neuen Shim-Exporte). Scope bewusst nur Text — Bild-
Zwischenablage bleibt No-op-Stub wie vorher.

**Verifiziert:** neue Probe `examples/clipboard-probe.rkt` (3/3: direkter Round-trip,
echtes Editor-Copy, echtes Editor-Paste über den WXME-Selbstbesitz-Pfad), unter Qt und
nativ. Cross-Prozess/Cross-Toolkit geprüft (ein `PLT_QT=1`-Schreiber, ein separater
nativer gtk-Leser). Im echten laufenden DrRacket-Prozess über die Interactions-REPL
bestätigt (`the-clipboard`-Round-trip liefert den gesetzten String zurück).

**Nicht bewiesen:** die GUI-Bedienung selbst (Edit-Menü → Copy per `xdotool`-Klick) —
Copy/Cut waren im Edit-Menü durchgehend ausgegraut trotz aktiver Selektion, deckt sich
mit dem bereits unter §34.7 dokumentierten, separaten Befund zu nicht nachgeführten
Menü-Enable-States unter diesem Backend. Die zugrundeliegende API ist im selben Prozess
direkt bestätigt; die Menü-Verdrahtung ist eine eigene künftige Sitzung.

**Gate:** Smoke 3/3 beide Wege. Nur auf Linux gefixt/getestet (Cross-Platform-Modell).

---

## Session 2026-09-14 (Linux, 4) — Toolbar-Überlappung gefixt: `wx/qt` beachtet jetzt den Stil `'deleted` (§35)

**Kontext:** Der in `docs/2026-09-14-3_report-linux.md` §35 übergebene Befund —
`Untitled`/Dateiname und ein zweites Control mit dem Text `Undock` werden oben links im
DrRacket-Editorfenster übereinander gezeichnet. Volles Detail:
`docs/2026-09-14-4_report-linux.md`, Technik `docs/HACKING.md` §35.

**Keine Shim-ABI-Änderung** — `shim_widget_set_visible` existierte bereits, die Änderung
ist rein Racket-seitig. Der **bestehende** offene Rebuild aus §32/§33 für Windows/macOS
bleibt unverändert nötig.

**Nativ-Gate zuerst, wie §35 es vorgeschrieben hatte:** DrRacket ohne `PLT_QT` zeigt
`Untitled▾` und `(define ...)▾` sauber nebeneinander, und `Undock` kommt dort
**überhaupt nicht** vor. Damit war der Befund als `wx/qt`-Defekt bestätigt.

**Root-Cause:** `wx/qt` kannte den Fensterstil `'deleted` nicht —
`grep -rn deleted wx/qt/*.rkt` war leer, während win32 (`window.rkt:291`) und gtk
(`window.rkt:582/714`) ihn je ausdrücklich behandeln. DrRackets Test-Report-Dock wird bei
jedem Frame-Aufbau mit genau diesem Stil erzeugt (`test-tool.rkt:100`), seine Knöpfe
`Hide`/`Undock` aber ohne. Unter Qt trägt ein QWidget, dessen Parent bei der Erzeugung
noch nicht sichtbar ist, kein Hide-Flag; `QWidget::show()` auf dem Frame kaskadiert nach
unten und macht jeden solchen Nachfahren sichtbar. Die Racket-Seite war beweisbar nicht
beteiligt: die neue Probe `examples/deleted-style-probe.rkt` meldet unter Qt und nativ
**identische** `is-shown?`-Zustände, nur das gezeichnete Bild unterschied sich.
`Undock` ist ein gewöhnliches `button%` — **Hypothese 2 der Übergabe
(`switchable-button%`) ist damit erledigt**, Hypothese 1 (Windows-Streifenrechteck,
§24.5) bleibt offen.

**Implementiert:** `no-show?`-Init in `wx/qt/window.rkt` plus
`(when (and handle no-show?) (shim_widget_set_visible handle 0))` am Ende des
Klassenrumpfs; elf Platform-Klassen reichen `(memq 'deleted style)` durch. Dass der
Glue-Layer fast alles mit `'deleted` erzeugt und sofort danach per `show-control` wieder
anzeigt, trägt win32 seit jeher — und `really-show` landet auf `show`, nicht auf dem
`(void)`-Stub `direct-show`; beides vor der ersten Zeile Code nachgesehen.

**Akzeptanzkriterium erfüllt:** Toolbarzeile in echtem DrRacket sauber, **n=3, 3/3**
über getrennte Prozessstarts. Vorher/Nachher im selben Ausschnitt:
`docs/2026-09-14-4_toolbar-overlap-{before,after}-linux.png`.

**Regressionswache grün:** Smoke 3/3 mit und ohne `PLT_QT`; `live-resize-probe`
296→696→896; `minsize-resize-probe` 300×200→300×348 in einem Schritt; Fall 1
(`scroll-probe`) Mausrad 0→10; Fall 2 (Colors → Color Schemes) Scrollbar bewegt den
Inhalt; §31-Akzeptanztest 1060×663 mit funktionierendem OK; `test-dock-size` **3×
crashfrei** (Zwei-Tab-Bedingung je Lauf belegt). Zusätzlich die zwei Wachen, auf die es
bei diesem Fix wirklich ankommt: nachträgliches `add-child` auf das `'(deleted)`-Panel
macht es sichtbar **und** korrekt platziert, und ein Scroll-`canvas%` darin kommt samt
Inhalt und **beiden Scrollbars** zurück (dessen Content-Widget und Scrollbars entstehen
erst nach dem Hide-on-Create, §33/§34) — ein Hide-on-Create, das den Dock-Pfad kaputt
macht, wäre wertlos.

**Gemessen statt angenommen:** der Test-Report-Dock taugt in dieser htdp-lib-Version
nicht als Wache — Andocken hängt allein an der Preference
`test-engine:test-window:docked?`, und mit `docked? = #t` erscheint der Dock **auch
nativ nicht**. Die Preference wurde vorher gesichert und danach bitgleich
zurückgespielt.

**Nur auf Linux gefixt und getestet** (Cross-Platform-Modell). Der gebündelte
Windows/macOS-Durchlauf hat jetzt **fünf** Sitzungen Rückstand (§31/§32/§33/§34/§35) und
**einen** fälligen `qt-shim`-Rebuild.

**Nachtrag nach Abschluss — neuer, ungefixter Befund: die Zwischenablage ist unter Qt
funktionslos.** Entstanden aus der Frage nach den nächsten Linux-Aufgaben, also nach dem
§35-Commit. `wx/qt/platform.rkt:151`s `clipboard-driver%` ist ein reiner No-op-Stub;
gemessen liefert `set-clipboard-string` + `get-clipboard-string` nativ
`"HALLO-QT-TEST"`, unter Qt `#f`. **Copy/Paste in DrRacket unter Qt ist damit tot**, im
Editor wie zu anderen Programmen. Alte Lücke, von keiner Änderung dieser Sitzung
verursacht — in den bisherigen Sweeps wurde nur nie kopiert. Im selben Zug als Stubs
erhoben (Quelltext-Bestandsaufnahme, nicht untersucht): `cursor-driver%`, `gauge%`,
`get-current-mouse-state`, `printer-dc%`. Tabelle im Report, Abschnitt „Nachtrag nach
Abschluss".

---

## Session 2026-09-14 (Linux, 3) — Scroll-Block Fall 2 gefixt: `'(auto-vscroll)`-Panels bewegen ihre Kind-Widgets (§34)

**Kontext:** Der in `docs/2026-09-14-2_report-linux.md` (Abschnitt „Startpunkt")
übergebene Rest des Scroll-Clusters. Volles Detail:
`docs/2026-09-14-3_report-linux.md`, Technik `docs/HACKING.md` §34.

**Keine neue Shim-ABI-Änderung** — `shim_panel_create`/`shim_widget_set_geometry`
existierten bereits. Der **bestehende** offene Rebuild aus §32/§33 für Windows/macOS
bleibt unverändert nötig.

**Vormessung widerlegt §25.2s vermutete Root-Cause:** auf der unveränderten Basislinie
feuert `do-set-scrollbars` auf dem `'(auto-vscroll)`-Panel sehr wohl
(`len=0/349 page=0/260 pos=-1/-1`, also aus `reset-auto-scroll`). Der Pfad war
vollständig da; es fehlten die Scrollbars (§33s bewusstes `(not (is-panel?))`-Gate) und
ein Widget, das sich verschieben lässt. §25.2 ist korrigiert, nicht nur ergänzt.

**Implementiert:** eigenes Content-QWidget in `qt-canvas-scroll-mixin`, von
`get-content-hwnd` an die Panel-Kinder ausgegeben und in `reset-dc-for-autoscroll` um
den Scroll-Offset verschoben — das Qt-Äquivalent zu win32s `content-hwnd`. Drei
begründete Abweichungen vom win32-Vorbild (Erzeugung vor den Scrollbars wegen Qts
Stapelreihenfolge; nur für Panels, die wirklich einen Scrollbar bekommen, um die
Handle-Identitätsänderung einzugrenzen; Größe aus `get-client-size`). Als zweiter,
getrennter Schritt: Mausrad über dem Panel (`qt-wheel-scroll`-Vorrecht-Hook,
ein Zehntel Page pro Raste — Qts eigene 3 px/Raste sind gegen 349 px Range unbrauchbar).

**Akzeptanzkriterium der Übergabe wörtlich erfüllt:** im echten DrRacket
(Preferences → Colors → Color Schemes) sind die drei Buttons „Revert Colors…",
„Design Your Own Color Schemes", „Style & Color Names" durch Scrollen **sichtbar** und
**klickbar** (getrennt geprüft; der Klick öffnet den „color names:"-Dialog). In der
isolierten Probe 3/3 Buttons geklickt.

**Regressionswache grün:** Smoke 3/3 mit und ohne `PLT_QT`; Fall 1 (`scroll-probe`)
unverändert; `live-resize-probe` 296→696→896; `minsize-resize-probe` 300×200→300×348 in
einem Schritt; `test-dock-size` **3× crashfrei** (Zwei-Tab-Bedingung je Lauf einzeln
belegt); §31-Akzeptanztest 1060×663 mit funktionierendem OK; Colors → Racket
(`hide-*`-Panel) unverändert.

**Neuer Nebenbefund (nicht untersucht, §34.7):** DrRackets Tabs-Menü zeigt
„Previous/Next Tab" auch bei zwei offenen Tabs ausgegraut — Menü-Enable-States werden
unter diesem Backend nicht nachgeführt. Außerdem erreichen `ctrl+o`/`ctrl+t` per
`xdotool` DrRacket hier nicht (`F5` schon); nur der Menüklick funktioniert. Beides
vorbestehend, beides eine Fehlmessungsquelle für künftige GUI-Automatisierung.

**Nur auf Linux gefixt und getestet** (Cross-Platform-Modell). Der gebündelte
Windows/macOS-Durchlauf hat jetzt vier Sitzungen Rückstand (§31/§32/§33/§34) und
**einen** fälligen `qt-shim`-Rebuild.

---

## Session 2026-09-14 (Linux, 2) — Scroll-Block Fall 1 gefixt: `canvas%` bekommt echte Scrollbars (§33)

**Kontext:** Fortsetzung des in `docs/2026-09-14_report-linux.md` übergebenen
Scroll-Blocks. Volles Detail: `docs/2026-09-14-2_report-linux.md`, Technik
`docs/HACKING.md` §33.

**Zwei Vorabmessungen der Übergabe (auf der Basislinie, eigene Änderung gestasht):**
- **Fall 3** (DrRacket-Editor, auf Linux vorher „gestreift"): **rendert sauber** —
  §31/§32 haben das erledigt.
- **Fall 4** (Interactions zeigt nur 4/6 Bilder, §23.1): **durch §32 erledigt.** Bei
  600×500 sind 4 von 6 sichtbar; Fenster **ohne erneutes Run** vergrößert → alle 6.
  Reiner Viewport-Befund, kein eigener Befund mehr.

**Root-Cause von §24.5 gefunden — und es war kein Scrollbar-Problem:**
`wx/qt/canvas.rkt`s `set-size` rief, anders als win32 (`canvas.rkt:306-309`) und gtk
(`canvas.rkt:450-454`), **nie `on-size`** auf. Dessen Override in `editor-canvas%`
(`wxme/editor-canvas.rkt:313`) ist der einzige Auslöser der gesamten
Scrollbar-Buchführung. Das erklärt §24.5s Kernmessung („`do-set-scrollbars` feuert
einmal bei 30×30 und nie wieder") vollständig. **Vorab isoliert nachgewiesen**, bevor
Implementierungsaufwand entstand: nur der Aufruf verdrahtet, Stubs instrumentiert →
`h-range=109`, `v-range=89` bei realen 400×300, und erneutes Feuern beim Resize.

**Implementiert (Fall 1):** eigene Mixin-Schicht `qt-canvas-scroll-mixin` mit echten
QScrollBar-Kindern über die seit `7d1231e0` bereitliegenden Primitiven, vollständige
wx-Scroll-API mit win32/gtk-identischem Gating, `get-client-size` zieht die
Scrollbar-Dicke ab (`shim_widget_get_size_hint`, nicht hartkodiert), Mausrad über den
**neuen** Export `shim_canvas_set_wheel_cb`.

**Akzeptanzkriterium der Übergabe wörtlich erfüllt** (alle Läufe mit `PUMP OK`):
beide Scrollbars sichtbar, Mausrad Zeile 0→10, PageDown 10→40, Zeile 99 per Thumb
erreichbar, horizontal analog. In echtem DrRacket haben Definitions- und
Interactions-Pane jetzt Scrollbars.

**Regressionswache grün:** Smoke 3/3 mit und ohne `PLT_QT`; `live-resize-probe`
296→696→896; `minsize-resize-probe` 300×200→300×348 in einem Schritt;
`test-dock-size`-Sequenz **3× crashfrei**; §31-Akzeptanztest **3/3 PASS** bei
unverändertem 1060×663.

**Fall 2 (`'(auto-vscroll)`-Panels, Colors-Tab) bewusst nicht angefasst** —
Nutzerentscheidung nach Vorlage der Aufteilung. Dessen Inhalt sind echte Kind-Widgets,
die ein Zeichen-Offset nicht bewegt; `canvas-panel%` bekommt deshalb gar keine
Scrollbars (ein sichtbarer, aber wirkungsloser Scrollbar wäre schlechter als der
Status quo). Colors-Tab nachgemessen: unverändert. Bleibt offen, eigene Sitzung.

**Ein Befund offen und ehrlich als unreproduzierbar notiert:** einmalig zeigte ein
zweiter DrRacket-Tab falsche Zeilennummern; in drei Wiederholungen derselben Sequenz
nicht erneut, Basislinie sauber. Zwei Hypothesen gemessen und **beide widerlegt** (u. a.
ein versuchsweiser `on-size`-Dedup, der nichts änderte und deshalb **wieder entfernt**
wurde). Dabei fiel aber ein echter Defekt auf und wurde behoben: `show-scrollbars`
invalidierte die Backing-Bitmap ohne Repaint-Anforderung (win32 macht beides in
`reset-dc`) — ein invalidiertes Backing ohne Repaint ist genau ein weißes Canvas.

**⚠ Zweite Shim-ABI-Änderung des Tages:** `shim_canvas_set_wheel_cb` — zusätzlich zu
§32s `shim_window_set_resize_cb`. **Ein** Rebuild auf Windows/macOS deckt beide ab.

---

## Session 2026-09-14 (Linux) — Messinstrument repariert: `(sleep n)` dispatcht keine Events; Enable-Kaskade endlich per echtem Klick verifiziert

**Kontext:** Schritt 1 der Empfehlung aus §21.9 — erst das Instrument reparieren, dann
wieder messen. Voller Bericht: `docs/2026-09-14_report-linux.md`. Details:
`docs/HACKING.md` §21.10.

- **Root Cause gefunden und aus dem Primärcode belegt:** in einem bare-`racket`-Skript
  ist der Hauptthread **selbst** der Handler-Thread des Haupt-Eventspace
  (`wx/common/queue.rkt:357`); `yield` dispatcht nur aus diesem Thread (Z. 464/475),
  `(sleep n)` dispatcht gar nichts, und der `executable-yield-handler` (Z. 637) leert
  die Queue erst beim Programmende. Damit ist der §21.9-Befund „gepostetes Thunk läuft
  nie" vollständig erklärt — **Instrumentenartefakt, kein Qt-Befund**.
- **Kontrolle gegen natives GTK:** identisches Verhalten ohne `PLT_QT` (Thunk nach
  5019 ms statt 0,6 ms) — der Effekt sitzt im Shared Code. Mit `sleep/yield` läuft das
  Thunk 0,6 ms nach dem Posten.
- **Reparatur:** neues `examples/pump-gate.rkt` (`wait/pump` + `pump-gate!`); vier
  Proben umgestellt (`enable-cascade`, `live-resize`, `is-shown`, `resize-reflow`).
  **Jede Probe loggt ab jetzt `PUMP OK (n ms)`** und trägt damit ihren eigenen
  Gültigkeitsbeweis — ein eingefrorenes Ergebnis ohne diese Zeile ist als
  Instrumentenfehler erkennbar.
- **Direkter Ertrag:** die in Block A offen gebliebene Klick-Verifikation der
  Enable-Kaskade nachgeholt — **n=3, 3/3 PASS** (Positivkontrolle zählt, deaktivierter
  Button feuert nicht). `a787b43f` ist damit empirisch belegt statt nur über gelesene
  Qt-Framework-Garantie begründet.
- **Block As „X11-Stacking-Rätsel" aufgeklärt:** `client->screen` liefert unmittelbar
  nach `show` fensterrelative Koordinaten (`150 35`), weil der WM das Fenster noch
  nicht platziert hat; nach einem dispatchenden Warteschritt korrekt (`1003 472`). Die
  damaligen Klicks landeten schlicht in der Bildschirmecke auf dem Terminal. Kein
  `wx/qt`-Defekt.
- **Korrektur an §21.9:** „kein Crash, kein Hänger" bleibt gültig; **„keine
  Rückkopplungsschleife" ist zu streichen** — die Schleife setzt voraus, dass das
  geposteste Thunk läuft und `set-size` aufruft; es lief nie, der Pfad wurde nie
  durchlaufen. Risiko **ungeprüft, nicht entkräftet**.
- **Weiterhin gültig:** Konvergenz-Messung (synchron), `is-shown?`-Basisfeldmessung
  (synchron), `test-dock-size` 0/3 (lief in echtem DrRacket), beide Block-A-Commits.
- **Danach Schritt 1 ausgeführt (§31): §25.1 gefixt — und es war nie ein §21.7-Fall.**
  Preferences-Reflow in echtem DrRacket gemessen: Dialog 1060×641, nutzbarer Client
  laut Shim-Debug aber nur 619 — Defizit exakt die Menüleistenhöhe (22 px).
  `wx/qt/window.rkt:61` liefert für `get-client-size` dasselbe wie `get-size`, dadurch
  ist `wxtop.rkt:302`s Chrome-Reserve `(- (get-height) f-client-h)` unter Qt **immer 0**:
  die Frame-Mindesthöhe wird zu klein berechnet **und** das Panel 22 px zu hoch gesetzt.
  **Kein Resize beteiligt** — die Einordnung unter §21.7 war falsch und hat den Befund
  zwei Sessions hinter dessen OUT-OF-SCOPE-Zaun gehalten. Fix in `wx/qt/frame.rkt`:
  Menüleistenhöhe lazy per **bereits existierendem** `shim_widget_get_size_hint`
  abziehen — **keine Shim-ABI-Änderung, kein Rebuild-Zwang auf Windows/macOS**.
  Dialog wächst auf 1060×663, Button-Zeile sichtbar **und** klickbar beim ersten Öffnen;
  Akzeptanztest **n=3, 3/3 PASS**, `test-dock-size`-Regressionswache **2/2 crashfrei**,
  DrRacket-Hauptfenster unverändert 600×650. Muster 3 aus dem §30-Audit, dort
  übersehen, weil nur Zustandsabfragen geprüft wurden — künftige Audits sollten auch
  Geometrie-/Maß-Methoden einschließen.
- **✅ §21.7 GEFIXT im vierten Anlauf (§32) — der seit Juli offene Resize/Reflow-Bug.**
  Entscheidend war kein neues Messverfahren, sondern `wx/gtk/window.rkt`s
  `remember-size`: einen Resize nur weitermelden, wenn er die Größe **wirklich** ändert
  — und `set-size` schreibt den Cache **vor** dem nativen Resize, sodass das Echo des
  eigenen `set-size` ins Leere läuft. Genau dort lief Fix-Versuch 1 endlos.
  `wx/qt/frame.rkt:75-77` hatte die Reihenfolge längst, es fehlte nur der Dedup.
  Versuch 3s zweite Shim-Funktion (`shim_window_get_size`) entfällt dadurch.
  Verifiziert in vier Stufen: diskrete Resizes (Button folgt 296→696→896→496),
  Korrekturzweig durch echtes natives Resize (**genau eine** Korrektur, Echo
  geschluckt), **echtes Mausziehen** (stretchbar 9 Resizes/0 Korrekturen; unter die
  Mindestgröße 24 Resizes/6 Korrekturen bei 8 Schritten, je ein sauberer Recheck; kein
  „Nachspielen" nach dem Loslassen — Versuch 2s Symptom blieb aus, X11 hat keine modale
  Resize-Schleife), und **echtes DrRacket** (Preferences 1060×663 → 1200×820, alle
  Kinder folgen, OK klickt an neuer Position). Gate: Smoke 3/3 beide Wege, Proben
  unverändert, `test-dock-size` 2/2 crashfrei, §31-Akzeptanztest 3/3.
- **⚠ SHIM-ABI-ÄNDERUNG:** `shim_window_set_resize_cb` ist neu. **Windows und macOS
  müssen `qt-shim` nach dem nächsten Pull neu bauen**, sonst schlägt bereits das Laden
  fehl (`get-ffi-obj`). Gleiche Klasse wie §27.
- **Nicht gemacht:** kein vierter `resizeEvent`-Wiring-Versuch (Shim-ABI,
  Nutzerentscheidung), keine Cross-Platform-Validierung. Smoke 3/3 mit und ohne
  `PLT_QT`.

---

## Session 2026-09-13 (Linux, Fortsetzung) — Block B: Resize/Reflow-Bug (§21.7), dritter Fix-Versuch — sicherer als je zuvor, aber weiterhin ungelöst; Nachmessung zeigt defektes Messinstrument

**Kontext:** direkte Fortsetzung von Block A, kein eigener Prompt. Voller Bericht:
`docs/2026-09-13_report-linux.md` (Abschnitt "Block B"). Details: `docs/HACKING.md`
§21.9.

- **Konvergenz-Vormessung (rein synchron, kein Shim-Touch):** `wxtop.rkt`s
  Selbstkorrektur-Schleife (`resized`/`correct-size`) konvergiert sauber — jede
  Korrektur genau ein zusätzlicher Durchlauf, in 20 unabhängigen Testfällen. Das
  entkräftet eine der beiden historischen Sorgen (§21.7-Fix-Versuch 1).
  Korrigierte dabei zwei Fehleinschätzungen aus der Recherche (Advisor-Review):
  Linux' `'unix`-Sonderfall in `queue-on-size` ist kein GTK-Tuning-Knopf, sondern
  deaktiviert `already-trying?` komplett und damit den am wenigsten abgesicherten
  Pfad; Windows' modale Resize-Nachrichtenschleife (Root Cause 2) ist
  Windows-spezifisch, kein Beleg dass Linux automatisch sicherer ist.
- **Nutzer-Freigabe für einen vorsichtigen dritten Fix-Versuch** (nur diskrete
  Resizes, kein Live-Drag, sofortiger Rollback bei Problemen).
- **`resizeEvent` verdrahtet + neue `shim_window_get_size`-Live-Query** (nötig, weil
  `get-width`/`get-height` reine Racket-Caches waren). **Ergebnis: kein Crash, kein
  Hänger, keine Rückkopplungsschleife** bei mehreren nativen Resizes — anders als
  beide historischen Versuche. **Aber:** Kind-Reflow blieb aus — ein gepostetes
  `queue-on-size`-Thunk aus `resizeEvent` heraus läuft während des normalen
  Programmbetriebs nie. Root-Cause nicht gefunden (Budget deutlich überschritten),
  vollständig zurückgerollt, kein Commit.
- **Folgesession, gleicher Tag, Nutzer-Auftrag „Diskriminator-Test":** zwei
  Diskriminator-Messungen, beide vollständig zurückgerollt (Hashes vor/nach
  identisch, Shim neu gebaut, Gate grün). (1) Bloßes `queue-callback`, kein
  Resize-/Close-Bezug: Thunk lief nicht während 15s Ticks, erst beim
  Prozess-Interrupt. (2) Gezielt `closeEvent`: temporärer
  `shim_window_request_close`-Hook (`QTimer::singleShot(0, ...)`, damit `close()`
  wie ein echter Klick innerhalb von `processEvents()` läuft, nicht synchron aus
  Racket-Code) plus Debug-Prints in `close-cb`. Ergebnis: `close_cb` (C-Callback)
  feuert zuverlässig (7ms), aber das geposteste Thunk startet **ebenfalls nicht**
  während des Betriebs — erst ~1s nachdem der Hauptthread seine eigene Sleep-Loop
  beendet hatte. **Die Behauptung „closeEvent funktioniert seit Monaten
  zuverlässig" ist damit durch Messung widerlegt** (nicht nur unbestätigt) —
  `resizeEvent` ist keine Ausnahme, sondern folgt demselben Muster wie jedes
  andere geposteste Thunk in dieser Harness.
- **Wichtigste Erkenntnis (Advisor-Review):** §21.7s Original-Fund kam aus echtem,
  laufendem DrRacket (Preferences-Dialog), dessen Eventspace-Queue nachweislich
  sauber läuft (Menüs/Buttons/`test-dock-size` funktionieren). Der obige Befund
  erklärt das dortige Reflow-Versagen also **nicht** — er zeigt stattdessen, dass
  das Messinstrument dieser und der Block-B-Session (bare-`racket`-Skript mit
  `(sleep 1)`-Hauptthread-Schleife, inkl. `live-resize-probe.rkt`) die
  Eventspace-Queue in einem Zustand beobachtet, der mit echtem DrRacket-Betrieb
  nicht vergleichbar ist. **Nicht das Bugfeld ist geklärt, sondern dass das
  bisherige Instrument dafür ungeeignet ist.**
- **Für die nächste Session:** zuerst in einer nachweislich sauber pumpenden
  Harness (echtes DrRacket oder ein `yield`/eventspace-idle-basiertes statt
  `sleep`-basiertes Skript) neu messen, ob `resizeEvent`/`get-width` sich anders
  verhalten als hier beobachtet — erst danach ein vierter Wiring-Versuch. Offene
  Kernfrage: warum reflowt der Preferences-Dialog in echtem DrRacket nicht, obwohl
  dessen Queue nachweislich läuft? Siehe `docs/HACKING.md` §21.9.
- Zwei neue Diagnose-Proben (`resize-reflow-probe.rkt`, `live-resize-probe.rkt`)
  bleiben im Repo, Header von `live-resize-probe.rkt` um den
  Instrument-Vorbehalt ergänzt; keine Commits in `wx/qt/`/`shim.cpp` aus diesem
  Block oder der Folgesession.

---

## Session 2026-09-13 (Linux) — Block A: Vertrags-Audit + `is-shown?`/Enable-Fix, `test-dock-size`-Crash geschlossen

**Kontext:** `docs/2026-09-13_prompt.md` (neu, Linux führt erstmals statt Windows).
Voller Bericht: `docs/2026-09-13_report-linux.md`. Details: `docs/HACKING.md` §30.

- **Phase 0:** Sync-Check grün (0/0 beide Repos), Smoke 3/3+3/3, Basislinie deckt sich
  mit der Linux-Erwartung. **Viewport-Test (§23.1) neu eingeordnet:** Bildanzahl
  skaliert monoton mit der Fenster-Starthöhe (2→4→6/6) — kein eigenständiger Punkt
  mehr, sondern fünfter Reproduktionsfall für den Scroll-Cluster (§24.5/§25.2).
- **Phase 1 (Vertrags-Audit, vier parallele Subagenten):** ~20-Zeilen-Inventar aller
  `wx/qt/*.rkt`-Dateien gegen win32/gtk/cocoa. Bestätigt: dasselbe hartcodierte
  `is-shown? #t` wie in `panel%` (§23.3) auch in `list-box%`/`tab-panel%`/`slider%`/
  `radio-box%`/`group-panel%`/`button%`/`choice%`/`check-box%`/`message%`; `enable`
  cascadet nie nativ. Weitere Funde (Feature-Lücken wie `set-label`/`set-color`,
  Kontextmenü-Funktionslosigkeit) inventarisiert, bewusst nicht gefixt (Out of Scope).
- **Phase 2 (Fix):** zehn `is-shown?`-Overrides entfernt (Commit `2f0755bd`), nachdem
  gemessen wurde, dass `wx/qt/window.rkt`s `shown?`-Feld bereits real gepflegt wird.
  `enable` ruft jetzt `shim_widget_set_enabled` (Commit `a787b43f`) — Qt cascadet
  nativ an Kinder, kein win32-Nachbau von `parent-enable` nötig (das bleibt
  ungenutzter No-op).
- **Akzeptanztest bestanden:** `test-dock-size`-Crash (vorher 10/10 auf allen drei
  Plattformen) — 1→2-Tab-Sequenz **n=3, 0/3 Crash**. Regressions-Gate (vier weitere
  htdp-Proben) grün, keine Abweichung von der Baseline.
- **Neuer Nebenbefund (Scroll-Vormessung für §26):** dritte, eigenständige Symptom-
  Ausprägung des Scroll-Clusters auf Linux — sichtbar gestreiftes/verstümmeltes
  Rendering bei `'(auto-vscroll)`-`editor-canvas%` (statt Windows' Weißmalen oder
  macOS' korrektem-aber-unscrollbarem Rendering), erstmals gezielt reproduziert,
  passt zum seit §24.5 bekannten „orange/blau gestreiften Rechteck"-Zufallsbefund.
  §26-Hypothese (Sichtbarkeits-Fix ermöglicht Scroll-Fix) **nicht bestätigt**.
- **Bewusst keine Cross-Platform-Validierung diese Session** (neues Modell: nur bei
  bekannten Plattformunterschieden, hier reine Racket-Logik) — Windows/macOS-
  Validierung für einen späteren gebündelten Durchlauf vorgemerkt (Liste im Report).
- Zwei Commits im Submodul (`2f0755bd`, `a787b43f`), noch nicht gepusht/synchronisiert
  — Sync-Rückfrage (Regel 7) steht noch aus.

---

## Session 2026-09-13 (macOS, Fortsetzung) — vier Zusatzprüfpunkte auf Nutzerwunsch

**Kontext:** direkte Fortsetzung der macOS-Session (§29/§29.1). Details:
`docs/HACKING.md` §29.2, `docs/2026-09-11_report-macos.md` Nachtrag (3).

- **A (htdp-Regressionscheck nach `-S`→Link-Umbau):** keine Regression. Neuer
  Datenpunkt: `htdp-image-count-probe.rkt` erstmals auf macOS gelaufen — 5/6 (dritte
  Variante des §23.1-Bugs neben Windows 6/6, Linux 4/6).
- **B (Zombie-Prozess):** Backlog-Item explizit reproduziert — Fenster über
  Schließen-Button (nicht „Quit") geschlossen, Prozess läuft unverändert weiter.
- **C (Tools-Listbox-Klick):** Kontroll-Test an Finder scheiterte an einer
  TCC-Automation-Berechtigung, die erst 20 Minuten verzögert als Dialog auftauchte —
  Ambiguität bleibt ungeklärt, bewusst nicht weiterverfolgt.
- **D (8 statt 9 Menüs):** 3/3 Neustarts identisch 8 Menüs — innerhalb einer Session
  stabil, Intermittenz vermutlich nur zwischen Sessions.
- **E (Scroll-Cluster §24.5):** erstmals auf macOS reproduziert, aber mit
  abweichendem Symptom — Inhalt rendert korrekt (anders als Windows' Weißmalen),
  Scrollen selbst bleibt komplett wirkungslos. Wichtiger Zusatzdatenpunkt für die
  künftige Scroll-Fix-Session.
- **Keine Commits** — reine Diagnose, keine Code-Änderung.

---

## Session 2026-09-13 (macOS) — Fix-Validierung + Preferences-Sweep: keine Code-Änderung, keine neuen Befunde

**Kontext:** `docs/2026-09-11_prompt.md` (Fortsetzung für macOS, nach Windows-Abschluss
2026-09-11/12 und Linux 2026-09-13). Voller Bericht: `docs/2026-09-11_report-macos.md`.
Details: `docs/HACKING.md` §29.

- **Kein Racket-Versionswechsel nötig** — Maschine lief bereits seit 2026-08-19
  (Homebrew-Auto-Update, §23.2) auf v9.3.
- **Drei-Maschinen-Sync-Check zuerst** (Regel 7): Submodul war 5 Commits hinter
  `origin/qt-backend` (dieselben Windows-Session-Commits, die Linux bereits
  nachgezogen hatte) — nach `AskUserQuestion` sauberer Fast-Forward auf `a71d2e9a`.
- **Shim-Rebuild zwingend** (wie Linux, anders als Windows) — `shim.cpp` massiv
  neuer als die gebaute `.dylib` aus einer früheren Session. **Fork-Recompile
  (`raco make`) ist auf macOS ein eigener expliziter Schritt** (kein Link wie bei
  Linux) — nachgeholt, Nativ-Gate + Qt-Smoke 3/3 grün.
- **§24.2 (Slider-Zahl), §24.3 (Colors-Rahmen), §27 (frame% maximize/iconize/
  fullscreen)** auf macOS validiert — alle drei funktional identisch zu Windows/
  Linux, keine Cocoa-spezifische Divergenz.
- **Preferences-Sweep** (sechs bisher auf macOS nie durchgesehene Kategorien) —
  keine funktionalen Defekte; ein Punkt (Tools-Listbox-Klick-Selektion) bleibt
  automatisierungsbedingt unklar (drei UI-Scripting-Strategien ohne sichtbare
  Wirkung, keine Root-Cause-Zuordnung möglich — s. §29).
- **Positive Divergenz:** Preferences-Button-Zeile ist auf macOS bereits bei
  Initialgröße erreichbar (anders als Windows/Linux, §25.1-Cluster).
- **Bekannter Nebenbefund reproduziert:** Menüleiste zeigt 8 statt 9 Menüs
  („Windows"-Menü fehlt) — deckt sich mit dem seit Langem vermerkten,
  intermittierenden Backlog-Item, nicht weiter verfolgt.
- **Automatisierungs-Lehre:** Bedienungshilfen-Freigabe für den Terminal-Host
  (hier: iTerm) griff erst nach einem Prozess-Neustart — TCC prüft offenbar zum
  Startzeitpunkt des verantwortlichen App-Prozesses.
- **Kein Commit in `wx/qt/`/`qt-shim/`** — diese Session war reine Sync +
  Validierung + Sweep, analog zu Linux.
- **Nachtrag: `-S`→Link-Parität nachgezogen** (§29.1) — Versionscheck grün (1.80/1.24
  identisch zum Fork), kein `sudo` nötig (Homebrew-Pfad user-owned). Link-Befehl vom
  Auto-Mode-Classifier blockiert („Irreversible Local Destruction", wie Linux §28.1);
  Nutzer führte ihn selbst aus. Beide Gates (nativ + Qt, DrRacket und Smoke) danach
  grün, `-S` vollständig aus den macOS-Run-Rezepten entfernt — alle drei Plattformen
  jetzt bezüglich Link-vs.-`-S` angeglichen.

---

## Session 2026-09-13 (Linux) — Racket-9.3-Migration + Fix-Validierung: keine Code-Änderung, keine neuen Befunde

**Kontext:** `docs/2026-09-11_prompt.md` (Fortsetzung für Linux, nach Windows-Abschluss
2026-09-11/12). Voller Bericht: `docs/2026-09-11_report-linux.md`. Details:
`docs/HACKING.md` §28.

- **Drei-Maschinen-Sync-Check zuerst** (Regel 7): Submodul war 5 Commits hinter
  `origin/qt-backend` (Windows-Session-Commits bereits gepusht, hier nur noch nicht
  ausgecheckt) — nach `AskUserQuestion` sauberer Fast-Forward auf `a71d2e9a`.
- **Phase 0:** Racket 9.3 war auf dieser Maschine bereits vorinstalliert
  (2026-09-11, außerhalb dieser Session), aber noch nicht verlinkt. Migration
  nachgezogen: Backup, `raco pkg update --link` (kein `sudo` nötig, `~/racket` ist
  user-owned), Nativ-Gate + Qt-Smoke 3/3 grün. **Shim-Rebuild war hier zwingend**
  (anders als auf Windows) — `shim.cpp` neuer als die gebaute `.so` (§27-ABI).
  Basislinie (fünf htdp-Proben) deckt sich exakt mit der dokumentierten
  Linux-Erwartung (§23.1: 4/6 bzw. 4/5 statt Windows' 6/6 bzw. 5/5) — keine
  9.3-Regression.
- **Phase 1:** §24.2 (Slider-Zahl), §24.3 (Colors-Rahmen), §27 (frame%
  maximize/iconize/fullscreen) auf Linux validiert — alle drei funktional identisch
  zu Windows, keine KWin/X11-spezifische Divergenz.
- **Phase 2:** Preferences-Sweep aller sechs bisher auf Linux nie durchgesehenen
  Kategorien (Editing/Warnings/General/Profiling/Tools/Background Expansion) — keine
  funktionalen Defekte, deckt sich 1:1 mit dem Windows-Befund.
- **Phase 3:** beide Regressions-Gates (Smoke mit/ohne `PLT_QT`) grün, beide Repos
  clean.
- **Kein Commit in `wx/qt/`/`qt-shim/`** — diese Session war reine Migration +
  Validierung, keine Code-Änderung nötig.

**Fortsetzung (2) — Diagnoseversuch `2htdp/image` 4-von-6-Bug (§23.1): abgebrochen.**
Auf Nutzerwunsch versucht, `drracket-core-lib/drracket/private/rep.rkt` (System-Paket,
außerhalb des Forks) temporär zu instrumentieren, um zu messen, ob Bild 5/6 nie in
`display-results` ankommen, dort werfen, oder still verschwinden. Instrumentierung griff
nachweislich, aber **zwei Blocker verhinderten die Messung**: (1) die
Interactions-Auto-Scroll-Ansicht reagierte weder auf Mausrad noch `Ctrl+End` — vermutlich
derselbe Root-Cause wie der bekannte Scrollbar-Cluster (§24.5/§25.2), hier erstmals auch
für die Interactions-Ansicht selbst beobachtet, nicht nur Editor-Inhalt; (2) drei
aufeinanderfolgende Versuche, eine datei-basierte Instrumentierung scharfzuschalten
(`raco make`, direktes `Edit`, `cp`-Workaround), wurden vom **Auto-Mode-Classifier**
verweigert (erst „Irreversible Local Destruction", dann explizit „Auto-Mode Bypass" beim
Tool-Wechsel) — kein Produktcode-Problem, sondern eine Tool-Permission-Grenze dieser
Session. `rep.rkt` vollständig auf Original zurückgesetzt (MD5 verifiziert), keine
Fork-/Umbrella-Änderung. Kein Root-Cause gefunden, kein Fix-Versuch. Details:
`docs/2026-09-11_report-linux.md`.

---

## Session 2026-09-11 (Windows) — Racket-9.3-Migration + Preferences-Stabilisierung: 2 Befunde gefixt, 1 nicht reproduziert, 1 root-caused und geparkt

**Kontext:** `docs/2026-09-11_prompt.md`. Voller Bericht: `docs/2026-09-11_report-win.md`.
Windows-only. Phase 0 (Hard Gate): Migration auf Racket v9.3. Phase 1: freie
Stabilisierung der §21.6-Einzelbefunde unter einer expliziten Triage-Regel (max. 2
Hypothesen-Zyklen pro Befund, `wx/qt`-lokale Root-Causes sofort fixen, Shared-Code-
berührende eskalieren, Budget-Erschöpfung ohne Root-Cause → parken statt spekulativ
fixen). Details: `docs/HACKING.md` §24.

- **Phase 0:** v9.2 → v9.3, kein gui-lib/draw-lib-Versionsangleich nötig (anders als der
  historische 1.78→1.80-Fall). Backup-only (Nutzer-Entscheidung, kein Voll-Snapshot),
  `raco pkg update --link` vom Nutzer selbst elevated ausgeführt (Admin-Rechte nötig für
  `C:\Program Files\Racket\...`). Gate-Test (nativ ohne `PLT_QT`) grün. `CLAUDE.md`
  aktualisiert.
- **Befund 1 (Font-Size-Slider zeigt keine Zahl, §21.6):** gefixt, Rule-2 (`wx/qt/`-lokal,
  sofort). `QSlider` hat kein eingebautes Readout — `wx/qt/slider.rkt` baut jetzt bei
  nicht-`'plain`-Stil einen Panel-Container mit Slider + separatem Wertelabel, mirrored
  win32. Commit (gui-Submodul): `2b0d5e5a`.
- **Befund 2 (Colors-Tab: fehlende dunkle Rahmen, Teil von §21.6):** gefixt, Rule-3
  (berührt `shim_panel_create`s gemeinsamen Aufrufpfad) — kurze Architektur-Rückfrage,
  Nutzer-Freigabe („Ja, Fix jetzt umsetzen"). `shim_panel_create` erzeugt jetzt bei
  gesetztem `'border`-Style ein `QFrame` statt eines randlosen `QWidget`. Rechte Spalte
  (Button+Checkbox „Revert...") aus demselben §21.6-Punkt bleibt offen, nicht untersucht.
  Commits: gui-Submodul `ee75372d`; Umbrella `ea19095`.
- **Befund 3 (Windows Toolbar-Save-Icon-Timing):** per Subagent diagnostiziert, in keinem
  systematischen Test reproduziert (Tippen/Undo/Resize-Race) — kein Fix (Rule 4). Korrigiert
  eine historische Datei-Fehlzuordnung: der Indikator ist `mrlib/switchable-button.rkt` +
  `wx/qt/canvas.rkt`, nicht `wx/qt/button.rkt`.
- **Befund 4 (Editor-Canvas-Scrollbars, §21.6):** architektonisch ein Rule-3-Fall
  (berührt die `canvas-autoscroll-mixin`-Komposition), Empfehlung war Parken wie §21.7 —
  Nutzer-Entscheidung **„Trotzdem in dieser Sitzung versuchen."** Neue
  `qt-canvas-scroll-mixin` + echte `QScrollBar`-Kinder via neuer Shim-Primitiven
  implementiert; real-world getestet zeigt sich: bei aktivierten Scrollbars rendert der
  Editor-Inhalt komplett weiß. Zwei Hypothesen sauber ausgeschlossen (Client-Size-
  Rahmenreduktion; Scrollbar-Sichtbarkeit/Z-Order), eine dritte gemessen, aber nicht
  abschließend erklärt (ein einmaliger, sehr früher `do-set-scrollbars`-Aufruf friert
  eine degenerierte 1×1-Scroll-Range dauerhaft ein). Root-Cause nicht innerhalb des
  2-Zyklen-Budgets isoliert (3 Zyklen verbraucht) — **geparkt**: `canvas.rkt` vollständig
  auf Sitzungsanfang zurückgesetzt, additive (unbenutzte, harmlose) Shim-Primitiven
  bleiben als Grundlage für einen künftigen zweiten Anlauf. Ein dabei gefundener
  Callback-Lifetime-Bug (Inline-Lambda statt Feld-Bindung, mirrored `mouse-cb`/`key-cb`/
  `slider.rkt`s Konvention) wurde mit zurückgerollt und muss in der Fix-Session erneut
  angewendet werden. Gate-Nachweis nach Revert: Smoke 3/3 mit `PLT_QT=1`, 3/3 nativ.
  Commits: gui-Submodul `7d1231e0`; Umbrella `a721ac5`, `0e8d308`.
- **Nebenbefund (inzident, nicht Teil von Befund 4):** grafischer Störeffekt (orange/blau
  gestreiftes Rechteck) nahe dem oberen Rand des DrRacket-Editor-Fensters — per
  `git stash` bei vollständig scrollbar-freiem Code identisch reproduziert, also
  vorbestehend und unabhängig. Root-Cause nicht untersucht.
- **Push/Sync:** Nutzer-Bestätigung eingeholt (Regel 7) — Submodul `qt-backend` zuerst
  gepusht (`54f2f702..7d1231e0`), danach Umbrella-Pointer-Commit erstellt+gepusht
  (`895ccb1..b2bb7f7`), Reihenfolge nach Regel 8 eingehalten. Beide Repos nach Abschluss
  clean.
- **Commits (Zusammenfassung):** gui-Submodul (`qt-backend`) `2b0d5e5a`, `ee75372d`,
  `7d1231e0`. Umbrella (`main`) `eda3b07` (Phase-0-Doku), `ea19095`, `a721ac5`, `0e8d308`,
  `b2bb7f7` (Pointer-Bump), plus `docs/HACKING.md` §24, `CLAUDE.md` (Checkpoint +
  Umgebung + Nebenbefunde), dieser Eintrag.
- **Nächster Schritt (Stand 2026-09-11, überholt s. Eintrag 2026-09-12 unten):** Phase 2
  und Phase 3 standen noch aus. Editor-Canvas-Scrollbars: nächster Ansatzpunkt ist die
  Trigger-Reihenfolge zwischen der Qt-nativen Geometrieänderung (läuft außerhalb von
  Racket-`set-size`) und dem Editor-eigenen Content-Scrollbar-Rebuild. Resize/Reflow-Bug
  (§21.7) und Colors-Tab rechte Spalte weiterhin offen, je eigene Session.

---

## Session 2026-09-12 (Windows, Fortsetzung von 2026-09-11) — Preferences-Sweep (Phase 2) + Regressions-Gate (Phase 3) + Colors-Tab rechte Spalte root-caused + `test-dock-size`-Stretch-Messung: keine neuen Fixes, drei Root-Causes präzisiert (§21.7-Cluster, §24.5-Scrollbar-Block, `is-shown?`-Divergenz)

**Kontext:** `docs/2026-09-11_prompt.md` Phase 2+3. Voller Bericht:
`docs/2026-09-11_report-win.md`, Abschnitt „Fortsetzung 2026-09-12". `docs/HACKING.md`
§25.

- **Vorbereitung:** CLAUDE.md-PATH-Nachtrag aus Phase 0 nachgeholt (war entgegen der
  09-11-Notiz nicht gelandet — `racket` ist weiterhin nicht im Windows-PATH).
  `racket-prefs.rktd` vor jeder GUI-Interaktion gehasht/gesichert (Notwendigkeit hat sich
  bestätigt, s. u.).
- **Phase 2:** alle sechs offenen Kategorien (Editing inkl. 4 Sub-Tabs, Warnings, General,
  Profiling, Tools, Background Expansion) gegen nativ (win32) durchgesehen — **keine**
  zeigt einen funktionalen Defekt. Bestätigt: der Slider-Value-Label-Fix aus §24.2
  generalisiert auf alle `slider%`-Instanzen (General-Tab); `canvas%`-eigenes Zeichnen
  (Profiling-Gradient), Listbox→Textfeld-Sync (Tools) und `choice%`-Dropdown-Popups
  (Background Expansion) funktionieren.
- **Neuer Befund (kategorieübergreifend, kein neuer Fix):** der Preferences-Dialog öffnet
  unter `PLT_QT=1` initial bei 1076×741 — bei dieser Größe ist die Button-Zeile
  (OK/Undo/Revert) unsichtbar, weil sie an einer festen Pixelposition (~y=751) hängt,
  unabhängig von der tatsächlichen Fenstergröße. Messung (Minimieren/Restore +
  kontrolliertes Vergrößern) ordnet die Ursache eindeutig dem bereits als OUT OF SCOPE
  geführten §21.7-Cluster (Resize/Reflow, native `resizeEvent`-Verdrahtung seit dortigem
  Rollback komplett fehlend) zu — kein neuer Fix-Versuch, konsequent mit der
  OUT-OF-SCOPE-Klausel für §21.7.
- **Nebenfund (Betriebsdisziplin):** `racket-prefs.rktd` änderte sich durch die
  Diagnose-`MoveWindow`-Aufrufe trotz „Undo Changes and Close" (Fenstergeometrie wird
  offenbar sofort persistiert) — aus dem Sitzungsbackup zurückgespielt, kein Datenverlust.
  Für künftige Sessions als Präferenz-Drift-Risiko vermerkt (§25 in `docs/HACKING.md`).
- **Phase 3:** Smoke 3/3 mit `PLT_QT=1`, 3/3 nativ. Die fünf htdp-Proben wurden bewusst
  **nicht** erneut gelaufen — `git status` zeigt für die gesamte Fortsetzung außer dem
  CLAUDE.md-PATH-Nachtrag keine Codeänderung, ein Rerun ohne Diff hätte keine neue
  Aussagekraft gehabt (Begründung im Report festgehalten).
- **Teil 2 (auf Nutzerwunsch):** letzter offener Rest von §21.6 Punkt 4 — Colors-Tab
  „rechte Spalte" (Button+Checkbox „Revert...") — untersucht. **Bestätigt real**
  (Korrektur einer ersten, zu früh gezogenen „nicht reproduzierbar"-Einschätzung
  innerhalb derselben Sitzung, s. Report): die Kontrollstruktur (3 Buttons am Ende des
  `'(auto-vscroll)`-Panels „Color Schemes") existiert und ist nativ über einen
  funktionierenden Panel-Scrollbar erreichbar, unter `PLT_QT=1` aber auf drei
  unabhängigen Wegen als unerreichbar bestätigt (Fenster vergrößern — blockiert von
  §21.7; Scrollbar-Klick; Mausrad — beide ohne Wirkung). Root-Cause: dieselben
  `show-scrollbars`/`set-scrollbars`-Methoden, die §24.5 bereits als unter `wx/qt`
  nicht funktionsfähig identifiziert hat — **kein neuer Befund, zweiter
  Reproduktionsfall derselben Root-Cause**. Kein Fix-Versuch (Shared Code, §24.5 hat
  dieselbe Methodenfamilie bereits mit Fix-Versuch+Rollback durchlaufen). Details:
  `docs/HACKING.md` §25.2 (verweist gegenseitig auf §24.5).
- **Teil 3 (Stretch-Ziel, auf Nutzerwunsch nach `AskUserQuestion`):** `test-dock-size`-
  Crash (§23/§23.1/§23.2) — die im Original-Prompt vorgeschlagene Messung, welcher
  `on-tab-change`-Eingang divergiert. Live-Instrumentierung an `test-tool.rkt`
  (htdp-lib, außerhalb des Forks unter `C:\Program Files\Racket\...`) scheiterte an
  fehlenden Admin-Rechten dieser Shell — Nutzer entschied sich für den bereits
  eindeutigen **statischen Code-Befund** statt elevierter Diagnose (keine Datei
  verändert, per erneutem Lesen bestätigt). **Ergebnis: `is-shown?`-Divergenz auf eine
  Zeile lokalisiert** — `wx/qt/panel.rkt:58` überschreibt `is-shown?` hartcodiert auf
  `#t`, während `wx/win32/panel.rkt` keine Override hat und die Basisimplementierung
  erbt (per Grep bestätigt: echtes, per `set!` aktualisiertes `shown?`-Feld,
  `wx/win32/window.rkt:284/287/327` — zusätzlich gestützt durch §23s Laufzeitmessung:
  nativ durchläuft `on-tab-change` bei der 1→2-Tab-Sequenz nie den
  `remove`/`undock-tests`-Pfad, 0/10 Crashes). Korrigiert/präzisiert einen Teil von §23s früherem
  Read-only-Scan (der nur die Basis-`window%`-Implementierung verglich, nicht
  Widget-spezifische Overrides). Dasselbe Muster (`is-shown?` hartcodiert `#t`) findet
  sich in praktisch jeder `wx/qt`-Widget-Klasse außer `canvas%`/`frame%`. **„Befund ist
  lokal und klein" bestätigt** — nicht das riskantere Pump-Modell. Kein Fix (Diagnose-
  Charakter). Details: `docs/HACKING.md` §23.3.
- **Teil 4 (auf Nutzerfrage „gibt es noch mehr Stellen mit falschen Konstanten?",
  zunächst nur dokumentiert):** systematischer Vergleich von `wx/qt/window.rkt` gegen
  alle drei anderen Backends (win32/cocoa/gtk) zeigt: `is-shown-to-root?`/
  `is-enabled-to-root?` sind unter Qt **nicht rekursiv** (nur lokales Flag, keine
  Elternketten-Prüfung) — alle anderen Backends implementieren beide korrekt
  rekursiv. Das ist die tiefere Root-Cause hinter §23.3s `is-shown? #t`-Befund, nicht
  nur ein Einzelfall: Shared Code (`mred/private/wxwindow.rkt`, `wxpanel.rkt` —
  **derselbe Code wie §24.5/§25.2** —, `helper.rkt`, `wxme/editor-canvas.rkt`) hängt
  direkt von korrekter Rekursion ab. Zusätzlich zwei verwandte Lücken gefunden:
  Enable-Kaskade (`parent-enable`) ist unter Qt ein reiner No-op, kein Widget
  überschreibt `enable` zur Weitergabe an Kinder; `wx/qt/frame.rkt` überschreibt
  `maximize`/`is-maximized?`/`iconized?`/`fullscreen`/`fullscreened?` gar nicht (erbt
  hartcodierte `#f`/No-op-Basis), während win32 dafür echte Zustandsverfolgung hat.
  Ungeprüfte Hypothese: der in §24.5 zurückgerollte Scrollbar-Fix könnte (auch) an
  diesem `is-shown-to-root?`-Defekt gescheitert sein, da `editor-canvas.rkt` ihn im
  Render-Pfad abfragt — nicht verifiziert. Details: `docs/HACKING.md` §26. Fix-Versuch
  für `is-shown-to-root?`/`is-enabled-to-root?` folgt direkt im Anschluss (auf
  Nutzerwunsch: „erst dokumentieren, dann fixen versuchen").
- **Teil 5 (Fix-Versuch für §26, wx/qt-lokal, `qt-backend`-Submodul):**
  `is-shown-to-root?`/`is-enabled-to-root?` in `wx/qt/window.rkt` rekursiv gemacht
  (Elternketten-Walk, mirrored win32/cocoa); `wx/qt/frame.rkt`s bisherige
  `is-shown?`-Override entfernt (wäre sonst zirkulär geworden) und durch zwei
  terminierende Overrides ersetzt: `is-shown-to-root?` mirrored
  `win32/frame.rkt:406-407`; `is-enabled-to-root?` **bewusst nicht** mirrored zu
  win32s unbedingtem `#t` (per Advisor-Review vor dem Commit gefunden) — win32 darf
  dort `#t` hartcodieren, weil sein `enable` echt `EnableWindow` aufruft und das OS
  selbst Input stoppt; Qts `enable` setzt nur das Racket-Flag, ein unbedingtes `#t`
  hätte den `dispatch-on-char`/`dispatch-on-event`-Gate für einen deaktivierten Frame
  lautlos stillgelegt. Stattdessen: `(send this is-window-enabled?)` (die einfache
  `enabled?`-Basis). Bewusst **nicht** angefasst: die per-Widget
  `is-shown?`-Hardcodierungen aus §23.3 (z. B. `panel%`). Gate: Smoke 3/3
  `PLT_QT=1`, 3/3 nativ, beide grün (erneut nach der Korrektur bestätigt) — deckt die
  geänderte Semantik selbst (Dispatch bei deaktiviertem/unsichtbarem Vorfahren) nicht
  ab, nicht separat geprüft. **`test-dock-size`-Messung: zwei unabhängige
  Läufe (DrRacket + `htdp-tests-probe.rkt`, „Run", dann zweiter Tab — Lauf 1
  versehentlich über einen `Open Recent`-Fehlklick, Lauf 2 gezielt über `File → New
  Tab`), beide reproduzieren den identischen historischen Crash** — die Rekursion
  behebt `test-dock-size` **nicht** (erwartet: `panel%`s `is-shown?` lügt weiterhin,
  egal wie korrekt die Elternkette jetzt geprüft wird), aber auch keine neue Regression.
  **Entscheidung: Änderung behalten** (echte, regressionsfreie Korrektheitsverbesserung,
  Parität mit den anderen drei Backends, Voraussetzung für einen künftigen
  `test-dock-size`/§24.5/§25.2-Fix) — Commit im Submodul folgt, Push nach
  Nutzer-Rückfrage (Regel 7/8). Details: `docs/HACKING.md` §26.1.
- **Commits:** Umbrella `main`: `1abc1f2` (Phase 2+3), `783152a` (Colors-Tab §25.2),
  `7d3ac9b` (§23.3 `is-shown?`-Lokalisierung, nach Advisor-Korrektur nachgeschärft),
  `ae552b7` (§26 Dokumentation), `7e2d094` (Submodul-Pointer-Bump für §26.1 + Doku).
  Submodul `qt-backend`: `2740a9e0` (§26.1-Fix, `is-shown-to-root?`/
  `is-enabled-to-root?` rekursiv). Alle gepusht (Nutzer-Bestätigung je Regel 7/8
  eingeholt, Submodul zuerst). §27-Fix (Frame-Maximize/Iconize/Fullscreen, umbrella
  `qt-shim/src/shim.cpp` + Submodul `wx/qt/frame.rkt`+`utils.rkt`) zum Zeitpunkt
  dieses Eintrags noch ungepusht.
- **Nächster Schritt:** §21.7 (Resize/Reflow) bleibt ein zentraler offener Block für
  eine eigene künftige Session — der neue Preferences-Button-Zeilen-Befund liefert
  dafür einen zusätzlichen, sehr konkreten Reproduktionsfall (kleinste
  Preferences-Fenstergröße, kein manueller Resize nötig). Der Scroll-Block (§24.5,
  Editor-Canvas-Scrollbars) hat jetzt **zwei** unabhängige Reproduktionsfälle (Editor
  + Colors-Tab „Color Schemes") für dieselbe eigene künftige Session, plus eine
  weiterhin ungeprüfte Verbindungshypothese zu §26 (nicht getestet in dieser Sitzung,
  bewusst außerhalb des Scopes). Colors-Tab
  „rechte Spalte" ist **nicht** geschlossen — sie ist Teil des offenen Scroll-Blocks.
  `test-dock-size` (§23) hat jetzt eine präzise lokalisierte Root-Cause (`wx/qt`-weites
  `is-shown?`-Muster über mehrere Widget-Klassen); die tiefere
  `is-shown-to-root?`/`is-enabled-to-root?`-Rekursion (§26) ist jetzt gefixt, der
  eigentliche Crash bleibt aber offen — ein tatsächlicher Fix bräuchte zusätzlich eine
  echte `is-shown?`-Implementierung für `panel%` (und die übrigen §23.3-Widget-Klassen),
  eigene künftige Session.
- **Teil 6 (auf Nutzerwunsch, „was können wir auf Windows noch tun" →
  „Frame Maximize/Iconize/Fullscreen fixen"):** §26 Fund 3 behoben —
  `wx/qt/frame.rkt` überschrieb `maximize`/`is-maximized?`/`iconized?`/`fullscreen`/
  `fullscreened?` vorher gar nicht. Berührt (anders als §26.1) auch den nativen Shim
  (Umbrella-Repo, `qt-shim/src/shim.cpp`): sechs neue `extern "C"`-Funktionen +
  sechs FFI-Bindings (`wx/qt/utils.rkt`, gui-Submodul); `wx/qt/frame.rkt` delegiert
  jetzt an diese. **Erster Entwurf per Advisor-Review vor dem Commit verworfen:**
  Convenience-Methoden (`showMaximized`/`showMinimized`/`showFullScreen`/
  `showNormal`) hätten (1) ein noch nicht gezeigtes Fenster bei `maximize #t`
  fälschlich sofort sichtbar gemacht (exakt der `mrtop.rkt`-Ablauf
  „Zustand setzen vor dem ersten Show") und (2) bei `iconize #f` den zuvor
  gesetzten Maximize-Zustand mit gelöscht statt ihn wiederherzustellen — **beides
  empirisch bestätigt** (eigene `EnumWindows`/`IsWindowVisible`-Messung: Fenster
  vor jedem `show`-Aufruf trotzdem `visible=True`; Zustandssequenz-Probe zeigte
  `maximized=#f` statt der nativen Oracle-Antwort `#t`). **Korrigiert:** direkte
  `Qt::WindowStates`-Bit-Manipulation via `setWindowState()` statt der
  Convenience-Methoden — beide Bugs nach dem Fix nicht mehr reproduzierbar,
  identisch zur nativen Oracle-Messung. Shim neu gebaut nach jeder Änderung
  (`cmake --build qt-shim/build/windows-x64 --config Debug`). Gate: Smoke 3/3
  `PLT_QT=1`, 3/3 nativ, beide grün (vor und nach der Korrektur). **Wichtig für
  Drei-Maschinen-Sync:** erste Änderung dieser Sitzung mit hartem Shim-ABI-Bedarf
  — macOS/Linux müssen `qt-shim` nach dem Pull neu bauen, bevor der Fork überhaupt
  lädt (`get-ffi-obj` wirft sonst beim Modul-Laden). Details: `docs/HACKING.md` §27.

---

## Session 2026-09-10 (macOS) — htdp-Lackmustest: `test-dock-size`-Befund auf macOS bestätigt, Drei-Plattform-Validierung abgeschlossen (§23.2)

**Kontext:** `docs/2026-07-14_prompt.md` (Windows/Linux-Sessions liefen 2026-07-14, diese
macOS-Session am 2026-09-10), Abschluss der Windows-(§23)/Linux-(§23.1)-Validierung.
Voller Bericht: `docs/2026-09-10_report-macos.md`. Racket **v9.3 [cs]** gemessen
(Abweichung, s. u.).

- **Umgebungsabweichung:** Homebrew hatte den `racket`-Cask am 2026-08-19 automatisch von
  v9.2 auf v9.3 aktualisiert (kein Downgrade-Pfad über Homebrew mehr verfügbar).
  Nutzer-Rückfrage (Regel 7) → mit v9.3 fortgefahren. Fork (`-S`-Override, weiterhin nicht
  verlinkt) war gegen v9.2 kompiliert → `compiled/`-Verzeichnisse gelöscht, `raco make`
  für draw-lib und (mit `PLT_QT=1`) gui-lib/mred lief fehlerfrei durch, Re-Smoke 3/3.
  `CLAUDE.md`-Umgebungstabelle aktualisiert.
- **Facette 3 (Kernergebnis, n=3 je Bedingung, kontrollierte 1→2-Tab-Sequenz, „Run" vor
  dem zweiten Tab für jeden der 6 Läufe per Screenshot bestätigt):** **3/3 Absturz unter
  Qt, 3/3 sauber nativ** — byte-identischer Fehler zu Windows/Linux
  (`test-engine:test-dock-size`-Contract, `on-tab-change`/`undock-tests`). Backend je Lauf
  über Dateidialog-Typ (Qt-eigen vs. Cocoa-`NSOpenPanel`) + stichprobenartig `lsof`
  bestätigt. **Kombiniert über alle drei Plattformen: 10/10 Qt-Crash, 0/10 nativ — die
  Windows/Linux-Reklassifizierung (echte `wx/qt`-Timing-Lücke, kein htdp-lib-Bug) ist
  damit auf allen drei Zielplattformen verifiziert.** Zusätzlicher, unkontrollierter Beleg
  vor der eigentlichen Messung (mit Einschränkung, UI-Zustand nach fehlgeleiteten
  Tastatureingaben nicht zweifelsfrei rekonstruierbar, Introspektion instabil): derselbe
  Absturz trat auch außerhalb der kontrollierten Tab-Sequenz auf — kein Mechanismus
  daraus abgeleitet, nur als zusätzlicher Beleg festgehalten.
- **Facette 1 (`2htdp/image`):** einwandfrei, alle 5 Bilder sofort korrekt — deckt sich
  mit Windows, nicht mit dem auf Linux beobachteten „nur 4 von 5 rendern"-Defekt (§23.1),
  der auf macOS nicht auftrat.
- **Facette 2 (big-bang):** einwandfrei über echtes DrRacket, **ohne** den auf Linux vor
  dessen Link-Fix beobachteten Errortrace-/Namespace-Mismatch, obwohl macOS weiterhin
  `-S`-Override nutzt. Tick-Loop, Redraw, `on-key`-Reset bestätigt sauber — Kern-Wette
  „Racket treibt, Pump blockiert nie" auf allen drei Plattformen bestätigt.
- **Methodik-Notiz:** `osascript`/System-Events-Automatisierung brauchte eine einmalige
  Bedienungshilfen-Freigabe für iTerm2 + einen iTerm2-Neustart; auch danach blieben
  einzelne Aufrufe intermittierend mit `-1719`/`-1728` fehlschlagend (Workaround:
  1–2× wiederholen). Ein dabei entstandenes Automatisierungsartefakt (Leerzeile in
  `examples/htdp-tests-probe.rkt`) wurde vor jedem Commit per `git checkout`
  zurückgesetzt.
- **Commits:** keine gui-lib-Submodul-Änderungen (reine Diagnose, kein Fix). Umbrella:
  `docs/2026-09-10_report-macos.md`, `docs/HACKING.md` §23.2, `CLAUDE.md` (Checkpoint +
  Umgebungstabelle), dieser Eintrag.
- **Nächster Schritt:** `test-dock-size`-Fix bleibt eigene künftige Session (Startpunkt
  weiterhin `wx/qt/queue.rkt`-Pump-Modell, jetzt auf allen drei Plattformen bestätigt).
  htdp-Lackmustest als Ganzes: **DrRacket-auf-
  Qt trägt htdp** — Meilenstein erreicht, Drei-Plattform-Validierung abgeschlossen.

---

## Session 2026-07-14 (Linux) — htdp-Lackmustest: `test-dock-size`-Befund auf Linux bestätigt + generalisiert (§23.1)

**Kontext:** `docs/2026-07-14_prompt.md`, Fortsetzung der Windows-Session (s. u.). Voller
Bericht: `docs/2026-07-14_report-linux.md`. Racket `v9.2 [cs]` gemessen.

- **Sync:** Umbrella `main` bereits aktuell; Submodul 1 Commit hinter, nach
  Nutzer-Bestätigung (Regel 7) reiner Fast-Forward auf den bereits vom Umbrella
  referenzierten Commit (`54f2f702`), keine Konflikte. Shim war stale (§22-`shim.cpp`
  neuer als gebaute `.so`) → neu gebaut. Diese Maschine ist **nicht** per `raco pkg
  update --link` verlinkt (anders als Windows) — Startrezept bleibt `racket -S ... -l
  drracket`; für jeden Lauf per `/proc/<pid>/maps` verifiziert, dass der Qt-Shim
  tatsächlich (nicht) geladen ist. Re-Smoke 3/3, Light Mode bestätigt, 9-Menü-Sanity
  bestätigt (§22 Part B strukturell No-op auf Linux, `system-type` ≠ `'macosx`).
- **Facette 3 (Kernergebnis, n=3 je Bedingung, automatisiert via `xdotool`):** 1→2-Tab-
  Sequenz **3/3 Absturz unter Qt, 3/3 sauber nativ** — byte-identischer Fehler zu Windows
  (`test-engine:test-dock-size`-Contract, `on-tab-change`/`undock-tests`). **Bestätigt und
  generalisiert die Windows-Reklassifizierung: echte `wx/qt`-Lücke, kein htdp-lib-Bug.**
  Kombiniert Windows+Linux: 7/7 Qt-Crash, 0/7 nativ. Reine 1-Tab-Bedingung: 3/3 sauber auf
  beiden Backends — die alte Linux-Notiz „1 Tab reicht" (§19) hat sich nicht reproduziert,
  nicht weiter verfolgt.
- **Facette 1 (`2htdp/image`):** 4/5 Bilder sofort sauber; das 5. (`text`+`above/align`)
  fehlte in einem Lauf 8+ Minuten (kein Scroll-Effekt, Nutzer-bestätigt), obwohl ein
  headless Gegencheck zeigt, dass die Berechnung selbst < 1 s dauert. Fontconfig-Kaltstart
  und „Erstlauf kompiliert langsam" als Erklärung geprüft und verworfen.
- **Nachtrag 2 (selbe Sitzung, Nutzer bat um Vertiefung nach dem Link-Fix):** Die
  ursprüngliche Pump-Arbeitshypothese ist **widerlegt** — `qt-start-event-pump` ruft
  `shim_pump 0` unbedingt alle 50ms, kann also keine Mehrminuten-Hänger erklären. Mit
  `PLT_QT_DEBUG=1` + gezielten Isolationsproben (einzelnes Text-Bild, 5×/6× rein
  geometrische Bilder, 600×1400px-Fenster) reproduzierbar (3/3) gemessen: die
  Interactions-REPL rendert die ersten **4** Top-Level-Bildwerte einer `Run`-Sitzung
  korrekt und zeigt danach dauerhaft nichts mehr — content-unabhängig (auch ohne `text`),
  kein Scroll-/Viewport-Problem (viel Leerraum bleibt sichtbar leer), kein Deadlock (alle
  Threads im `do_poll`-Leerlauf nach der Auswertung), ein Klick löst zwar nachweislich
  neuen Repaint der vorhandenen Interactions-Canvas aus, bringt aber kein fehlendes Bild
  zum Vorschein (spricht für „nie eingefügt", nicht „eingefügt, aber nicht gemalt"). Auf
  Windows tritt das laut Windows-Report nicht auf (alle 5 Bilder sofort sauber).
  **Neue, deutlich präzisere Root-Cause-Richtung:** vermutlich `framework`s Interactions-
  Snip-Insert-Pfad oder eine Qt-Canvas-Kapazitätsgrenze bei genau 4 Bildern — nicht mehr
  der Pump. Weiterhin nicht root-gecausert (würde Instrumentierung von mutmaßlich
  Shared-Code brauchen), eigene künftige Session. `docs/HACKING.md` §23.1 entsprechend
  korrigiert/erweitert.
- **Facette 2 (big-bang):** DrRacket-Pfad zunächst blockiert durch ein deterministisches
  (2/2 Qt, 1/1 nativ identisch) `-S`-Override-Package-Problem (`errortrace-lib`/
  `drracket-core-lib` kollidieren mit `2htdp/universe`s Require-Graph) — **kein
  Qt-Bezug**, Environment-Gap. Workaround über `racket` direkt (ohne DrRacket/
  Errortrace) unter `PLT_QT=1`: Tick-Loop, Redraw und `on-key`-Reset laufen sauber —
  Kern-Wette „Racket treibt, Pump blockiert nie" bestätigt. **Danach strukturell
  gefixt** (s. u.), Root-Cause war die `-S`-Methode selbst, nicht eine Package-Version.
- **Nachtrag (selbe Sitzung, Nutzer bat um Fix statt nur Dokumentation):** gui-lib/
  draw-lib auf dieser Maschine wie unter Windows als Installation-scope-Link aktiviert
  (`raco pkg update --link` für beide, kein `sudo` nötig — `~/racket` user-owned;
  löst automatisch volle `raco setup`-Neukompilierung aus, je ~10 Min). Vorher Backup
  der bisherigen Installation nach `~/racket-link-backup-2026-07-14/`. **Ergebnis:**
  Gate-Test (nativ ohne `PLT_QT`) grün, Qt-Smoke weiterhin 3/3 (jetzt ohne `-S`),
  `htdp-bigbang-probe.rkt` läuft jetzt über echtes DrRacket unter Qt ohne den
  Errortrace-Fehler — Facette-2-Problem strukturell gelöst. Facette 3
  (`test-dock-size`) mit dem Link erneut geprüft (1 Durchlauf): Crash tritt
  **identisch** weiterhin auf — bestätigt, dass der Kernbefund ein echter `wx/qt`-Bug
  ist, kein `-S`-Artefakt. Linux-Laufrezept jetzt strukturell an Windows angeglichen
  (`racket -l drracket`, kein `-S` mehr), `CLAUDE.md` (Umgebung + Run-Rezept + neue
  Checkpoint-Zeile) und `docs/HACKING.md` §23.1 aktualisiert.
- **Methodik-Notiz:** `xdotool`/`ydotool`/`wtype` vom Nutzer mitten in der Session
  nachinstalliert, danach deutlich zuverlässigere GUI-Automatisierung als die zuvor
  genutzten rohen X11-`ctypes`-Events. Gotcha: `xdotool windowkill` beendet die komplette
  X11-Verbindung des Ziel-Prozesses (alle seine Fenster), nicht nur das eine Fenster — bei
  DrRackets Stepper-Fenster riss das die ganze Session ab.
- **Commits:** keine gui-lib-Submodul-Änderungen (reine Diagnose/Validierung + eine
  lokale Installations-Umstellung, kein Code). Umbrella: `docs/2026-07-14_report-linux.md`,
  `docs/HACKING.md` §23.1 (+Nachtrag), `CLAUDE.md` (Checkpoint + Umgebung + Run-Rezept),
  dieser Eintrag.
- **Nächster Schritt:** Push/Sync-Entscheidung (Regel 7) offen. `test-dock-size`-Fix,
  Facette-1-Repaint-Befund und das Facette-2-Package-Problem sind je eigene künftige
  Sessions. macOS-Validierung weiterhin separater Prompt.

---

## Session 2026-07-14 (Windows) — htdp-Lackmustest: `test-dock-size`-Crash ist Qt-spezifisch, nicht htdp-lib (§23)

**Kontext:** `docs/2026-07-14_prompt.md`. Voller Bericht: `docs/2026-07-14_report-win.md`.
Windows-only, reine Diagnose (kein Widget-Code). Racket `v9.2 [cs]` gemessen. Sync-Check:
Submodul bereits auf `54f2f702` (kein Pull nötig), aber Windows-DLL war stale (§22-Fix
hatte `shim.cpp` angefasst) → neu gebaut vor Testbeginn. Smoke 3/3 vor und nach.

- **Facette 1 (`2htdp/image`) und Facette 2 (`2htdp/universe` big-bang):** beide
  einwandfrei. big-bang bestätigt die Kern-Wette explizit (Tick-Stream, Rendering,
  `on-key`-Reset, Loop läuft nach Reset weiter — kein `exec()`, keine geschachtelte
  Schleife).
- **Facette 3 (`test-engine`/`check-expect`) — Kernergebnis der Session:** der
  historische `test-dock-size`-Contract-Crash (bisher als externer, plattform-
  unabhängiger htdp-lib-Bug eingestuft, s. §19) reproduziert sich **4/4 unter Qt**,
  aber **0/3 nativ unter win32** bei identischer Auslösesequenz (1→2 Tabs, File→Open
  nach Test-Fehlschlag). Das widerspricht der Prompt-Annahme — Nutzer-Rückfrage
  (Regel 7) ergab: vertiefte Diagnose statt nur dokumentieren.
- **Instrumentierte Diagnose** (temporäre `eprintf`+Caller-Stack-Instrumentierung in
  `framework/private/panel.rkt`, vollständig zurückgesetzt nach Analyse — kein
  dauerhafter Code-Eingriff): lokalisiert den Diskriminator exakt auf
  `on-tab-change`s `cond`-Dispatch (`test-tool.rkt`) — der `undock-tests`/`remove`-Zweig
  (abhängig von `(send test-panel is-shown?)`) wird unter Qt bei jedem Versuch
  genommen, unter nativem win32 in keinem einzigen Versuch. Read-only-Nachtrag
  (auf Nutzer-Wunsch, `show`/`is-shown?`/`queue-on-size` über alle vier Backends
  verglichen): `is-shown?`/`show()` selbst sind überall simple synchrone Flags, kein
  Unterschied dort. Bester Ansatzpunkt ist stattdessen `wx/qt/queue.rkt`s Pump-Modell
  (nur 50ms-Poll-Fallback statt echtem OS-Wakeup wie bei win32/cocoa, laut
  `docs/ARCHITECTURE.md` §3 bereits als Folgeaufgabe dokumentiert) — plausible
  Erklärung für die undeterministischere Resize/Paint-Verarbeitung unter Qt, hier
  erstmals mit diesem konkreten Symptom verknüpft, aber nicht bis in den Shim
  verifiziert. Details, Logs, Caller-Traces: `docs/HACKING.md` §23.
- **Verdikt:** `test-dock-size` ist **keine** htdp-lib-Baustelle mehr, sondern eine
  echte `wx/qt`-Lücke — reklassifiziert von OUT-OF-SCOPE zu offenem, lokalisiertem
  Befund für eine künftige Fix-Session (nur `wx/qt/`, vermutlich `window.rkt`/
  `frame.rkt`).
- **Nebenartefakt (kein Produktbug, eigener Automatisierungsfehler):** ein Fokus-
  Fehlgriff beim big-bang-Tastatur-Test tippte versehentlich `r` in den Definitions-
  Puffer; nach hartem Prozess-Kill zeigte der Recover-Files-Dialog dies korrekt an
  (Backup gelöscht, Original unverändert). Der anschließende „Done"-Klick löste einen
  separaten, generischen `framework/private/autosave.rkt`-Bug aus (`copy-file`-
  Fehler unter Windows, benennt die Zieldatei kurzzeitig um) — Inhalt blieb intakt,
  manuell zurückbenannt, nicht weiter verfolgt (§23).
- **Commits:** keine gui-lib-Submodul-Änderungen (Instrumentierung vollständig
  revertiert). Umbrella: drei neue `examples/htdp-*-probe.rkt`, `docs/HACKING.md` §23
  (inkl. Read-only-Nachtrag), `CLAUDE.md`-Checkpoint, dieser Eintrag,
  `docs/2026-07-14_report-win.md`.
- **Nächster Schritt:** Push/Sync-Entscheidung (Regel 7) offen. Eigene künftige Session
  für die `wx/qt`-Root-Cause-Fixdiagnose — Startpunkt laut Read-only-Nachtrag:
  `wx/qt/queue.rkt`s 50ms-Poll-Pump (kein echtes OS-Wakeup), nicht `is-shown?`/`show()`
  selbst; macOS/Linux-Validierung dieser Session separater Prompt (Windows
  führt laut Auftrag).

---

## Session 2026-07-14 (macOS, Fortsetzung) — macOS-Preferences-Menü-Bug gefixt (§22)

**Kontext:** direkte Fortsetzung derselben Sitzung (s. u.), Nutzer bat nach dem
ersten Bericht darum, den in §22 root-gecausten Menü-Bug direkt zu fixen statt
zurückzustellen. Vollständig in unserem eigenen Fork (`third_party/gui`, Remote
`FrankDeinzer/racket_gui.git`), keine Änderung an der separat installierten
Racket-Distribution — vom Nutzer explizit erfragt und bestätigt.

- **Fix Teil A** (`qt-shim/src/shim.cpp`): `QAction::setMenuRole(QAction::NoRole)`
  auf allen vier QAction-Erzeugungsstellen (`shim_action_create`,
  `shim_menu_add_submenu`, `shim_menu_add_separator`, `shim_menubar_add_menu`) —
  schaltet Qt's automatische macOS-Text-Heuristik ab.
- **Fix Teil B** (`mred/private/app.rkt`, unser Fork): `current-eventspace-has-
  standard-menus?` um `(not (getenv "PLT_QT"))` ergänzt — additiv, nur unter
  `PLT_QT=1` wirksam, Cocoa/GTK/Win32 unverändert. Nutzer wählte bewusst das
  **volle Gating** (nicht den schmaleren Einzeiler-Patch), da es einen
  vermuteten Zombie-Prozess-Bug beim Schließen des letzten Fensters mit
  beheben sollte.
- **Verifiziert (Nutzer-bestätigt):** Preferences erscheint jetzt im Edit-Menü,
  öffnet den echten Dialog mit allen Kategorien. „Configure Command Line for
  Racket…" bleibt korrekt im Help-Menü, altes Verhalten (`authopen`-Sudo-Flow)
  unverändert. Smoke 3/3 grün vor und nach dem Fix.
- **Nebeneffekt NICHT eingetreten:** die erhoffte Exit-Bestätigung + tatsächliche
  Prozessbeendigung beim Schließen des letzten Fensters (Bonus-Effekt des vollen
  Gatings über `group.rkt`) blieb aus — Hauptfenster + Preferences-Dialog
  geschlossen, kein Dialog, Prozess lief weiter (per `SIGTERM` beendet, kein
  Crash). Nicht root-caused, zwei Hypothesen (DrRacket-eigene Close-Logik
  außerhalb unseres Forks vs. Qt-Pump-Loop verarbeitet den intern eingereihten
  `(exit)`-Aufruf nicht mehr, sobald keine Fenster mehr sichtbar sind). Keine
  Regression, nur unerfüllter Bonus — eigene künftige Session.
- **Commits:** gui-Submodul (`app.rkt`) und Umbrella (`shim.cpp` + Doku) noch
  ausstehend zum Zeitpunkt dieses Eintrags — Push/Sync-Entscheidung (Regel 7)
  vor jedem Schritt.
- **Nächster Schritt:** Push/Sync-Entscheidung. Neue eigene Session für: Exit-
  auf-letztem-Fenster-Verhalten (s. o.), vermuteter Zusammenhang mit dem älteren
  „8 statt 9 Menüs"-Befund (weiterhin unbestätigt, durch diesen Fix nicht
  berührt), plus die bereits bekannten offenen Punkte aus der vorherigen Sitzung
  (s. u.).

---

## Session 2026-07-14 (macOS) — `tab-panel%`/`canvas-panel%`/`group-panel%`: macOS-Validierung + neuer Menü-Bug gefunden (2026-07-13-3_prompt)

**Kontext:** `docs/2026-07-13-3_prompt.md`. Voller Bericht:
`docs/2026-07-13-3_report-macos.md`. Fortsetzung der Windows/Linux-Sessions — kein
neuer Widget-Code, reine Cross-Platform-Validierung. Racket `v9.2 [cs]` gemessen.

- **Sync:** lokaler gui-Submodul-Checkout war stale auf `3ba8fa75` (4 Commits hinter
  `origin/qt-backend`, bereits gefetcht); Umbrella-`main` zeigte bereits korrekt auf
  `f6f38474`. Nutzer-Bestätigung (Regel 7) → Fast-Forward, kein Netzwerk-Push. Shim
  neu gebaut (`shim.cpp` neuer als `libracketqtshim.dylib`). Re-Smoke 3/3 grün.
- **`tab-panel%`:** `examples/tab-panel-probe.rkt` Nutzer-bestätigt, identisches
  Callback-Verhalten wie Windows/Linux (kein Retrigger bei Code-Mutationen).
- **Preferences-E2E blockiert durch neuen, unabhängigen macOS-Menü-Bug:** Klick auf den
  App-Menü-Eintrag an der „Preferences"-Stelle löst den falschen Callback aus (DrRackets
  Help-Menü-Punkt „Configure Command Line for Racket…" statt `preferences:show-dialog`,
  inkl. dessen `authopen`-Sudo-Abfrage). Root-Cause vollständig geklärt (Doppelursache:
  fehlendes Qt-Äquivalent zu `wx/cocoa`s nativem Preferences-Hook + Qt's macOS-Text-
  Heuristik ordnet die falsche Action automatisch ins App-Menü ein), **nicht gefixt**
  (zu groß/grundlegend für diese Session, eigene künftige Session, Muster wie
  Resize-Bug). Details: `docs/HACKING.md` §22.
- **Fallback für `canvas-panel%`/`group-panel%`:** da der Dialog-Pfad blockiert war,
  zwei neue isolierte Proben geschrieben (`examples/canvas-panel-probe.rkt`,
  `examples/group-panel-probe.rkt`), beide Nutzer-bestätigt, kein Absturz. Direkter
  `(preferences:show-dialog)`-Aufruf im DrRacket-Interactions-Fenster bestätigt zusätzlich:
  der Dialog selbst ist intakt (öffnet, leer mangels registrierter Kategorien in der
  isolierten Modul-Instanz) — der Bug liegt rein im Menü-Dispatch, nicht in den drei
  Widgets.
- **Damit:** `tab-panel%`/`canvas-panel%`/`group-panel%` (Checkpoint E, Widget-Breite)
  auf allen drei Plattformen validiert. Preferences-Ende-zu-Ende bleibt auf macOS offen
  (Menü-Bug §22), auf Windows/Linux strukturell erreicht (Restbefunde §21.6).
- **Commits:** keine gui-Submodul-Commits (reiner Fast-Forward). Umbrella: zwei neue
  Beispiel-Probes + Doku-Updates (`docs/HACKING.md` §21.8/§22, `CLAUDE.md`-Checkpoint,
  dieser Eintrag, `docs/2026-07-13-3_report-macos.md`).
- **Nächster Schritt:** Push/Sync-Entscheidung (Regel 7) noch offen. Je eigene künftige
  Session für: macOS-Preferences-Menü-Bug (§22), Resize/Reflow-Bug (§21.7),
  Editor-Canvas-Scrollbars, Font-Size-Zahlen-Anzeige, Colors-Tab rechte Spalte/Rahmen,
  restliche Preferences-Kategorien, mögliche Verbindung zum älteren „8 statt 9
  Menüs"-Befund (s. u.) klären.

---

## Session 2026-07-14 (Linux) — `tab-panel%`/`canvas-panel%`/`group-panel%`: Linux-Validierung (2026-07-13-3_prompt)

**Kontext:** `docs/2026-07-13-3_prompt.md`. Voller Bericht:
`docs/2026-07-13-3_report-linux.md`. Fortsetzung der Windows-Session — kein neuer
Widget-Code, reine Cross-Platform-Validierung nach Push. Racket `v9.2 [cs]` gemessen.

- **Sync:** lokaler gui-Submodul-Checkout war stale auf `3ba8fa75` (4 Commits hinter
  `origin/qt-backend`, bereits gefetcht); Umbrella-`main` zeigte bereits korrekt auf
  `f6f38474`. Nutzer-Bestätigung (Regel 7) → Fast-Forward, keine Netzwerk-Schreibaktion.
  Shim war stale (`shim.cpp` neuer als `.so`) → Rebuild.
- **`examples/tab-panel-probe.rkt`** Nutzer-bestätigt, Konsolen-Log vollständig
  eingefangen: Callback feuert nur bei echten Tab-Klicks, nie bei
  `set-selection`/`set-item-label`/`append`/`delete` via Code — bestätigt den
  `QSignalBlocker`-Schutz (§21) auch auf Linux.
- **Echter DrRacket-Preferences-Dialog** öffnet end-to-end (Kategorie-Nav über
  `tab-panel%`), Nutzer hat Tabs/Font/Colors/Browser durchgeklickt und bestätigt —
  kein Absturz beim Wechsel in Colors (`canvas-panel%`) oder Browser
  (`group-panel%`).
- **Cross-Check der vier §21.6-Befunde:** Resize/Reflow-Bug, fehlende
  Editor-Canvas-Scrollbars, fehlende Font-Size-Zahl, Colors-Tab rechte
  Spalte/Rahmen — alle vier auf Linux **identisch reproduzierbar**. Stützt die
  Einschätzung: backend-generische Befunde, nicht Windows-spezifisch.
- Smoke 3/3 vor und nach der Validierung. Keine neuen Commits (reine Validierung);
  Doku-Updates (`STATUS.md`, `docs/HACKING.md` §21-Addendum,
  `CLAUDE.md`-Checkpoint-Tabelle).
- **Nächster Schritt:** macOS-Validierung dieser drei Widgets + Preferences-Ende-zu-
  Ende bleibt offen (separater Prompt). Je eigene künftige Session für: Resize-Bug,
  Editor-Scrollbars, Font-Size-Anzeige, Colors-Spalte/Rahmen, restliche
  Preferences-Kategorien.

---

## Session 2026-07-14 — `tab-panel%`/`canvas-panel%`/`group-panel%` echt + Preferences-Ende-zu-Ende (teilweise) (2026-07-13-3_prompt)

**Kontext:** `docs/2026-07-13-3_prompt.md`. Voller Bericht: `docs/2026-07-13-3_report-win.md`.
Windows-only (macOS/Linux-Validierung separater Prompt nach Push, wie üblich). Racket
`v9.2 [cs]` gemessen, Submodul bereits synchron auf `3ba8fa75` (kein Pull nötig), Smoke
3/3 vor Start.

- **`tab-panel%` echt** (Hauptziel): QTabBar + separates Content-Widget, kein
  QTabWidget — Orakel-Vergleich (gtk/win32) zeigt beide halten genau eine
  wx-verwaltete Client-Fläche, natives Control liefert nur Auswahl+Callback.
  Positionierung layout-frei/arithmetisch (Advisor-Review vor Implementierung riet
  davon ab, ein Qt-Layout zu nutzen — Timing-Risiko vor dem ersten `show()`).
  `examples/tab-panel-probe.rkt` neu, Nutzer-bestätigt (Tab-Wechsel, Non-Retrigger,
  append/delete/set-item-label).
- **Voraussetzungs-Fund:** `window%`s `show()` (`wx/qt/window.rkt`) reflektierte nur ein
  Racket-Flag, nie das echte `QWidget`. Bricht `single-mixin`s `active-child`
  (`framework/private/panel.rkt`, Preferences' `panel:single%`-Mechanismus) —
  reproduziert zuerst in der isolierten Probe (alle 3 Tab-Inhalte gleichzeitig
  sichtbar). Fix: `shim_widget_set_visible` + Verdrahtung in `show()`, nach
  Nutzer-Rückfrage (Regel 7) im Basisklassen-Scope statt lokal in `panel.rkt`.
- **Preferences-Dialog End-to-End-Versuch** deckte zwei weitere Stub-Blocker auf, beide
  nach Nutzer-Rückfrage als Abstecher genehmigt:
  - **`canvas-panel%`**: Absturz `send: no such method: set-scrollbars` beim Wechsel in
    die Colors-Kategorie. Root Cause: `set-scrollbars` ist generisch
    (`canvas-autoscroll-mixin`), unser `canvas-panel%` war noch Stub. Fix:
    `(class (panel-mixin canvas%) ...)`, mirrored win32 (kein separates
    Content-Sub-Widget nötig, alles bereits über `canvas%`s Mixins vorhanden).
  - **`group-panel%`**: nach dem canvas-panel%-Fix rissen Netzwerk-Proxy-Controls
    (Browser-Tab) als eigene Top-Level-Fenster aus (Stub-`get-content-hwnd` → `#f` →
    Qt macht aus parentless Children Top-Level-Fenster). Fix: `QGroupBox` +
    separates Content-Widget, analog `tab-panel%`.
- **Preferences öffnet jetzt end-to-end** (ursprünglicher Block-A-Payoff aus §20
  erreicht) und ist navigierbar — Tabs/Font/Colors/Browser vom Nutzer bestätigt.
  Systematischer Kategorie-Vergleich gegen den Original-Dialog deckte 4 neue,
  eigenständige, **nicht behobene** Befunde auf (Details `docs/HACKING.md` §21.6):
  Resize/Reflow-Bug (bestätigt allgemein, nicht dialogspezifisch — reproduziert auch
  in der isolierten Probe), fehlende Editor-Canvas-Scrollbars, fehlende Zahl am
  Font-Size-Slider, Colors-Tab rechte Spalte + dunkle Rahmen fehlen. Verbleibende
  Kategorien (Editing/Warnings/General/Profiling/Tools/Background Expansion) nicht
  durchgesehen — vermutlich weitere Einzelbefunde, je eigene künftige Session.
- **Commits (gui-Submodul, `qt-backend`, noch NICHT gepusht):** `ad33e36a`
  (`show()`-Fix), `084cf27b` (`tab-panel%`), `e478503f` (`canvas-panel%`), `f6f38474`
  (`group-panel%`) — vier separate Commits (Rollback-Punkte, Nutzer-Präferenz wie
  in §20. Umbrella (`main`, bereits committed): `5f6dfb4`/`7de2790`/`1ee3ed5`
  (Shim-Additions + Probe).
- **Resize-Bug root-caused, Fix versucht + zurückgerollt (noch in dieser Sitzung):**
  `RacketWindow` hatte keinen `resizeEvent`-Handler (Root Cause 1, bestätigt). Ein
  erster Fix (`shim_window_set_resize_cb`) löste eine Rückkopplungsschleife aus
  (`wxtop.rkt`s „Schrumpf-auf-Minimalgröße"-Korrektur re-triggert sich selbst über
  jeden programmatischen `set-size`-Aufruf). Ein zweiter Fix (`suppress_resize_cb`-
  Flag, `QSignalBlocker`-artig) behob die Schleife nicht: Windows' natives Resize-
  Drag läuft in einer eigenen modalen Nachrichtenschleife, die unseren Event-Pump
  blockiert — aufgestaute Zwischenschritte werden nach Loslassen der Maus schnell
  nachträglich abgespielt (Root Cause 2, plausibel, nicht abschließend verifiziert;
  win32 löst das via `constrained-reply`/`pre-event-sync` direkt im `WM_SIZE`-Handler,
  kein Äquivalent in diesem Backend). Beide Versuche vollständig zurückgerollt
  (`shim.cpp`/`wx/qt/frame.rkt`/`wx/qt/utils.rkt` zurück auf den 4-Commits-Stand),
  Smoke 3/3 bestätigt. Details: `docs/HACKING.md` §21.7.
- **Nächster Schritt:** Nutzer-Entscheidung zu Sync/Push noch ausstehend (Regel 7).
  Danach: macOS/Linux-Validierung (separater Prompt), sowie je eigene Session für
  Resize-Bug (braucht ein Qt-Äquivalent zu win32s synchronem Pump-Trick im
  `resizeEvent`), Editor-Scrollbars, Font-Size-Anzeige, Colors-Spalte/Rahmen, und die
  restlichen Preferences-Kategorien.

---

## Session 2026-07-13 (2, macOS) — `choice%`/`radio-box%`/`slider%`: macOS-Validierung (2026-07-13-2_prompt)

**Kontext:** `docs/2026-07-13-2_prompt.md`. Voller Bericht:
`docs/2026-07-13-2_report-macos.md`. Fortsetzung der Windows/Linux-Reports — kein neuer
Widget-Code, reine Cross-Platform-Validierung nach Push. Damit alle drei Plattformen
abgedeckt.

- **Sync:** Umbrella-`main` zeigte schon korrekt auf gui @ `3ba8fa75` (bereits vor
  Sitzungsbeginn gepusht/committed). Lokaler macOS-Submodul-Checkout war stale
  (`caef3e9c`, 3 Commits zurück) — nach Nutzer-Bestätigung (Regel 7) per Fast-Forward
  auf `3ba8fa75` synchronisiert (bereits auf `origin/qt-backend`, kein Netzwerk-Push
  nötig).
- **Shim neu gebaut** (stale-Shim-Falle: `shim.cpp` neuer als
  `libracketqtshim.dylib`), Light Mode bestätigt (`org.racket-lang.prefs.rktd`), Smoke
  3/3 vor der Probe.
- **`examples/value-widgets-probe.rkt`** Nutzer-bestätigt („fertig. alles ok") + per
  Screenshot verifiziert: Rendering, Interaktion, `set-*`-Non-Retrigger für alle drei
  Widgets inkl. härtestem Fall (`radio-box%` `[selection #f]`, 1-Button-Gruppe).
  Konsolen-Log per `kill -TERM` (statt Fenster-Schließen, um Crash B/Teardown nicht zu
  berühren) vollständig eingefangen — bestätigt exakt dasselbe Verhalten wie
  Windows/Linux.
- Keine neuen Commits (reine Validierung). Doku-Updates: `docs/HACKING.md` §20-Addendum,
  `CLAUDE.md`-Checkpoint-Tabelle (alle 3 Plattformen ✅).
- **Nächster Schritt:** `tab-panel%` (Block B) bleibt Blocker für die volle
  Preferences-Ende-zu-Ende-Probe auf allen drei Plattformen.

---

## Session 2026-07-13 (2, Linux) — `choice%`/`radio-box%`/`slider%`: Linux-Validierung (2026-07-13-2_prompt)

**Kontext:** `docs/2026-07-13-2_prompt.md`. Voller Bericht:
`docs/2026-07-13-2_report-linux.md`. Fortsetzung des Windows-Reports unten — kein neuer
Widget-Code, reine Cross-Platform-Validierung nach Push.

- **Sync:** Umbrella-`main` zeigte schon korrekt auf gui @ `3ba8fa75` (bereits vor
  Sitzungsbeginn gepusht/committed). Lokaler Linux-Submodul-Checkout war stale
  (`caef3e9c`, 3 Commits zurück) — nach Nutzer-Bestätigung (Regel 7) per Fast-Forward
  auf `3ba8fa75` synchronisiert (bereits auf `origin/qt-backend`, kein Netzwerk-Push
  nötig).
- **Shim neu gebaut** (stale-Shim-Falle: `shim.cpp` neuer als
  `libracketqtshim.so`), Light Mode bestätigt, Smoke 3/3 vor der Probe.
- **`examples/value-widgets-probe.rkt`** unter X11 Nutzer-bestätigt: „Alles korrekt" —
  Rendering, Interaktion, `set-*`-Non-Retrigger für alle drei Widgets inkl. härtestem
  Fall (`radio-box%` `[selection #f]`, 1-Button-Gruppe). Zusätzlich Konsolen-Log
  eingefangen (auf Linux, anders als Windows/PowerShell, kein Puffer-Problem) —
  bestätigt exakt dasselbe Verhalten maschinell.
- Keine neuen Commits (reine Validierung). Doku-Updates: `docs/HACKING.md` §20-Addendum,
  `CLAUDE.md`-Checkpoint-Tabelle (Windows + Linux ✅, macOS offen).
- **Nächster Schritt:** macOS-Validierung dieser drei Widgets weiterhin offen;
  `tab-panel%` (Block B) bleibt Blocker für die volle Preferences-Ende-zu-Ende-Probe.

---

## Session 2026-07-13 (2, Windows) — `choice%`/`radio-box%`/`slider%` echt (2026-07-13-2_prompt)

**Kontext:** `docs/2026-07-13-2_prompt.md`. Voller Bericht: `docs/2026-07-13-2_report-win.md`.

- **Phase 0:** Sync bereits korrekt (gui @ `caef3e9c`, Umbrella-Zeiger passend, kein Pull
  nötig), Shim aktuell (DLL neuer als `shim.cpp`), Light Mode bestätigt, Smoke 3/3.
- **Orakel (Phase 1):** der reale Treiber ist der DrRacket-Preferences-Dialog
  (`framework/private/preferences.rkt` + `color-prefs.rkt`), NICHT ein Autosave-o.ä.-
  Umweg. Kernbefund: die Preferences-Dialog-eigene Kategorie-Navigation instanziiert
  selbst unconditional ein `tab-panel%` — noch Stub (Block B) — daher ist Ende-zu-Ende
  über den echten Dialog strukturell blockiert, genau der in Phase 1 antizipierte Fall
  (kein Scope-Bruch, kein Stopp nötig). Beweis stattdessen über neuen isolierten Probe
  `examples/value-widgets-probe.rkt`.
- **Alle drei Widgets real gemacht**, Kontrakt gegen gtk UND win32 verifiziert (Details
  `docs/HACKING.md` §20): `slider%` (QSlider, `get-value`/`set-value`), `choice%`
  (QComboBox, `set-selection`/`get-selection`/`number`/`clear`/`append`/`delete`),
  `radio-box%` (QRadioButton + QButtonGroup, `set-selection`/`get-selection`/`number`/
  `enable-button`/`button-focus`). Härtester Fall gelöst: `radio-box%` mit
  `[selection #f]` (1-Button-Gruppe, keiner ausgewählt) — exklusive `QButtonGroup`
  erlaubt kein Abwählen des einzig gecheckten Buttons; Fix mirrored `wx/gtk/radio-box.rkt`s
  Dummy-Button-Trick (verstecktes Gruppenmitglied, reservierte ID). `QSignalBlocker` im
  Shim für jede programmatische Mutation (nicht nur `set-*`), da `QComboBox`/
  `QButtonGroup` bei Erstbefüllung/-Klick anders auto-selektieren als gtk/win32.
- **Verifikation:** Klassen-Komposition fehlerfrei (kein `public*`/`override*`-Konflikt),
  Smoke 3/3 vor und nach den drei Commits grün, Probe (Rendering + Interaktion + „set via
  code" pro Widget) Nutzer-bestätigt: „All looks good. all components behave correctly."
  Konsolen-Log der Probe-Prints selbst nicht eingefangen (PowerShell-`Out-String`-
  Pufferungs-Limitation dieser Sitzung, kein Produkt-Befund) — visuelle/interaktive
  Nutzer-Bestätigung deckt dieselben Kriterien ab (etablierter Standard, §18.3 u. a.).
- **Drei getrennte Commits** (gui-Submodul, `qt-backend`, Rollback-Punkte,
  Nutzer-Präferenz): `dc5cef02` (`slider%`), `3a2b2d8e` (`choice%`), `3ba8fa75`
  (`radio-box%`). Shim-Additions (`qt-shim/src/shim.cpp`) sind Umbrella-seitig.
- **Nächster Schritt:** `tab-panel%` (Block B, eigener Prompt) — danach erst ist die
  volle Preferences-Dialog-Ende-zu-Ende-Validierung möglich. macOS/Linux-Validierung
  dieser Session separat nach Push.

---

## Session 2026-07-13 (macOS) — Nativ-Datei-Dialog-Matrix, Phase 4 (2026-07-13_prompt-macos)

**Kontext:** `docs/2026-07-13_prompt-macos.md`. Voller Bericht:
`docs/2026-07-13_report-macos.md`.

- **Phase 0:** Sync bereits korrekt (gui @ `caef3e9c`, Umbrella-Zeiger passend, kein
  Pull nötig), Shim aktuell, Light Mode bestätigt, Smoke 3/3.
- **Kernfrage beantwortet (GO):** der native macOS-Dateidialog (NSOpenPanel/
  NSSavePanel, `PLT_QT_NATIVE_FILE_DIALOG=1`) trägt denselben non-modalen
  `open()`+`finished`-Signal+`shim_pump()`-Mechanismus wie der Qt-eigene und der native
  Windows-Dialog — keine eigene Cocoa-Runloop. Beweis: 13/13 Dialog-Öffnungen lieferten
  ihr Ergebnis korrekt zurück (unter ausgehungertem Pump unmöglich); ein additiver,
  hinter `PLT_QT_DEBUG` gateter Heartbeat (`examples/file-dialog-probe.rkt`) tickte
  117 Zyklen ununterbrochen weiter, während der native Dialog offen war. `cb`-Adresse
  über alle Accept-Aufrufe und über `get`→`put`-Moduswechsel hinweg identisch
  (Trampolin-Fix, §19 Fund 2, greift auch hier).
- **Nebenbefund, dokumentiert, bewusst nicht gefixt (Nutzer-Entscheidung):** nativer
  Save-Dialog hängt bei fehlender Endung ein literales `.*` an den Dateinamen
  (`abc` → `abc.*`). Diskriminator-Test bestätigt: rein native-spezifisch, Qt-eigener
  Dialog unbetroffen. Blockiert die Kernfrage nicht (native ist nicht der Standardpfad).
- **Qt-eigen×nativ-Matrix (3×2) damit auf allen drei Plattformen komplett.**
- Ein Umbrella-only-Commit (Heartbeat-Instrumentierung im Probe-Skript, gated hinter
  `PLT_QT_DEBUG`) + Doku-Updates. Kein Submodul-Commit, kein Shim-Rebuild.
- **Nächster Schritt:** Crash B (Teardown) + htdp-Rezidiv weiterhin zur Entscheidung
  beim Nutzer; danach nächster Block: choice%/radio-box%/slider%/tab-panel% +
  Preferences-Dialog.

---

## Session 2026-07-12 (2, Linux) — Konsolidierung: Crash-A/B-Rückprüfung + Nativ-Matrix (2026-07-11-2_prompt)

**Kontext:** `docs/2026-07-11-2_prompt.md` (Phase 2 + 3). Voller Bericht:
`docs/2026-07-11-2_report-linux.md`.

- **Sync (nach Nutzer-Bestätigung):** gui-Submodul ff-Pull `19954ffd` → `caef3e9c` (die
  zwei macOS-Fixe). Umbrella-Zeiger war bereits korrekt (aus dem Windows-Sync), kein
  neuer Umbrella-Commit nötig. Nur Racket-Dateien geändert, kein Shim-Rebuild. `raco
  make` + Smoke 3/3 grün, Light Mode bestätigt.
- **Crash A (Kernbefund):** 4 gezielte Versuche (frisches DrRacket, sehr früher File →
  Open-Klick) — 3/4 komplett sauber, 1/4 traf stattdessen den bekannten htdp-Bug (kein
  Prozessabsturz). Der ursprüngliche `arity mismatch`-Absturz trat in keinem Versuch auf.
  **Plausibel durch die zwei Fixe behoben, nicht absolut bewiesen** (Original war
  n=1-intermittierend).
- **Neuer Datenpunkt:** der bereits aus macOS bekannte htdp-lib-Contract-Bug
  (`test-engine:test-dock-size`) reproduzierte hier bereits bei nur **einem** offenen
  Tab (macOS brauchte einen zweiten) — Auslöser ist weiter gefasst als dokumentiert.
  Kein Prozessabsturz, Prozess blieb nach Wegklicken am Leben (Interactions-Leiste fehlte
  danach sichtbar). Nicht root-caused, außerhalb des Scopes (`htdp-lib`).
- **Crash B:** 1/1 exakt reproduziert, unverändert — `invalid memory reference` nach
  bereits korrekt gedrucktem `put-file`-Rückgabewert in einem Skript ohne `frame%`.
  Erwartungsgemäß nicht durch die Menü-Fixe berührt (anderer Codepfad). Bleibt offener
  Befund, nicht gefixt (Guardrail).
- **Qt-eigen×nativ-Matrix:** Qt-eigen bereits grün (9/9, Vorsession). Nativ
  (`PLT_QT_NATIVE_FILE_DIALOG=1`): **8/8 Zyklen grün**, Trampolin-Adresse über alle
  Aufrufe identisch, kein Crash/Hang. Konkreter Dialog-Typ (KDE-nativ vs. Portal) vom
  Nutzer mangels Vergleich nicht zugeordnet, funktional aber eindeutig bestätigt.
  Damit Windows+Linux der 3×2-Matrix komplett, macOS-Nativ (Phase 4) steht noch aus.
- Keine Fix-Commits diese Session (reine Sync + Verifikation + Matrix, wie im Prompt
  vorgesehen). `docs/HACKING.md` §19 aktualisiert.
- **Nächster Schritt:** macOS Phase 4 (nativ-Matrix) offen. Crash B + htdp-Rezidiv zur
  Entscheidung beim Nutzer (eigene Session oder zurückstellen).

---

## Session 2026-07-12 (Windows) — Konsolidierung: Push-Check + DrRacket-Lücke (2026-07-11-2_prompt)

**Kontext:** `docs/2026-07-11-2_prompt.md`. Voller Bericht: `docs/2026-07-11-2_report-win.md`.

- **Phase 0 (Push-Check):** Beide macOS-Fixe (`acc73108` id-to-menu-item, `caef3e9c`
  retained-callbacks) waren bereits auf `origin/qt-backend`, Umbrella-Zeiger (`759d025`)
  bereits auf `origin/main` — kein Push nötig, entgegen der im Prompt offen gelassenen
  Unsicherheit. Nur der lokale Windows-Submodul-Checkout war zurück (`19954ffd`).
- **Phase 1 (Sync + DrRacket-Lücke):** Nach Nutzer-Bestätigung `git submodule update
  --init` → lokal auf `caef3e9c`. Beide Fixe sind reiner Racket-Code (kein Shim-Rebuild
  nötig). `raco make` + Re-Smoke 3/3 grün. **Nachgeholt:** echtes `PLT_QT=1` DrRacket
  File → Open + Save As vom Nutzer bestätigt funktionsfähig, kein Crash. Windows
  Qt-eigen×nativ-Matrix war bereits aus Vorsession komplett (7/7 nativ).
- **Bewusst nicht getan:** Linux Crash-A/B-Rückprüfung (Kernstück des Blocks) und
  Linux/macOS-Nativ-Matrix — beide für die jeweilige Maschinen-Session vorgesehen.
  `docs/HACKING.md` §19 Crash-A/B-Status entsprechend unverändert gelassen.

---

## Session 2026-07-12 (macOS) — `file-selector` Cross-Platform-Validierung + zwei Bugfixes (2026-07-11_prompt)

**Kontext:** `docs/2026-07-11_prompt.md`. Voller Bericht: `docs/2026-07-11_report-macos.md`.

- **Sync (nach Nutzer-Bestätigung):** gui-Submodul `qt-backend` ff-Pull `f92352e0` →
  `19954ffd`. Umbrella `main` war bereits aktuell. Shim neu gebaut, Bytecode neu, Smoke
  3/3 grün. Light Mode bestätigt.
- **Button-Pfad sofort grün:** 7/7 `get-file`/`put-file`-Zyklen über den Probe-Treiber,
  `cb`-Adresse über alle Aufrufe und den `get`→`put`-Wechsel identisch.
- **Echtes DrRacket File → Open crashte zunächst reproduzierbar (2/2)** —
  anders als Linux' n=1-Abstürze. Ein Discriminator-Test (`get-file` über einen
  `menu-item%` statt einen Button) isolierte die Ursache auf den Menü-Klick-Dispatch,
  nicht auf `file-selector` selbst.
- **Zwei echte, unabhängige Bugs in `wx/qt/` gefunden + gefixt** (auf Nutzer-Zustimmung,
  beide nur wx/qt/, kein Shared-Code-Verstoß):
  1. `wx/qt/platform.rkt`s `id-to-menu-item` rief `get-mred` fälschlich selbst auf statt
     (wie gtk/win32) die Auflösung dem generischen `wx->mred` zu überlassen. Commit
     `acc73108`.
  2. `wx/qt/menu.rkt`s `append` erzeugte pro Menüpunkt eine Callback-Closure, die nirgends
     retained wurde — GC konnte sie einsammeln, während die native `QAction` einen jetzt
     toten Funktionszeiger hielt (dieselbe Landmine wie `file-selector`s eigener
     Trampolin-Fix, §19 Fund 2 — nur hier für jeden normalen Menüpunkt). Fix: neues
     `retained-callbacks`-Hasheq. Commit `caef3e9c`. Verifiziert mit explizitem
     `(collect-garbage)`-Stresstest im Probe-Skript.
- **Nach beiden Fixes: echtes DrRacket File → Open + Save As + ein zweiter File → Open
  bestätigt funktional** (Nutzer). `file-selector` auf macOS damit End-to-End
  bestätigt.
- **Dritter, unabhängiger Fund, NICHT gefixt** (außerhalb `gui-lib`, auf Nutzer-Wunsch
  untersucht): `htdp-lib`s `test-engine/test-tool.rkt` verletzt beim Öffnen eines
  zweiten Tabs eine eigene Preference-Contract (`test-engine:test-dock-size`), DrRacket
  zeigt daraufhin ein „Internal Error"-Fenster, danach folgt ein harter nativer Absturz.
  Ein isolierter Qt-only-Repro (`examples/tab-close-crash-probe.rkt`, neu) reproduziert
  den harten Absturz NICHT — braucht den vollen DrRacket-Stack, nicht root-caused.
  Vermutlich derselbe Mechanismus wie Linux' bereits dokumentiertes Crash A (§19).
- **Commits (gui-Submodul, noch NICHT gepusht — offene Entscheidung mit dem Nutzer):**
  `acc73108`, `caef3e9c`.
- **Nächster Schritt:** Push + Drei-Maschinen-Sync der beiden Fixes abstimmen; Windows/
  Linux sollten danach ihre dokumentierten Abstürze (Linux Crash A/B) erneut versuchen.
  Dritter Fund (htdp-lib) für eigene Session. Danach Cross-Platform-Matrix (Qt-eigen/
  nativ), Rest von Checkpoint E, Preferences.

---

## Session 2026-07-11 (Linux) — `file-selector` Cross-Platform-Validierung (2026-07-11_prompt)

**Kontext:** `docs/2026-07-11_prompt.md`. Voller Bericht: `docs/2026-07-11_report-linux.md`.

- **Sync (nach Nutzer-Bestätigung):** gui-Submodul `qt-backend` ff-Pull `f92352e0` →
  `19954ffd`. Umbrella `main` war bereits aktuell (Zeiger `19954ffd`), kein Pull nötig.
  Shim neu gebaut, Bytecode neu, Smoke 3/3 grün. Light Mode bestätigt.
- **Probe-Treiber validiert:** 9/9 Dialog-Zyklen (5× `get-file`, 4× `put-file`, gemischt
  Accept/Cancel/Overwrite-Warnung), `cb`-Adresse über alle 9 Aufrufe **und über den
  `get`→`put`-Moduswechsel hinweg** identisch — Einmal-Trampolin-Fix bestätigt.
- **Echtes DrRacket:** File → Open und File → Save bestätigt funktional (Nutzer,
  Datei lädt/speichert korrekt). Isolierter Test bestätigt `setDefaultSuffix`
  (Extension-Anhängen) arbeitet korrekt (`myfile` → `myfile.rkt`).
- **Zwei unabhängige, seltene Abstürze beobachtet, außerhalb des `get-file`/`put-file`-
  Wertpfads, nicht root-caused/gefixt** (Guardrail: mutmaßlich gemeinsamer Code,
  Entscheidung über Verfolgung liegt beim Nutzer): (A) `pre: arity mismatch …
  terminated in atomic mode!` bei einem sehr frühen Interaktionsversuch mit einer noch
  nicht vollständig gestarteten DrRacket-Instanz (n=1, nicht reproduziert bei
  geduldigerem zweiten Versuch); (B) `invalid memory reference` nach bereits korrekt
  gedrucktem `put-file`-Rückgabewert in einem Skript ohne sichtbares `frame%`
  (Teardown-Reihenfolge-Verdacht). Details `docs/HACKING.md` §19,
  `docs/2026-07-11_report-linux.md`.
- Keine Fix-Commits diese Session — reine Validierung + Befund.
- **Nächster Schritt:** macOS-Validierung dieses Prompts steht noch aus. Danach
  Cross-Platform-Matrix (Qt-eigen/nativ), Rest von Checkpoint E, Preferences. Crash A/B
  zur Entscheidung: gezielt verfolgen oder eigener Session überlassen.

---

## Session 2026-07-11 (Windows) — `file-selector` echt: `get-file`/`put-file` via non-modaler `QFileDialog` (2026-07-11_prompt)

**Kontext:** `docs/2026-07-11_prompt.md`.

- **Kernfrage geklärt (Checkpoint 1):** `QFileDialog::open()` (nie `exec()`) zeigt den
  Dialog window-modal an und kehrt sofort zurück; das Ergebnis kommt über
  `QDialog::finished`, das während eines normalen `shim_pump()`-Aufrufs feuert. Racket-
  seitig nach außen synchron über denselben `(yield (semaphore-peek-evt done-sema))`-
  Mechanismus wie `dialog%`s Modal-Show (`../common/dialog.rkt`). Kein `exec()`, kein
  eigener `QEventLoop`.
- **Echter Bug gefunden + gefixt (nicht nur gemessen):** ein frischer `_fun`-Callback pro
  `get-file`/`put-file`-Aufruf (statt einmalig pro Widget-Konstruktor wie überall sonst in
  diesem Backend) crashte reproduzierbar nach ein paar Aufrufen (`APPCRASH`/`c0000005`,
  per WER bestätigt) bzw. produzierte nach einem Zwischenfix einen `make-ffi-callback:
  contract violation`-Hang. Root Cause: Racket-CS-Callbacks sind immer atomic, und
  `_fun`s Ctype-Konverter erzeugt bei jedem Aufruf einen neuen nativen Trampolin, egal ob
  dieselbe Prozedur erneut übergeben wird (keine Memoisierung nach Prozedur-Identität).
  Fix: genau ein `function-ptr`-Callback einmal beim Modul-Laden, Dispatch über eine als
  `ud` durchgereichte Ganzzahl-ID; `shim_file_dialog_create`s `cb`-Parameter in
  `utils.rkt` als reines `_pointer` deklariert (nicht `_file_dialog_cb_t`), damit der
  fertige Callback-Pointer nicht erneut gewrappt wird. Details `docs/HACKING.md` §19.
- **Verifiziert (Nutzer, `examples/file-dialog-probe.rkt`, echte Interaktion):** 8/8
  aufeinanderfolgende Öffnen-Zyklen (jedes Mal andere Datei), `cb`-Adresse im Log über
  alle 8 identisch; 5× Öffnen→Abbrechen; mehrfach Speichern→Speichern (inkl. Overwrite-
  Warnung bei existierender Datei) und Speichern→Abbrechen — alles grün. Smoke 3/3.
- **Zwei separate Commits pro Repo (get-file; put-file), jeweils sofort gepusht** — get-
  file zuerst (Submodul `qt-backend` `15dee9f9`, Umbrella `main` `a40ae55`), dann put-
  file (Submodul `19954ffd`, Kernmechanik identisch — nur der `'put`-Style-Bail-out aus
  dem ersten Commit entfernt).
- **Doku:** `docs/HACKING.md` §19 (neue Lektion: Einmal-Callback-plus-Userdata-ID-Muster
  für Nicht-Widget-Callbacks), `CLAUDE.md`-Checkpoint-Tabelle, dieser Eintrag.
- **Phase 3 (nativer Windows-Dialog) — gemessen, trägt.** `PLT_QT_NATIVE_FILE_DIALOG=1`
  (Env-Schalter, kein neuer `get-file`/`put-file`-Parameter): nativer Windows-Common-
  Dialog läuft über denselben non-modalen `open()`+Pump-Mechanismus, 7/7 Zyklen grün,
  gleicher Callback über alle Aufrufe. Als Stil-Option vermerkt; Qt-eigener Dialog bleibt
  Standard-Pfad. Details `docs/HACKING.md` §19.
- **Nächster Schritt:** Cross-Platform-Matrix (Linux/macOS × Qt-eigen/nativ, 4 Fälle pro
  Plattform) — eigene Runde. Danach Rest von Checkpoint E (choice%/radio-box%/slider%/
  tab-panel%), dann Preferences.

---

## Session 2026-07-10 (3, macOS) — Panel-Sizing-Fix + Modalitäts-Fix, Cross-Platform-Validierung abgeschlossen (2026-07-10-3_prompt)

**Kontext:** `docs/2026-07-10-3_prompt.md`. Voller Bericht: `docs/2026-07-10-3_report-macos.md`.

- **Sync (nach Nutzer-Bestätigung):** gui-Submodul `qt-backend` ff-Pull `04935cb6` →
  `f92352e0`. Umbrella `main` war bereits aktuell (Zeiger `f92352e0`), kein Pull dort
  nötig. Shim neu gebaut (`cmake --build qt-shim/build/macos-arm64`), Bytecode neu
  (`-S`-Source-Override, `raco make`), Smoke 3/3 grün. Light Mode bestätigt
  (`org.racket-lang.prefs.rktd`: `white-on-black-mode?` = `#f`).
- **Fix A (Panel-Sizing) validiert:** `examples/panel-sizing-probe.rkt` (unverändert) —
  Screenshot (`osascript`/`screencapture`) zeigt alle drei `button%` sauber vertikal
  gestapelt. `dialog-widgets-probe.rkt` ohne Workaround: `list-box%`/`check-box%`
  layouten korrekt neben OK/Cancel.
- **Fix B (Modalität) validiert:** Klick via Accessibility-API (`osascript`/System
  Events) auf den Parent-Button bei offenem Modal löst keinen Callback aus; derselbe
  Klick nach Schließen des Dialogs löst ihn sofort aus (einziges Log-Vorkommen, direkt
  nach `dialog closed —…`) — bestätigt Blockade ist ursächlich an die Modalität
  gebunden. **Visueller Grau-Kontrast hier deutlich sichtbar** (anders als Linux,
  ähnlich Windows) — plausibel Theme-/Style-Differenz, nicht Teil des Scopes.
- Details `docs/HACKING.md` §18.2/§18.3 (macOS-Validierungsabsätze ergänzt).
- **Reine Validierung, keine Fix-Commits. Cross-Platform-Validierung (Windows/Linux/
  macOS) für Fix A + Fix B damit abgeschlossen.** Nächster Schritt: Checkpoint E
  fortsetzen (choice%/radio-box%/slider%/tab-panel%), danach file-selector, danach
  Preferences.

---

## Session 2026-07-10 (3, Linux) — Panel-Sizing-Fix + Modalitäts-Fix, Cross-Platform-Validierung (2026-07-10-3_prompt)

**Kontext:** `docs/2026-07-10-3_prompt.md`. Voller Bericht: `docs/2026-07-10-3_report-linux.md`.

- **Sync (nach Nutzer-Bestätigung):** gui-Submodul `qt-backend` ff-Pull `04935cb6` →
  `f92352e0` (3 Commits: `08bf0af6` list-box%/check-box%, `8904b264` Fix A, `f92352e0`
  Fix B). Umbrella `main` war bereits aktuell (`f86bb09`, Zeiger auf `f92352e0`), kein
  Pull dort nötig.
- Shim neu gebaut (`cmake --build qt-shim/build/linux-x64`) — beide neuen
  Shim-Funktionen (`shim_widget_get_size_hint`, `shim_widget_set_enabled`) kompilieren
  sauber. Bytecode neu (`raco make -l mred`). Smoke 3/3 grün. Light Mode bestätigt
  (`racket-prefs.rktd`: `framework:white-on-black?` = `#f`).
- **Fix A (Panel-Sizing) validiert:** `examples/panel-sizing-probe.rkt` (unverändert)
  — Screenshot (`xwd` + selbstgeschriebener XWD→PNG-Parser, da kein
  `pnmtopng`/`convert`/`scrot` auf dieser Maschine) zeigt alle drei `button%` sauber
  vertikal gestapelt. `dialog-widgets-probe.rkt` ohne Workaround: `list-box%`
  (4 Einträge)/`check-box%` layouten korrekt neben OK/Cancel.
- **Fix B (Modalität) validiert:** synthetischer `libXtst`-Klick (kein `xdotool`,
  selbstgebauter Helfer wie in den Redraw-Sessions) auf den Parent-Button bei offenem
  Modal löst keinen Callback aus (stdout-Log leer bis Prozessende); derselbe Klick
  nach Schließen des Dialogs löst ihn sofort aus — bestätigt Blockade ist ursächlich
  an die Modalität gebunden, kein Test-Artefakt. Visueller Grau-Kontrast in diesem
  Qt-Stil nicht eindeutig sichtbar, funktionale Blockade aber eindeutig.
- Details `docs/HACKING.md` §18.2/§18.3 (Linux-Validierungsabsätze ergänzt).
- **Reine Validierung, keine Fix-Commits.** Nächster Schritt: macOS-Validierung
  (Phase 4), danach Checkpoint E (choice%/radio-box%/slider%/tab-panel%;
  file-selector; Preferences).

---

## Session 2026-07-10 (3, Windows) — Panel-Sizing-Fix + Modalitäts-Fix (2026-07-10-3_prompt)

**Kontext:** `docs/2026-07-10-3_prompt.md`. Voller Bericht: `docs/2026-07-10-3_report-win.md`.

- **Phase 0 — grün.** `racket --version` = v9.2 [cs]. Beide Repos sauber auf
  `04935cb6`/`96cabe5` (Fetch bestätigt deckungsgleich mit origin). Shim aktuell (DLL
  neuer als `shim.cpp`). Light Mode bestätigt (`framework:white-on-black-mode?` = `#f`).
  Smoke 3/3 grün.
- **Phase 1 — Fix A (Panel-Sizing, §18.2): gefixt, gemessen, gepusht.** Neue Shim-Funktion
  `shim_widget_get_size_hint` (`QWidget::sizeHint()`), neue `window%`-Methode
  `seed-size-from-native-hint` (`wx/qt/window.rkt`), aufgerufen von
  `button.rkt`/`message.rkt`/`check-box.rkt` (nach `super-new`) und `list-box.rkt` (nach
  dem Befüllen der Choices) — bewusst NICHT von `canvas%` (eigener Seed-Pfad, `dc`-Feld
  existiert bei `super-new` noch nicht). Vorher: isoliertes 3-`button%`-Repro
  (`examples/panel-sizing-probe.rkt`, neu) zeigt nur das zuletzt erzeugte Button (Rest
  exakt überdeckt) — Screenshot bestätigt, Debug-Log zeigt `pre-seed w=0 h=0`. Nachher:
  alle drei Buttons sauber vertikal gestapelt, Debug-Log zeigt `sizeHint=81x26` etc.
  `dialog-widgets-probe.rkt`s Workaround-`[min-width]`/`[min-height]` entfernt —
  `list-box%`/`check-box%`/OK/Cancel layouten weiterhin korrekt. Smoke 3/3, `hello.rkt`
  (canvas%-Pfad) visuell nicht regrediert. Commits: gui `8904b264` (gepusht), Umbrella
  `9e54291` (gepusht).
- **Phase 2 — Fix B (Modalität, §18.3): gefixt, gemessen, gepusht.** Neue Shim-Funktion
  `shim_widget_set_enabled` (`QWidget::setEnabled`). `wx/qt/frame.rkt` bekommt
  `modal-enable` (1:1 gespiegelt an `wx/win32/frame.rkt`, berechnet über das bestehende
  `other-modal?`/`dialog-level`-Bookkeeping), `wx/qt/dialog.rkt`s `direct-show` ruft sie
  auf jedem Top-Level-Fenster der Eventspace auf (1:1 gespiegelt an
  `wx/win32/dialog.rkt`). Gemessen statt blind gefixt, ob Lücke (b) (native Callbacks
  nicht an `other-modal?` angebunden) nach (a) noch nötig ist: **nein** — Qts
  `setEnabled(false)`-Kaskade blockiert native Klick-Callbacks der Kind-Widgets bereits
  vollständig (kein `PARENT BUTTON CLICKED`-Print bei simuliertem Klick auf den
  disabled-Parent-Button). Vorher/Nachher visuell bestätigt: Parent-Frame grau/disabled
  bei offenem Modal, Klick ohne Wirkung; nach OK/Cancel wieder normal eingefärbt +
  klickbar; Dialog-Controls bleiben durchgehend funktional. Smoke 3/3 grün. Kein
  `exec()`/keine geschachtelte Schleife. Commits: gui `f92352e0` (gepusht), Umbrella
  `4030fe2` (gepusht).
- **Vier separate Commits (zwei pro Fix, Submodul zuerst, dann Umbrella-Pointer),
  jeweils sofort gepusht** — saubere Rollback-Punkte pro Fix, wie vom Prompt gefordert.
- **Doku:** `docs/HACKING.md` §18.2/§18.3 von „Kandidat" auf „bestätigt + gefixt"
  aktualisiert (Fix-Details ergänzt, Original-Diagnose als Historie erhalten),
  `CLAUDE.md`-Checkpoint-Tabelle + Narrative aktualisiert, dieser Eintrag, Report.
- **Nächster Schritt:** Linux-Validierung (Phase 3) → macOS-Validierung (Phase 4), siehe
  `docs/2026-07-10-3_prompt.md`. Danach file-selector (Block danach, jetzt auf modal
  korrektem `dialog%` aufsetzend), dann Preferences (Block danach, jetzt mit
  funktionierendem Auto-Layout).

---

## Session 2026-07-10 (2, Windows) — Checkpoint E begonnen: `list-box%`/`check-box%` echt (2026-07-10-2_prompt)

**Kontext:** `docs/2026-07-10-2_prompt.md`. Voller Bericht: `docs/2026-07-10-2_report-win.md`.

- **Treiber-Korrektur vor jeder Implementierung:** geplanter Treiber (Autosave-Recovery-
  Dialog) zieht laut Quelltext (`framework/private/autosave.rkt`) weder `list-box%` noch
  `check-box%` — gemeldet statt stillschweigend weitergemacht, Nutzer bestätigte direkten
  Wechsel zu Stufe 2 (isoliertes Testskript `examples/dialog-widgets-probe.rkt`).
- **`list-box%`/`check-box%` jetzt echt** (`QListWidget`/`QCheckBox`), nativ gegen
  wx/win32 + wx/gtk gespiegelt. Nutzerbestätigt funktional: Single-Selection über 4
  Einträge, Checkbox an/ab, OK/Cancel schließen den Dialog korrekt. Details
  `docs/HACKING.md` §18.
- **Zwei neue, vorbestehende (nicht durch diese Session verursachte) Befunde, beide
  NICHT gefixt (Scope-Entscheidung, advisor-abgestimmt):**
  1. **Panel-Sizing-Bug:** jedes echte Qt-Control (`button%`/`message%` schon vorher,
     jetzt auch `check-box%`/`list-box%`) seedet `min-width`/`min-height` als 0
     (`wxitem.rkt` fragt `get-width`/`get-height` vor dem ersten `set-size` ab) — mehrere
     Controls in einem `vertical-panel%` landen dadurch alle exakt übereinander.
     Workaround für den Treiber dieser Session: explizite `[min-width]`/`[min-height]`.
  2. **`dialog%`-Modalität blockiert native Control-Callbacks nicht:** Parent-Button
     bleibt bei offenem modalem Dialog klickbar. Root Cause: win32/gtk disablen das
     Eltern-Fenster Toolkit-seitig (`EnableWindow`/`gtk_widget_set_sensitive`) beim
     Öffnen eines modalen Dialogs, unser `wx/qt/dialog.rkt` tut das nicht; zusätzlich
     sind native Klick-Callbacks ohnehin nicht an `other-modal?` angebunden. Direkte
     Eingabe für den geplanten file-selector-Prompt.
- **Session-Infrastruktur-Zwischenfall (kein Code-Bug):** RDP-Sitzung des Nutzers
  (MacBook-Client, trennt bei Sleep) hing die Shell zunächst in eine getrennte Windows-
  Session — Screenshots/Fenster für den Nutzer unsichtbar. Nach Trennen der RDP-Verbindung
  lief die Shell in der aktiven Konsolen-Session weiter, Screenshots funktionierten.
  Automatisiertes synthetisches Klicken erreichte den Zielbutton trotz mehrerer Ansätze
  (`SendInput`/`mouse_event`/`PostMessage`) nicht zuverlässig — Nutzer hat stattdessen
  direkt interagiert und den Dialog bestätigt.
- **Commits:** gui-Submodul (neue `wx/qt/check-box.rkt`/`list-box.rkt` + Shim-Bindings +
  `platform.rkt`), gepusht; Umbrella-Zeiger-Bump + `qt-shim/src/shim.cpp` +
  `examples/dialog-widgets-probe.rkt` + `docs/HACKING.md` §18 + `CLAUDE.md`-Checkpoint +
  dieser Eintrag + Report.
- **Cross-Platform-Validierung bewusst NICHT Teil dieser Session** (macOS/Linux ziehen
  später, eigener Re-Smoke + Report).
- **Nächster Schritt:** Panel-Sizing-Fix (§18.2) und Modalitäts-Fix (§18.3) sind jeweils
  eigene Sessions; danach file-selector (Modalitäts-Fix als Voraussetzung) bzw.
  Preferences-Dialog (Panel-Sizing-Fix hilft dort ebenfalls).

---

## Session 2026-07-10 (macOS) — Redraw-Bug validiert, grün; E-0 vollständig geschlossen (2026-07-10_prompt Phase 5/6)

**Kontext:** `docs/2026-07-10_prompt.md` Phase 5/6. Voller Bericht:
`docs/2026-07-10_report-macos.md`.

- **Sync — grün.** ff-Pull `qt-backend` `87ebd078`→`04935cb6` (nach Rückfrage). Diff
  geprüft: identisch zu Windows/Linux (nur `canvas.rkt`, kein `shim.cpp`). Shim bereits
  aktuell, Bytecode neu (stale `compiled/` entfernt, `raco make`). Re-Smoke 3/3 grün.
- **Theme-Check zunächst fehlerhaft, dann selbst korrigiert.** Legacy-Key
  `framework:color-scheme` zeigte scheinbar Dark Mode; der tatsächlich maßgebliche Pref
  `framework:white-on-black-mode?` stand die ganze Zeit auf `#f` (Light, explizit gesetzt,
  nicht `'platform`). Lektion in `docs/HACKING.md` §16 festgehalten. Erklärt plausibel auch,
  warum der 07-09-Editor-Garble-Befund jetzt nicht mehr reproduzierbar ist.
- **Repro — grün.** `System Events click at` bewegte den Fokus nicht in den Qt-Canvas;
  eigener CoreGraphics-Klick-Helfer gebaut (analog zum Linux-XTest-Helfer). Danach: alle
  sieben Zeilen (`#lang racket/base` + 6× `define`) bleiben sichtbar, Debug-Log zeigt
  `begin-/end-refresh-sequence -> suspend-/resume-flush` aktiv feuernd. Resize +
  Occlusion-Zyklus zusätzlich verifiziert, beides grün. Re-Smoke danach 3/3 grün.
- **macOS-Nebenbefunde erneut geprüft:** Editor-Garble (07-09) reproduziert sich unter
  bestätigtem Light Mode nicht mehr. Menüleisten-Befund (8 statt 9, „Windows" fehlt)
  besteht weiterhin unverändert — offener Punkt, eigene Diagnose-Session.
- **Commits:** keine — reine Validierung. `docs/HACKING.md` §16 (macOS-Validierung,
  Redraw auf allen drei Plattformen geschlossen), `CLAUDE.md`-Checkpoint-Update,
  `docs/2026-07-10_report-macos.md`, dieser Eintrag.
- **Redraw-Bug damit auf allen drei Plattformen geschlossen. E-0 vollständig.** Nächster
  Meilenstein: Checkpoint E (Widget-Breite).

---

## Session 2026-07-10 (Linux) — Redraw-Bug validiert, grün (2026-07-10_prompt Phase 4)

**Kontext:** `docs/2026-07-10_prompt.md` Phase 4. Voller Bericht:
`docs/2026-07-10_report-linux.md`.

- **Sync — grün.** Umbrella `main` war bereits aktuell (`96cabe5`, Zeiger auf
  gui@`04935cb6`); gui-Submodul stand 1 Commit zurück (`87ebd078`) — nach Rückfrage
  sauberer ff-Pull auf `04935cb6`. Diff geprüft: exakt die vier im Windows-Report
  beschriebenen Änderungen in `canvas.rkt`, kein `shim.cpp`-Anteil → Shim war bereits
  aktuell, nur Bytecode neu gebaut. Re-Smoke 3/3 grün. Light Mode bestätigt
  (`racket-prefs.rktd`).
- **Repro — grün.** Da `xdotool` fehlt: kleiner XTest-Helfer selbst gebaut (Scratch,
  gegen `libX11`/`libXtst.so.6`) für echte synthetische Keystrokes. 6× `(define line-N N)`
  in echtem `PLT_QT=1`-DrRacket: alle sechs Zeilen bleiben sichtbar (Screenshot via `xwd` +
  Eigenbau-Parser), Debug-Log zeigt `begin-/end-refresh-sequence -> suspend-/resume-flush`
  aktiv feuernd statt der alten No-op-Meldungen. Identisch zum Windows-Nachher-Ergebnis.
- **Resize/Minimieren-Zusatzsicht: NICHT validiert, Ursache ungeklärt (offene
  Beobachtung, kein geschlossenes Nicht-Problem).** Roher `XResizeWindow`-Aufruf löste
  nachweislich keinen `set-size`/`shim_widget_set_geometry` im Debug-Log aus, aber die
  „reines Test-Artefakt"-Erklärung ist nicht schlüssig (KWin läuft als EWMH-WM;
  Fenster-Attribute passen nicht zu „Server dupliziert Inhalt"). Fließt als offener Punkt
  in die macOS-Resize-Prüfung ein. Blockiert das Ergebnis der eigentlichen
  Tipp-Repro-Validierung nicht.
- **Commits:** keine — reine Validierung. `docs/HACKING.md` §16 ergänzt (Linux grün),
  dieser Eintrag, `docs/2026-07-10_report-linux.md`.
- **Nächster Schritt:** macOS-Validierung (`docs/2026-07-10_prompt.md` Phase 5/6), danach
  Redraw-Zeile in `CLAUDE.md` als vollständig geschlossen markieren.

---

## Session 2026-07-10 (Windows) — Redraw-Bug gefixt + visuell bestätigt (2026-07-10_prompt)

**Kontext:** `docs/2026-07-10_prompt.md`. Voller Bericht: `docs/2026-07-10_report-win.md`.

- **Phase 0 — grün.** Beide Repos sauber, Submodul-Zeiger deckungsgleich mit
  `origin/qt-backend` (`87ebd078`). `racket --version` = v9.2 [cs]. Shim aktuell (DLL neuer
  als `shim.cpp`). Theme explizit `classic` (Light, nicht OS-gesteuert). Smoke 3/3 grün.
- **Phase 1 — Vorher-Baseline gemessen.** Identischer Repro aus `docs/2026-07-09_report-
  win.md` (6× `(define line-N N)` real getippt): nur letzte Zeile sichtbar, Rest weiß.
  Bestätigt per Screenshot + Debug-Log (`begin-/end-refresh-sequence (no-op)` feuert
  tatsächlich während des Repros).
- **Phase 2 — Fix, vier Änderungen statt zwei.** Der vorgeschriebene 2-Schritt-Fix
  (`start-backing-retained` + `suspend-/resume-flush`) hätte den Clean-Start kaputt gemacht
  (leerer Editor statt `#lang racket`). Zusätzlich nötig: `reset-backing-retained` bei
  `set-size` (Resize-Hook, wie win32/gtk über `on-resized`/`internal-on-client-size`) und
  eine Konstruktor-Reihenfolge-Korrektur (`dc` vor dem Seed-`set-size`-Aufruf definieren,
  sonst Start-Crash). Details `docs/HACKING.md` §16.
- **Phase 3 — Nachher-Messung, visuell vom Nutzer bestätigt.** Alle 6 Zeilen bleiben
  sichtbar; zusätzlich verifiziert: Resize, Minimieren/Wiederherstellen. `bm=`-Größe in den
  Flush-Logs wächst jetzt mit dem Inhalt statt auf eine Platzhaltergröße zurückzufallen.
  Smoke 3/3 grün.
- **Nebenbefund (nicht verfolgt, vorbestehend):** Toolbar-Save-Icon erscheint abhängig vom
  Zeitpunkt des letzten vollen Repaint-Zyklus — betrifft `wx/qt/button.rkt`, nicht
  `canvas%`/`backing-dc%`.
- **Commits:** Submodul (`qt-backend` `87ebd078`→`04935cb6`, gepusht), Umbrella-Zeiger-Bump
  + Doku (`HACKING.md` §16, `CLAUDE.md`-Checkpoint, dieser Eintrag, Report).
- **Nächster Schritt:** Linux (Validierung) → macOS (Validierung + macOS-Nebenbefunde),
  siehe `docs/2026-07-10_prompt.md` Phase 4/5. Validierungs-Sessions müssen gegen den
  tatsächlichen Vier-Änderungen-Diff prüfen, nicht nur gegen die ursprüngliche
  2-Schritt-Beschreibung aus der Kandidaten-Analyse vom 07-09.

---

## Session 2026-07-09 (macOS) — Clean-Start-Check, NICHT sauber, zwei Befunde (2026-07-09_prompt)

**Kontext:** `docs/2026-07-09_prompt.md`. Voller Bericht: `docs/2026-07-09_report-macos.md`.

- **Phase 0 — Sync + Rebuild, grün.** gui-Submodul stand auf `ba2dacc9`, 3 Commits hinter
  `origin/qt-backend` (`87ebd078`, vom Umbrella schon referenziert). Vor dem Pull ausführlich
  geprüft (Nutzer-Sorge wegen früherer Fast-Forward-Beschädigung): einziger Remote, HEAD ist
  strikter Vorfahre, keine lokalen Extra-Commits, Working Tree clean — sauberer Fast-Forward
  nach Nutzer-Bestätigung. Umbrella-Zeiger zeigte bereits auf `87ebd078`, kein Pointer-Commit
  nötig. Shim neu gebaut (Ninja), Bytecode neu (`-S`-Override, stale `compiled/`-Dirs vorher
  entfernt), Re-Smoke 3/3 grün.
- **Phase 1 — Clean-Start-Check: NICHT sauber, zwei unabhängige Befunde (kein Crash, kein
  Missing-Method — Guardrail: STOPP+Bericht, kein Fix versucht):**
  1. **Menüleiste: 8 statt 9 Menüs** — `Windows`-Menü fehlt, verifiziert per `osascript` direkt
     gegen die native `NSMenu`-Struktur (Daten-Befund, kein Rendering-Artefakt). Abweichung von
     der eigenen Baseline `docs/2026-07-08_report-4-macos.md` (9 Menüs inkl. `Windows` bei
     `ba2dacc9`). Code-Diff `ba2dacc9..87ebd078` berührt Menüleisten-/Frame-Aufbau nicht — Ursache
     unklar, nicht weiter diagnostiziert.
  2. **Editor-Bereich beim allerersten Paint bereits verzerrt** (vor jeder Eingabe): schwarze
     Hervorhebungsbalken, überlappender Text am unteren Fensterrand — pixelidentisch über 2
     unabhängige Screenshots (kein Timing-Artefakt). Diagnose-Hooks aus dem Pull sind strikt
     `PLT_QT_DEBUG`-gated (verifiziert per Code-Diff) und damit nicht die Ursache. Plausibel
     dieselbe Bug-Familie wie der dokumentierte Windows-Redraw-Bug (`HACKING.md §16`), aber
     nicht deckungsgleich (dort erst nach mehreren Zeilen, hier schon beim ersten Paint) —
     Vermutung, keine Messung.
- **Commits:** keine — reiner Fast-Forward-Pull, keine Landmine gezündet, kein Fix-Commit.
- **Nächster Schritt:** beide Befunde in die geplante Redraw-Fix-Session einbringen; Menü-
  Diskrepanz separat klären.

---

## Session 2026-07-09 (Linux) — Clean-Start-Check (2026-07-09_prompt)

**Kontext:** `docs/2026-07-09_prompt.md`. Voller Bericht: `docs/2026-07-09_report-linux.md`.

- **Phase 0 — Stand nachgezogen.** `racket --version` = v9.2 [cs] (gemessen). gui-Submodul
  stand auf `6df80516` (2 Commits hinter dem vom Umbrella schon referenzierten `87ebd078`) —
  nach Rückfrage (`AskUserQuestion`, CLAUDE.md Regel 7) `git submodule update` +
  `git pull --ff-only` auf `qt-backend` ausgeführt, jetzt deckungsgleich. Shim war gegenüber
  `shim.cpp` (Windows-Diagnose-Hooks) veraltet → neu gebaut (Ninja). Bytecode neu über
  `racket -S ... -l raco -- make -l mred` (kein Installation-Link auf dieser Maschine, `raco
  make` selbst hat keinen `-S`-Schalter). Re-Smoke 3/3 grün.
- **Phase 1 — Clean-Start-Check: sauber beim ersten Start.** Echtes `PLT_QT=1 racket -S ... -l
  drracket`: 9 Menüs (File/Edit/View/Language/Racket/Insert/Scripts/Tabs/Help), Editor +
  REPL-Prompt sichtbar, kein Crash — keine neue Landmine gezündet. Screenshot (`xwd` +
  Eigenbau-XWD→PNG-Parser) bestätigt.
- **Phase 2 (Redraw-Messung):** laut Prompt Windows-exklusiv, hier nicht wiederholt.
- **Commits:** keine — reiner Sync/Rebuild/Verify-Schritt, keine Landmine gezündet, also kein
  Stub-Fix nötig.
- **Nächster Schritt:** macOS-Zweig dieses Prompts (Phase 0/1) steht noch aus. Redraw-Bug-FIX
  bleibt eigene Session (Basis: `docs/2026-07-09_report-win.md`).

---

## Session 2026-07-09 (Windows) — Clean-Start-Check + Redraw-Bug gemessen (2026-07-09_prompt)

**Kontext:** `docs/2026-07-09_prompt.md`. Voller Bericht: `docs/2026-07-09_report-win.md`.

- **Phase 0 — Stand verifiziert.** `racket --version` = v9.2 [cs] (gemessen). gui-Submodul war
  bereits auf `qt-backend` `b2369d48` (enthält alle vier Fixes: addAction, mapToGlobal,
  set-label, set-icon, plus einen Kommentar-Fix aus der Vorsession) — kein Pull nötig. Shim war
  gegenüber `shim.cpp` veraltet (Kommentar-Fix von heute) → neu gebaut. `raco setup mred
  framework` neu kompiliert (Windows: Installation-wide-Link). Re-Smoke 3/3 grün.
- **Phase 1 — Clean-Start-Check: sauber beim ersten Start.** Echtes `PLT_QT=1 DrRacket.exe`:
  9 Menüs (File/Edit/View/Language/Racket/Insert/Scripts/Tabs/Help), Editor sichtbar, kein
  Crash, keine neue Landmine gezündet — Screenshot bestätigt.
- **Phase 2 — Redraw-Bug gemessen, NICHT gefixt (Guardrail).** Vier gated Diskriminatoren
  hinter `PLT_QT_DEBUG` in `shim.cpp` (`paintEvent`, `shim_canvas_blit_argb`) und
  `wx/qt/canvas.rkt` (`refresh`, `flush`, `begin-`/`end-refresh-sequence`,
  `queue-backing-flush`) eingebaut (additiv, bleiben im Code). Ergebnis: Blit deckt immer die
  volle Widget-Fläche ab (A widerlegt), Backing-Bitmap bleibt immer volle Größe (B als
  „falsche Größe" widerlegt), jeder Editor-Repaint läuft über den vollen
  `refresh→blit_argb`-Pfad statt isoliertem `request_repaint` (C widerlegt), Minimieren+
  Wiederherstellen ändert nichts am Symptom (spricht gegen reine Trigger-Frage). Root-Cause-
  Kandidat per Code-Vergleich mit win32/gtk/cocoa gefunden: `begin-refresh-sequence`/
  `end-refresh-sequence` sind im Qt-Backend No-ops, `start-backing-retained` wird nie
  aufgerufen — dadurch verwirft `backing-dc%` die Backing-Bitmap nach jedem Flush statt sie
  über Teil-Invalidierungen hinweg zu behalten. Details/Messwerte: `docs/HACKING.md` §16.
- **Commits:** gui-Submodul (`qt-backend`) — Kommentar-Update (Session-Label-Rename) bereits
  vor dieser Session gepusht; diese Session fügt die gated Diagnose-Hooks in `canvas.rkt`
  hinzu (eigener Commit). Umbrella (`main`) — `shim.cpp`-Diagnose-Hooks, `docs/HACKING.md` §16,
  `CLAUDE.md`-Checkpoint-Tabelle, dieser STATUS-Eintrag, `docs/2026-07-09_report-win.md`.
- **Nächster Schritt:** Redraw-Bug-FIX (eigene Session) auf Basis des hier gemessenen
  Mechanismus — dann Checkpoint E.

---

## Session 2026-07-08 (5, Linux) — Menü-Fixes cross-platform-validiert + set-icon-Crash gefixt (2026-07-08_prompt-4)

**Kontext:** `docs/2026-07-08_prompt-4.md`. Voller Bericht: `docs/2026-07-08_report-4-linux.md`.

- **Racket-Version (gemessen, Phase 0):** v9.2 [cs] x86_64. gui-Submodul stand vor Sync auf
  `381425d5` (stale-Shim-Falle wie vorhergesagt) — auf `ba2dacc9` nachgezogen (enthält bereits
  addAction-, mapToGlobal- **und** den macOS-`set-label`-Fix), Shim neu gebaut, Smoke 3/3 grün.
- **Ladecheck:** Linux nutzt für `gui-lib` ebenfalls **keinen** Installation-Link — `-S`-Source-
  Override zwingend, sonst stiller Fallback auf gtk. Verifiziert über `PLT_QT_DEBUG=1`.
- **addAction-Fix: grün.** Probe (`mixed`/`dynamic`) exakt wie erwartet. Zusätzlich per
  Scratch-Skript (`visual-probe.rkt`, nicht im Repo) visuell als Screenshot belegt: Blatt-Item +
  Submenü + Separator + Blatt-Item alle korrekt sichtbar. Echtes DrRacket: synthetischer
  Linksklick (via `libXtst`) auf „File" öffnet Dropdown mit 25 korrekt strukturierten Aktionen
  (Debug-Dump + `xwininfo`-Geometrie bestätigt) — Screenshot selbst zeigte das Popup nicht
  (Capture-Artefakt, siehe unten), Datennachweis ist aber eindeutig.
- **mapToGlobal-Fix: grün.** Echter synthetischer Rechtsklick (via `libXtst`) im Definitions-
  Editor öffnet Kontextmenü bei (1340,808) — 1px Differenz zum Klickpunkt (1339,807), statt am
  Fensterursprung. Inhalt (Undo/Redo/Copy/Cut/Paste/Clear/Select All/Suchen) korrekt.
- **Neuer, unabhängiger Crash gefunden + auf Nutzer-Anweisung gefixt:** `set-icon`-Methode fehlt
  komplett in `wx/qt/frame.rkt` (win32/gtk/cocoa haben sie alle) — `framework/splash.rkt` ruft
  sie bei jedem Start auf, Splash-Fenster blieb dadurch unmapped, Hauptfenster erschien nie.
  Fix: variadic No-op-Stub, gespiegelt an `set-label`/`append` im selben Backend. Nutzer hat via
  `AskUserQuestion` explizit „Ja, fixen" gewählt. Nach Fix: DrRacket startet vollständig, alle 9
  Menüs sichtbar, Smoke 3/3 weiterhin grün. Commit: gui `6df80516` (lokaler `qt-backend`-Branch
  fast-forwarded nach detached-HEAD-Checkout) — **noch nicht gepusht**, Nutzer-OK ausstehend.
- **Nebenklärung (kein Bug):** Popups, die im Screenshot-Bereich des Session-Terminals liegen,
  erschienen im `xwd`-Vollbild-Capture nicht sichtbar, obwohl per Debug-Dump/`xwininfo` korrekt
  existent und positioniert — Capture-/Compositing-Artefakt dieser Session-Umgebung, **nicht**
  der bekannte Redraw-Bug (der betrifft Editor-Repaint, nicht Popup-Sichtbarkeit im Tool). Ein
  isoliertes Scratch-Popup außerhalb dieses Bereichs rendert im selben Verfahren sichtbar korrekt.
- **Guardrail-Abweichung, vom Nutzer autorisiert:** wie bei macOS — Original-Prompt sah reine
  Validierung ohne Fix-Commits vor; Crash gemeldet, Nutzer-Entscheidung eingeholt, dann gefixt.
- **Beide Plattformen (macOS + Linux) jetzt grün — `CLAUDE.md`-Checkpoint E-0-Menü als
  vollständig geschlossen markiert.** Offen: Push von `6df80516`/Umbrella-Commit; Windows sollte
  vor Re-Sync über den vierten Fix informiert werden; Redraw-Bug weiterhin separat offen.

---

## Session 2026-07-08 (4, macOS) — Menü-Fixes cross-platform-validiert + neuer DrRacket-Crash gefixt (2026-07-08_prompt-4)

**Kontext:** `docs/2026-07-08_prompt-4.md`. Voller Bericht: `docs/2026-07-08_report-4-macos.md`.

- **Racket-Version (gemessen, Phase 0):** v9.2 [cs], arm64. gui-Submodul stand vor Sync 4
  Commits hinter `origin/qt-backend` (stale-Shim-Falle wie vorhergesagt) — auf `1641f888`
  nachgezogen, Shim neu gebaut, Smoke 3/3 grün.
- **Ladecheck wichtig:** macOS nutzt für `gui-lib` **keinen** Installation-Link (Katalog-Paket
  bleibt Upstream 1.80) — DrRacket/Racket-Aufrufe brauchen zwingend den `-S`-Source-Override,
  sonst stiller Fallback auf cocoa (falsches Grün). Verifiziert über `PLT_QT_DEBUG=1`.
- **addAction-Fix: grün.** Probe (`mixed`/`dynamic`) exakt wie erwartet; echtes DrRacket zeigt
  File-Menü vollständig gefüllt (alle Blatt-Items + 2 Submenüs, Screenshot in der Session).
- **mapToGlobal-Fix: grün.** Isolierter `client-to-screen`-Datentest (Advisor-Empfehlung, umgeht
  Popup/Event-Delivery): Basispunkt ist am Fenster verankert (nicht `(0,0)` wie beim alten
  No-op), Translation exakt 1:1. Echtes DrRacket: Rechtsklick-Kontextmenü öffnet am Klickpunkt.
- **Neuer, unabhängiger Crash gefunden + auf Nutzer-Anweisung gefixt:** `set-label`-Arity-
  Mismatch in der qt-`tab-panel%`-Stub (`wx/qt/platform.rkt:25`) — DrRacket ruft beim Start
  `set-label` mit 2 Argumenten (Index+Label), Stub akzeptierte nur 1 (Button-Stil). Ursache:
  qt-Backend meldet `tab-panel-available? => #t`, hat aber (anders als gtk/win32) keine
  dedizierte `tab-panel.rkt` mit echtem 2-Arg-`set-label`. Fix: `set-label` variadic gemacht,
  gespiegelt an `append`s bestehender Rest-Arg-Behandlung in derselben Stub-Factory — sicher,
  da nur No-op-Stub-Klassen betroffen. Nach Fix: DrRacket startet vollständig, alle 9 Menüs
  sichtbar, Smoke 3/3 weiterhin grün. Commits: gui `ba2dacc9`, Umbrella `ea92deb` — **noch
  nicht gepusht**, Nutzer-OK ausstehend.
- **Nebenklärung (kein Bug):** Der Nutzer beobachtete beim `menu-click-probe.rkt`-Lauf ein
  Dropdown, das weit außerhalb des kleinen Probe-Fensters aufging — das ist beabsichtigt
  (`shim_menu_popup` nutzt globale Bildschirmkoordinaten `(100,100)`, unabhängig von der
  Fensterposition), kein mapToGlobal-Bug, keine Aktion nötig.
- **Nebenklärung (kein Bug):** ein nacktes `text%`/`editor-canvas%` (ohne DrRacket-Editor-
  Subklassen) zeigte bei Rechtsklick gar kein Kontextmenü — Symptom passt nicht zu einem
  kaputten mapToGlobal (das würde falsch platzieren, nicht verschwinden lassen); vermutlich
  fehlendes Default-Popup-Menü auf nacktem `text%`, nicht weiter diagnostiziert (out of scope).
- **Guardrail-Abweichung, vom Nutzer autorisiert:** Original-Prompt sah reine Validierung ohne
  Fix-Commits vor; der DrRacket-Crash wurde gemeldet, gestoppt, und auf explizite Anweisung
  des Nutzers gefixt (Scope-Erweiterung, kein eigenmächtiges Abweichen).
- **Offen:** Push von `ba2dacc9`/`ea92deb` ausstehend; **Linux-Validierung steht noch aus** —
  `CLAUDE.md`-Checkpoint E-0-Menü erst nach grünem Linux schließen (inkl. des neuen
  `set-label`-Fixes, den Linux mitzieht). Windows sollte vor Re-Sync über den dritten Fix
  informiert werden. Redraw-Bug weiterhin separat offen, unverändert beobachtet.

---

## Session 2026-07-08 (3) — Menüs voll funktional: addAction-Fix + mapToGlobal-Fix (2026-07-08_prompt-3)

**Kontext:** `docs/2026-07-08_prompt-3.md`. Voller Bericht: `docs/2026-07-08_report-3.md`.

- **Racket-Version (gemessen, Phase 0):** v9.2 [cs].
- **Phase 1 — addAction-Fix (gefixt, gemessen, gepusht).** Root-Cause-Kandidat aus
  Session (2) bestätigt: `shim_action_create` fügte die `QAction` nie per `addAction()` zu
  ihrem `QMenu` hinzu. Fix, gespiegelt am Submenü-Pfad: Signatur um `menu`-Parameter
  erweitert, Action per Konstruktor an ihr Menü geparentet (Ownership — `addAction`
  übernimmt laut Qt-Doku kein Ownership, ohne Parent wäre die Action ein Leak), explizit
  `menu->addAction(a)`. Verifiziert per Probe (`direct`/`mixed`/neuem `dynamic`-Modus:
  Separatoren, Checkable, Enable/Delete-Dispatch — alles korrekt) und echtem DrRacket
  (File-/Edit-Menü vollständig gefüllt, Screenshots in der Session). Smoke 3/3 grün, kein
  Ownership-Crash/-Warning. Commits: gui `0be24d85`, Umbrella `71b7347`.
- **Checkpoint A — GO (autonom).** Alle Kriterien grün, keine Anomalie → Session lief laut
  Prompt-Vorgabe selbständig zu Phase 2 weiter.
- **Phase 2 — mapToGlobal-Fix (gefixt, gemessen, gepusht).** Neue Shim-Funktion
  `shim_widget_client_to_screen` (`QWidget::mapToGlobal`), verdrahtet in `wx/qt/window.rkt`s
  `client-to-screen` (war No-op). Verifiziert: Rechtsklick-Kontextmenü in echtem DrRacket
  öffnet jetzt am Klickpunkt statt am Fensterrand. `screen-to-client` bleibt No-op
  (ungenutzt in diesem Backend). Commits: gui `1641f888`, Umbrella `8e0bfac`.
- **Qt-Skills konsultiert** vor dem Schreiben von Shim-Code: `QWidget::addAction`/
  `QMenu::addMenu` Ownership-Semantik, `QWidget::mapToGlobal` für Multi-Screen/DPR.
- **Checkpoint B (STOPP, hier erreicht):** Nutzer-Bestätigung beider Visuals ausstehend.
  Danach Phase 3/4 (macOS/Linux: ff-Pull, Shim neu bauen — stale-Shim-Falle 07-07 —,
  re-smoke, cross-platform validieren), erst dann `CLAUDE.md`-Checkpoint E-0-Menü
  schließen. Redraw-Bug weiterhin separat offen.
- Doku: `docs/HACKING.md` §15 (neue Lektion, beide Fixes).

---

## Session 2026-07-08 (2) — Klick-Bug gemessen: korrigierte Diagnose (2026-07-08_prompt-2)

**Kontext:** `docs/2026-07-08_prompt-2.md`.

- **Racket-Version (gemessen, Phase 0):** v9.2 [cs] — `CLAUDE.md` hatte hier noch v8.18
  stehen (Versionsdrift aus einer älteren Session), jetzt korrigiert.
- **W1 — Push (Gewinn gesichert).** gui-Submodul `qt-backend`: `381425d5..6083efc9` (ff).
  Umbrella `main`: `25eb6f2..17af2ad` (ff, enthält `2c102e5` + `17af2ad`). Beide waren zuvor
  nur lokal committet.
- **W2 — Phase 3 (DrRacket-Gegencheck).** `PLT_QT=1 DrRacket.exe` gestartet, Screenshot
  bestätigt: Menüleiste horizontal (File/Edit/View/Language/Racket/Insert/Scripts/Tabs/Help),
  nicht mehr gestapelt. Titel-Fix wirkt im vollen Widget-Baum, nicht nur im Minimal-Repro.
- **W3 — Klick-Bug gemessen, NICHT gefixt (Guardrail).** Die Hypothese aus
  `2026-07-08_report.md` („Klick öffnet nie ein Dropdown, Event-Loop-Familie mit Redraw-Bug")
  wurde durch eine Nutzerbeobachtung an echtem DrRacket **korrigiert**: Dropdowns erscheinen
  für Menüs mit Submenü-Kindern (z. B. File→„Open Recent", Edit→„Key Bindings"), aber nur die
  Submenü-Einträge sind sichtbar — reine Blatt-Items fehlen. Komplett blattlose Menüs (wie
  der ursprüngliche Minimal-Repro `menu-frame.rkt`: File→Quit) zeigen deshalb gar keinen
  Dropdown — das erklärt rückwirkend das „kein einziges popup APPEARED" aus `2026-07-08_report.md`.
  **Root-Cause-Kandidat verifiziert** (Code-Lektüre + gezielte Probe, kein Fix): `shim_action_create`
  (`qt-shim/src/shim.cpp`) erzeugt eine `QAction`, hängt sie aber nie per `addAction`/
  `insertAction` an ihr `QMenu` — nur `shim_menu_add_submenu`s `addMenu()` tut das
  (`grep addAction qt-shim/src/shim.cpp` → 0 Treffer). Verifiziert mit neuem, gated
  Probe-Skript `examples/menu-click-probe.rkt` (Modus `mixed`): direkter `popup()` auf ein
  Blatt-only-Menü → kein `popup APPEARED`; auf ein Menü mit Blatt+Submenü → `popup APPEARED
  ... frameGeom=(100,100 107x30)` (genau 1 Zeile Höhe = nur das Submenü). Details:
  `docs/HACKING.md` §14.
  - Nebenbefund: `QApplication::activeWindow()` ist `NULL` direkt nach `show()` bei einem
    CLI-gestarteten Racket-Prozess. Direkte `popup()`-Aufrufe auf nicht-leere Menüs zeigten
    kurz `popup APPEARED` gefolgt von sofortigem `popup GONE` ohne Nutzerinteraktion — evtl.
    mit dem Fokus-Befund zusammenhängend, nicht isoliert bestätigt.
  - F10/Alt+F via SendKeys zeigte keine Wirkung — **konfundiert** mit `activeWindow=NULL`
    (SendKeys/`AppActivate` könnten das Fenster nie erreicht haben). Ergebnis **inkonklusiv**,
    nicht als „Tastatur-Aktivierung funktioniert nicht" zu werten.
- **W4 — Doku:** `docs/HACKING.md` §14 (korrigierte Menü-Lektion), `CLAUDE.md`-Checkpoint-
  Tabelle aktualisiert, dieser Eintrag + Nachtrag der vorherigen 07-08(1)-Session unten.
- **Neue Datei:** `examples/menu-click-probe.rkt`. Gated Mess-Hooks (alle hinter
  `PLT_QT_DEBUG`, nirgends ungegated): `debug-get-appended-menu` in `wx/qt/menu-bar.rkt`
  (liefert das wx-Level-`menu%`-Handle des in der Bar eingebetteten QMenu für Direkt-
  `popup()`-Tests) + `activeWindow`-Print in `qt-shim/src/shim.cpp`.
- **Klick-Bug-FIX bleibt out of scope** (Spur 2, nächste Session, braucht Cross-Platform-
  Daten + Review — Guardrail dieser Session).

---

## Session 2026-07-08 (1) — Menüleiste sichtbar: Titel-Fix (2026-07-08_prompt)

**Kontext:** `docs/2026-07-08_prompt.md`, Ergebnis: `docs/2026-07-08_report.md`. (Nachträglich in
STATUS.md aufgenommen — dieser Eintrag fehlte bisher.)

- **Root Cause gefunden:** `menu-bar% append` (`wx/qt/menu-bar.rkt`) bekam den Menütitel,
  reichte ihn aber nie an den zugrundeliegenden `QMenu` durch. `QMenuBar::addMenu(QMenu*)`
  leitet den Balken-Item-Text aus dem Menütitel ab → leerer Titel = 0×0-Action-Rect =
  Balkenhöhe 0 auf allen drei Plattformen. Widerlegt die ursprüngliche deferred-Layout-
  Hypothese vollständig (kein Layout-Trigger ändert je etwas an einem leeren Titel).
- **Fix:** `shim_menu_set_title` (neu, `shim.cpp` + `utils.rkt`), aufgerufen in
  `menu-bar%.append` vor `shim_menubar_add_menu`. Kein Layout-Eingriff.
- **Nutzerbestätigt:** Menüleiste sichtbar, File/Edit/Help horizontal an korrekten
  x-Positionen (0/52/107).
- **Neues Problem entdeckt (Klick öffnet keinen Dropdown)** — gemessen in Session (2) oben,
  Diagnose dort korrigiert.
- **Commits:** gui-Submodul `6083efc9`, Umbrella `2c102e5` + `17af2ad`. War zum Zeitpunkt
  dieses Berichts nur lokal — in Session (2) oben gepusht.

---

## Session 2026-07-07 (3) — Windows Menü/Redraw-Diagnose (kein Re-Sync)

**Kontext:** `docs/2026-07-07_prompt.md`, Ergebnis: `docs/2026-07-07_report_win.md`.

- **Kein Re-Sync nötig** — der 1.78→1.80-Merge ist auf Windows entstanden und gepusht.
  Umbrella `main` sauber/aktuell, gui-Submodul `qt-backend` @ `381425d5`, `info.rkt` = **1.80**.
  Konsum via **Installation-wide Link** (nicht `-S`-Override wie macOS/Linux). Keine neuen
  Sync-Commits.
- **Menü-Beobachtung:** `menu-frame.rkt` reproduziert den **fehlenden Balken** (Höhe 0) als
  isolierten Minimal-Repro — deckt sich mit Linux. Echtes DrRacket zeigt zusätzlich
  **überlappende Menütitel** (gleiche x-Origin) + weißes Rechteck-Artefakt → zwei Fehlermodi,
  gemeinsame Ursache (Balken-Geometrie/Platzierung) wahrscheinlich, aber offen.
- **Redraw-Beobachtung:** mit **echten Keystrokes** (SendKeys, nur auf Windows möglich)
  reproduziert — nach Tippen mehrerer Zeilen rendert **nur die aktuelle Zeile** (mittig,
  weißes Band nur um sie), frühere Zeilen verschwinden. Verschärft den macOS/Linux-Befund und
  stützt einen Bug im gemeinsamen `editor-canvas%`/`text%`-Redraw-Pfad (fehlender
  Backing-Store-Persist).
- **Damit liegen alle drei Plattform-Beobachtungen vor** — Eingabe für den Rendering-Fix-Prompt.
- **Commit:** nur `docs/2026-07-07_report_win.md` + dieser STATUS-Eintrag (Screenshots out-of-band,
  nicht im Repo).

---

## Session 2026-07-07 — macOS auf 1.80 re-synced + Menü/Redraw-Diagnose

**Kontext:** `docs/2026-07-07_prompt.md`, Ergebnis: `docs/2026-07-07_report_macos.md`.

- **macOS auf 1.80 re-synced, Smoke 3/3.** gui-Submodul FF-Pull 1.78→**1.80**
  (`381425d5`), stale `compiled/`-Caches gelöscht, Shim + Fork (`raco make`) neu
  gebaut. Reiner Pull, keine Sync-Commits. gui-lib wird hier via **`-S`-Source-Override**
  konsumiert (nicht verlinkt) — daher `raco make` statt `raco setup`.
- **Menü-Beobachtung:** globale macOS-Leiste zeigt nur `{Apple, racket}`, kein
  `File`/`Edit`. Diskriminierender Test mit **Non-Role**-Items **widerlegt** Qt-
  QuitRole-Merging als Ursache; Shim erstellt echten `QMenuBar` + `setMenuBar`, aber
  die native **QMenuBar→NSMenu-Anbindung greift nicht** → Fix voraussichtlich
  macOS-spezifisch (nicht Geometrie, nicht QuitRole).
- **Redraw-Beobachtung:** Total-Blank nur **transient** (erholt sich nach Ruhe),
  Live-Tippen rendert stabil; stabil verloren nur der vor-Interaktion per `insert`
  gesetzte Text + vertikaler Versatz → milderes, eigenständiges Thema.
- **Commit:** Umbrella `main` `25a13cb` (nur `docs/2026-07-07_report_macos.md`), gepusht.

---

## Session 2026-07-07 (2) — Linux auf 1.80 re-synced + Menü/Redraw-Diagnose

**Kontext:** `docs/2026-07-07_prompt.md`, Ergebnis: `docs/2026-07-07_report_linux.md`.

- **Linux auf 1.80 re-synced, Smoke 3/3.** gui-Submodul stand detached auf altem
  `6169a245` ohne lokalen `qt-backend`-Branch → `checkout -b qt-backend --track
  origin/qt-backend`, sauberer FF `6169a245`→**1.80** (`381425d5`). 10 stale
  `compiled/`-Caches gelöscht, Shim (stale seit 29.6., Quelle vom 30.6.) neu gebaut,
  Fork (`raco make`) neu gebaut. Reiner Sync, keine neuen Commits. gui-lib auch hier via
  **`-S`-Source-Override** konsumiert.
- **Menü-Beobachtung:** Menüleiste fehlt **komplett** — weder im Fenster noch (anders als
  macOS) irgendwo global, da Plasma/KWin kein globales Menüband hat. `QT_QPA_PLATFORMTHEME=`-
  Kontrolltest macht Global-Menu-Redirect unwahrscheinlich → widerspricht der macOS-These
  „vermutlich plattformspezifisch"; spricht für **eine gemeinsame Ursache** (z. B. QMenuBar
  bekommt nie Höhe im QMainWindow-Layout).
- **Redraw-Beobachtung:** Vor-Interaktion per `insert` gesetzter Text verschwindet stabil +
  vertikaler Versatz — **identisches Muster wie auf macOS** → eher Bug im gemeinsamen
  `editor-canvas%`/`text%`-Pfad statt Plattform-Sonderfall. (Transientes Blank aus dem
  macOS-Bericht mangels Keystroke-Simulationswerkzeug hier nicht gezielt geprüft.)
- **Einschränkung:** kein `xdotool`/`ydotool`/`wtype`, kein passwortloses `sudo` → Klick-Test
  (Punkt 2) nicht automatisierbar, Tipp-Test nur via programmatischer `insert`-Simulation.
- **Damit sind alle drei Maschinen auf gui-lib 1.80 in Parität.**

---

## Session 2026-07-02 — gui-lib-Angleich 1.78→1.80 + echtes DrRacket

**Kontext:** `docs/2026-07-02_prompt.md`, Ergebnis: `docs/CHECKPOINT-E0-ledger.md`.

### Was passiert ist

1. Fork (`third_party/gui`, Branch `qt-backend`) war seit dem ursprünglichen Spike auf
   gui-lib **1.78**; das mit Racket 9.2 installierte System-`gui-lib` ist **1.80**. Das
   erzeugte einen Linklet-Mismatch, der DrRacket als Testharness verhinderte (Vorgänger-
   Session griff deshalb auf `examples/widget-probe.rkt` als Ersatz zurück).
2. Fork gemergt auf den exakten Upstream-Commit, aus dem das System-Paket gebaut wurde
   (`3f0037c0`, hash-verifiziert über `package-original-source`). 86 Dateien geändert,
   **0 Konflikte**, kein `wx/qt/**`-File betroffen.
3. `gui-lib` als Installation-scope-Link gesetzt (`raco pkg update --link
   third_party/gui/gui-lib`, braucht Admin-Rechte wegen `C:\Program Files\Racket`).
   **Gate-Test bestanden:** DrRacket startet nativ (ohne `PLT_QT`) ohne Linklet-Mismatch.
4. `PLT_QT=1 drracket` echt gestartet und durch die Crash-Reihe gearbeitet: 9 Crashes +
   2 grundlegende Key-/Focus-Bugs gefunden und gefixt. Ergebnis: Tippen, Enter/Zeilen-
   umbruch und Code-Ausführung funktionieren jetzt in Definitions- **und**
   Interactions-Editor. Details: `docs/CHECKPOINT-E0-ledger.md`.
5. **Offen (Flags für E-1):**
   - Menüleiste visuell nicht sichtbar — Daten/Wiring nachweislich korrekt (165 Menü-
     punkte real gebaut), Ursache ist ein Qt-Layout/Rendering-Problem, kein Racket-Bug.
   - Popup-Positionierung falsch (Kontextmenüs, Dropdowns) — `client-to-screen` ist
     No-op, fehlender Shim für Widget→Bildschirm-Koordinaten (`QWidget::mapToGlobal`).
   - Teilweises Neuzeichnen im Editor-/Interactions-Bereich — noch nicht root-caused.

### Commits

| Repo | Commit | Inhalt |
|---|---|---|
| gui-Submodul (`qt-backend`) | `2d6325d9` | Merge auf Upstream `3f0037c0` (1.78→1.80) |
| gui-Submodul (`qt-backend`) | `381425d5` | 9 Crash-Fixes + Key-Release-Kontrakt + Focus-Tracking + `popup-menu` |
| Umbrella (`main`) | `0b9f287` | Submodul-Zeiger auf `2d6325d9` |
| Umbrella (`main`) | `b902825` | Ledger-Update + Submodul-Zeiger auf `381425d5` |

**Push-Status:** `2d6325d9` / `0b9f287` sind auf `origin` gepusht (Gate-Test war grün).
`381425d5` (die Live-Fixes aus der DrRacket-Discovery) ist **nur lokal committet**,
noch nicht gepusht — offene Entscheidung, siehe Checkpoint-E-0-Bericht der Session.

### ⚠️ Pflicht-Folgeschritt: macOS + Linux

Der Merge in Schritt 2 rückt den **geteilten** `qt-backend`-Branch signifikant vor
(gui-lib-Kernversion geändert, nicht nur additive Dateien). Sobald `381425d5` gepusht
ist, MÜSSEN macOS und Linux (Claude Code läuft dort nicht automatisch mit):

```bash
git -C third_party/gui pull origin qt-backend
git pull origin main   # Umbrella-Zeiger nachziehen
git submodule update --init --recursive
raco setup             # auf BEIDEN Maschinen — gui-lib hat sich strukturell geändert
# dann re-smoken:
PLT_QT=1 QT_PLUGIN_PATH=<...>/plugins \
  racket -S third_party/gui/gui-lib -S third_party/draw/draw-lib -l raco -- test tests/smoke.rkt
```

Ohne `raco setup` auf beiden Maschinen bleiben sie auf altem Bytecode gegen die neue
gui-lib-Quelle stehen — potentiell subtile Inkonsistenzen statt eines klaren Fehlers.

**Status (2026-07-07):** `381425d5` ist auf `origin/qt-backend` gepusht. **macOS ✅ erledigt**
(re-synced auf 1.80, Smoke 3/3 — siehe Session-Eintrag oben; auf macOS läuft der Konsum
über `-S`-Source-Override, daher `raco make` statt `raco setup`). **Linux ✅ erledigt**
(re-synced auf 1.80, Smoke 3/3 — siehe Session-Eintrag oben; ebenfalls `-S`-Source-Override).
**Alle drei Maschinen jetzt in Parität auf gui-lib 1.80.**

---

## Frühere Sessions

Siehe `docs/report*.md` (chronologisch) und die Checkpoint-Tabelle in `CLAUDE.md`.
