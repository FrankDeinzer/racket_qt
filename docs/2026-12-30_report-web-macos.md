# Report 2026-12-30 (macOS): Spike DOM-Shim

Zu `docs/2026-12-30_prompt.md`. Stand: **alle Phasen umgesetzt, danach auf DrRacket erweitert (Phasen 6 und 7): das echte DrRacket läuft ohne Qt im Browser.** Tastatur vom Nutzer von Hand bestätigt; offen sind Safari, SEB und Windows.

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

## Phase 2 — Canvas und Editor

57 von 210 Funktionen echt. Tests: `phase2-canvas.mjs` (`canvas-editor.rkt`, dasselbe Programm wie bei Qt-WASM) und `phase2-editor.mjs` (`web-shim/test/editor-probe.rkt`: Maus, Auswahl,
Rad, Scrollbar, Fokus, exakte Pixel, Resize). Alle PASS, ebenso `phase1.mjs`.

| Gate 2 | Ergebnis | Grenze |
|---|---|---|
| Tippen | 58 Zeichen vollständig und in Reihenfolge | korrekt |
| `on-char`, Median (Maximum) | 3 ms (5–6 ms); im Editor mit 200 Zeilen, 850×530, 3–4 ms (4–5 ms) | ≤ 5 ms |
| Blit je Bild bei 850×530 | Umrechnung 0,51–0,54 ms, Kopie 0,05–0,06 ms | nur messen |
| Leerlauf-CPU, minimale GUI | 2,3 % (Renderer-Prozesse, 20 s) | ≤ 5 % |

- Taste bis Bild: Median 19–23 ms (ein Lauf 29 ms), Maximum 39–42 ms, inklusive Warten auf das nächste Bild. Für Qt-WASM gibt es dazu keinen Vergleichswert. `on-paint` 28–34 ms beim ersten und 16–17 ms
  beim zweiten Mal (Qt-WASM 18–26 ms).
- Leerlauf: Die gesamte Chrome-Gruppe braucht 13,5 %, mit Qt-WASM ebenfalls 13,5 %, eine leere Seite schon 10,1 %. Alle drei wurden gleichzeitig gemessen. Eine erste Messung unter anderer Last ergab 17,7 % (DOM)
  und 17,8 % (Qt-WASM). Bezogen auf die ganze Gruppe wäre die Grenze schon mit der leeren Seite verfehlt, deshalb zählt hier der Renderer.
- RSS der Chrome-Gruppe 1568 MB (Qt-WASM 1643 MB). `measureUserAgentSpecificMemory` meldet 1712 statt 515 MB. Vermutlich ein Zählartefakt: Der geteilte Heap ist hier von Beginn an 256 MB groß
  und taucht mit 258 MB mehrfach auf (bei Qt-WASM 54 MB).

**Gegenproben:** Ohne Pointer Capture (Canvas, Scrollbar), ohne Aufsummieren kleiner Rad-Schritte, ohne Fokus-Wiederherstellung und mit einer verschluckten Taste schlägt jeweils die zuständige Prüfung fehl.
**Nicht erkannt** wird ein fehlendes `expose` bei Größenänderung: Racket zeichnet nach seinem eigenen Layout ohnehin neu. Der Aufruf bleibt, weil der Vertrag von `shim.cpp` ihn vorsieht.

**Entscheidungen**
- Jedes Fenster merkt sich sein Fokus-Widget, auch wenn der Fokus vor dem Zeigen gesetzt wird. Den Fokus setzt immer der Shim, nie der Browser.
- Rad: 100 px ergeben eine Raste (120). Kleinere Trackpad-Schritte werden aufsummiert.
- Tasten übersetzt `dom-keys.js` ohne DOM-Zugriff. AltGr und Option sind angelegt, aber **ungeprüft** (Phase 3).
- Die Zwischenablage ist bisher nur Rackets eigener Text, ohne Verbindung zum Browser (Phase 3).
- HiDPI: Racket zeichnet mit Skalierung 1, auf Retina-Schirmen wird das Bild hochskaliert.

## Phase 3 — Tastatur und Zwischenablage

59 von 210 Funktionen echt (neu: `shim_wasm_set_selection`, `shim_key_keysym`).

| Prüfung | Ergebnis |
|---|---|
| `node --test web-shim/test/keys.test.mjs` (Umsetzung als reine Funktion: US, deutscher Mac, deutsches Windows) | 7/7 Tests |
| `phase3.mjs` (Chrome, Mac-Ereignisse) | 27/27 PASS |
| `phase3-win.mjs` (Chrome, Windows-Ereignisse, `navigator.platform` = `Win32`) | 27/27 PASS |
| Regression `phase1`, `phase2-canvas`, `phase2-editor` | PASS, `on-char` weiter 3–4 ms |

