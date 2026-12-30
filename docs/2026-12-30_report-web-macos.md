# Report 2026-12-30 (macOS): Spike DOM-Shim

Zu `docs/2026-12-30_prompt.md`. Stand: **Phasen 0 und 1 abgeschlossen, Gates 0 und 1 bestanden.** Phasen 2–5 offen.

## Sync
Vorher per Fast-Forward aktualisiert: Umbrella `b00b0fc` → `35a3f98`, gui `68746adc` → `64a1e7ef`. `draw` und `racket-wasm-backend` waren aktuell.
Der native macOS-Shim wurde nicht neu gebaut (`shim_window_set_owner` ist tolerant gebunden und wirkt nur unter Windows).

## Phase 0

| Punkt | Ergebnis |
|---|---|
| Image zurückgewonnen (`web-shim/tools/unpack-module-data.py`) | 4761 Dateien, lückenlose Offsets, 424 `.zo` für `gui-lib`, `racket.boot` byte-gleich mit dem Fork-Build |
| Modul ohne Qt (`web-shim/`, emcc 4.0.7) | linkt; `.wasm` **32,7 MB** (Qt-WASM 45,6 MB); sauberer Build 47 s inkl. Nutzlast |
| Lauf mit 203 Stubs, 7 echten Funktionen | `racket/gui/base` geladen in 1,9 s (drei Browser parallel), `hello-gui.rkt` bis `FRAME-SHOWN`, kein Absturz |

Die Nutzlast ist ein eigenes Paket (`payload.data`), Neu-Linken packt sie nicht neu. Das Racket-Programm wählt die Seite per `?prog=<datei>.rkt`; ein Programmwechsel braucht keinen Build.

**Einziger Blocker mit reinen Stubs:** `shim_control_font_size` = 0 → `font%` wirft beim Laden. Beantwortet werden deshalb Schrift (DejaVu Sans, 13 px), Doppelklickzeit und Bildschirm.

### Gemessen: benutzte `shim_*`-Funktionen (Qt-WASM mit `--trace`, erster Aufruf je Funktion)

| Programm | Anzahl |
|---|---|
| `hello-gui.rkt` (Phase 1) | 31 |
| `canvas-editor.rkt` (Phase 2) | 41, zusammen mit Phase 1 **46** |
| `kitchen-sink.rkt` | 98 |
| DrRacket, nur Start | **83** |
| alle vier zusammen | **111 von 210** |

Nicht mitgezählt sind `pump`, `pump_us`, `events_pending`, `app_quit` (kommen aus dem Generator). Alle Zahlen sind Untergrenzen: Menüs, Dialoge und Kontextmenüs wurden nicht mit
der Maus bedient, DrRacket nur gestartet.

- Zusätzlich zum Plan für Phase 1/2 aufgerufen: `app_set_quit_cb`, `display_set_changed_cb`, `window_set_icon` (dürfen Stub bleiben).
- DrRacket braucht beim Start über den Spike-Umfang hinaus vor allem `gauge%` und `tab-panel%`, dazu `window_is_maximized` und `window_set_drop_cb`.

### Vergleichswerte Qt-WASM (Headless-Chrome, SwiftShader, drei Läufe parallel)
`on-char` 2–4 ms, `on-paint` 18–26 ms, DrRacket geladen in 5,5 s.

## Phase 1 — Fenster, Label, Button

`hello-gui.rkt` läuft unverändert auf dem DOM-Shim: 33 von 210 Funktionen echt, 177 Stubs, davon im Lauf 6 aufgerufen (Quit-Callback, X-Selection, Mauszeiger, verfügbare
Bildschirmfläche, Fenster-Icon, Display-Wechsel; alle hier ohne Wirkung).

**Test** (`node web-shim/tools/drive.mjs web-shim/build/dom web-shim/test/phase1.mjs <out>`, Headless-Chrome, echte Maus-/Tastenereignisse per DevTools): 22/22 PASS — Größe und
Titel, drei Klicks → `CLICK 1/2/3`, Label folgt, kein abgeschnittener Text, Verschieben, Resize mit Reflow der Kinder, Mindestgröße, Titelleiste bleibt erreichbar, Leertaste/Return
auf dem Button, Schließen. **Gegenprobe:** ohne Resize-Callback bzw. mit 12 px zu schmaler Größenmessung schlagen genau die zuständigen Prüfungen fehl.

**Entscheidungen**
- `dom-shim.js` ist ein eigenes Skript, `dom_shim.cpp` nur eine dünne Brücke (`EM_ASM`). Änderungen an der Oberfläche brauchen kein Neu-Linken.
- Fensterposition = Ursprung des Client-Bereichs, Titelleiste außerhalb (wie `shim.cpp` unter Linux/macOS). Der DOM-Shim hält sie auf der Seite; bei Qt-WASM liegt sie beim
  Standardplatz (0, 0) über dem Bildschirmrand.
- Programmatisches `move`/`resize` meldet nur dann zurück, wenn das Ergebnis vom Wunsch abweicht. Qt meldet immer und verlässt sich auf die Echo-Unterdrückung in Racket (HACKING §32).
- `shim_widget_set_enabled` nutzt `inert`; das sperrt Maus, Fokus und Tastatur für den ganzen Teilbaum (Grundlage für modale Dialoge).
- Ein Kind, das einem schon sichtbaren Elternteil hinzugefügt wird, bleibt bis zum ausdrücklichen Zeigen verborgen (wie `QWidget`).

**Noch nicht geprüft:** Firefox, Safari/WebKit (SEB auf macOS), mehrere Fenster, Fokus- und Escape-Callbacks (kommen mit Phase 4).

## Befunde nebenbei
- **Qt 6.11.2 WASM ist auf diesem Mac nicht mehr installiert**, vorhanden ist 6.11.3. Es verlangt ebenfalls Emscripten 4.0.7; `qt-shim/wasm` baut und läuft damit
  (`hello-gui`, `canvas-editor`, `kitchen-sink` alle `CHK` OK, DrRacket startet). Die Prüfungsversion in `qt-shim/build/wasm-drracket/` ist unverändert der Stand vom 16.10.
  Die Pfade in `qt-shim/wasm/README.md` und HACKING §85 nennen noch 6.11.2.

## Geänderte und neue Dateien
- Neu: `web-shim/` (`CMakeLists.txt`, `src/`, `tools/`, `test/`). `web-shim/build/` ist gitignored.
- `gen-proxies.py --trace` und CMake-Option `RQT_TRACE`, Standard aus. Ohne den Schalter ist die Ausgabe bis auf ein `#include <cstdio>` unverändert.
- `serve-and-run.mjs`: `DEVTOOLS_PORT`, damit mehrere Läufe parallel gehen.
- gui, draw und der Fork sind unverändert.
