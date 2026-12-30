// DOM implementation of the shim_* contract (docs/2026-12-30_prompt.md): runs on the browser main thread, reached from Racket
// through the generated W_shim_* proxies. Everything not defined here is a logging stub (tools/gen-stubs.py).
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include <emscripten.h>
#include "shim_types.h"

// dom-shim.js calls back through these; `fn` is a trampoline of the generated proxy layer, which only enqueues (Regel 2).
extern "C" {
EMSCRIPTEN_KEEPALIVE void dom_call_0(void (*fn)(void*), void* ud) { fn(ud); }
EMSCRIPTEN_KEEPALIVE void dom_call_s(void (*fn)(void*, const char*), void* ud, const char* s) { fn(ud, s); }
EMSCRIPTEN_KEEPALIVE void dom_call_1(void (*fn)(void*, int), void* ud, int a) { fn(ud, a); }
EMSCRIPTEN_KEEPALIVE void dom_call_2(void (*fn)(void*, int, int), void* ud, int a, int b) { fn(ud, a, b); }
EMSCRIPTEN_KEEPALIVE void dom_call_3(void (*fn)(void*, int, int, int), void* ud, int a, int b, int c) { fn(ud, a, b, c); }
EMSCRIPTEN_KEEPALIVE void dom_call_4(void (*fn)(void*, int, int, int, int), void* ud, int a, int b, int c, int d) { fn(ud, a, b, c, d); }
EMSCRIPTEN_KEEPALIVE void dom_call_5(void (*fn)(void*, int, int, int, int, int), void* ud, int a, int b, int c, int d, int e) { fn(ud, a, b, c, d, e); }
}

// A handle is the widget's number in dom-shim.js; 0 means failure, as with a null pointer.
#define HANDLE(expr) reinterpret_cast<void*>(static_cast<intptr_t>(expr))

extern "C" {

const char* shim_version(void) { return "domshim 0.0.1"; }

void shim_app_init(void) {}
// The page has no "quit" of its own; closing the tab ends everything.
void shim_app_set_quit_cb(quit_cb_t, void*) {}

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
void shim_window_set_owner(void* child, void* owner) { EM_ASM({ DomShim.windowOwner($0, $1); }, child, owner); }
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

void shim_window_maximize(void* win, int on) { EM_ASM({ DomShim.maximize($0, $1); }, win, on); }
int shim_window_is_maximized(void* win) { return EM_ASM_INT({ return DomShim.isMaximized($0); }, win); }
void shim_window_fullscreen(void* win, int on) { EM_ASM({ DomShim.fullscreen($0, $1); }, win, on); }
int shim_window_is_fullscreen(void* win) { return EM_ASM_INT({ return DomShim.isFullscreen($0); }, win); }
// There is no task bar to bring a minimized window back from, so these stay without effect.
void shim_window_iconize(void*, int) {}
int shim_window_is_iconized(void*) { return 0; }
int shim_window_set_icon(void*, const uint8_t*, int, int, int) { return 1; }
void shim_display_set_changed_cb(shim_display_cb_t cb, void* ud) { EM_ASM({ DomShim.onDisplayChange($0, $1); }, cb, ud); }
int shim_screen_available_geometry(int, int*) { return 0; }   // same as the full geometry

// ---- file dialog (dom-files.js); mode 0 open, 1 save, 2 directory, 3 several files ------------------------------------------
void shim_file_dialog_create_ex(void* parent_widget, int mode, const char* caption, const char* directory, const char* filename, const char* extension,
                                const char* filter, shim_file_dialog_cb_t cb, void* ud)
{
    EM_ASM({ DomShim.fileDialog($0, $1, UTF8ToString($2), UTF8ToString($3), UTF8ToString($4), UTF8ToString($5), UTF8ToString($6), $7, $8); },
           parent_widget, mode, caption, directory, filename, extension, filter, cb, ud);
}
void shim_file_dialog_create(void* parent_widget, int save, const char* caption, const char* directory, const char* filename, const char* extension,
                             const char* filter, shim_file_dialog_cb_t cb, void* ud)
{
    shim_file_dialog_create_ex(parent_widget, save, caption, directory, filename, extension, filter, cb, ud);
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
int shim_button_set_icon(void* btn_ptr, const uint8_t* src, int w, int h, int right)
{
    EM_ASM({ DomShim.buttonIcon($0, HEAPU8, $1, $2, $3, $4); }, btn_ptr, src, w, h, right);
    return 1;
}
void* shim_label_create(void* parent_widget, const char* text)
{
    return HANDLE(EM_ASM_INT({ return DomShim.labelCreate($0, UTF8ToString($1)); }, parent_widget, text));
}
void shim_label_set_text(void* label_ptr, const char* text) { EM_ASM({ DomShim.labelText($0, UTF8ToString($1)); }, label_ptr, text); }

// ---- canvas ---------------------------------------------------------------------------------------------------------------
void* shim_canvas_create(void* parent_widget, shim_callback_t expose_cb, void* ud)
{
    return HANDLE(EM_ASM_INT({ return DomShim.canvasCreate($0, $1, $2); }, parent_widget, expose_cb, ud));
}
void shim_canvas_destroy(void* canvas_ptr) { EM_ASM({ DomShim.remove($0); }, canvas_ptr); }
void shim_canvas_set_mouse_cb(void* canvas_ptr, shim_mouse_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'mouse', $1, $2); }, canvas_ptr, cb, ud); }
void shim_canvas_set_key_cb(void* canvas_ptr, shim_key_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'key', $1, $2); }, canvas_ptr, cb, ud); }
void shim_canvas_set_focus_cb(void* canvas_ptr, shim_focus_cb_t cb, void* ud) { EM_ASM({ DomShim.watchFocus($0, $1, $2); }, canvas_ptr, cb, ud); }
void shim_canvas_set_wheel_cb(void* canvas_ptr, shim_wheel_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'wheel', $1, $2); }, canvas_ptr, cb, ud); }
void shim_widget_set_no_focus(void* widget) { EM_ASM({ DomShim.canvasPolicy($0, 'none'); }, widget); }
void shim_widget_set_tab_focus(void* widget, int on) { EM_ASM({ DomShim.canvasPolicy($0, $1 ? 'tab' : 'click'); }, widget, on); }
int shim_canvas_get_width(void* canvas_ptr) { return EM_ASM_INT({ return DomShim.width($0); }, canvas_ptr); }
int shim_canvas_get_height(void* canvas_ptr) { return EM_ASM_INT({ return DomShim.height($0); }, canvas_ptr); }
void shim_canvas_request_repaint(void* canvas_ptr) { EM_ASM({ DomShim.repaint($0); }, canvas_ptr); }

