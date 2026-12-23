/* Input Tools plugin: the buttons held right now, in a variable.
 *
 * Same bit layout as the scripts' own input masks (SceneGbInputBits):
 *   1 right, 2 left, 4 up, 8 down, 16 A, 32 B, 64 Select, 128 Start,
 *   256 X, 512 Y, 1024 L, 2048 R
 * args: variable (2 bytes, high then low). */
#include "script_runner.h"
#include "gbs_types.h"
#include "scene.h"

void plugin_store_buttons(void)
{
    u16 v = ((u16)script_cmd_args[1] << 8) | script_cmd_args[2];
    if (v < NUM_VARIABLES)
    {
        script_variables[v] = (s16)SceneGbInputBits(joy);
    }
}
