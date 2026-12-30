// Racket CS in the browser with the DOM shim, no Qt. main() returns at once; the runtime stays alive (EXIT_RUNTIME=0) and the
// browser main thread keeps serving the proxied shim_* calls. Racket (the fork's main_em.c, main renamed) runs in a pthread.
#include <emscripten.h>
#include <pthread.h>
#include <cstdio>
#include <cstdlib>

extern "C" int racket_em_main(int argc, char** argv);

static void* racket_thread(void*) {
    // The spike runs the unchanged wx/qt backend on top of the DOM shim.
    setenv("PLT_QT", "1", 1);
    static char a0[] = "racket", a1[] = "-I", a2[] = "racket/base", a3[] = "-e", a4[] = "(load \"/app/main.rkt\")";
    char* argv[] = { a0, a1, a2, a3, a4, nullptr };
    int rc = racket_em_main(5, argv);
    fprintf(stderr, "racket_em_main returned %d\n", rc);
    return nullptr;
}

int main() {
    pthread_attr_t attr;
    pthread_attr_init(&attr);
    pthread_attr_setstacksize(&attr, 16 * 1024 * 1024);
    pthread_t th;
    if (pthread_create(&th, &attr, racket_thread, nullptr) != 0) fprintf(stderr, "pthread_create failed\n");
    // Marker for qt-shim/wasm/tools/serve-and-run.mjs.
    EM_ASM({ document.title = 'BENCH-DONE'; });
    return 0;
}
