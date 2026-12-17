/* Example engine plugin: a function a script can call.
 *
 * The PLUGIN_CMD opcode runs it with the script already advanced and set to
 * continue. Its bytes are in script_cmd_args[1..8]: here, the variable number
 * (high byte, low byte) sent by events/eventPluginFrameCounter.js. */
#include "script_runner.h"
#include "gbs_types.h"

extern u16 snes_vblank_count; /* frames since power on (PVSnesLib) */

void plugin_frame_counter(void)
{
    u16 v = ((u16)script_cmd_args[1] << 8) | script_cmd_args[2];
    if (v < NUM_VARIABLES)
    {
        script_variables[v] = (s16)snes_vblank_count;
    }
}
