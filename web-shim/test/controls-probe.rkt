;; gauge% and tab-panel% (with close buttons and reordering). Output: NOTE <what happened>, VAL <name> <value>.
(require racket/class racket/gui/base)
(define (note . l) (printf "NOTE ~s\n" l))
(define tabs%
  (class tab-panel%
    (inherit delete get-number get-selection)
    (define/override (on-close-request i) (note 'close i) (delete i) (note 'left (get-number) (get-selection)))
    (define/augment (on-reorder l) (note 'reorder l))
    ;; a key inside the panel must pass here once, not a second time as a key of the panel itself
    (define/override (on-subwindow-char r e) (when (eq? (send e get-key-code) 'escape) (note 'escape)) (super on-subwindow-char r e))
    (define/override (on-focus on?) (super on-focus on?) (note 'tabs-focus on?))
    (super-new)))
(define f (new frame% [label "controls"] [width 520] [height 400]))
(define g (new gauge% [parent f] [label "Progress"] [range 50]))
(define v (new gauge% [parent f] [label #f] [range 10] [style '(vertical)] [min-height 60]))
(define tp (new tabs% [parent f] [choices '("One" "Two" "Three && more")] [style '(can-close can-reorder)]
                [callback (lambda (t e) (note 'tab (send t get-selection) (send t get-item-label (send t get-selection))))]))
(define tx (new text% ))
(define ec (new editor-canvas% [parent tp] [editor tx]))
(define row (new horizontal-panel% [parent f] [stretchable-height #f]))
(define (button l th) (new button% [parent row] [label l] [callback (lambda _ (th))]))
(void
 (button "Gauge" (lambda ()
                   (send g set-value 25) (send v set-value 10) (printf "VAL gauge ~s\n" (list (send g get-value) (send g get-range)))
                   (send g set-range 20) (printf "VAL shrunk ~s\n" (list (send g get-value) (send g get-range)))))
 (button "Append" (lambda () (send tp append "New") (send tp set-selection (sub1 (send tp get-number))) (printf "VAL appended ~s\n" (send tp get-selection))))
 (button "Rename" (lambda () (send tp set-item-label 0 "Renamed") (printf "VAL renamed ~s\n" (send tp get-item-label 0))))
 (button "Set" (lambda () (send tp set '("X" "Y")) (printf "VAL set ~s\n" (list (send tp get-number) (send tp get-selection)))))
 (button "Text" (lambda () (printf "VAL text ~s\n" (send tx get-text)))))
(send f show #t)
(printf "FRAME-SHOWN\n")
(yield 'wait)