// ImageData wants straight-alpha R,G,B,A bytes; `px` yields one premultiplied source pixel as 0xAARRGGBB.
static uint32_t to_rgba(uint32_t p)
{
    uint32_t a = p >> 24, r = (p >> 16) & 0xFF, g = (p >> 8) & 0xFF, b = p & 0xFF;
    if (a != 0 && a != 255) {
        r = (r * 255 + a / 2) / a; g = (g * 255 + a / 2) / a; b = (b * 255 + a / 2) / a;
        if (r > 255) r = 255;
        if (g > 255) g = 255;
        if (b > 255) b = 255;
    }
    return (a << 24) | (b << 16) | (g << 8) | r;   // little endian: R first in memory
}
static std::vector<uint32_t> rgba;   // main thread only
static void hand_over(void* canvas_ptr, int w, int h, double t0)
{
    EM_ASM({ DomShim.blit($0, HEAPU8, $1 >>> 0, $2, $3, $4); }, canvas_ptr, rgba.data(), w, h, emscripten_get_now() - t0);
}

// Straight from a Cairo ARGB32 surface (native-endian, premultiplied); border = the 1 px frame of 'border canvases.
void shim_canvas_blit_native(void*          canvas_ptr,
                             const uint8_t* src,
                             int w, int h, int stride, int opaque, int border)
{
    if (w <= 0 || h <= 0) return;
    const double t0 = emscripten_get_now();
    rgba.resize((size_t)w * h);
    for (int y = 0; y < h; y++) {
        const uint32_t* s = reinterpret_cast<const uint32_t*>(src + (ptrdiff_t)y * stride);
        uint32_t*       d = rgba.data() + (size_t)y * w;
        if (opaque) for (int x = 0; x < w; x++) d[x] = 0xFF000000u | ((s[x] & 0xFF) << 16) | (s[x] & 0xFF00) | ((s[x] >> 16) & 0xFF);
        else        for (int x = 0; x < w; x++) d[x] = to_rgba(s[x]);
    }
    if (border) {
        const uint32_t gray = 0xFF767676u;
        for (int x = 0; x < w; x++) rgba[x] = rgba[(size_t)(h - 1) * w + x] = gray;
        for (int y = 0; y < h; y++) rgba[(size_t)y * w] = rgba[(size_t)y * w + w - 1] = gray;
    }
    hand_over(canvas_ptr, w, h, t0);
}