**Grenze:** Die Ereignisse sind nachgebildet, nach Spezifikation und bekanntem Browserverhalten, nicht an einer echten Tastatur aufgezeichnet. AltGr, Option und Akzenttasten gelten erst nach dem Handtest als belegt.

**Handtest, erster Teil (Nutzer, 2026-12-30):** Tastatureingabe an echter Tastatur funktioniert laut Nutzer vollständig, auch `é` und `^`. Browser und System sind noch nachzutragen, weitere Umgebungen (Safari, SEB, Windows) offen. Firefox: laut Nutzer sieht DrRacket gut aus (2026-12-30).

**So funktioniert es**
- Eindeutige Zeichen, Sondertasten und Kürzel kommen aus `keydown`. Was der Browser erst zusammensetzt (AltGr, Option, Akzenttasten, Eingabemethoden), kommt als fertiger Text aus dem versteckten `<textarea>`.
  Damit entscheidet das echte Layout, nicht eine Tabelle. AltGr und Option erscheinen in Racket nicht als Modifikator.
- `copy`/`cut`/`paste`: Der Shim beantwortet das Ereignis sofort aus dem Auswahl-Spiegel und schickt Racket danach die Taste. Er braucht kein `keydown`, das SEB nicht liefert (HACKING §85.18). CRLF wird zu LF.
- Kopieren über ein Racket-Menü oder Programm nutzt `navigator.clipboard`. Mit der privaten Zwischenablage von SEB wird das voraussichtlich nicht gehen.
- Browser-Kürzel wie Cmd/Ctrl+S, +R, +F, +P und F5 werden auf der ganzen Seite abgefangen.
- Bei Cmd/Ctrl+Umschalt+Buchstabe erhält Racket auch das Zeichen der anderen Shift-Ebene (`?:c:s:z`).

**Bekannte Grenzen**
- Cmd/Ctrl+W, +N und +T lassen sich in normalen Browsern nicht abfangen.
- Der Auswahl-Spiegel wird vom Racket-Programm alle 100 ms aktualisiert (wie bei Qt-WASM). Wer schneller kopiert, erhält die vorige Auswahl.
- Einfügen über ein Racket-Menü liefert den zuletzt bekannten Text, nicht den aktuellen des Systems.
- Ctrl+Alt+Sonderzeichen gilt außerhalb des Macs als AltGr-Zeichen und ist als Kürzel nicht nutzbar.

**Gegenproben:** AltGr als Kürzel gewertet, fehlende Shift-Ebene, ignorierte Akzenttaste, Kürzel statt Zwischenablage-Ereignis, fehlender Auswahl-Spiegel und Text während der Komposition: alle sechs erkannt.

## Phase 4 — Menüs und modale Dialoge

80 von 210 Funktionen echt. `phase4.mjs` (`web-shim/test/web-spike.rkt`) 62/62 PASS, alle früheren Tests weiter grün.

| Gate 4 | Ergebnis |
|---|---|
| Hauptfenster gesperrt, solange ein Dialog offen ist, auch verschachtelt (`message-box` über `dialog%`) | PASS |
| Timer läuft weiter | PASS |
| Return, Escape, Tab im Dialog | PASS; mit nativem Racket nicht Seite an Seite verglichen |
| Fokus danach wieder im Editor, Tippen geht weiter | PASS |
| Menü nach Abbruch erneut benutzbar | PASS |

Dazu geprüft: Häkchen, Untermenüs, Kontextmenü mit Abbruch, Pfeiltasten, Mnemonics, Kürzel, Einträge, die Racket erst bei offenem Menü freigibt, und dass ein Klick außerhalb nur das Menü schließt.

**Entscheidungen**
- Ein offenes Menü nimmt keinen DOM-Fokus, sondern fängt Tasten und Klicks ab. Racket sieht dadurch keinen Fokuswechsel. Die Sonderfälle aus `shim.cpp` (`PopupFocusReason`, Fokus-Rückgabe) entfallen.
- Modalität brauchte **keinen** Eingriff in `wx/qt`: `shim_widget_set_enabled` setzt `inert`, der Rest kommt aus Racket.
- `wx/qt` platziert Dialoge nicht selbst (`center` ist leer, sonst macht das der Fenstermanager). Der DOM-Shim setzt sie über das Elternfenster. Das Image vom 16.10. ruft `shim_window_set_owner` noch nicht
  auf, deshalb erkennt er den Fall auch daran, dass Racket das Elternfenster direkt danach sperrt.

