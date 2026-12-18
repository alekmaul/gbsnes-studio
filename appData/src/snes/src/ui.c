/*---------------------------------------------------------------------------------
    Dialogue box (M5) - BG3 tilemap, typewriter, "$NN$" var substitution.
    Ported loosely from appData/src/gb/src/UI.c + UI_b.c (no window layer here).
    M5b menus/choices, M5c emotes (scene.c), M5d avatars/overlay/word-wrap,
    M5e box slide-in, 2-column menu layout, OVERLAY_MOVE_TO.
---------------------------------------------------------------------------------*/
#include <snes.h>
#include "ui.h"
#include "assets.h"
#include "script_runner.h"
#include "scene.h"

/* provided by game.c */
extern u16 prev_joy;
extern u8 time;

/* v4 (user-asked): fixed VRAM layout, same regardless of whether a scene
 * routes through the Map Engine - see scene.h's own shared constants
 * (OBJ_GFX_VRAM/BG1_GFX_VRAM/BG1_MAP_VRAM) for the other 3 regions and the
 * full map. These are ui.c-local since nothing outside this file needs BG3's
 * own addresses:
 *   BG3 UI tiles 0x6000-0x67FF (2bpp): the box (blank, fill, 9-slice frame,
 *     cursor) in the first tiles, then from tile UI_TEXT_TILE0 one run of
 *     UI_LINE_TILES tiles per line of text
 *   BG3 map      0x7800-0x7BFF (SC_32x32)
 *   0x7C00-0x7FFF  not shown: the text routines write the map of their lines
 *     there, this file keeps its own (the box frame is in the same rows) */
#define UI_MAP_VRAM     0x7800
#define UI_FONT_VRAM    0x6000
#define UI_SPARE_VRAM   0x7C00
#define UI_TEXT_TILE0   32
#define UI_LINE_TILES   32 /* a line buffer of the library: never less */
#define UI_TILE_WORDS   8

/* tilemap entry: palette field 4 (bits 10-12 -> CGRAM 16..19) + priority bit
 * (13), so the box wins over the opaque BG1 when $2105.3 (BG3 priority in
 * Mode 1) is set - see setMode(BG_MODE1, BG3_MODE1_PRIORITY_HIGH) in game.c. */
#define UI_PAL_BITS (0x1000 | 0x2000)
#define UI_ENTRY(t) ((u16)(t) | UI_PAL_BITS)
#define UI_BOX_FILL (UI_FRAME_TILE0 + 4) /* nine-slice centre = box interior */
#define UI_BLANK    0x0000

/* Visible screen height in tiles (224px NTSC = 28 rows). BG3's tilemap is 32
 * rows; rows >= this are past the bottom of the screen. The overlay fill must
 * never touch them: a real display (and Mesen's capture) still shows a sliver
 * of row 28 in the overscan area, so a "parked" overlay left with fill tiles
 * down there paints a stray dark line along the bottom edge. */
#define UI_SCREEN_ROWS 28

/* v4 (user-asked): GB Studio 3.x's real inline typewriter-speed shorthand,
 * !S0!..!S5! in the authored dialogue text - compileSnesData.js's
 * encodeTextSpeedCodes (trimlines.js) turns each occurrence into these 2
 * raw bytes before the string ever reaches ROM: UI_SPEED_CODE (a sentinel
 * no real character ever produces - printable text is 0x20+) followed by
 * (speed + 1). The +1 avoids ever embedding a literal 0x00 byte as the
 * value, which ui_subst()'s plain C-string copy loop below would read as
 * the string terminator, silently truncating everything after it - decoded
 * back out in ui_reveal_char() below. */
#define UI_SPEED_CODE 0x01
/* !F:<font>!: UI_FONT_CODE then 0x80 + the font's place in ui_font_ptrs
 * (trimlines.js). The change holds until the end of the text. */
#define UI_FONT_CODE 0x02
/* !W:<n>f|s!: UI_WAIT_CODE then 2 bytes (0x80 + frames>>7, 0x80 + frames&127):
 * the typewriter pauses that many frames. Zero-width like the other codes. */
#define UI_WAIT_CODE 0x03

#define BOX_ROW0 21        /* top of the max-size box */
#define BOX_ROWS 7         /* max box height: 5 lines of text */
#define BOX_ROWS_MIN 4     /* 2 frame borders + >=2 content rows */
#define BOX_MAP_ROWS 32    /* ui_map / BG3 tilemap height */
#define TXT_COL0 2
#define TXT_COLS 28
/* Text is placed in pixels from the left of column TXT_COL0. The last column
 * stays free for the "press A" mark. */
#define TXT_END_PX ((TXT_COLS - 1) << 3)

/* The box is anchored to its bottom edge (row BOX_ROW0 + BOX_ROWS = the screen
 * bottom) and grows upward from there to fit its content (ui_set_box), so a
 * 2-option menu or a 1-line line of text isn't a near-empty 8-row slab. */
static u8 box_row0 = BOX_ROW0;
static u8 box_rows = BOX_ROWS;
#define TXT_ROW0 (box_row0 + 1)
#define TXT_ROWS (box_rows - 2)

/* M5e slide: the box rises from the bottom edge over a few frames. BG3 is only
 * 256px tall with just 4 rows of off-screen margin below the box, not enough to
 * hide a taller box by scrolling (scrolling further wraps the map and the box
 * reappears at the *top* of the screen - the bug this replaced). So instead the
 * box is *redrawn* each frame shifted down by ui_slide_off rows (box_rows =
 * fully below the screen, 0 = in place); BG3 vscroll stays 0. Rows below the
 * box within the map are clipped, rows above it are blanked. An OVERLAY_SHOW
 * shares BG3 and is unaffected (it doesn't slide). */
#define SLIDE_ROWS_PER_TICK 2
static u8 ui_slide_off = 0;