// The general path: premultiplied A,R,G,B bytes.
void shim_canvas_blit_argb(void*          canvas_ptr,
                           const uint8_t* src,
                           int w, int h, int stride)
{
    if (w <= 0 || h <= 0) return;
    const double t0 = emscripten_get_now();
    rgba.resize((size_t)w * h);
    for (int y = 0; y < h; y++) {
        const uint8_t* s = src + (ptrdiff_t)y * stride;
        for (int x = 0; x < w; x++, s += 4)
            rgba[(size_t)y * w + x] = to_rgba((uint32_t(s[0]) << 24) | (uint32_t(s[1]) << 16) | (uint32_t(s[2]) << 8) | s[3]);
    }
    hand_over(canvas_ptr, w, h, t0);
}

// ---- scrollbar ------------------------------------------------------------------------------------------------------------
void* shim_scrollbar_create(void* parent_widget, int vertical, shim_callback_t changed_cb, void* ud)
{
    return HANDLE(EM_ASM_INT({ return DomShim.scrollbarCreate($0, $1, $2, $3); }, parent_widget, vertical, changed_cb, ud));
}
void shim_scrollbar_set_range(void* sb_ptr, int max, int page, int step) { EM_ASM({ DomShim.scrollRange($0, $1, $2, $3); }, sb_ptr, max, page, step); }
void shim_scrollbar_set_value(void* sb_ptr, int v) { EM_ASM({ DomShim.scrollValue($0, $1); }, sb_ptr, v); }
int shim_scrollbar_get_value(void* sb_ptr) { return EM_ASM_INT({ return DomShim.scrollGet($0); }, sb_ptr); }

// ---- mouse ----------------------------------------------------------------------------------------------------------------
void* shim_cursor_create_standard(const char* name) { return HANDLE(EM_ASM_INT({ return DomShim.cursorCreate(UTF8ToString($0)); }, name)); }
void* shim_cursor_create_from_argb(const uint8_t* src, int w, int h, int hot_x, int hot_y)
{
    return HANDLE(EM_ASM_INT({ return DomShim.cursorPicture(HEAPU8, $0, $1, $2, $3, $4); }, src, w, h, hot_x, hot_y));
}
void shim_widget_set_cursor(void* widget, void* cursor) { EM_ASM({ DomShim.cursorSet($0, $1); }, widget, cursor); }
void shim_widget_unset_cursor(void* widget) { EM_ASM({ DomShim.cursorSet($0, -1); }, widget); }
void shim_get_mouse_state(int* out_x, int* out_y, int* out_flags)
{
    *out_x = EM_ASM_INT({ return DomShim.pointerX(); });
    *out_y = EM_ASM_INT({ return DomShim.pointerY(); });
    *out_flags = EM_ASM_INT({ return DomShim.pointerFlags(); });
}

// ---- clipboard (text lives in dom-shim.js; mode 1 = X11 selection, does not exist here) ------------------------------------
void shim_clipboard_set_text(const char* utf8, int mode) { if (!mode) EM_ASM({ DomShim.clipboardWrite(UTF8ToString($0)); }, utf8 ? utf8 : ""); }
const char* shim_clipboard_get_text(int mode)
{
    static char* out = nullptr;   // valid until the next call, like shim.cpp
    if (mode) return "";
    free(out);
    out = static_cast<char*>(EM_ASM_PTR({ return stringToNewUTF8(DomShim.clipboardRead()); }));
    return out;
}
int shim_clipboard_supports_selection(void) { return 0; }
int shim_clipboard_has_text(int mode) { return mode ? 0 : EM_ASM_INT({ return DomShim.clipboardRead() ? 1 : 0; }); }
void shim_wasm_set_selection(const char* utf8) { EM_ASM({ DomShim.setSelection(UTF8ToString($0)); }, utf8 ? utf8 : ""); }

// ---- keyboard: the "keycode" of a letter chord is its capital (dom-keys.js), level 1 = with Shift --------------------------
int shim_key_keysym(int keycode, int level) { return keycode >= 'A' && keycode <= 'Z' ? (level ? keycode : keycode + 32) : 0; }