**Bekannte Grenzen**
- Racket verschiebt den Fokus nach Tab asynchron. Eine Taste, die ohne jede Pause folgt, landet noch im alten Feld (nur im automatischen Test gesehen; 150 ms Pause genügen).
- Alt+Buchstabe öffnet kein Menü der Leiste. Mnemonics gehen erst im offenen Menü.

**Gegenproben:** sechs Fehler eingebaut, fünf erkannt; zwei davon erst nach ergänzten Prüfungen (Klick auf einen Button bei offenem Menü, Tab auf einem Button). **Nicht erkannt** wird ein fehlendes
`aboutToShow`, weil `wx/qt/queue.rkt` Menüs zusätzlich per Timer auffrischt (HACKING §60.2).

## Phase 5 — was für mehr als den Spike fehlt

(Stand vor Phase 6.)

Gezählt mit `phase5.mjs` auf einer Wegwerf-Kopie, in der `get(0)` in `dom-shim.js` ein leeres Ersatz-Widget liefert (nicht im Repo). Ohne sie bricht `kitchen-sink.rkt` am ersten fehlenden Element (`tab-panel%`) ab.

- **`kitchen-sink.rkt`:** läuft durch, 15 `CHK` OK, 9 FAIL. Alle neun liegen an fehlenden Elementen: `choice%`, `slider%`, `gauge%`, `radio-box%`, `list-box%`, `tab-panel%`. `check-box%` ist ebenfalls Stub,
  seine Prüfung besteht nur zufällig (erwartet „aus“).
- **DrRacket:** zeigt den Startbildschirm und bleibt dort, weil `gauge%` fehlt. Weiter lässt sich ohne `gauge%` nicht zählen. Nach der Messung aus Phase 0 braucht der Start danach vor allem `tab-panel%`.
- Von den 130 Stubs entfallen auf diese Elemente und `group-box-panel%` 53, auf mehrspaltige Listen 24, auf Drucken 11 und auf GL 8. Dazu kommen Datei-Dialoge, Bilder auf Buttons/Labels und in der Zwischenablage.

## Phase 6 — DrRacket (nach dem Spike, auf Wunsch des Nutzers)

152 von 210 Funktionen echt. `wx/qt`, gui, draw und das Image sind weiter unverändert.

**Neu:** `gauge%`, `tab-panel%` (Schließen, Umsortieren), `check-box%`, `radio-box%`, `choice%`, `slider%`, `list-box%` (eine Spalte), `group-box-panel%`, Dateidialog über dem Dateisystem im Speicher,
Bilder auf Buttons und Labels, Label-Farbe, eigene Mauszeiger, Maximieren/Vollbild. `?max` lässt das erste Fenster mit Menüleiste die Seite füllen.

**In DrRacket geprüft:** Start (geladen nach 5,5–6 s), Tippen, Run, REPL, Tabs, Speichern unter, Rückfrage beim Schließen, Suchleiste, alle zehn Seiten der Einstellungen, Check Syntax, Macro Stepper,
Debugger-Ansicht (Einzelschritte nicht), Fehlermeldungen, Programm mit eigenem `racket/gui`-Fenster. Taste bis Bild im Median 26 ms, Maximum 53 ms.

| Test | Ergebnis |
|---|---|
| `controls` (gauge, Tabs) | 29 PASS |
| `lists` (übrige Elemente) | 37 PASS |
| `files` (Dateidialog, Bilder, Maximieren) | 30 PASS |
| `drracket` / `drracket-tools` | 14 / 10 PASS |
| `phase5` (`kitchen-sink.rkt`, unveränderter Shim) | 24 `CHK` OK, 0 FAIL |
| frühere Tests | weiter grün |

Gegenproben: sechs Fehler eingebaut, alle erkannt; zwei davon erst nach geschärftem Test.

**Entscheidungen**
- Die Liste von `choice%` ist ein Menü aus `dom-menus.js`, kein `<select>`: gleiches Aussehen in jedem Browser, kein Fokuswechsel, mit dem Testtreiber bedienbar.
- Der Dateidialog ist ein gewöhnliches Shim-Fenster. Als Stub hätte er das Hauptfenster dauerhaft gesperrt, weil `wx/qt` auf seine Antwort wartet.
- Minimieren bleibt ohne Wirkung, es gäbe keine Stelle zum Zurückholen.

**Unterschied zur Qt-Version:** Nach dem Start steht der Cursor in der REPL statt im Editor. DrRacket verlangt das selbst (`main.rkt`, `make-basic`: letzter Fokuswunsch ist das Interactions-Fenster); unter Qt-WASM
landet er trotzdem im Editor. Wer das alte Verhalten will, setzt den Fokus in `drracket-main.rkt`.

