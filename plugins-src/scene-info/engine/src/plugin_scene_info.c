/* Scene Info plugin: reads data of the running scene into variables.
 *
 * Each function is called by the PLUGIN_CMD opcode with the script already
 * advanced. A variable number comes as 2 bytes (high, low) in
 * script_cmd_args[1..]. */
#include "script_runner.h"
#include "gbs_types.h"
#include "scene.h"
#include "camera.h"

static void set_var(u8 hi, u8 lo, s16 value)
{
    u16 v = ((u16)hi << 8) | lo;
    if (v < NUM_VARIABLES)
    {
        script_variables[v] = value;
    }
}

/* args: widthVar (2 bytes), heightVar (2 bytes). Size of the scene in tiles. */
void plugin_get_scene_size(void)
{
    set_var(script_cmd_args[1], script_cmd_args[2], (s16)scene_width);
    set_var(script_cmd_args[3], script_cmd_args[4], (s16)scene_height);
}

/* args: xVar (2 bytes), yVar (2 bytes). Left / top edge of the screen in pixels. */
void plugin_get_camera_position(void)
{
    set_var(script_cmd_args[1], script_cmd_args[2], camera_x);
    set_var(script_cmd_args[3], script_cmd_args[4], camera_y);
}

/* args: countVar (2 bytes). Actors of the scene, the player is not counted. */
void plugin_get_actor_count(void)
{
    set_var(script_cmd_args[1], script_cmd_args[2], (s16)scene_num_actors);
}

/* args: sceneVar (2 bytes). Number of the running scene (its order in the project). */
void plugin_get_scene_number(void)
{
    set_var(script_cmd_args[1], script_cmd_args[2], (s16)scene_index);
}