// ---- menus ----------------------------------------------------------------------------------------------------------------
void* shim_menubar_create(void) { return HANDLE(EM_ASM_INT({ return DomShim.menubarCreate(); })); }
void shim_window_set_menubar(void* win, void* menubar) { EM_ASM({ DomShim.windowMenubar($0, $1); }, win, menubar); }
void shim_menubar_add_menu(void* menubar, void* menu) { EM_ASM({ DomShim.menubarAdd($0, $1); }, menubar, menu); }
void shim_menubar_enable_at(void* menubar, int pos, int on) { EM_ASM({ DomShim.menubarEnable($0, $1, $2); }, menubar, pos, on); }
void shim_menubar_remove_at(void* menubar, int pos) { EM_ASM({ DomShim.menubarRemove($0, $1); }, menubar, pos); }
void* shim_menu_create(const char* title) { return HANDLE(EM_ASM_INT({ return DomShim.menuCreate(UTF8ToString($0)); }, title)); }
void shim_menu_set_title(void* menu, const char* title) { EM_ASM({ DomShim.menuTitle($0, UTF8ToString($1)); }, menu, title); }
void shim_menu_set_about_to_show_cb(void* menu, shim_callback_t cb, void* ud) { EM_ASM({ DomShim.menuCb($0, 'show', $1, $2); }, menu, cb, ud); }
void shim_menu_set_about_to_hide_cb(void* menu, shim_callback_t cb, void* ud) { EM_ASM({ DomShim.menuCb($0, 'hide', $1, $2); }, menu, cb, ud); }
void* shim_menu_add_submenu(void* menu, const char* title, void* submenu)
{
    return HANDLE(EM_ASM_INT({ return DomShim.menuSubmenu($0, UTF8ToString($1), $2); }, menu, title, submenu));
}
void* shim_menu_add_separator(void* menu) { return HANDLE(EM_ASM_INT({ return DomShim.menuSeparator($0); }, menu)); }
void shim_menu_remove_action(void* menu, void* action) { EM_ASM({ DomShim.menuRemove($0, $1); }, menu, action); }
void shim_menu_popup(void* menu, int x, int y) { EM_ASM({ DomShim.menuPopup($0, $1, $2); }, menu, x, y); }
void* shim_action_create(void* menu, const char* label, int checkable, shim_callback_t cb, void* ud)
{
    return HANDLE(EM_ASM_INT({ return DomShim.actionCreate($0, UTF8ToString($1), $2, $3, $4); }, menu, label, checkable, cb, ud));
}
void shim_action_set_enabled(void* action, int on) { EM_ASM({ DomShim.actionEnabled($0, $1); }, action, on); }
void shim_action_set_label(void* action, const char* label) { EM_ASM({ DomShim.actionLabel($0, UTF8ToString($1)); }, action, label); }
void shim_action_set_checked(void* action, int on) { EM_ASM({ DomShim.actionChecked($0, $1); }, action, on); }
int shim_action_is_checked(void* action) { return EM_ASM_INT({ return DomShim.actionIsChecked($0); }, action); }

// ---- gauge ----------------------------------------------------------------------------------------------------------------
void* shim_gauge_create(void* parent_widget, int vertical, int range, int init_value)
{
    return HANDLE(EM_ASM_INT({ return DomShim.gaugeCreate($0, $1, $2, $3); }, parent_widget, vertical, range, init_value));
}
void shim_gauge_set_range(void* g_ptr, int range) { EM_ASM({ DomShim.gaugeRange($0, $1); }, g_ptr, range); }
int shim_gauge_get_range(void* g_ptr) { return EM_ASM_INT({ return DomShim.gaugeGetRange($0); }, g_ptr); }
void shim_gauge_set_value(void* g_ptr, int v) { EM_ASM({ DomShim.gaugeValue($0, $1); }, g_ptr, v); }
int shim_gauge_get_value(void* g_ptr) { return EM_ASM_INT({ return DomShim.gaugeGetValue($0); }, g_ptr); }