static void ui_set_box(u8 content_rows)
{
    u8 rows = content_rows + 2;
    if (rows < BOX_ROWS_MIN) rows = BOX_ROWS_MIN;
    if (rows > BOX_ROWS) rows = BOX_ROWS;
    box_rows = rows;
    box_row0 = (u8)(BOX_ROW0 + BOX_ROWS - rows);
    ui_slide_off = rows; /* start fully hidden below the screen */
}

/* TEXT_SET_ANIM_SPEED (0x44): 1-2 fastest (every frame), 3/4/5 progressively
 * slower (every 2nd/4th/8th frame) - the same ordinal scale and frame-skip
 * thresholds as the GB engine's UI_b.c UIUpdate_b(), collapsed from GB's
 * separate 1 vs 2 step-size distinction since this box moves/reveals in
 * coarser units already. 0 means instant (no animation), handled by the
 * caller, not this gate. Defaults (1) match pre-existing hardcoded behaviour. */
/* The font a text starts with: 0 (the project's default font) until a Set Font
 * event changes it. */
static u8 ui_default_font = 0;
static u8 ui_slide_in_speed = 1;
static u8 ui_slide_out_speed = 1;
static u8 ui_text_speed = 1;
/* the speed of the text being typed: ui_text_speed, until a !Sx! code */
static u8 ui_typing_speed = 1;
static u16 ui_wait_frames = 0; /* !W! pause left */
static u8 ui_fast_forward = 1;
/* TEXT_MULTI (0x50): save/restore slots so a multi-page TEXT event can force
 * the box to stay "open" between pages (instant close before all-but-last
 * page, instant open after the first) without losing the real speeds. */
static u8 ui_tmp_slide_in_speed = 1;
static u8 ui_tmp_slide_out_speed = 1;

#define MENU_ROWS_PER_COL 4
#define MENU_COL_W 14

u8 ui_script_wait = 0;

static u16 ui_map[32 * 32];
static char ui_text[128];
static u8 ui_len;
static u8 ui_pos;
static u16 ui_pen; /* where the next letter goes, in pixels */
static u8 ui_row;
static char ui_glyph[2];      /* a letter for the text routine */
static u8 *ui_widths;         /* glyph widths of the font in use */
static u8 ui_clear_next;      /* lines of the box cleared so far */
static u8 ui_text_mapped;     /* the box shows the lines of text */
static u8 ui_text_dirty;      /* lines to send to VRAM */
static u8 ui_rushing;         /* fast forward: a line per frame */
static u8 ui_menu_drawn_rows; /* menu rows drawn so far */
static u8 ui_tick;
static u8 ui_state; /* 0 closed, 1 typing, 2 shown, 3 closing, 4 menu */
static u8 ui_dirty;
static u8 ui_blink;

/* menu / choice (M5b, M5e columns) */
static u16 ui_menu_flag;
static u8 ui_menu_count;
static u8 ui_menu_index;
static u8 ui_menu_cancel; /* bit0 = last option cancels, bit1 = B cancels */
static u8 ui_menu_cols;   /* 1 or 2 (M5e "menu" layout) */

/* avatar (M5d) */
static u8 ui_avatar_active;
static u8 ui_avatar_tile;
static u8 ui_xoff; /* text column offset (0, or past the avatar) */
/* Perf: ui_render_avatar()'s own hidden/shown state, so it can skip the
 * oamSetVisible(HIDE) call once already hidden instead of re-issuing it
 * every single frame - the overwhelmingly common case (most frames show no
 * avatar at all). See that function's own comment. */
static u8 ui_avatar_shown;

/* overlay (M5d, M5e row targeting) */
static u8 ui_overlay;
static u8 ui_flush_full; /* DMA the whole 32x32 map, not just the box rows */
static u8 ui_ov_row;     /* current top filled BG3 row (0..31) */
static u8 ui_ov_target;
static u8 ui_ov_speed;
static u8 ui_ov_tick;
static u8 ui_ov_wait;    /* OVERLAY_MOVE_TO blocks the script until it arrives */
/* ui_overlay_step()'s narrow DMA request for UIFlush() - see its own comment.
 * [ui_ov_step_row0, ui_ov_step_row1) into ui_map, VRAM-row-aligned. */
static u8 ui_ov_step_pending;
static u8 ui_ov_step_row0;
static u8 ui_ov_step_row1;

/* The dialogue avatar is hardware sprite 0, in front of every other sprite
 * (sprites.c leaves it alone). OAM ids are byte offsets. */
#define AVATAR_OID 0

/*--------------------------------------------------------------------------- */

/* Blank the whole BOX_ROW0..BOX_MAP_ROWS region (what UIFlush's partial DMA and
 * the close path cover - the box can be drawn anywhere in it while sliding). */
static void ui_fill_box(u16 entry)
{
    u8 r, c;
    for (r = BOX_ROW0; r < BOX_MAP_ROWS; r++)
    {
        for (c = 0; c < 32; c++)
        {
            ui_map[r * 32 + c] = entry;
        }
    }
}

/* The tile showing column `col` (from TXT_COL0) of line of text `line` */
static u16 ui_text_entry(u8 line, u8 col)
{
    u16 tile = UI_TEXT_TILE0 + (u16)line * UI_LINE_TILES + col;
    return UI_ENTRY(tile);
}

/* The portrait is a sprite, and the box (BG3 with priority) hides every
 * sprite: open a 2x2 hole where it sits. Its see-through pixels already hold
 * the box background (compileSnesSprites.js). */
static void ui_open_avatar_hole(void)
{
    u16 o = (u16)TXT_ROW0 * 32 + TXT_COL0;
    ui_map[o] = UI_BLANK;
    ui_map[o + 1] = UI_BLANK;
    ui_map[o + 32] = UI_BLANK;
    ui_map[o + 33] = UI_BLANK;
}

