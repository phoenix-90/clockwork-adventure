# Specifications (from the human)

This file holds only what the game's owner asked for. Choices made by Claude to
fulfil these requests belong in [DESIGN.md](DESIGN.md), not here.

## Original request (2026-12-24)

### Platform and view
- 3D, first and/or third person perspective, configurable.
- Runs in the browser and on desktop.

### Structure of the game
- Rogue-lite: randomly generated levels with obstacles.
- Death ends the round, but some of the upgrades are permanent and stay.
- Multiple levels, with a boss at the end of each.
- A boss only has to be beaten once, but can be beaten again if wanted.
- Each round always starts at the first level, but there is an easy path to the
  second level if the first one has been beaten.
- Fighting + parkour + upgrades + simple puzzles (keys for doors, buttons that
  need to be pressed).
- Mostly a fighting game with a lot of enemies, but there should be time with no
  enemies as well.
- The terrain should have lots of obstacles to move through.

### Style
- Steampunk, low-poly and low resolution, but adjustable so people can change it
  as they want.

### Enemies
- **Spider:** tanky amount of HP. Made of cogs and brass, moves with steam, can
  climb walls to get to you, and tries to bite you to deal damage.
- **Drone:** small amount of HP, but not a one-shot kill. Flies and shoots red
  lasers at you. Keeps its distance but does not go too far away.

### Starting weapons
- **Laser sword:** made of lasers, with a handle that produces them. Less damage,
  but fast.
- **Steampunk rifle:** shoots blue lasers. More damage, and has to reload after
  every shot.

### Movement
- Some of the movement: walking, sprinting, jumping, and a grappling hook to
  traverse the obstacles.

### HUD
- Shows health, current weapon and crosshair.

### How we work
- Assets should be easily editable.
- Code cleanliness and good architecture matter, because we build on the game
  iteratively.
- Start simple, so progress can be checked in stages with feedback.
- Keep human-provided specifications in a file, separate from design decisions
  made as a consequence.
- Ask clarifying questions before starting.

## Answers to clarifying questions (2026-12-24)

- **Engine:** Three.js + TypeScript.
- **Assets:** models as `.glb` edited in Blockbench, textures as PNG, stats in
  JSON files.
- **Levels:** handmade rooms, shuffled into a random order.
- **Upgrades:**
  - Cogs are kept only for the current round, but you can buy or craft permanent
    upgrades while you have them.
  - Bosses give permanent upgrades as well.
  - Kills give XP and level-ups (not permanent).
  - Level-ups give upgrades (also not permanent).
- **Grappling hook:** both styles. Hold one button to reel in, or just hang on to
  swing.
- **Hook points:** almost any surface within range.
- **First stage:** a movement playground. One test room with walking, sprinting,
  jumping, the grapple, both camera views and the adjustable low-res look. No
  enemies yet.

## Feedback on the movement playground (2026-12-24)

Where this differs from the text above, this newer version counts.

### Wall jump
- A wall jump pushes you off the wall and up.
- It should be physically realistic: multiple wall jumps in a row are not possible
  until you have a power-up for it.

### Grappling hook
- Press Q to fire, release Q to let go.
- E reels in while the grapple is held.
- The right mouse button does nothing for the grapple.
- No jumping during the grapple.
- The hook has a position and momentum. It takes time to shoot out and to reel
  back, so there is some time between grapples.
- There is also a small, configurable cooldown between shots.

## Feedback on the weapons (2026-12-24)

Where this differs from the text above, this newer version counts.

### Rifle
- A scope to look through with the right mouse button.
- It does not recharge on its own. Press R to reload the charge.
- Holding the left mouse button for longer than half a second powers up the laser. It
  reaches full charge after four seconds.
- With only half a charge left, a shot can only use that half and no more.
- The power-up of the gun is shown in different colours.
- Stronger hit effects, with impact frames. Only for the rifle.

### Sword
- Fine as it is.

### Both
- Sound effects.
- A second attack.

## Feedback on the enemies (2026-12-24)

### Drone
- Fine as it is. A powered-up rifle shot may destroy it in one hit.

### Steam spider
- Leaps at you from a few metres away, also down from walls. You can dodge it.
- Ambushes: it waits on walls and ceilings until you come close.
- Circles around you and backs off between attacks.
- A steam attack that hurts when you stay close to it for too long.
- Uses walls more, even when the floor is free.
- Crosses pits, along the side walls or by jumping, so pits do not keep you safe.
- A strong rifle hit knocks it off a wall and leaves it helpless for a moment.
- Looks (from a picture of a metal model spider): slim instead of bulky. Long, thin, jointed
  legs with high knees, made of copper and brass rods and steel plates. A slim steel body, a
  cog on its nose, brass valves on top, and a glowing green glass tank at the back.

### Fire blob (new)
- A round blob of fire. Its diameter varies from half the width of the player to twice that
  width.
- Bright orange in the centre with a reddish outer ring.
- Flame licks from blue to white that come and go. They are its idle animation, separate from
  how the blob moves.