// ---- tab panel ------------------------------------------------------------------------------------------------------------
void* shim_tab_panel_create(void* parent_widget, shim_callback_t changed_cb, void* ud)
{
    return HANDLE(EM_ASM_INT({ return DomShim.tabCreate($0, $1, $2); }, parent_widget, changed_cb, ud));
}
void* shim_tab_panel_get_tabbar_widget(void* handle) { return HANDLE(EM_ASM_INT({ return DomShim.tabBar($0); }, handle)); }
void* shim_tab_panel_get_content_widget(void* handle) { return HANDLE(EM_ASM_INT({ return DomShim.tabContent($0); }, handle)); }
void shim_tab_panel_append(void* handle, const char* label) { EM_ASM({ DomShim.tabAppend($0, UTF8ToString($1)); }, handle, label); }
void shim_tab_panel_delete(void* handle, int i) { EM_ASM({ DomShim.tabDelete($0, $1); }, handle, i); }
void shim_tab_panel_set_label(void* handle, int i, const char* label) { EM_ASM({ DomShim.tabLabel($0, $1, UTF8ToString($2)); }, handle, i, label); }
void shim_tab_panel_set_selection(void* handle, int i) { EM_ASM({ DomShim.tabSelect($0, $1); }, handle, i); }
int shim_tab_panel_get_selection(void* handle) { return EM_ASM_INT({ return DomShim.tabSelected($0); }, handle); }
int shim_tab_panel_count(void* handle) { return EM_ASM_INT({ return DomShim.tabCount($0); }, handle); }
void shim_tab_panel_set_options(void* handle, int closable, int movable, shim_nav_key_cb_t close_cb, void* close_ud, shim_nav_key_cb_t move_cb, void* move_ud)
{
    EM_ASM({ DomShim.tabOptions($0, $1, $2, $3, $4, $5, $6); }, handle, closable, movable, close_cb, close_ud, move_cb, move_ud);
}

// ---- check box, radio box, choice, slider, list box, group box (dom-lists.js) ------------------------------------------------
void* shim_check_box_create(void* p, const char* label, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.checkCreate($0, UTF8ToString($1), $2, $3); }, p, label, cb, ud)); }
void shim_check_box_set_checked(void* w, int on) { EM_ASM({ DomShim.checkSet($0, $1); }, w, on); }
int shim_check_box_get_checked(void* w) { return EM_ASM_INT({ return DomShim.checkGet($0); }, w); }
void* shim_radio_box_create(void* p, int horizontal, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.radioCreate($0, $1, $2, $3); }, p, horizontal, cb, ud)); }
void shim_radio_box_append_button(void* w, const char* label) { EM_ASM({ DomShim.radioAppend($0, UTF8ToString($1)); }, w, label); }
void shim_radio_box_set_selection(void* w, int i) { EM_ASM({ DomShim.radioSet($0, $1); }, w, i); }
int shim_radio_box_get_selection(void* w) { return EM_ASM_INT({ return DomShim.radioGet($0); }, w); }
void shim_radio_box_enable_button(void* w, int i, int on) { EM_ASM({ DomShim.radioEnable($0, $1, $2); }, w, i, on); }
int shim_radio_box_button_focus(void* w, int i) { return EM_ASM_INT({ return DomShim.radioFocus($0, $1); }, w, i); }
void* shim_choice_create(void* p, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.choiceCreate($0, $1, $2); }, p, cb, ud)); }
void shim_choice_append(void* w, const char* s) { EM_ASM({ DomShim.choiceAppend($0, UTF8ToString($1)); }, w, s); }
void shim_choice_clear(void* w) { EM_ASM({ DomShim.choiceClear($0); }, w); }
void shim_choice_delete(void* w, int i) { EM_ASM({ DomShim.choiceDelete($0, $1); }, w, i); }
int shim_choice_count(void* w) { return EM_ASM_INT({ return DomShim.choiceCount($0); }, w); }
void shim_choice_set_selection(void* w, int i) { EM_ASM({ DomShim.choiceSet($0, $1); }, w, i); }
int shim_choice_get_selection(void* w) { return EM_ASM_INT({ return DomShim.choiceGet($0); }, w); }
void* shim_slider_create(void* p, int vertical, int lo, int hi, int value, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.sliderCreate($0, $1, $2, $3, $4, $5, $6); }, p, vertical, lo, hi, value, cb, ud)); }
void shim_slider_set_value(void* w, int v) { EM_ASM({ DomShim.sliderSet($0, $1); }, w, v); }
int shim_slider_get_value(void* w) { return EM_ASM_INT({ return DomShim.sliderGet($0); }, w); }
void* shim_list_box_create(void* p, int kind, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.listCreate($0, $1, $2, $3); }, p, kind, cb, ud)); }
void shim_list_box_set_activate_cb(void* w, shim_callback_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'activate', $1, $2); }, w, cb, ud); }
void shim_list_box_clear(void* w) { EM_ASM({ DomShim.listClear($0); }, w); }
void shim_list_box_append(void* w, const char* s) { EM_ASM({ DomShim.listAppend($0, UTF8ToString($1)); }, w, s); }
void shim_list_box_set_string(void* w, int i, const char* s) { EM_ASM({ DomShim.listString($0, $1, UTF8ToString($2)); }, w, i, s); }
void shim_list_box_delete(void* w, int i) { EM_ASM({ DomShim.listDelete($0, $1); }, w, i); }
int shim_list_box_count(void* w) { return EM_ASM_INT({ return DomShim.listCount($0); }, w); }
int shim_list_box_is_selected(void* w, int i) { return EM_ASM_INT({ return DomShim.listIsSelected($0, $1); }, w, i); }
void shim_list_box_select(void* w, int i, int on) { EM_ASM({ DomShim.listSelect($0, $1, $2); }, w, i, on); }
void shim_list_box_set_current(void* w, int i) { EM_ASM({ DomShim.listCurrent($0, $1); }, w, i); }
int shim_list_box_selected_count(void* w) { return EM_ASM_INT({ return DomShim.listSelectedCount($0); }, w); }
int shim_list_box_selected_at(void* w, int k) { return EM_ASM_INT({ return DomShim.listSelectedAt($0, $1); }, w, k); }
void shim_list_box_scroll_to(void* w, int i) { EM_ASM({ DomShim.listScroll($0, $1); }, w, i); }
int shim_list_box_first_visible(void* w) { return EM_ASM_INT({ return DomShim.listFirst($0); }, w); }
int shim_list_box_visible_count(void* w) { return EM_ASM_INT({ return DomShim.listVisible($0); }, w); }
void* shim_group_panel_create(void* p, const char* label) { return HANDLE(EM_ASM_INT({ return DomShim.groupCreate($0, UTF8ToString($1)); }, p, label)); }
void* shim_group_panel_get_content_widget(void* w) { return HANDLE(EM_ASM_INT({ return DomShim.groupContent($0); }, w)); }
void shim_group_panel_set_label(void* w, const char* label) { EM_ASM({ DomShim.groupLabel($0, UTF8ToString($1)); }, w, label); }
void shim_group_panel_get_content_margins(void* w, int* left, int* top, int* right, int* bottom)
{
    *left = *right = *bottom = 5;
    *top = EM_ASM_INT({ return DomShim.groupTop($0); }, w);
}

