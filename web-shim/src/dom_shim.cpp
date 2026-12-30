// DOM implementation of the shim_* contract (docs/2026-12-30_prompt.md): runs on the browser main thread, reached from Racket
// through the generated W_shim_* proxies. Everything not defined here is a logging stub (tools/gen-stubs.py).
#include <cstdio>
#include <emscripten.h>
#include "shim_types.h"

extern "C" {

const char* shim_version(void) { return "domshim 0.0.1"; }

void shim_app_init(void) {}

// ---- environment ----------------------------------------------------------------------------------------------------------
// One font for both sides: Racket measures with Cairo/Pango (DejaVu Sans is the only font in the image), the browser draws the
// controls itself. The CSS of the widgets must use the same family and size.
const char* shim_control_font_face(void) { return "DejaVu Sans"; }
int shim_control_font_size(int* is_pixels) { *is_pixels = 1; return 13; }
int shim_double_click_time(void) { return 500; }

// The page is the only "screen".
int shim_screen_count() { return 1; }
int shim_screen_geometry(int num, int* out)
{
    if (num != 0) return 0;
    out[0] = out[1] = 0;
    out[2] = EM_ASM_INT({ return window.innerWidth; });
    out[3] = EM_ASM_INT({ return window.innerHeight; });
    return 1;
}

}  // extern "C"
