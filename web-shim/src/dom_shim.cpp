// DOM implementation of the shim_* contract (docs/2026-12-30_prompt.md): runs on the browser main thread, reached from Racket
// through the generated W_shim_* proxies. Everything not defined here is a logging stub (tools/gen-stubs.py).
#include <cstdio>
#include <emscripten.h>
#include "shim_types.h"

// dom-shim.js calls back through these; `fn` is a trampoline of the generated proxy layer, which only enqueues (Regel 2).
extern "C" {
EMSCRIPTEN_KEEPALIVE void dom_call_0(void (*fn)(void*), void* ud) { fn(ud); }
EMSCRIPTEN_KEEPALIVE void dom_call_1(void (*fn)(void*, int), void* ud, int a) { fn(ud, a); }
EMSCRIPTEN_KEEPALIVE void dom_call_2(void (*fn)(void*, int, int), void* ud, int a, int b) { fn(ud, a, b); }
}

// A handle is the widget's number in dom-shim.js; 0 means failure, as with a null pointer.
#define HANDLE(expr) reinterpret_cast<void*>(static_cast<intptr_t>(expr))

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

// ---- windows --------------------------------------------------------------------------------------------------------------
void* shim_window_create(shim_callback_t close_cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.windowCreate($0, $1); }, close_cb, ud)); }
void shim_window_destroy(void* win) { EM_ASM({ DomShim.remove($0); }, win); }
void* shim_window_get_content_widget(void* win) { return HANDLE(EM_ASM_INT({ return DomShim.windowContent($0); }, win)); }
void shim_window_set_title(void* win, const char* title) { EM_ASM({ DomShim.windowTitle($0, UTF8ToString($1)); }, win, title); }
void shim_window_set_style_flags(void* win, int flags) { EM_ASM({ DomShim.windowStyle($0, $1); }, win, flags); }
void shim_window_set_size(void* win, int w, int h) { EM_ASM({ DomShim.windowSize($0, $1, $2); }, win, w, h); }
void shim_window_set_size_limits(void* win, int min_w, int min_h, int max_w, int max_h)
{
    EM_ASM({ DomShim.windowLimits($0, $1, $2, $3, $4); }, win, min_w, min_h, max_w, max_h);
}
void shim_window_show(void* win, int visible) { EM_ASM({ DomShim.windowShow($0, $1); }, win, visible); }
int shim_window_get_pos(void* win, int* out)
{
    out[0] = EM_ASM_INT({ return DomShim.windowX($0); }, win);
    out[1] = EM_ASM_INT({ return DomShim.windowY($0); }, win);
    return 1;
}
void shim_window_set_resize_cb(void* win, shim_resize_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'resize', $1, $2); }, win, cb, ud); }
void shim_window_set_move_cb(void* win, shim_resize_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'move', $1, $2); }, win, cb, ud); }
int shim_window_set_activate_cb(void* win, shim_focus_cb_t cb, void* ud)
{
    EM_ASM({ DomShim.setCb($0, 'activate', $1, $2); }, win, cb, ud);
    return 1;
}

// ---- any widget -----------------------------------------------------------------------------------------------------------
void shim_widget_set_geometry(void* widget, int x, int y, int w, int h) { EM_ASM({ DomShim.geometry($0, $1, $2, $3, $4); }, widget, x, y, w, h); }
void shim_widget_get_size_hint(void* widget, int* out_w, int* out_h)
{
    // both values from one measurement; sizes are far below 2^15
    const int wh = EM_ASM_INT({ var s = DomShim.sizeHint($0); return (s[0] << 16) | s[1]; }, widget);
    *out_w = wh >> 16;
    *out_h = wh & 0xFFFF;
}
void shim_widget_set_visible(void* widget, int visible) { EM_ASM({ DomShim.visible($0, $1); }, widget, visible); }
void shim_widget_set_enabled(void* widget, int enabled) { EM_ASM({ DomShim.enabled($0, $1); }, widget, enabled); }
void shim_widget_set_focus(void* widget) { EM_ASM({ DomShim.focus($0); }, widget); }
void shim_widget_client_to_screen(void* widget, int x, int y, int* out_x, int* out_y)
{
    *out_x = EM_ASM_INT({ return DomShim.screenX($0, $1); }, widget, x);
    *out_y = EM_ASM_INT({ return DomShim.screenY($0, $1); }, widget, y);
}
void shim_widget_set_nav_key_cb(void* w, shim_nav_key_cb_t cb, void* ud) { EM_ASM({ DomShim.watchNavKeys($0, $1, $2); }, w, cb, ud); }
void shim_widget_set_focus_cb(void* w, shim_focus_cb_t cb, void* ud) { EM_ASM({ DomShim.watchFocus($0, $1, $2); }, w, cb, ud); }

// ---- panel, button, label -------------------------------------------------------------------------------------------------
void* shim_panel_create(void* parent_widget, int border) { return HANDLE(EM_ASM_INT({ return DomShim.panelCreate($0, $1); }, parent_widget, border)); }
void* shim_button_create(void* parent_widget, const char* label, shim_callback_t click_cb, void* ud)
{
    return HANDLE(EM_ASM_INT({ return DomShim.buttonCreate($0, UTF8ToString($1), $2, $3); }, parent_widget, label, click_cb, ud));
}
void shim_button_destroy(void* btn_ptr) { EM_ASM({ DomShim.remove($0); }, btn_ptr); }
void shim_button_set_label(void* btn_ptr, const char* label) { EM_ASM({ DomShim.buttonLabel($0, UTF8ToString($1)); }, btn_ptr, label); }
void* shim_label_create(void* parent_widget, const char* text)
{
    return HANDLE(EM_ASM_INT({ return DomShim.labelCreate($0, UTF8ToString($1)); }, parent_widget, text));
}
void shim_label_set_text(void* label_ptr, const char* text) { EM_ASM({ DomShim.labelText($0, UTF8ToString($1)); }, label_ptr, text); }

}  // extern "C"