Stand am Ende von Phase 6: 58 Stubs. Sie sind in Phase 7 erledigt.

## Phase 7 — der Rest

Alle 210 Funktionen sind definiert, kein Lauf meldet mehr einen Stub.

**Neu:** Listen mit mehreren Spalten (`dom-listbox.js`: Titel anklicken, Spaltenbreite ziehen, Spalten umsortieren), Drucken und Seiteneinrichtung (`dom-print.js`), Bilder in der Zwischenablage in beide Richtungen,
Dateien ins Fenster ziehen (landen unter `/dropped`), Signalton.

**Bewusst ohne Wirkung:** OpenGL (im Image gibt es keine GL-Bibliothek, die zeichnen könnte; ein `'gl`-Canvas bleibt ein normales Canvas, `get-gl-context` liefert `#f`), Mauszeiger versetzen (kann eine Webseite nicht), X11-Funktionen.

| Test | Ergebnis |
|---|---|
| `table` (Listen mit Spalten) | 29 PASS |
| `extras` (Drucken, Zwischenablage, Ablegen, Ton, `'gl`) | 30 PASS |
| `drracket-more` (Ersetzen, F1, Check-Syntax-Tooltip und -Kontextmenü, Debugger-Schritte, Drucken, Package Manager) | 13 PASS |
| alle früheren Tests | weiter grün |

Gegenproben: sechs Fehler eingebaut, alle erkannt; einer erst nach geschärftem Test.

**Entscheidungen**
- Der Druckdialog ist der des Browsers. Der Shim nimmt Rackets Anfrage sofort an, sammelt die Seiten als PNG und druckt sie aus einem unsichtbaren `iframe`. Dass daraus die richtige Zahl Blätter in der richtigen Größe wird, ist über
  eine PDF-Ausgabe von Chrome geprüft; der echte Druckdialog nicht.
- Eine Datei, die neben ein Ziel fällt, tut nichts. Ohne Abfangen würde der Browser die Seite verlassen, und alles Ungespeicherte wäre weg.

**Im Shim gefundene Fehler:** Drucker und Fenster hatten gleiche Nummern, die Proxy-Schicht gab beim Löschen eines Druckers deshalb die Callbacks eines Fensters frei (Absturz). „0 Matches“ in der Suchleiste überlagerte sich weiterhin,
weil `wx/qt` einen Größenhinweis mit Breite 0 ganz verwirft. Beides behoben und durch Tests abgedeckt.

**Nicht im Shim, nicht behoben:**
- **Ausdrucke sind auf 24 % verkleinert** (`wx/qt/printer-dc.rkt`): `init-cr-matrix` mit der Skalierung auf 300 dpi läuft nur, wenn das Programm die Transformation anfasst. Der Fix ist ein einmaliges `cairo_scale` vor dem Abspielen einer Seite.
  Dieselbe Wiedergabe-Logik zeigt es auch in nativem Racket 9.4 (ohne Qt nachgestellt: 72/300, nach `set-initial-matrix` volle Größe); ein echter Ausdruck unter Desktop-Qt ist nicht nachgemessen.
  **Mit Zeilennummern fehlt außerdem der Programmtext**: Der Ausschnittsbereich, den der Editor dafür setzt, wird anders skaliert als der Text und schneidet ihn weg. Vom Nutzer in Firefox gefunden (Druckdialog und Seitenformat dort in Ordnung), in Chrome
  nachgestellt. In nativem Racket 9.4 behebt das `cairo_scale` beides (Nachbau der Wiedergabe, noch nicht im Image). gui-Submodul nach Plan unverändert, das Image müsste neu gebaut werden.
- **Zweite Datei öffnen führt in DrRacket oft zu „Internal Error“** (`hash-lang-last-location … invariant broken`, `dynamic-require: name's binding is missing`), ohne Debugger wie mit. **Qt-WASM verhält sich genauso** (2 von 2 Läufen, nach einem
  Debugger-Lauf 2 von 4). Die Datei ist danach offen, aber Check Syntax, Debug und Macro Stepper fehlen in der Leiste. **Abhilfe: „OK“, dann „Reload“ in der `#lang`-Leiste**, danach ist alles
  wieder da und Run läuft (im DOM-Shim geprüft). Betrifft damit auch die Prüfungsversion. Ursache: Wettlauf zweier Threads in DrRacket beim Laden eines Moduls, Fix von einer Zeile erprobt, aber noch nicht eingebaut (HACKING §87).
- Der Dialog „Choose Language“ hat in diesem DrRacket keinen Menüpunkt und ist deshalb ungeprüft.

