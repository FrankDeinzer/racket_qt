#lang racket/base
;; Reads web-shim/packages.rktd, the one place where the packages of the browser image are chosen (docs/HACKING.md §87, "Paketliste").
;; Used by make-image.rkt and by qt-shim/wasm/app/app.rkt (the package build contains every usable entry).
(require racket/list racket/runtime-path)
(provide profiles read-packages usable-names (struct-out entry))
(define-runtime-path default-file "../packages.rktd")
(define profiles '(pruefung lehre))
;; on: profile -> boolean; reason: why it cannot run in a browser, or #f
(struct entry (name on description reason))

(define (read-packages [file default-file])
  (define (bad fmt . args) (raise-user-error (format "~a: ~a" file (apply format fmt args))))
  (define forms (call-with-input-file file read))
  (unless (list? forms) (bad "eine Liste von Paketzeilen erwartet"))
  (define es
    (for/list ([f forms])
      (define (flag x) (case x [(on) #t] [(off) #f] [else (bad "on oder off erwartet, nicht ~s, in ~s" x f)]))
      (unless (and (list? f) (<= 4 (length f) 5) (symbol? (car f)) (string? (cadddr f)))
        (bad "Zeile nicht verstanden (Name Prüfung Lehre \"Beschreibung\"): ~s" f))
      (define reason
        (and (= (length f) 5)
             (let ([r (fifth f)])
               (if (and (list? r) (= (length r) 2) (eq? (car r) 'nicht-nutzbar) (string? (cadr r))) (cadr r) (bad "(nicht-nutzbar \"Grund\") erwartet: ~s" r)))))
      (define e (entry (symbol->string (car f)) (hash 'pruefung (flag (cadr f)) 'lehre (flag (caddr f))) (cadddr f) reason))
      (when (and reason (ormap values (hash-values (entry-on e)))) (bad "~a lässt sich nicht einschalten: ~a" (entry-name e) reason))
      e))
  (define twice (check-duplicates (map entry-name es)))
  (when twice (bad "~a steht doppelt in der Liste" twice))
  es)

(define (usable-names [es (read-packages)]) (for/list ([e es] #:unless (entry-reason e)) (entry-name e)))
