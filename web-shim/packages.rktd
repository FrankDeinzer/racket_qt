;; Pakete im Browser-Image: die einzige Stelle, an der ausgewählt wird (für die Web- und die Qt-Version).
;;
;; Zeile:   (Paketname        Prüfung Lehre  "Beschreibung")
;;          on = drin, off = nicht drin.  Danach das Image neu zusammenstellen und den Build starten, etwa 1 Minute:
;;            racket web-shim/tools/make-image.rkt pruefung        (oder: lehre)
;;          Ablauf und Bericht: docs/HACKING.md §87, „Paketliste“.
;;
;; - Abhängigkeiten kommen von selbst mit und müssen hier nicht stehen.  Deshalb kann ein Paket mit „off“ trotzdem im Image sein;
;;   der Bericht nennt dann, wer es braucht.
;; - Alle Pakete ohne „nicht-nutzbar“ stecken im Grund-Image, Umschalten braucht keinen neuen Paket-Build.
;;   Ein NEUES Paket in dieser Liste braucht einmal einen neuen Paket-Build.
;; - (nicht-nutzbar "Grund"): läuft im Browser nicht, lässt sich nicht einschalten.
;; - Namen mit -lib verwenden, wo es sie gibt: das Paket ohne -lib zieht die Dokumentation mit.
;; - Immer dabei, weil DrRacket sie braucht: u. a. typed-racket-lib, rackunit-lib, scribble-lib, pict-lib, images-lib, data-lib, db-lib, web-server-lib.
;;
;; VORLÄUFIG: Der Inhalt des Prüfungsprofils ist noch nicht bestätigt.
(
 ;;                          Prüfung Lehre
 ;; --- Grundlage ---
 (drracket                   on      on    "DrRacket mit Check Syntax, Debugger und Macro Stepper")

 ;; --- Einführung in die Programmierung ---
 (htdp-lib                   on      on    "How to Design Programs: Lehrsprachen, 2htdp/image, big-bang, htdp/matrix")
 (deinprogramm-tool          off     on    "Schreibe Dein Programm!: Lehrsprachen im Sprachdialog")
 (picturing-programs         off     on    "Picturing Programs: Bildbearbeitung und Animationen")
 (realm                      off     on    "Beispielprogramme zu Realm of Racket")

 ;; --- Mathematik und Grafik ---
 (math-lib                   on      on    "math: Matrizen, Statistik, Zahlentheorie, große Gleitkommazahlen")
 (plot-gui-lib               off     on    "plot: Funktionsgraphen und Diagramme, auch 3D")
 (plot-compat                off     off   "plot in der Schnittstelle vor Version 5.2")
 (slideshow-lib              off     on    "Bilder aus Text und Formen (slideshow/pict), Präsentationen")
 (slideshow-plugin           off     off   "Menüeinträge von Slideshow in DrRacket")

 ;; --- Programmiersprachen und Semantik ---
 (redex-gui-lib              off     on    "Redex: Reduktionssemantiken definieren, testen und zeichnen")
 (redex-examples             off     off   "Beispiele zu Redex")
 (plai-lib                   off     on    "Programming Languages: Application and Interpretation")
 (eopl                       off     on    "Essentials of Programming Languages")
 (lazy                       off     on    "Racket mit verzögerter Auswertung")
 (datalog                    off     on    "Logische Datenbanksprache Datalog")
 (racklog                    off     on    "Prolog, eingebettet in Racket")
 (frtime                     off     on    "Funktional-reaktive Programmierung")
 (algol60                    off     on    "Algol 60")
 (swindle                    off     off   "Objektsystem nach dem Vorbild von CLOS")
 (r5rs-lib                   off     on    "Scheme-Standard R5RS")
 (srfi-lib                   off     on    "Scheme-Erweiterungen (SRFI)")
 (typed-racket-compatibility off     off   "Alte Namen von Typed Racket (typed-scheme)")

 ;; --- Werkzeuge ---
 (data-enumerate-lib         off     on    "Aufzählungen von Datenstrukturen (data/enumerate)")
 (sequence-tools-lib         off     off   "Zusätzliche Listen- und Folgenfunktionen")
 (preprocessor               off     off   "Textpräprozessoren mztext und mzpp")
 (rackunit-plugin-lib        off     off   "Anzeige von RackUnit-Ergebnissen in DrRacket")
 (contract-profile           off     off   "Laufzeitkosten von Contracts messen")
 (optimization-coach         off     off   "Hinweise zu Compiler-Optimierungen in DrRacket")
 (future-visualizer          off     off   "Grafische Auswertung von Futures")

 ;; --- im Browser nicht nutzbar ---
 (r6rs-lib                   off     off   "Scheme-Standard R6RS"                 (nicht-nutzbar "sucht Bibliotheken anhand ihrer Quelldateien, das Image enthält nur Bytecode"))
 (sgl                        off     off   "OpenGL-Bindung"                       (nicht-nutzbar "es gibt keine OpenGL-Bibliothek im Image"))
 (games                      off     off   "Spielesammlung"                       (nicht-nutzbar "braucht OpenGL (sgl)"))
 (readline-lib               off     off   "Zeileneditor im Terminal"             (nicht-nutzbar "es gibt kein Terminal und keine readline-Bibliothek"))
 (expeditor-lib              off     off   "Ausdruckseditor im Terminal"          (nicht-nutzbar "es gibt kein Terminal"))
 (xrepl-lib                  off     off   "Erweiterte REPL im Terminal"          (nicht-nutzbar "es gibt kein Terminal"))
 (cext-lib                   off     off   "C-Erweiterungen übersetzen"           (nicht-nutzbar "startet einen C-Compiler"))
 (make                       off     off   "Bauregeln nach Zeitstempeln"          (nicht-nutzbar "hängt von cext-lib ab"))
 (slatex                     off     off   "Scheme-Code in LaTeX"                 (nicht-nutzbar "startet LaTeX"))
 (distributed-places-lib     off     off   "Verteiltes Rechnen"                   (nicht-nutzbar "braucht Netzwerkverbindungen und eigene Prozesse"))
 (mysterx                    off     off   "COM-Steuerelemente"                   (nicht-nutzbar "nur unter Windows"))
)