## Phase 8 — Druckmaßstab und „Internal Error“ behoben

Beides sind Fehler in Racket-Code, vom Nutzer zur Korrektur freigegeben. Die Beschreibung am Ende von Phase 7 ist der Stand davor.

| Fix | Ort | Commit (lokal) |
|---|---|---|
| Jede Seite wird vor der Wiedergabe auf 300 dpi skaliert | `third_party/gui`, `wx/qt/printer-dc.rkt` | `214fa137` |
| `in-irl-namespace.rkt` ist geladen, bevor ein zweiter Thread den Namespace sieht | `third_party/racket-wasm-backend`, `package-patches/drracket-core-lib/` | `62009a2` |

| Messung | altes Image | neues Image |
|---|---|---|
| `print` (3 Seiten mit Zeilennummern, farbigem Text und Bild; `set-scale`) | 6 FAIL | alles PASS, alle 101 Zeilen auf dem Papier |
| `drracket-tabs` (20 Dateien, je ein neuer Tab), zwei Läufe | 11 und 4 Fehler | 0 und 0 |
| Nachbau mit den Modulen aus dem Image, Fehler absichtlich provoziert | 439 von 734 | 0 von 760 |
| Qt-WASM, zweite Datei öffnen | 4 von 4 Läufen mit Fehler | 0 von 4 |
| alle früheren Tests | grün | grün (ein Zeitgrenzwert unter Last 6 statt 5 ms, ohne Last auf beiden Images 3–4 ms) |

**Das Image ist nicht mit dem dokumentierten Weg (§85.4) gebaut.** Er braucht ein Racket 9.3 auf dem Mac, dort liegt nur noch 9.4. Stattdessen hat das Racket 9.3 aus dem Image selbst die zwei Module übersetzt (`web-shim/tools/compile-in-image.mjs`),
und nur diese zwei `.zo` sind in einer Kopie des Baums ausgetauscht (`web-shim/build/image-fix/tree`). Gegenprobe: das unveränderte Druckmodul wird so 22 351 statt 22 381 Bytes groß, das ungekürzte DrRacket-Modul 112 100 statt 111 853.
Der Patch in `package-patches/` ist gegen den Paketstand 9.3 auf Anwendbarkeit geprüft, seit Phase 9 ist er auch durch den regulären Build mit 9.4 gelaufen. Der DOM-Build liegt in `web-shim/build/dom-fix`.

**Prüfungsversion** (`qt-shim/build/wasm-drracket`): unverändert (Prüfsumme vorher/nachher gleich), enthält beide Fehler weiterhin. Für Qt ist nur eine Kopie mit ausgetauschtem Datenpaket geprüft; neu linken geht auf diesem Mac nicht, das Qt-WASM-Kit 6.11.2 ist nicht mehr installiert.

## Phase 9 — Racket 9.4 und Lehrpakete

Die Browser-Version baut jetzt mit Racket 9.4, regulär über den Orchestrator des Forks. Neu im Image: `htdp-lib`, `plot-lib`, `plot-gui-lib`.

**Ergebnis:** Alle bisherigen DOM-Tests sind mit 9.4 grün (Tabelle in Phase 6–8, dazu `print` 10 und `drracket-tabs` 5), der neue Dauertest `drracket-teach.mjs` mit 14 Prüfungen auch. Auf dem Weg dahin waren drei Paket-Patches nötig, einer davon behebt einen Absturz, den auch die Prüfungsversion hat.

| Fehler | Ursache | betrifft 9.3-Image | Fix |
|---|---|---|---|
| DrRacket startet nicht | 9.4 sucht beim Start eine `racket`-Programmdatei | nein | `find-exe-optional.patch` |
| Programm bricht beim ersten JPEG ab (`function signature mismatch`) | falsche Rückgabetypen in der JPEG-Bindung von `racket/draw` | **ja**, auch in der Prüfungsversion nachgestellt: DrRacket bleibt stehen, nur Neuladen hilft | `jpeg-result-types.patch` |
| `#lang htdp/bsl` findet seinen Reader nicht | DrRacket löscht Bytecode von Paketen ohne Quelltext | nicht sichtbar, die Lehrsprachen fehlen dort | `keep-zo-without-source.patch` |
| Start mit „No language chosen“ | übliches Verhalten bei mehreren Sprachen | nein | Voreinstellung in `drracket-main.rkt` |