void shim_widget_reparent(void* widget, void* new_parent, int visible) { EM_ASM({ DomShim.reparent($0, $1, $2); }, widget, new_parent, visible); }
// The page around the shim decides what to do with a link (exam-host.html shows the documentation), as in shim.cpp.
void shim_wasm_open_url(const char* url)
{
    EM_ASM({
        var u = UTF8ToString($0);
        if (window.parent && window.parent !== window) window.parent.postMessage({ rqtOpenUrl: u }, '*');
        else window.open(u, '_blank');
    }, url);
}

// ---- appearance of controls -----------------------------------------------------------------------------------------------
int shim_label_set_standard_icon(void* label_ptr, int kind) { EM_ASM({ DomShim.labelIcon($0, $1); }, label_ptr, kind); return 1; }
int shim_label_set_pixmap(void* label_ptr, const uint8_t* src, int w, int h) { EM_ASM({ DomShim.labelPicture($0, HEAPU8, $1, $2, $3); }, label_ptr, src, w, h); return 1; }
int shim_label_set_color(void* label_ptr, int use, int r, int g, int b, int a)
{
    EM_ASM({ DomShim.labelColor($0, $1 ? 'rgb(' + $2 + ' ' + $3 + ' ' + $4 + ' / ' + $5 / 255 + ')' : ''); }, label_ptr, use, r, g, b, a);
    return 1;
}
int shim_widget_set_font(void* widget_ptr, const char* face, double size, int size_in_pixels, int bold, int italic, int underline)
{
    EM_ASM({ DomShim.font($0, $1 ? UTF8ToString($1) : "", $2, $3, $4, $5, $6); }, widget_ptr, face, size, size_in_pixels, bold, italic, underline);
    return 1;
}

