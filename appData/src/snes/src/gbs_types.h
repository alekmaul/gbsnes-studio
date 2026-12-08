#ifndef GBS_TYPES_H
#define GBS_TYPES_H

/*
 * Shared engine types for the SNES target. Mirrors appData/src/gb/include/
 * GameTypes.h / data_ptrs.h, using PVSnesLib's u8/u16/s8/s16.
 *
 * D4: a BANK_PTR is a plain far pointer - the 65816 dereferences it directly,
 * no bank switching. The M7 data compiler builds tables of these in data.asm
 * as `{ &__section_N + offset }`.
 */
#include <snes.h>

/* v4 (user-found: counts felt low next to GB Studio 3.2.1's real MAX_ACTORS
 * 20 / MAX_TRIGGERS 30). Both were carried forward unrevised from the
 * original v1.1.4 SNES port and never actually revisited - a stale
 * placeholder, not a real hardware ceiling: actors[]/triggers[] are plain
 * static arrays (a few hundred extra WRAM bytes at these sizes, on a chip
 * where WRAM sits at ~14% used per PERF.md). Hardware sprites are handed
 * out each frame (sprites.c). Matches B exactly. */
#define MAX_ACTORS 20
#define MAX_TRIGGERS 30
/* Projectiles (v4). B (GB Studio 3.x) allows 5 concurrent projectiles per
 * scene; this port picks a smaller pool - real OAM headroom isn't the
 * constraint (actors use ~10 of 128 hardware sprites), it's just no reason
 * to go bigger than what a scene realistically needs at once. */
#define MAX_PROJECTILES 5
/* Script variables, signed 16 bit (GB Studio 3.x's count and range). Must
 * match maxVariables in src/lib/compiler/targets/snes.js */
#ifndef NUM_VARIABLES
#define NUM_VARIABLES 768
#endif

typedef struct
{
    const unsigned char *ptr;
} BANK_PTR;

/* MOVEMENT_TYPE from GameTypes.h */
enum
{
    MOVE_NONE = 1,
    MOVE_PLAYER_INPUT,
    MOVE_AI_RANDOM_FACE,
    MOVE_AI_INTERACT_FACE,
    MOVE_AI_RANDOM_WALK,
    MOVE_AI_ROTATE_TRB
};

/*
 * Actor. D2 lets scenes be larger than 256 px, so position is s16 pixels
 * rather than the Game Boy's u8 tile-relative value.
 */
typedef struct
{
    s16 x, y;
    s8 dir_x, dir_y;
    /* Sprite (sprites.h): the scene slot of its sheet, the sheet's state,
     * the animation being played, its current frame and its first and last
     * frames, all positions in the slot's frame table */
    u8 slot;
    u8 state;
    u8 anim;
    u8 frame;
    u8 frame_start;
    u8 frame_end;
    u8 animate;      /* also cycle the frames while standing still */
    u8 anim_hold;    /* frames since last moved - bridges the 1-frame gaps at
                        tile boundaries so a walk cycle doesn't stutter/reset */
    u8 enabled;
    u8 asleep;  /* put to sleep by the engine because it is far from the
                   screen (active is 0 then too, as in GB Studio, where an
                   actor off screen is deactivated and woken when the camera
                   comes back). A script's own ACTOR_DEACTIVATE clears it. */
    u8 active;  /* ACTOR_ACTIVATE/DEACTIVATE: AI, movement, collision and
                   interaction. A script deactivating an actor also clears
                   `enabled`, as in GB Studio 3.x, so that it disappears; an
                   actor hidden by ACTOR_HIDE stays active: it still moves and
                   blocks. */
    u8 moving;
    u8 move_speed;
    u8 anim_speed;
    u8 collisions_enabled;
    u8 movement_type;
    BANK_PTR events_ptr;
    /* Projectiles (v4). collision_group is a bitmask (1=player, 2/4/8=group
     * 1/2/3 - collisionGroupDec(), src/lib/compiler/helpers.js) - what this
     * actor IS, for a projectile's own collision_mask to test against.
     * hit1/2/3_idx are event_ptrs[] indices (like events_ptr's own source
     * index) for this actor's Hit (Group 1/2/3) scripts - resolved to a real
     * BANK_PTR only at the moment a hit fires, not pre-resolved like
     * events_ptr, since most actors never get hit at all in a given scene.
     * u16, not u8 (v4 fix): this is a project-wide event_ptrs[] index that
     * cumulatively grows scene by scene, routinely exceeding 255 well before
     * a real game's last scene - see scene.c's scene-blob-layout comment. */
    u8 collision_group;
    u16 hit1_idx;
    u16 hit2_idx;
    u16 hit3_idx;
    /* On Update subsystem (v4). update_idx is an event_ptrs[] index for this
     * actor's Actor.updateScript (like hit1/2/3_idx, always compiled even
     * empty - the "is it really empty" check is 0xFF or the compiled-script
     * empty check, done at launch time, not pre-filtered here). update_ctx
     * is which UPDATE_CTX pool slot (update_script.h) currently owns this
     * actor's persistent script, or UPDATE_CTX_NONE if it isn't running -
     * runtime-only, never compiled. See update_script.h for why this needs
     * its own saved VM state instead of just reusing script_ptr. u16, not
     * u8, for the same project-wide-index reason as hit1/2/3_idx above. */
    u16 update_idx;
    u8 update_ctx;
} ACTOR;

typedef struct
{
    u8 x, y;
    u8 w, h;
    u8 type; /* 0 = walk-over, 1 = action (A button) */
    BANK_PTR events_ptr;
} TRIGGER;

/* OPERATOR_TYPE from GameTypes.h - order is part of the compiler contract */
enum
{
    OPERATOR_EQ = 1,
    OPERATOR_NE,
    OPERATOR_LT,
    OPERATOR_GT,
    OPERATOR_LTE,
    OPERATOR_GTE
};

typedef void (*SCRIPT_CMD_FN)(void);

/* The opcode table is two parallel arrays (script_cmds[] / script_cmd_arg_lens[])
 * rather than an array of {fn, args_len}: a far read of a mixed-size struct
 * field mis-indexes under 816-tcc. */

#endif