| Messung (Headless-Chrome, je drei Läufe, ohne Parallellast) | 9.3 (`dom-fix`) | 9.4, gleiche Pakete | 9.4 mit Lehrpaketen (`dom-94`) |
|---|---|---|---|
| Datenpaket | 167,9 MB | 169,3 MB | 197,3 MB |
| `.wasm` | 32,7 MB | 32,8 MB | 32,8 MB |
| DrRacket geladen (Median) | 5,3 s | 5,5 s | 6,0 s |
| Speicher des Browser-Prozesses, Spitze (Median) | 1656 MB | 1661 MB | 1707 MB |

| Programm in DrRacket, Speichergrenze 128 MB | erster Run | zweiter Run |
|---|---|---|
| `(+ 1 2)` | 0,3 s | 0,3 s |
| `htdp/matrix` | 0,5 s | 0,4 s |
| `2htdp/image` | 1,0 s | 1,0 s |
| `big-bang` bis zum Fenster (Tick und Taste kommen an) | 2,0 s | – |
| `#lang htdp/bsl` mit `check-expect` | 2,1 s | – |
| `plot` | 5,9 s | 3,0 s |

Der Stepper der Lehrsprachen läuft ebenfalls. Die Aufnahmen sind gesichtet.

**Qt-Gegenprobe** (Qt 6.11.3, Emscripten 4.0.7, `qt-shim/build/wasm-94`): startet, Run und Öffnen einer zweiten Datei je 3 von 3 Läufen ohne Fehler. Mehr ist mit Qt nicht geprüft; der Build ist der Vergleichspunkt für den Umstieg auf Qt 6.12.1.
**Desktop:** gemergte `gui-lib` mit nativem Racket 9.4: Smoke 4/4 mit und ohne `PLT_QT`, fünf Audits 24/24.
**Druck in Firefox** (`dom-fix`): vom Nutzer geprüft und in Ordnung (Größe, Text, Zeilennummern, Bild).

**Unverändert:** `qt-shim/build/wasm-drracket`, `web-shim/build/dom` und `dom-fix` (1656 Dateien, Prüfsummen vorher und nachher gleich). Racket-Installation des Macs nicht angefasst.
**Offen:** SEB, Safari und Windows mit `dom-94`; Push der Branches `qt-backend-9.4` und `qt-wasm-9.4`; der Rückweg auf 9.3 ist beschrieben, aber nicht ausprobiert (kein Host-Racket 9.3).
**Zu entscheiden:** Der gui-Zeiger auf `main` kann nicht einfach auf `qt-backend-9.4` rücken. Windows und Linux bleiben auf 9.3 und haben ihre `gui-lib` auf `third_party/gui` verknüpft, der nächste Pull gäbe ihnen `gui-lib` 1.81 auf Racket 9.3. Entweder ein eigener Umbrella-Branch für den Browser oder erst alle Rechner auf 9.4.
Unter starker Fremdlast geht Eingabe verloren, die kurz nach dem Laden kommt, bevor das Hauptfenster aufgebaut ist; mit dem 9.3-Image genauso.

## Phase 10 — Paketliste mit zwei Profilen

`web-shim/packages.rktd` ist die einzige Stelle für die Paketauswahl, für die Web- und die Qt-Version. Bedienung: HACKING §87, „Paketliste“. **Der Inhalt des Prüfungsprofils ist vorläufig.**

| | `pruefung` | `lehre` |
|---|---|---|
| Build | `web-shim/build/dom-94-pruefung` | `web-shim/build/dom-94-lehre` |
| ausgewählt | 3: `drracket`, `htdp-lib`, `math-lib` | 19, dazu u. a. `plot`, Redex, `deinprogramm-tool`, `picturing-programs`, `eopl`, `lazy`, `datalog`, `racklog`, `frtime` |
| Pakete mit Abhängigkeiten | 68 | 85 |
| Datenpaket | 184,8 MB | 205,9 MB |
| Aufruf der Seite bis DrRacket geladen (5 Läufe, Median und Spanne) | 8,3 s (8,3–8,4) | 8,7 s (8,7–13,2) |
| Speicher des Seitenprozesses, Spitze | 1056 MB | 1095 MB |
| `drracket` / `-tools` / `-more` / `-teach` | 14 / 10 / 13 / 13 (ohne `plot`) | 14 / 10 / 13 / 14 |
| `drracket-packages`: 40 der 41 Pakete der Liste laufen bzw. fehlen wie eingestellt (ohne `r6rs-lib`) | alle | alle |

Startzeit ab Seitenaufruf und Speicher nur des Seitenprozesses, nicht mit den Zahlen in Phase 9 vergleichbar (dort Zeit ab Racket-Start und alle Chrome-Prozesse).