// ---- list box with several columns (dom-listbox.js); rows and selection are shared with the simple one ---------------------
void* shim_list_tree_create(void* p, int kind, int ncols, shim_callback_t cb, void* ud) { return HANDLE(EM_ASM_INT({ return DomShim.treeCreate($0, $1, $2, $3, $4); }, p, kind, ncols, cb, ud)); }
void shim_list_tree_set_headers_visible(void* w, int on) { EM_ASM({ DomShim.treeHead($0, $1); }, w, on); }
void shim_list_tree_set_sections_movable(void* w, int on) { EM_ASM({ DomShim.treeMovable($0, $1); }, w, on); }
void shim_list_tree_set_header_clicked_cb(void* w, shim_header_click_cb_t cb, void* ud) { EM_ASM({ DomShim.treeClickable($0, $1, $2); }, w, cb, ud); }
void shim_list_tree_set_column_label(void* w, int col, const char* s) { EM_ASM({ DomShim.treeTitle($0, $1, UTF8ToString($2)); }, w, col, s); }
void shim_list_tree_set_column_width(void* w, int col, int width, int mn, int mx) { EM_ASM({ DomShim.treeSetWidth($0, $1, $2, $3, $4); }, w, col, width, mn, mx); }
void shim_list_tree_get_column_width(void* w, int col, int* out_w, int* out_mn, int* out_mx)
{
    int* out[] = { out_w, out_mn, out_mx };
    for (int i = 0; i < 3; i++) *out[i] = EM_ASM_INT({ return DomShim.treeWidth($0, $1, $2); }, w, col, i);
}
void shim_list_tree_move_column(void* w, int logical, int pos) { EM_ASM({ DomShim.treeMove($0, $1, $2); }, w, logical, pos); }
int shim_list_tree_column_at_visual_pos(void* w, int pos) { return EM_ASM_INT({ return DomShim.treeColumnAt($0, $1); }, w, pos); }
void shim_list_tree_append_row(void* w, const char* s) { EM_ASM({ DomShim.treeAppend($0, UTF8ToString($1)); }, w, s); }
void shim_list_tree_set_cell(void* w, int row, int col, const char* s) { EM_ASM({ DomShim.treeCell($0, $1, $2, UTF8ToString($3)); }, w, row, col, s); }
void shim_list_tree_append_column(void* w, const char* s) { EM_ASM({ DomShim.treeAddColumn($0, UTF8ToString($1)); }, w, s); }
void shim_list_tree_delete_column(void* w, int col) { EM_ASM({ DomShim.treeDeleteColumn($0, $1); }, w, col); }
void shim_list_tree_clear(void* w) { shim_list_box_clear(w); }
void shim_list_tree_delete_row(void* w, int i) { shim_list_box_delete(w, i); }
int shim_list_tree_count(void* w) { return shim_list_box_count(w); }
int shim_list_tree_is_selected(void* w, int i) { return shim_list_box_is_selected(w, i); }
void shim_list_tree_select(void* w, int i, int on) { shim_list_box_select(w, i, on); }
void shim_list_tree_set_current(void* w, int i) { shim_list_box_set_current(w, i); }
int shim_list_tree_selected_count(void* w) { return shim_list_box_selected_count(w); }
int shim_list_tree_selected_at(void* w, int k) { return shim_list_box_selected_at(w, k); }
void shim_list_tree_scroll_to(void* w, int i) { shim_list_box_scroll_to(w, i); }
int shim_list_tree_first_visible(void* w) { return shim_list_box_first_visible(w); }
int shim_list_tree_visible_count(void* w) { return shim_list_box_visible_count(w); }