/* Shows the lines of text inside the box, once it is in place */
static void ui_map_text(void)
{
    u8 r, c;
    for (r = 0; r < TXT_ROWS; r++)
    {
        u16 o = (u16)(TXT_ROW0 + r) * 32 + TXT_COL0;
        for (c = 0; c < TXT_COLS; c++)
        {
            ui_map[o + c] = ui_text_entry(r, c);
        }
    }
    if (ui_avatar_active) ui_open_avatar_hole();
    ui_text_mapped = 1;
    ui_dirty = 1;
}

/* Draw the assets/ui/frame.png nine-slice around the box, shifted down by
 * ui_slide_off rows (the M5e slide); rows above and below it in the
 * BOX_ROW0..BOX_MAP_ROWS region are blanked. The lines of text and the menu
 * cursor are shown over the centre once the slide finishes. */
static void ui_frame_box(void)
{
    u8 r, c;
    u8 top = (u8)(box_row0 + ui_slide_off);
    for (r = BOX_ROW0; r < BOX_MAP_ROWS; r++)
    {
        u8 br;
        u16 l, m, rt;
        u8 outside = 0;
        if (r < top) outside = 1;
        else if ((u8)(r - top) >= box_rows) outside = 1;
        if (outside)
        {
            for (c = 0; c < 32; c++)
            {
                ui_map[r * 32 + c] = UI_BLANK;
            }
            continue;
        }
        br = (u8)(r - top);
        if (br == 0)
        {
            l = UI_FRAME_TILE0 + 0;
            m = UI_FRAME_TILE0 + 1;
            rt = UI_FRAME_TILE0 + 2;
        }
        else if (br == (u8)(box_rows - 1))
        {
            l = UI_FRAME_TILE0 + 6;
            m = UI_FRAME_TILE0 + 7;
            rt = UI_FRAME_TILE0 + 8;
        }
        else
        {
            l = UI_FRAME_TILE0 + 3;
            m = UI_FRAME_TILE0 + 4;
            rt = UI_FRAME_TILE0 + 5;
        }
        for (c = 0; c < 32; c++)
        {
            u16 t = m;
            if (c == 0) t = l;
            else if (c == 31) t = rt;
            ui_map[r * 32 + c] = UI_ENTRY(t);
        }
    }
}

/* The place in ui_font_ptrs of the byte following a UI_FONT_CODE */
static u8 ui_font_of(u8 value)
{
    u8 font = (u8)(value - 0x80);
    if (font >= NUM_UI_FONTS) font = 0;
    return font;
}

/* Draws the next letters with this font, and measures them with its widths */
static void ui_set_font(u8 font)
{
    ui_widths = (u8 *)ui_font_width_ptrs[font];
    consoleSetvwTextFont(ui_widths, (u8 *)ui_font_ptrs[font]);
}

/* SET_FONT: the font the next texts start with (a place in ui_font_ptrs) */
void UISetDefaultFont(u8 font)
{
    if (font >= NUM_UI_FONTS) font = 0;
    ui_default_font = font;
}

void UIInit(void)
{
    ui_fast_forward = 1;
    u16 i;
    for (i = 0; i < 32 * 32; i++)
    {
        ui_map[i] = UI_BLANK;
    }
    /* Every UI static gets an explicit reset here: on this toolchain a plain
     * `u8 foo;` (no initializer) is NOT reliably pre-zeroed at boot, only
     * `.data`-style initialized globals are safe to assume a value for. */
    ui_default_font = 0;
    ui_state = 0;
    ui_dirty = 1;
    ui_slide_off = 0;
    ui_menu_cols = 1;
    ui_avatar_active = 0;
    ui_avatar_shown = 0;
    ui_xoff = 0;
    ui_blink = 0;
    ui_overlay = 0;
    ui_flush_full = 0;
    ui_ov_row = 0;
    ui_ov_target = 0;
    ui_ov_speed = 0;
    ui_ov_tick = 0;
    ui_ov_wait = 0;
    ui_ov_step_pending = 0;
    box_row0 = BOX_ROW0;
    box_rows = BOX_ROWS;

    ui_pen = 0;
    ui_row = 0;
    ui_glyph[1] = 0;
    ui_clear_next = 0;
    ui_text_mapped = 0;
    ui_text_dirty = 0;
    ui_rushing = 0;
    ui_menu_drawn_rows = 0;
    ui_widths = (u8 *)ui_font_widths;

    /* force-blanks internally; main() calls setScreenOn() afterwards */
    bgInitTileSetData(2, (u8 *)ui_gfx, UI_GFX_SIZE, UI_FONT_VRAM);
    bgSetGfxPtr(2, UI_FONT_VRAM);

    /* The variable width text of PVSnesLib: its settings go after the init,
     * which resets them */
    consoleInitvwText((u8 *)ui_font_widths, (u8 *)ui_font);
    consoleSetTextGfxPtr(UI_FONT_VRAM);
    consoleSetTextMapPtr(UI_SPARE_VRAM);
    consoleSetvwTextFill(UI_FONT_FILL);
    consoleSetvwTextGlyphCount(NUM_UI_GLYPHS);
    for (i = 0; i < BOX_ROWS - 2; i++)
    {
        consoleSetvwTextLineAddr(
            i, UI_FONT_VRAM +
                   (UI_TEXT_TILE0 + i * UI_LINE_TILES) * UI_TILE_WORDS);
        /* The library only learns a line's map address when something is drawn
         * on it, and consoleSetvwTextLineAddr() resets it to 0. A line that was
         * cleared (marked dirty) but not drawn yet would then flush its blank
         * map row to VRAM 0: the first 2 OBJ tiles, the top of the player's
         * body. Drawing a space gives it a harmless address (the spare map). */
        ui_glyph[0] = ' ';
        ui_glyph[1] = 0;
        consoleDrawvwText(i, 0, i, ui_glyph);
    }
    bgSetMapPtr(2, UI_MAP_VRAM, SC_32x32);
    /* Blank the WHOLE BG3 map in VRAM, not just the dialogue-box rows. Left
     * uninitialised it held garbage tiles - some with the priority bit - which
     * showed through as dark blocks at the top of the screen (the M4b glitch). */
    dmaCopyVram((u8 *)ui_map, UI_MAP_VRAM, 32 * 32 * 2);
    dmaCopyCGram((u8 *)ui_pal, 16, UI_PAL_SIZE);
    bgSetScroll(2, 0, 0);
}