- Die abgeschalteten nutzbaren Pakete sind mit einem Image aus allen (98 Pakete) ebenfalls je einmal in DrRacket gelaufen.
- Im Prüfungsprofil fehlen u. a. `plot`, Redex, `deinprogramm-tool`, `picturing-programs`: `require` meldet „collection not found“ oder „cannot open module file“.
- **Trotz „off“ im Prüfungsprofil:** `slideshow-lib`, `plai-lib`, `r5rs-lib`, `srfi-lib` (über `htdp-lib`), dazu `r6rs-lib`, das im Browser nicht läuft.
- `mzscheme-lib` steht nicht in der Liste, es enthält nur ein Installationsskript; die Sprache `mzscheme` kommt aus `compatibility-lib` und ist immer da.

## Phase 11 — Emscripten 5.0.5 und Qt 6.12.1

Racket-Laufzeit, C-Bibliotheken, Web- und Qt-Version sind mit Emscripten 5.0.5 neu gebaut, ohne Änderung an eigenen Quellen und ohne Download. Entfallen ist nur die `ppoll`-Umgehung in glib. **Tempo und Speicher sind praktisch gleich wie mit 4.0.7;** der Grund für den Wechsel ist Qt 6.12.1, das 5.0.5 verlangt.

| Profil `pruefung`, Headless-Chrome, abwechselnd, ohne andere Last | 4.0.7 | 5.0.5 | |
|---|---|---|---|
| Rechnen: Funktionsaufrufe (7 Läufe, Median und Spanne) | 485 ms (481–499) | 485 ms (483–491) | gleich |
| Rechnen: Gleitkomma | 632 ms (628–649) | 631 ms (630–647) | gleich |
| Rechnen: Listen und Speicherbereinigung | 742 ms (739–796) | 743 ms (739–782) | gleich |
| Rechnen: Zeichenketten und Hashtabelle | 685 ms (615–701) | 693 ms (624–705) | gleich |
| Seitenaufruf bis DrRacket geladen (5 Läufe) | 8,5 s (8,4–9,2) | 8,5 s (8,5–9,8) | gleich |
| Taste bis Bild in DrRacket (Median aus je 20 Tasten, 5 Läufe) | 30,5 ms (23,1–32,5) | 25,2 ms (24,4–26,0) | Spannen überlappen |
| Speicher des Seitenprozesses, Spitze | 1056 MB (1053–1060) | 1046 MB (1043–1051) | 1 % weniger |
| `.wasm` | 32,80 MB | 32,74 MB | 0,2 % weniger |
| Datenpaket | 184,8 MB | 184,8 MB | gleich |

| 5.0.5, Profil `pruefung`, je 5 Läufe | Web (DOM) | Qt 6.12.1 |
|---|---|---|
| Seitenaufruf bis DrRacket geladen (Spannen überlappen) | 8,5 s (8,5–9,8) | 9,0 s (8,8–9,8) |
| Speicher, Spitze (Spannen getrennt) | 1046 MB (1043–1051) | 1093 MB (1089–1099) |
| `.wasm` | 32,7 MB | 49,7 MB |

**Tests Web-Version:** volle Regression mit `lehre` (19 Testprogramme einschließlich `drracket-teach` und `drracket-packages`, dazu `keys.test.mjs`); `drracket`, `-tools`, `-more`, `-teach`, `-packages` mit `pruefung`.
Zwei Ausfälle bei vier Browsern gleichzeitig: `drracket-more` (6 Prüfungen) verliert dann Eingaben kurz nach dem Laden, mit 4.0.7 unter gleicher Last genauso, allein 3 von 3 Läufen grün.
Einmal brauchte die Seite länger als 35 s, bis Racket überhaupt startete (Ursache nicht untersucht); die Paketprüfungen danach waren grün. Gegenprobe mit je 12 Starts, immer vier gleichzeitig: 5,5–6,6 s mit 4.0.7, 5,6–6,5 s mit 5.0.5, nicht wieder aufgetreten.

**Tests Qt 6.12.1** (`qt-shim/wasm/test/drracket-qt.mjs`, neu, 3 von 3 Läufen): Start, Tippen, Run, Kopieren und Einfügen, Drucken in eine PDF-Datei. Zweite Datei über den Dateidialog, zweimal mit Cmd+O und einmal mit File → „Open…“ geöffnet.
Prüfungsseite `exam-host.html` (`qt-shim/wasm/test/exam-host.mjs`, neu, 2 von 2 Läufen, mit Qt 6.11.3 gleich): Tippen und Run, Kopieren von „Racket“ nach „Abgabe“ und zurück. Das Einfügen in Racket löst der Test selbst aus, Headless-Chrome tut es dort nicht. „Doku“ ist nicht geprüft, im Build liegt keine; SEB auch nicht.

