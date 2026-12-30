#lang racket/base
;; Puts together the file tree of the browser image for one profile of web-shim/packages.rktd (docs/HACKING.md §87, "Paketliste").
;;   racket make-image.rkt [options] pruefung|lehre
;; Takes the runtime files (boot files, collects) from the fork's build and the chosen packages with their dependencies from the big package
;; build, which contains every usable package of the list.  Nothing is compiled, so switching a package takes seconds.
;; The tree serves both versions: -DIMAGE_TREE (web-shim) and -DRACKET_SHARE_DIR (qt-shim/wasm).  Next to it: <out>.json, the report as data.
(require racket/cmdline racket/file racket/list racket/path racket/string racket/runtime-path json setup/dirs "packages.rkt")
(define-runtime-path top "../..")
(define (from-top . p) (simplify-path (path->complete-path (apply build-path top p))))
(define payload (from-top "qt-shim/build/share-94-all"))
(define runtime (from-top "third_party/racket-wasm-backend/.work/racket/racket"))
(define out #f)
(define all? #f)
(define report-only? #f)
(define-runtime-path info-cache-tool "../../qt-shim/wasm/tools/make-info-cache.rkt")
(define profile
  (command-line
   #:once-each
   ["--payload" d "unpacked package build (default qt-shim/build/share-94-all)" (set! payload (path->complete-path d))]
   ["--runtime" d "racket directory of the fork's build tree" (set! runtime (path->complete-path d))]
   ["--out" d "tree to write (default web-shim/build/image-94-em5-<profile>/tree)" (set! out (path->complete-path d))]
   ["--all" "every usable package of the list, for tests" (set! all? #t)]
   ["--report" "only print the report" (set! report-only? #t)]
   #:args ([name "?"])
   (define p (string->symbol name))
   (cond [all? 'alles]
         [(memq p profiles) p]
         [else (raise-user-error (format "Profil ~a gibt es nicht, möglich sind: ~a" name (string-join (map symbol->string profiles) ", ")))])))
(unless out (set! out (from-top (format "web-shim/build/image-94-em5-~a/tree" profile))))

(define entries (read-packages))
(define chosen (for/list ([e entries] #:when (if all? (not (entry-reason e)) (hash-ref (entry-on e) profile))) (entry-name e)))
(define pkgs-dir (build-path payload "share" "pkgs"))
(unless (directory-exists? pkgs-dir) (raise-user-error (format "Kein Paket-Build in ~a (HACKING §87, „Paketliste“)" payload)))
(define (present? p) (directory-exists? (build-path pkgs-dir p)))

;; `deps` of a package from the info.rkt in the image.  Read as data: getinfo would try the image's tpb32l bytecode.
(define (deps-of p)
  (define form (parameterize ([read-accept-reader #f]) (call-with-input-file (build-path pkgs-dir p "info.rkt") read)))
  (define (find x)
    (cond [(and (pair? x) (eq? (car x) 'define) (pair? (cdr x)) (eq? (cadr x) 'deps)) (let ([v (caddr x)]) (if (eq? (car v) 'quote) (cadr v) (raise-user-error (format "~a: deps nicht verstanden" p))))]
          [(list? x) (ormap find x)]
          [else #f]))
  ;; platform-specific dependencies are native libraries of the desktop
  (for/list ([d (or (find form) '())] #:unless (and (pair? d) (memq '#:platform d))) (if (pair? d) (car d) d)))
(define always '("base" "racket" "racket-lib"))   ; in /pkgs or the core collections

(for ([p chosen] #:unless (present? p))
  (raise-user-error (format "~a fehlt im Paket-Build: Namen prüfen oder den Paket-Build neu starten (HACKING §87, „Paketliste“)" p)))
;; package -> the package that brought it in first
(define wanted-by
  (let loop ([todo (map (lambda (p) (cons p #f)) chosen)] [seen (hash)])
    (cond [(null? todo) seen]
          [(or (member (caar todo) always) (hash-has-key? seen (caar todo))) (loop (cdr todo) seen)]
          [(not (present? (caar todo))) (raise-user-error (format "~a braucht ~a, das im Paket-Build fehlt" (cdar todo) (caar todo)))]
          [else (loop (append (cdr todo) (map (lambda (d) (cons d (caar todo))) (deps-of (caar todo)))) (hash-set seen (caar todo) (cdar todo)))])))
(define names (sort (hash-keys wanted-by) string<?))
(define (size-of p) (for/sum ([f (in-directory (build-path pkgs-dir p))] #:when (file-exists? f)) (file-size f)))
(define sizes (for/hash ([p names]) (values p (size-of p))))
(define (kb n) (let ([s (number->string (/ (round (/ n 100000.0)) 10.0))]) (format "~a MB" s)))
(define (pad s n) (string-append s (make-string (max 1 (- n (string-length s))) #\space)))
(define (total ps) (for/sum ([p ps]) (hash-ref sizes p)))
(define extra (sort (remove* chosen names) > #:key (lambda (p) (hash-ref sizes p))))
(define off-but-in (for/list ([e entries] #:when (member (entry-name e) extra)) (entry-name e)))

(printf "Profil ~a: ~a Pakete, ~a unkomprimiert (dazu Racket selbst)\n\nAusgewählt (~a, ~a):\n" profile (length names) (kb (total names)) (length chosen) (kb (total chosen)))
(for ([p chosen]) (printf "  ~a~a\n" (pad p 28) (kb (hash-ref sizes p))))
(printf "\nAls Abhängigkeit dabei (~a, ~a):\n" (length extra) (kb (total extra)))
(for ([p extra]) (printf "  ~a~a für ~a\n" (pad p 28) (pad (kb (hash-ref sizes p)) 9) (hash-ref wanted-by p)))
(unless (null? off-but-in)
  (printf "\nIn der Liste aus, aber trotzdem im Image, weil andere sie brauchen:\n")
  (for ([p off-but-in]) (printf "  ~afür ~a\n" (pad p 28) (hash-ref wanted-by p))))
(for ([e entries] #:when (and (entry-reason e) (member (entry-name e) names)))
  (printf "Warnung: ~a kommt über ~a mit, ist im Browser aber nicht nutzbar: ~a\n" (entry-name e) (hash-ref wanted-by (entry-name e)) (entry-reason e)))

(define (copy! from to) (make-directory* (path-only to)) (copy-directory/files from to #:keep-modify-seconds? #t))
(unless report-only?
  (when (directory-exists? out)
    (unless (file-exists? (build-path out "profile.json")) (raise-user-error (format "~a ist kein Baum dieses Werkzeugs, wird nicht überschrieben" out)))
    (delete-directory/files out))
  (make-directory* out)
  (define build (build-path runtime "src" "build" "cs" "c"))
  (for ([b '("petite" "scheme" "racket")]) (copy! (build-path build (format "~a-pbchunk.boot" b)) (build-path out (format "~a.boot" b))))
  (for ([d '("collects" "etc")]) (copy! (build-path runtime d) (build-path out d)))
  (define fonts (build-path runtime "src" "cs" "c" "wasm-fonts"))
  (copy! (build-path fonts "fonts.conf") (build-path out "etc" "fonts" "fonts.conf"))
  (copy! (build-path fonts "DejaVuSans.ttf") (build-path out "share" "fonts" "DejaVuSans.ttf"))
  (copy! (build-path payload "pkgs") (build-path out "pkgs"))
  (for ([p names]) (copy! (build-path pkgs-dir p) (build-path out "share" "pkgs" p)))
  ;; pkgs.rktd of the package build lists only base and racket-lib; it is valid for every selection
  (for ([f '("pkgs.rktd" ".LOCKpkgs.rktd")] #:when (file-exists? (build-path pkgs-dir f))) (copy! (build-path pkgs-dir f) (build-path out "share" "pkgs" f)))
  ;; a link is (collection-or-root (#"pkgs" #"<package>" ...)); links to anything else stay
  (define links
    (for/list ([l (file->value (build-path payload "share" "links.rktd"))]
               #:unless (let ([p (cadr l)]) (and (list? p) (equal? (car p) #"pkgs") (not (member (bytes->string/utf-8 (cadr p)) names)))))
      l))
  (write-to-file links (build-path out "share" "links.rktd"))
  (parameterize ([current-command-line-arguments (vector (path->string (find-share-dir)) (path->string out))]) (dynamic-require info-cache-tool #f))
  (with-output-to-file (build-path out "profile.json")
    (lambda () (write-json (hasheq 'profile (symbol->string profile) 'selected chosen 'dependencies extra 'offButIncluded off-but-in
                                   'listed (map entry-name entries)
                                   'notUsable (for/list ([e entries] #:when (entry-reason e)) (entry-name e)) 'packageBytes (total names)))))
  (printf "\nBaum: ~a\n" out))