/* Appends `value` in decimal at ui_text[o], 6 characters at most ("-32768").
 * Returns the new end */
static u8 ui_put_number(u8 o, s16 value)
{
    u16 n = (u16)value;
    u16 d = 10000;
    if (value < 0)
    {
        ui_text[o++] = '-';
        n = 0 - n;
    }
    /* skip the leading zeros */
    while (d > 1)
    {
        if (n >= d) break;
        d /= 10;
    }
    while (d > 1)
    {
        ui_text[o++] = (char)('0' + n / d);
        n %= d;
        d /= 10;
    }
    ui_text[o++] = (char)('0' + n);
    return o;
}

/* The variable index of a "$NNN$" or "#NNN#" code starting at str, or a value
 * above NUM_VARIABLES if there is none. The compiler writes the 3 digits */
static u16 ui_variable_code(const unsigned char *str)
{
    u16 index = 0;
    u8 i;
    /* one test per if: 816-tcc mis-links long &&/|| chains (see scene.c) */
    for (i = 1; i < 4; i++)
    {
        u8 d = str[i];
        if (d < '0') return 0xFFFF;
        if (d > '9') return 0xFFFF;
        index = index * 10 + (d - '0');
    }
    if (str[4] != str[0]) return 0xFFFF;
    return index;
}

/* Copy `str` into ui_text, substituting "$NNN$" with script_variables[NNN] as
 * decimal digits and "#NNN#" with script_variables[NNN] as one raw character
 * code (v4, user-asked - docs/dialogue-variables.md's own "#NN#" row was
 * previously documented as compiled-but-not-implemented; this closes that
 * gap). A value below 0x20 has no glyph and shows as a space, apart from '\n':
 * left as it is, 1 or 2 would read as a speed or font code. */
static void ui_subst(const unsigned char *str)
{
    u8 i = 0, o = 0;
    while (str[i] != 0 && o < sizeof(ui_text) - 7)
    {
        {
            u8 c = str[i];
            u8 code = 0;
            if (c == '$') code = 1;
            if (c == '#') code = 1;
            if (code)
            {
                u16 vi = ui_variable_code(str + i);
                if (vi <= NUM_VARIABLES)
                {
                    if (c == '$') o = ui_put_number(o, script_variables[vi]);
                    else
                    {
                        u8 v = (u8)script_variables[vi];
                        if (v < 0x20)
                        {
                            if (v != '\n') v = ' ';
                        }
                        ui_text[o++] = (char)v;
                    }
                    i += 5;
                    continue;
                }
            }
        }
        ui_text[o++] = (char)str[i++];
    }
    ui_text[o] = 0;
    ui_len = o;
}

/* The width of a character in pixels. One without a glyph counts as a space */
static u8 ui_char_width(u8 c)
{
    if (c < 0x20) c = 0x20;
    return ui_widths[(u8)(c - 0x20)];
}

/* Insert '\n' at a space when the next word would end past `width` pixels.
 * ui_text only ever gets shorter words per line, never longer, so it's in-place. */
static void ui_wrap(u16 width)
{
    u16 x = 0;
    u8 i;
    ui_widths = (u8 *)ui_font_width_ptrs[ui_default_font];
    for (i = 0; i < ui_len; i++)
    {
        char c = ui_text[i];
        if (c == '\n')
        {
            x = 0;
            continue;
        }
        /* v4: a !Sx! speed code (UI_SPEED_CODE + value, 2 raw bytes) is
         * zero-width - skip both, same reasoning as trimlines.js's own
         * commandRegex exclusion at compile time. */
        if ((u8)c == UI_SPEED_CODE)
        {
            i++; /* this i++ plus the for loop's own = skip both bytes */
            continue;
        }
        if ((u8)c == UI_WAIT_CODE)
        {
            i += 2;
            continue;
        }
        if ((u8)c == UI_FONT_CODE)
        {
            i++;
            ui_widths = (u8 *)ui_font_width_ptrs[ui_font_of((u8)ui_text[i])];
            continue;
        }
        if (c == ' ')
        {
            u16 word = 0;
            u8 *font = ui_widths; /* the word may change it */
            u8 j;
            for (j = i + 1; j < ui_len; j++)
            {
                if (ui_text[j] == ' ') break;
                if (ui_text[j] == '\n') break;
                if ((u8)ui_text[j] == UI_SPEED_CODE)
                {
                    j++;
                    continue;
                }
                if ((u8)ui_text[j] == UI_WAIT_CODE)
                {
                    j += 2;
                    continue;
                }
                if ((u8)ui_text[j] == UI_FONT_CODE)
                {
                    j++;
                    ui_widths = (u8 *)ui_font_width_ptrs[ui_font_of(
                        (u8)ui_text[j])];
                    continue;
                }
                word += ui_char_width((u8)ui_text[j]);
            }
            ui_widths = font;
            if (x + ui_char_width(' ') + word > width)
            {
                if (word <= width)
                {
                    ui_text[i] = '\n';
                    x = 0;
                    continue;
                }
            }
        }
        x += ui_char_width((u8)c);
    }
}

/* TEXT_SET_ANIM_SPEED tick gate: 1-2 tick every frame (fastest - 0 is
 * approximated as fastest too, rather than a true zero-frame jump, since the
 * box already animates in a handful of frames at that rate), 3/4/5
 * progressively slower, matching the GB engine's own frame-skip thresholds. */
static u8 ui_speed_tick(u8 speed)
{
    if (speed >= 5) return (time & 0x07) == 0;
    if (speed == 4) return (time & 0x03) == 0;
    if (speed == 3) return (time & 0x01) == 0;
    return 1;
}