**Builds:** `web-shim/build/dom-94-em5-pruefung`, `web-shim/build/dom-94-em5-lehre`, `qt-shim/build/wasm-94-qt612`. Der Stand 4.0.7 bleibt vollständig erhalten (HACKING §87, „Emscripten 5.0.5“).

## Nachtrag — Downloadgröße und Pakete nachladen

**Downloadgröße** (gemessen mit den 9.3-Images, nicht mit den neuen Profilen): Web-Version 202 MB, mit gzip 96 MB; Qt-Version 214 MB, mit gzip 100 MB.
Der Testserver `serve.mjs` komprimiert nicht und sendet `no-store`, jedes Neuladen überträgt also alles. Ein Server für den Einsatz sollte komprimieren und zwischenspeichern lassen (nicht umgesetzt).

**Pakete zur Laufzeit nachladen** (in DrRacket mit einem Testpaket geprüft):
- Aus dem Netz geht es nicht („host not found“), der Browser gibt Racket keine Netzverbindung.
- Aus einer ZIP-Datei geht es: Datei ins Fenster ziehen (landet in `/dropped`), dann `pkg-install-command` mit `#:scope 'user #:deps 'force #:no-setup #t`.
- Ohne Bytecode im Paket ist es langsam (`2htdp/image` 24 s, fest eingebaut 1,0 s), und nach dem Neuladen der Seite ist es weg. Deshalb die Paketliste.

## Bewertung

- **Der Ansatz trägt**, jetzt am echten DrRacket belegt und ohne Eingriff in Racket.
- **Gleichauf mit Qt-WASM** bei Tippen, Zeichnen und Leerlauf (Phase 2). **Besser:** `.wasm` 32,7 statt 45,6 MB, kein Qt-Kit im Build, Oberfläche als prüfbare DOM-Elemente.
- **Noch unbelegt:** Safari/WebKit, SEB, Windows; Firefox bisher nur nach Augenschein. Die nächste Prüfung läuft deshalb mit Qt-WASM.
- **Empfehlung:** DrRacket mit dem DOM-Shim im SEB ausprobieren. Klappt das, `wx/web` als eigenes Backend anlegen und die Qt-Sonderfälle dort weglassen.

## Befunde nebenbei
- **Fehler in `wx/qt/canvas.rkt` (alle Plattformen, nicht behoben):** Beim Loslassen einer Maustaste kehrt `mouse-cb` alle drei Tastenzustände um. `left-up` meldet deshalb die mittlere und die rechte Taste
  als gedrückt. Mit Qt-WASM gegengeprüft: gleiches Verhalten. Der Shim liefert beim Loslassen nur die auslösende Taste; der Fix gehört in Racket.
- **Qt 6.11.2 WASM ist auf diesem Mac nicht mehr installiert**, vorhanden ist 6.11.3. Es verlangt ebenfalls Emscripten 4.0.7; `qt-shim/wasm` baut und läuft damit
  (`hello-gui`, `canvas-editor`, `kitchen-sink` alle `CHK` OK, DrRacket startet). Die Prüfungsversion in `qt-shim/build/wasm-drracket/` ist unverändert der Stand vom 16.10.
  HACKING §85 beschreibt den damaligen Stand mit 6.11.2. Aktuell ist Qt 6.12.1 mit Emscripten 5.0.5 (Phase 11).

- **Racket auf diesem Mac ist jetzt 9.4** (`/Applications/Racket v9.4`), 9.3 ist weg. `racket/gui` kommt dort aus der mitgelieferten `gui-lib`, die Verknüpfung auf `third_party/gui` gibt es nicht mehr:
  `PLT_QT=1` auf dem Desktop greift hier erst nach neuer Verknüpfung (Nutzer, Regel 9). Der WASM-Build ist nicht betroffen.

## Geänderte und neue Dateien
- Neu: `web-shim/` (`CMakeLists.txt`, `src/`, `tools/`, `test/`). `web-shim/build/` ist gitignored.
- `gen-proxies.py --trace` und CMake-Option `RQT_TRACE`, Standard aus. Ohne den Schalter ist die Ausgabe bis auf ein `#include <cstdio>` unverändert.
- `serve-and-run.mjs`: `DEVTOOLS_PORT`, damit mehrere Läufe parallel gehen.
- draw ist unverändert. Änderungen in gui (`qt-backend`, `qt-backend-9.4`) und im Fork (`qt-wasm`, `qt-wasm-9.4`): Phase 8, 9 und 11.
- Paketliste `web-shim/packages.rktd` und `web-shim/tools/make-image.rkt`: Phase 10.