- Jumps straight up out of the lava, to a different height each time, and falls back into it.
- Explodes into a shower of little lava bits, which are gone after a few seconds, when it
  touches the player or another enemy (drones too), or when a weapon or projectile hits it.

## Feedback on the wall jump (2026-12-24)

Where this differs from the text above, this newer version counts.

- No hard rule that allows only one wall jump before touching the ground.
- Kicking off a wall is always possible when the player is in the air next to a wall.
- Wall jumps are limited by physics only. A kick needs momentum to be effective, so the height
  that can be gained becomes much smaller after the first kick.
- No special rules, just good physical modelling.
- Climbing up a narrow shaft by kicking from wall to wall is fine and stays possible.

## Feedback on the look of enemies and weapons (2026-12-24)

- The metal parts of the enemies are shiny.
- The metal parts of the weapons are shiny too.

## Feedback on the test level (2026-12-24)

- The test level is bigger.
- It has a safe zone in which nothing can hit you.
- You spawn in the safe zone.
- You cannot attack out of the safe zone either.

## Feedback on hits and light (2026-12-24)

- Hits of the rifle knock enemies back a little, more when the gun is charged up more.
- The sword does a little more damage.
- Everything made of light or laser glows, and so does the green part of the spider.

## Feedback: sword knockback and training room (2026-12-24)

- Hits of the sword knock enemies back too.
- There is another room on the other side of the safe room, with simple door puzzles and a flat
  area with lots of dummies to train with.
- Some of the dummies look like the enemies but do not act like them.

## Feedback: ceilings and piercing shots (2026-12-24)

- The rooms have a ceiling.
- A shot of the fully charged gun pierces enemies: it goes through them and keeps its power until it
  hits a wall.

## Feedback: crouching and sliding (2026-12-24)

- Hold Ctrl to crouch and go through tight areas.
- Crouching while sprinting is a slide instead, with a small speed boost.
- The slide ends when you let go of Ctrl, or after 5 seconds.
- The puzzle rooms have an area where you use the crouch and the slide.

## Feedback: block, speed and soft enemies (2026-12-24)

- The metal of the spider's legs is darker.
- Walking into an enemy gently pushes the player away. Enemies are not like walls.
- The sword's spin becomes a block, which stops damage and makes the player slower. A slider in the
  settings decides how much slower.
- Walking is 10 m/s, sprinting is 20 m/s.

## Feedback: look of the rifle (2026-12-24)

- The rifle looks like the reference picture: an open wooden stock with a steam bottle, a lever, a
  boiler drum with a gauge, a caged brass barrel, copper pipes, and a scope on golden scrolls.
- The green lamps of the picture have the charge colours of the first rifle model instead.

## Feedback: sprint, recoil and reloading (2026-12-24)

- Sprinting is 15 m/s instead of 20 m/s.
- The rifle has recoil when it was fully charged.
- The reload animation is better than just tilting the rifle.
- Instead of pumping the rifle, reloading looks like putting batteries filled with blue liquid into the
  gun, like reloading a sniper rifle.

## Feedback: sword model (2026-12-24)

- The sword looks like a picture of a steampunk sword: copper plates with a golden cutting edge, an open
  back with cogs and glowing cyan cables, small glowing vials, a geared guard with golden feathers, a
  handle wrapped in gold bands, and big cogs at its end.
- The sword has a deploying animation when you equip it.
- The cutting edge faces away from you when you hold the sword.
- The sword is a little less complicated than the first version after the picture.
- The lever of the rifle is bronze.
- The rifle has a deploying animation too.
- The animation for swinging the sword is better.

## Secret code (2026-12-24)

- Up, up, down, down, left, right, left, right (arrow keys), A, B, Enter in that order gives you 999 HP
  and 999 damage with every weapon.

## Feedback: screen and block (2026-12-24)

- All text that would appear in the middle of the screen is at the bottom.
- The screen shows a silhouette picture of the weapon you are using.
- The indicator of the rifle's charge is better.
- The block animation is better than spinning.
- The crosshair is better.
- While blocking you still take 2 damage from enemies.
- Between blocks there is a cooldown of 10 seconds, which the screen shows.
- The crosshair is configurable in the settings.

## Feedback: drones (2026-12-24)

- The drones look more like the picture of a steampunk battle drone: two fans in brass rings held by
  pipes, a tall brass body with a copper grille, a double-barrelled gun on each side, and fire at the back.

## Feedback: player (2026-12-24)

- The player looks more like the picture: a grey-haired fighter with a goatee, a dark vest with a leather
  harness and belts, a brass gauntlet on the right arm, a rolled up white sleeve on the left one, boots,
  and a metal brace on the left leg.
- Skin, hair and gender are configurable in the settings.

## Feedback: character and title screen (2026-12-24)

- The character is less blocky and has a better walking animation.
- There is a title screen with a Play button and a Settings button. The game does not start before Play is
  pressed.
- The title screen shows your character at rest, with the gun on the shoulder and one hand on the sword like
  a cane.