void UISetTextAnimSpeed(u8 speed_in, u8 speed_out, u8 text_speed)
{
    ui_slide_in_speed = speed_in;
    ui_slide_out_speed = speed_out;
    ui_text_speed = text_speed;
}

void UISetTextFastForward(u8 allow)
{
    ui_fast_forward = allow;
}

/* TEXT_MULTI modes (matches the GB engine's own Script_TextMulti_b exactly -
 * this is a compiler-internal opcode, not a user-facing event, emitted around
 * a multi-page TEXT event): 0 save+instant close, 1 save+instant open,
 * 2 restore close, 3 restore both. */
void UITextMulti(u8 mode)
{
    if (mode == 0)
    {
        ui_tmp_slide_out_speed = ui_slide_out_speed;
        ui_slide_out_speed = 0;
    }
    else if (mode == 1)
    {
        ui_tmp_slide_in_speed = ui_slide_in_speed;
        ui_slide_in_speed = 0;
    }
    else if (mode == 2)
    {
        ui_slide_out_speed = ui_tmp_slide_out_speed;
    }
    else if (mode == 3)
    {
        ui_slide_in_speed = ui_tmp_slide_in_speed;
        ui_slide_out_speed = ui_tmp_slide_out_speed;
    }
}

static void ui_begin_text(const unsigned char *str, u8 xoff)
{
    u8 lines = 1, i;
    ui_xoff = xoff;
    ui_subst(str);
    ui_wrap(TXT_END_PX - ((u16)xoff << 3));
    ui_set_font(ui_default_font);
    /* size the box to the wrapped line count (>= 2 rows for an avatar portrait) */
    for (i = 0; i < ui_len; i++)
    {
        if (ui_text[i] == '\n') lines++;
    }
    if (xoff && lines < 2) lines = 2;
    ui_set_box(lines);
    ui_clear_next = 0;
    ui_text_mapped = 0;
    ui_rushing = 0;
    ui_typing_speed = ui_text_speed;
    ui_wait_frames = 0;
    ui_pos = 0;
    ui_pen = (u16)xoff << 3;
    ui_row = 0;
    ui_tick = 0;
    ui_state = 1;
    ui_script_wait = 1;
    ui_frame_box(); /* ui_set_box left ui_slide_off = box_rows: starts hidden */
    ui_dirty = 1;
}

void UIShowText(const unsigned char *str)
{
    ui_avatar_active = 0;
    ui_begin_text(str, 0);
}

void UIShowTextAvatar(const unsigned char *str, u8 avatar_index)
{
    ui_avatar_active = 1;
    ui_avatar_shown = 2; /* neither state: draw the sprite again */
    ui_avatar_tile = (u8)(AVATAR_TILE0 + avatar_index * 2);
    ui_begin_text(str, 4);
}

/* Menu options, 1 or 2 columns (ui_menu_cols). Option index -> (row, col). */
static void ui_option_cell(u8 opt, u8 *row, u8 *col)
{
    if (ui_menu_cols == 2)
    {
        *row = opt % MENU_ROWS_PER_COL;
        *col = opt / MENU_ROWS_PER_COL;
    }
    else
    {
        *row = opt;
        *col = 0;
    }
}

/* Draws the options of one row of the menu (one row a frame: a row is a line of
 * text to send to VRAM) */
static void ui_draw_menu_row(u8 target)
{
    char label[32];
    u8 opt = 0, n = 0, i;
    for (i = 0; i <= ui_len; i++)
    {
        char ch = ui_text[i];
        u8 end = 0;
        if (ch == '\n') end = 1;
        if (i == ui_len) end = 1;
        if (!end)
        {
            /* no glyph: a space (a 0 would end the label) */
            if ((u8)ch < 0x20) ch = ' ';
            if (n < sizeof(label) - 1) label[n++] = ch;
            continue;
        }
        {
            u8 row, col;
            ui_option_cell(opt, &row, &col);
            if (row == target)
            {
                if (opt < ui_menu_count)
                {
                    /* the cursor takes the column before the label */
                    u16 x = ((u16)(col * MENU_COL_W) + 1) << 3;
                    label[n] = 0;
                    consoleDrawvwText(row, x, row, label);
                    ui_text_dirty = 1;
                }
            }
        }
        opt++;
        n = 0;
    }
}

static void ui_draw_cursor(void)
{
    u8 i;
    for (i = 0; i < ui_menu_count; i++)
    {
        u8 row, col, c;
        u16 e;
        ui_option_cell(i, &row, &col);
        c = (u8)(col * MENU_COL_W);
        e = ui_text_entry(row, c);
        if (i == ui_menu_index) e = UI_ENTRY(UI_CURSOR_TILE);
        ui_map[(TXT_ROW0 + row) * 32 + (TXT_COL0 + c)] = e;
    }
}

void UIShowMenu(u16 flag, const unsigned char *str, u8 cancel_cfg, u8 layout)
{
    u8 i;
    ui_avatar_active = 0;
    ui_set_font(ui_default_font);
    ui_subst(str);
    ui_menu_count = 1;
    for (i = 0; i < ui_len; i++)
    {
        if (ui_text[i] == '\n') ui_menu_count++;
    }
    ui_menu_cols = 1;
    if (layout == 1) ui_menu_cols = 2;
    /* more options than the box has lines: 2 columns */
    if (ui_menu_count > (BOX_ROWS - 2)) ui_menu_cols = 2;
    if (ui_menu_count > 2 * MENU_ROWS_PER_COL)
    {
        ui_menu_count = 2 * MENU_ROWS_PER_COL;
    }
    /* shrink the box to the rows the options actually use (1 col: one row
     * each; 2 cols: <= MENU_ROWS_PER_COL). */
    {
        u8 mrows = ui_menu_count;
        if (ui_menu_cols == 2)
        {
            mrows = (u8)((ui_menu_count + 1) >> 1);
            if (mrows > MENU_ROWS_PER_COL) mrows = MENU_ROWS_PER_COL;
        }
        ui_set_box(mrows);
    }
    ui_menu_flag = flag;
    ui_menu_index = 0;
    ui_menu_cancel = cancel_cfg;
    ui_state = 4;
    ui_script_wait = 1;

    /* Just the frame for now (ui_set_box left ui_slide_off = box_rows: hidden);
     * the options + cursor are shown once the slide-in finishes, at their final
     * rows. */
    ui_clear_next = 0;
    ui_text_mapped = 0;
    ui_menu_drawn_rows = 0;
    ui_frame_box();
    ui_dirty = 1;
}

