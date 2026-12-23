/* Actor Tools plugin. Both functions work on the actor the script selected
 * just before (ACTOR_SET_ACTIVE, which the events send first): script_actor. */
#include "script_runner.h"
#include "gbs_types.h"

/* args: group mask (1 = player, 2 / 4 / 8 = group 1 / 2 / 3, 0 = none). */
void plugin_set_collision_group(void)
{
    if (script_actor < MAX_ACTORS)
    {
        actors[script_actor].collision_group = script_cmd_args[1];
    }
}

static void set_var(u8 hi, u8 lo, s16 value)
{
    u16 v = ((u16)hi << 8) | lo;
    if (v < NUM_VARIABLES)
    {
        script_variables[v] = value;
    }
}

/* args: xVar (2 bytes), yVar (2 bytes). Pixel position of the actor's tile
 * (what Actor: Get Position gives, times 8, plus the movement in progress). */
void plugin_get_actor_position(void)
{
    s16 x, y;
    if (script_actor >= MAX_ACTORS)
    {
        return;
    }
    x = actors[script_actor].x - 8;
    y = actors[script_actor].y - 8;
    set_var(script_cmd_args[1], script_cmd_args[2], x);
    set_var(script_cmd_args[3], script_cmd_args[4], y);
}