// ---- printing (dom-print.js) ------------------------------------------------------------------------------------------------
void* shim_printer_create(void) { return HANDLE(EM_ASM_INT({ return DomShim.printerCreate(); })); }
void shim_printer_destroy(void* p) { EM_ASM({ DomShim.printerDestroy($0); }, p); }
void shim_printer_set_page_setup(void* p, int paper, int landscape) { EM_ASM({ DomShim.printerSet($0, $1, $2); }, p, paper, landscape); }
int shim_printer_get_page_setup(void* p, int* out_landscape)
{
    *out_landscape = EM_ASM_INT({ return DomShim.printerLandscape($0); }, p);
    return EM_ASM_INT({ return DomShim.printerPaper($0); }, p);
}
// The browser asks at the end of the job; Racket only queues the answer.
void shim_printer_show_print_dialog(void*, void*, shim_printer_dialog_cb_t cb, void* ud) { cb(ud, 1); }
void shim_printer_show_page_setup_dialog(void* p, void* parent, shim_printer_dialog_cb_t cb, void* ud) { EM_ASM({ DomShim.printerSetup($0, $1, $2, $3); }, p, parent, cb, ud); }
void* shim_printer_begin_job(void* p, const char* title) { return HANDLE(EM_ASM_INT({ return DomShim.printerBegin($0, UTF8ToString($1)); }, p, title ? title : "")); }
void shim_printer_draw_page(void* p, void*, const unsigned char* argb, int w, int h, int stride)
{
    if (w <= 0 || h <= 0) return;
    std::vector<uint32_t> page((size_t)w * h);
    for (int y = 0; y < h; y++) {
        const uint32_t* s = reinterpret_cast<const uint32_t*>(argb + (ptrdiff_t)y * stride);
        for (int x = 0; x < w; x++) {
            const uint32_t c = s[x], white = 255 - (c >> 24);     // premultiplied, on white paper
            page[(size_t)y * w + x] = 0xFF000000u | (((c & 0xFF) + white) << 16) | ((((c >> 8) & 0xFF) + white) << 8) | (((c >> 16) & 0xFF) + white);
        }
    }
    EM_ASM({ DomShim.printerPage($0, HEAPU8, $1 >>> 0, $2, $3); }, p, page.data(), w, h);
}
int shim_printer_new_page(void*) { return 1; }                     // every draw_page is a sheet of its own
void shim_printer_end_job(void* p) { EM_ASM({ DomShim.printerEnd($0); }, p); }

// ---- pictures on the clipboard, dropped files, bell -------------------------------------------------------------------------
void shim_clipboard_set_image(const uint8_t* src, int w, int h) { if (w > 0 && h > 0) EM_ASM({ DomShim.clipboardWriteImage(HEAPU8, $0 >>> 0, $1, $2); }, src, w, h); }
int shim_clipboard_image_size(int* out_w, int* out_h)
{
    const int w = EM_ASM_INT({ return DomShim.clipboardImageSize(0); });
    if (!w) return 0;
    *out_w = w;
    *out_h = EM_ASM_INT({ return DomShim.clipboardImageSize(1); });
    return 1;
}
int shim_clipboard_has_image(void) { return EM_ASM_INT({ return DomShim.clipboardImageSize(0) ? 1 : 0; }); }
void shim_clipboard_get_image_argb(uint8_t* dst, int w, int h)
{
    memset(dst, 0, (size_t)w * h * 4);
    EM_ASM({ DomShim.clipboardReadImage(HEAPU8, $0 >>> 0, $1, $2); }, dst, w, h);
}
void shim_window_set_drop_cb(void* w, shim_drop_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'drop', $1, $2); }, w, cb, ud); }
void shim_widget_set_drop_cb(void* w, shim_drop_cb_t cb, void* ud) { EM_ASM({ DomShim.setCb($0, 'drop', $1, $2); }, w, cb, ud); }
void shim_bell(void) { EM_ASM({ DomShim.bell(); }); }

// ---- deliberately without effect ---------------------------------------------------------------------------------------------
// OpenGL: the image has no GL library that could draw into a context. NULL is the documented answer for that: the canvas stays an ordinary
// one and get-gl-context returns #f.
void* shim_canvas_gl_create(void*, int, int, int, int, int) { return nullptr; }
int shim_gl_is_valid(void*) { return 0; }
int shim_gl_make_current(void*) { return 0; }
void shim_gl_done_current(void*) {}
void shim_gl_swap(void*) {}
int shim_gl_pixel_width(void*) { return 0; }
int shim_gl_pixel_height(void*) { return 0; }
void* shim_gl_get_handle(void*) { return nullptr; }
// A page cannot move the mouse pointer.
int shim_cursor_set_pos(int, int) { return 0; }
// Desktop test hook: write the job into a PDF file instead of asking.
void shim_printer_set_output_pdf(void*, const char*) {}
void* shim_get_x11_display(void) { return nullptr; }
unsigned long shim_widget_get_x11_window(void*) { return 0; }
void shim_menu_debug_dump(void*) {}
// The proxy layer answers these itself (gen-proxies.py, SPECIAL); only the linker needs them.
void shim_app_quit(void) {}
void shim_pump(int) {}
long long shim_pump_us(int) { return 0; }
int shim_events_pending(void) { return 0; }

}  // extern "C"