static void ui_reveal_char(void)
{
    char ch;
    /* v4: speed and font codes are zero-width and take effect instantly, not
     * over a visible tick - loop past any run of them (the normal case is
     * zero or one) until a real character (or end of string) is found,
     * rather than "spending" a typewriter tick on an invisible control
     * code. A plain loop, not recursion, to stay consistent with the rest
     * of this engine's style and keep stack depth flat. */
    for (;;)
    {
        if (ui_pos >= ui_len)
        {
            ui_state = 2;
            return;
        }
        ch = ui_text[ui_pos++];
        if ((u8)ch == UI_SPEED_CODE)
        {
            u8 speed_byte = (u8)ui_text[ui_pos++];
            ui_typing_speed = (u8)(speed_byte - 1);
            continue;
        }
        if ((u8)ch == UI_FONT_CODE)
        {
            ui_set_font(ui_font_of((u8)ui_text[ui_pos++]));
            continue;
        }
        if ((u8)ch == UI_WAIT_CODE)
        {
            u16 hi = (u8)ui_text[ui_pos++] - 0x80;
            ui_wait_frames = (hi << 7) + ((u8)ui_text[ui_pos++] - 0x80);
            return;
        }
        break;
    }
    if (ch == '\n')
    {
        ui_pen = (u16)ui_xoff << 3;
        ui_row++;
        return;
    }
    {
        u8 w = ui_char_width((u8)ch);
        /* a word longer than the line goes on on the next one */
        if (ui_pen + w > TXT_END_PX)
        {
            ui_pen = (u16)ui_xoff << 3;
            ui_row++;
        }
        if (ui_row < TXT_ROWS)
        {
            /* no glyph: a space (a 0 would end the string) */
            if ((u8)ch < 0x20) ch = ' ';
            ui_glyph[0] = ch;
            consoleDrawvwText(ui_row, ui_pen, ui_row, ui_glyph);
            ui_text_dirty = 1;
        }
        ui_pen += w;
    }
}

// Perf: called unconditionally every frame from UIUpdate (before its own
// ui_state==0 early return), so on the overwhelmingly common frame (no
// avatar dialogue showing at all) this used to still issue a real
// oamSetVisible(HIDE) call - a full PVSnesLib OAM high-table read-modify-
// write - every single frame for no reason, since the avatar was already
// hidden. Now only touches OAM on an actual show<->hide transition.
static void ui_render_avatar(void)
{
    u8 show = 0;
    if (ui_avatar_active)
    {
        if (ui_slide_off == 0)
        {
            /* as long as the box is in place, closing included: the hole
             * under the portrait stays open until the box moves */
            if (ui_state != 0) show = 1;
        }
    }
    /* No transition since last frame - either still hidden (the common
     * case) or still shown (position/tile can't change without a state
     * transition, so no need to re-issue oamSet either). */
    if (show == ui_avatar_shown) return;
    ui_avatar_shown = show;
    if (show)
    {
        /* box top-left: TXT_COL0*8, TXT_ROW0*8 */
        /* priority 3: nothing of the scene may cover it */
        oamSetEx(AVATAR_OID, OBJ_LARGE, OBJ_SHOW);
        oamSet(AVATAR_OID, TXT_COL0 * 8, TXT_ROW0 * 8, 3, 0, 0, ui_avatar_tile, 2);
    }
    else
    {
        oamSetVisible(AVATAR_OID, OBJ_HIDE);
    }
}

/* ---- overlay (M5d/M5e) ------------------------------------------------ */

static void ui_overlay_fill_from(u8 row)
{
    u16 r, c;
    /* An overlay parked at/below the screen bottom (OVERLAY_MOVE_TO off the
     * bottom edge) is fully hidden - fill nothing. Leaving fill tiles in the
     * off-screen rows painted a stray dark line along the bottom edge, because
     * a sliver of row 28 still shows in the overscan area. A genuine curtain
     * (row on-screen) still fills all the way down. */
    u8 hidden = row >= UI_SCREEN_ROWS;
    for (r = 0; r < 32; r++)
    {
        u16 e = UI_BLANK;
        if (!hidden && r >= row) e = UI_ENTRY(UI_FILL_TILE);
        for (c = 0; c < 32; c++)
        {
            ui_map[r * 32 + c] = e;
        }
    }
    ui_flush_full = 1;
    ui_dirty = 1;
}

void UIOverlayShow(u8 color_idx, u8 top_row)
{
    (void)color_idx; /* the UI palette is fixed; always the dark fill for now */
    ui_overlay = 1;
    ui_ov_row = top_row;
    ui_ov_target = top_row;
    ui_ov_wait = 0;
    ui_overlay_fill_from(top_row);
}

void UIOverlayMoveTo(u8 top_row, u8 speed)
{
    ui_ov_target = top_row;
    ui_ov_speed = speed;
    ui_ov_tick = 0;
    ui_ov_wait = 1;
}

/* Incremental counterpart to ui_overlay_fill_from(), for the per-tick move in
 * ui_update_overlay() below. old_row/new_row are always exactly one row apart
 * (the slide steps one row per tick), so at most a handful of rows actually
 * change state - rewriting all 32 rows of ui_map and DMAing the whole 2 KB
 * map on every single tick (what ui_overlay_fill_from() does, fine for its
 * own one-shot callers UIOverlayShow/UIOverlayHide) was pure waste on a
 * slide that can run dozens of ticks: most of that cost was the 816-tcc
 * write loop, not the DMA itself (user-found: "le slide... est très lent").
 * Still honours ui_overlay_fill_from's UI_SCREEN_ROWS "parked = nothing
 * filled" rule across the hidden/visible boundary - see its own comment. */
