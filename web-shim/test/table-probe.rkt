;; list-box% with several columns. Output: NOTE (<what> <value> ...), VAL <name> <value>.
(require racket/class racket/gui/base)
(define f (new frame% [label "table"] [width 560] [height 420]))
(define (note . l) (printf "NOTE ~s\n" l))
(define lb
  (new list-box% [parent f] [label #f] [choices '("b" "a" "c")] [columns '("Name" "Size" "Note")]
       [style '(multiple column-headers clickable-headers reorderable-headers variable-columns)]
       [callback (lambda (l e) (if (is-a? e column-control-event%) (note 'column (send e get-column)) (note (send e get-event-type) (send l get-selections))))]))
(send lb set '("b" "a" "c") '("2" "10" "3") '("two" "a long remark that does not fit" "three"))
(define plain (new list-box% [parent f] [label #f] [choices '()] [columns '("One" "Two")] [style '(single)]))
(send plain set (for/list ([i 40]) (format "row ~a" i)) (for/list ([i 40]) (number->string (* i i))))
(define bar (new horizontal-panel% [parent f] [stretchable-height #f]))
(define (state) (note 'order (send lb get-column-order) 'width (call-with-values (lambda () (send lb get-column-width 0)) list) 'cell (for/list ([i (send lb get-number)]) (send lb get-string i))))
(define-syntax-rule (act l e ...) (new button% [parent bar] [label l] [callback (lambda _ e ... (void))]))
(void
 (act "State" (state))
 (act "Width" (send lb set-column-width 0 150 50 200) (state))
 (act "Order" (send lb set-column-order '(2 0 1)) (state))
 (act "Cell" (send lb set-string 1 "changed" 2) (send lb set-column-label 1 "Bytes"))
 (act "Add" (send lb append "d") (send lb append-column "New") (send lb set-string 3 "x" 3) (send lb delete 0))
 (act "Drop col" (send lb delete-column 1) (state))
 (act "Select" (send lb set-selection 2) (note 'sel (send lb get-selections)))
 (act "Last" (send plain set-first-visible-item 35) (send plain select 39)
      (note 'plain (send plain get-selection) (send plain get-first-visible-item) (send plain number-of-visible-items))))
(send f show #t)
(printf "FRAME-SHOWN\n")
(yield 'wait)