static void ui_overlay_step(u8 old_row, u8 new_row)
{
    u8 was_hidden = (u8)(old_row >= UI_SCREEN_ROWS);
    u8 now_hidden = (u8)(new_row >= UI_SCREEN_ROWS);
    u8 r0, r1, r, c;

    if (was_hidden && now_hidden)
    {
        return; /* fully retracted before and after - nothing visible moved */
    }
    if (was_hidden != now_hidden)
    {
        /* crossing the boundary: still bounded to a handful of rows, since
         * old_row and new_row are exactly one apart. */
        r0 = was_hidden ? new_row : old_row;
        r1 = 32;
    }
    else if (new_row > old_row)
    {
        r0 = old_row;
        r1 = (u8)(old_row + 1);
    }
    else
    {
        r0 = new_row;
        r1 = (u8)(new_row + 1);
    }

    for (r = r0; r < r1; r++)
    {
        u16 e = UI_BLANK;
        if (!now_hidden && r >= new_row) e = UI_ENTRY(UI_FILL_TILE);
        for (c = 0; c < 32; c++)
        {
            ui_map[r * 32 + c] = e;
        }
    }

    ui_ov_step_row0 = r0;
    ui_ov_step_row1 = r1;
    ui_ov_step_pending = 1;
    ui_dirty = 1;
}

void UIOverlayHide(void)
{
    u16 i;
    for (i = 0; i < 32 * 32; i++)
    {
        ui_map[i] = UI_BLANK;
    }
    ui_overlay = 0;
    ui_ov_wait = 0;
    ui_flush_full = 1;
    ui_dirty = 1;
}

static void ui_update_overlay(void)
{
    u8 old_row;
    if (!ui_overlay)
    {
        return;
    }
    if (ui_ov_row == ui_ov_target)
    {
        if (ui_ov_wait)
        {
            ui_ov_wait = 0;
            script_action_complete = 1;
        }
        return;
    }
    if (ui_ov_speed != 0)
    {
        ui_ov_tick++;
        if (ui_ov_tick < ui_ov_speed)
        {
            return;
        }
        ui_ov_tick = 0;
    }
    old_row = ui_ov_row;
    if (ui_ov_row < ui_ov_target) ui_ov_row++;
    else ui_ov_row--;
    ui_overlay_step(old_row, ui_ov_row);
}

/* ---- per-frame ---------------------------------------------------------- */

static void ui_update_box(void)
{
    if (ui_state == 0)
    {
        return;
    }

    /* Empty the lines of text, one a frame: each is sent to VRAM at the next
     * vertical blank, and all of them at once wouldn't fit in it */
    if (!ui_text_mapped)
    {
        if (ui_state != 3)
        {
            if (ui_clear_next < TXT_ROWS)
            {
                consoleSetvwTextClearLine(ui_clear_next);
                ui_clear_next++;
                ui_text_dirty = 1;
            }
        }
    }

    /* M5e: slide the box up into place before typing/menu input starts. */
    if (ui_slide_off != 0)
    {
        if (ui_state == 1 || ui_state == 4)
        {
            if (ui_speed_tick(ui_slide_in_speed))
            {
                if (ui_slide_off > SLIDE_ROWS_PER_TICK)
                    ui_slide_off -= SLIDE_ROWS_PER_TICK;
                else
                    ui_slide_off = 0;
                ui_frame_box();
                ui_dirty = 1;
            }
            return;
        }
    }

    if (!ui_text_mapped)
    {
        if (ui_state != 3)
        {
            if (ui_clear_next < TXT_ROWS) return;
            ui_map_text();
        }
    }

    if (ui_state == 1)
    {
        /* One character per tick (~60 chars/s at the default text_speed=1,
         * matching the GB engine's default text_draw_speed=1 rate), gated by
         * TEXT_SET_ANIM_SPEED or a !Sx! code via ui_speed_tick(). */
        /* A or B, newly pressed: the rest of the text at once. Closing the
         * box takes another press. */
        if (ui_fast_forward)
        {
            if (joy & ~prev_joy & (KEY_A | KEY_B)) ui_rushing = 1;
        }
        if (ui_rushing)
        {
            /* a line a frame, which is what the vertical blank can take */
            u8 line = ui_row;
            while (ui_state == 1)
            {
                ui_reveal_char();
                if (ui_row != line) break;
            }
            return;
        }
        if (ui_wait_frames)
        {
            ui_wait_frames--;
            return;
        }
        if (ui_speed_tick(ui_typing_speed))
        {
            ui_reveal_char();
        }
        return;
    }

    if (ui_state == 2)
    {
        u8 b = time & 0x10;
        if (b != ui_blink)
        {
            u16 e = ui_text_entry((u8)(TXT_ROWS - 1), TXT_COLS - 1);
            ui_blink = b;
            if (b) e = UI_ENTRY(UI_CURSOR_TILE);
            /* inside the frame, bottom-right corner of the text area */
            ui_map[((u8)(box_row0 + box_rows - 2)) * 32 + 29] = e;
            ui_dirty = 1;
        }
        if ((joy & KEY_A) && !(prev_joy & KEY_A))
        {
            ui_state = 3;
        }
        return;
    }

    if (ui_state == 4)
    {
        u8 up = 0, dn = 0, lt = 0, rt = 0, a = 0, bcancel = 0;
        if (ui_menu_drawn_rows <= TXT_ROWS)
        {
            if (ui_menu_drawn_rows < TXT_ROWS)
            {
                ui_draw_menu_row(ui_menu_drawn_rows);
            }
            else
            {
                ui_draw_cursor();
                ui_dirty = 1;
            }
            ui_menu_drawn_rows++;
            return;
        }
        if ((joy & KEY_UP) && !(prev_joy & KEY_UP)) up = 1;
        if ((joy & KEY_DOWN) && !(prev_joy & KEY_DOWN)) dn = 1;
        if ((joy & KEY_LEFT) && !(prev_joy & KEY_LEFT)) lt = 1;
        if ((joy & KEY_RIGHT) && !(prev_joy & KEY_RIGHT)) rt = 1;
        if ((joy & KEY_A) && !(prev_joy & KEY_A)) a = 1;
        if (ui_menu_cancel & 2)
        {
            if ((joy & KEY_B) && !(prev_joy & KEY_B)) bcancel = 1;
        }

        if (up && ui_menu_index > 0)
        {
            ui_menu_index--;
            ui_draw_cursor();
            ui_dirty = 1;
        }
        if (dn && ui_menu_index + 1 < ui_menu_count)
        {
            ui_menu_index++;
            ui_draw_cursor();
            ui_dirty = 1;
        }
        if (ui_menu_cols == 2)
        {
            if (lt && ui_menu_index >= MENU_ROWS_PER_COL)
            {
                ui_menu_index -= MENU_ROWS_PER_COL;
                ui_draw_cursor();
                ui_dirty = 1;
            }
            if (rt && ui_menu_index + MENU_ROWS_PER_COL < ui_menu_count)
            {
                ui_menu_index += MENU_ROWS_PER_COL;
                ui_draw_cursor();
                ui_dirty = 1;
            }
        }
        if (a)
        {
            u8 val = ui_menu_index + 1;
            if (ui_menu_cancel & 1)
            {
                if (ui_menu_index + 1 == ui_menu_count) val = 0;
            }
            if (ui_menu_flag <= NUM_VARIABLES) script_variables[ui_menu_flag] = val;
            ui_state = 3;
        }
        else if (bcancel)
        {
            if (ui_menu_flag <= NUM_VARIABLES) script_variables[ui_menu_flag] = 0;
            ui_state = 3;
        }
        return;
    }

    /* ui_state == 3: closing - slide back down first, then blank + release. */
    if (ui_slide_off < box_rows)
    {
        if (ui_speed_tick(ui_slide_out_speed))
        {
            ui_slide_off = (u8)(ui_slide_off + SLIDE_ROWS_PER_TICK);
            if (ui_slide_off > box_rows) ui_slide_off = box_rows;
            ui_frame_box();
            ui_dirty = 1;
        }
        return;
    }
    /* Restore what was under the box: overlay fill row-by-row if one is up
     * (its covered region may not be the whole box), else blank - across the
     * whole BOX_ROW0..BOX_MAP_ROWS region the sliding box could have touched. */
    if (ui_overlay)
    {
        u8 r;
        u8 ov_hidden = (ui_ov_row >= UI_SCREEN_ROWS);
        for (r = BOX_ROW0; r < BOX_MAP_ROWS; r++)
        {
            u16 e = UI_BLANK;
            u8 c;
            if (!ov_hidden && r >= ui_ov_row) e = UI_ENTRY(UI_FILL_TILE);
            for (c = 0; c < 32; c++)
            {
                ui_map[r * 32 + c] = e;
            }
        }
    }
    else
    {
        ui_fill_box(UI_BLANK);
    }
    ui_dirty = 1;
    ui_state = 0;
    if (ui_script_wait)
    {
        ui_script_wait = 0;
        script_action_complete = 1;
    }
}

void UIUpdate(void)
{
    ui_update_overlay();
    ui_update_box();
    /* after the box, so that sprite and hole change on the same frame */
    ui_render_avatar();
}

void UIFlush(void)
{
    /* the lines of text first: the map below may start showing them */
    if (ui_text_dirty)
    {
        ui_text_dirty = 0;
        consolevwTextUpdate();
    }
    if (!ui_dirty)
    {
        return;
    }
    ui_dirty = 0;
    if (ui_flush_full)
    {
        ui_flush_full = 0;
        ui_ov_step_pending = 0; /* superseded by the full DMA below */
        dmaCopyVram((u8 *)ui_map, UI_MAP_VRAM, 32 * 32 * 2);
        return;
    }
    if (ui_ov_step_pending)
    {
        /* ui_overlay_step()'s narrow request - just the row range it touched,
         * which is almost always a single row (see its own comment). */
        ui_ov_step_pending = 0;
        dmaCopyVram((u8 *)&ui_map[ui_ov_step_row0 * 32],
                    UI_MAP_VRAM + ui_ov_step_row0 * 32,
                    (u16)(ui_ov_step_row1 - ui_ov_step_row0) * 32 * 2);
    }
    /* BOX_ROW0..BOX_MAP_ROWS: the box can be drawn anywhere in there while
     * sliding, not just the BOX_ROWS visible rows. Always covered here too
     * (one cheap DMA call) so a box change on the same tick as the overlay
     * step above is never missed. */
    dmaCopyVram((u8 *)&ui_map[BOX_ROW0 * 32], UI_MAP_VRAM + BOX_ROW0 * 32,
                (BOX_MAP_ROWS - BOX_ROW0) * 32 * 2);
}

u8 UIIsClosed(void)
{
    if (ui_state != 0) return 0;
    if (ui_overlay)
    {
        /* An overlay that has scrolled fully off the bottom of the screen no
         * longer blocks the player - mirrors the GB engine, where a window
         * parked at MENU_CLOSED_Y counts as closed. OVERLAY_MOVE_TO never
         * clears ui_overlay (only OVERLAY_HIDE does), so the common
         * "OVERLAY_SHOW then slide it away" reveal would otherwise kill d-pad
         * movement for the rest of the game. */
        if (ui_ov_row < UI_SCREEN_ROWS) return 0;
        if (ui_ov_target < UI_SCREEN_ROWS) return 0;
    }
    return 1;
}
