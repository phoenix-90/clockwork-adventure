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
- Flame licks from deep to light orange that come and go. They are its idle animation, separate from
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
- Since 2026-12-29 the same code also makes every hit of the mech do 333333 damage.
- Since 2026-12-29 it also gives a 200% boost to the attack speed of the player.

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
- Hats are too: a top hat, a bowler, a flat cap, an aviator cap, goggles or a fedora, in a colour that you choose. They are free.

## Feedback: character and title screen (2026-12-24)

- The character is less blocky and has a better walking animation.
- There is a title screen with a Play button and a Settings button. The game does not start before Play is
  pressed.
- The title screen shows your character at rest, with the gun on the shoulder and one hand on the sword like
  a cane.

## Feedback: cogs and EXP (2026-12-24)

- Enemies drop 5 cogs and 2 EXP when they die. Big enemies drop 10 cogs and 5 EXP (changed 2026-12-25).
- A meter shows how much EXP is needed to level up.
- The EXP needed for a level-up grows a little with every level.
- A counter shows the cogs.

## Feedback: upgrades (2026-12-25)

- Each level-up offers 3 upgrades, and you choose 1 of them. It lasts for the round.
- Cogs cannot be spent yet.

## Feedback: airships (2026-12-25)

- The airships of the second level look more like the two pictures: a bronze warship with a plated, ribbed
  gas bag, spiky fins and cyan turbines, and a copper steamer under a glowing amber balloon, with cogs,
  portholes, smoking chimneys, a big propeller and a cargo platform. The sky is a sunset.

## Feedback: new enemies (2026-12-25)

- Four new enemies, two for each of the new levels. The airships come first, then the village.
- **Balloon mine** (airships): drifts towards you, swells, ticks and explodes. Shoot it from far away, or push it
  into other enemies, which the explosion also hurts.
- **Harpooner** (airships): an old captain who stays on deck, fires a harpoon on a chain and pulls you in for a
  hit. Sidestep when it aims, or block the harpoon with the sword.

## Feedback: captains (2026-12-25)

- The captains of the airships (the harpooners) look like the picture: an old man with a white beard, a brass
  monocle, a leather cap with copper studs, a long leather coat with buckles, and a right arm of copper and pistons.

## Feedback: death screen (2026-12-25)

- Dying shows a death screen with two buttons: Retry takes you back to the factory, and Title takes you back to
  the title screen.

## Feedback: sandbox (2026-12-25)

- The sandbox has samples of all the levels.
- Retry after dying in the sandbox takes you back to the start of the sandbox, not to the levels.
- Enemies in the sandbox do not drop cogs.

## Feedback: name (2026-12-25)

- The game is called Clockwork Adventure.

## Feedback: bouncing weapons and idle animation (2026-12-25)

- In first person, the rifle bounces with your jumps. The sword does the same.
- The character has an idle animation.

## Feedback: temple (2026-12-25)

- The Japanese style level is more like the inside of a temple, and has multiple floors.

## Feedback: grapple (2026-12-25)

- The grapple has a nice animation for shooting out, and its rope is black.
- Its tip looks like a claw. The claw is closed while it is attached to something, and opens when you release it.
- Its range is half of what it was: 16 m instead of 32 m.

## Feedback: ground slam (2026-12-25)

- Pressing crouch in the air is a ground slam. It does a little damage to enemies and pushes them away.
- Jumping right after hitting the ground gives a small jump boost.

## Feedback: grappling enemies (2026-12-25)

- The grapple works on enemies. It pulls small ones to you, and it pulls you to big ones.

## Feedback: keys (2026-12-25)

- The keys can be changed in the settings.

## Feedback: Japanese area and signs (2026-12-25)

- The Japanese area feels like the picture: a tower of crooked, colourful houses stacked on top of each other, with
  tiled roofs, balconies and strings of orange lanterns, floating in a blue sky.
- There are no signs in the levels, only in the sandbox. (Since 2026-12-29 the last level has one, see the end.)

## Feedback: enemies coming back (2026-12-25)

- In the levels, enemies do not respawn until you beat the game or die. In the sandbox they still respawn.

## Feedback: samurai (2026-12-25)

- The clockwork samurai is in the sandbox only.
- It looks like the picture: brass and teal armour with layered shoulder plates, a helmet with two tall horns and a sun,
  a bronze mask with one glowing eye, a glowing teal gem on the chest, a big round belt buckle, two steaming pipes behind
  the shoulders, and a glowing teal sword in each hand.

## Feedback: ninja (2026-12-25)

- The ninja, the second enemy for the Japanese area, is in the sandbox only.
- It looks like the picture: a dark hood and scarf, brass goggles, a gas mask, a leather breastplate with crossed
  straps, brass plates on the shoulders, a clock as a belt buckle, pouches, a brass gauntlet with a lens, a brass
  dagger, a launcher on its back and a cane at its hip.

## Feedback: more dummies (2026-12-25)

- The balloon mine, harpooner, samurai and ninja are also dummies in the training yard.
- They stand in fighting poses like the real enemies.
- The training yard is a bit bigger.

## Feedback: enemies of the Japanese area (2026-12-25)

- There are no drones in the Japanese area.
- The samurai and the ninja are in it instead: three of each.

## Feedback: tesla gauntlet and shops (2026-12-25)

- The tesla gauntlet is a new weapon.
- There is a shop in the safe areas of every place. You spend cogs there to buy new weapons.
- A weapon that you buy stays in your inventory forever, no matter what.
- The settings have a tab for the inventory. It shows your character with the 2 weapons that you have equipped.
- The title screen changes with the weapons that you have equipped.

## Feedback: healing potions (2026-12-25)

- You have 3 healing potions. Drinking one heals 50 health.
- The shop sells more for 10 cogs each, up to 3 per level. You never carry more than 3.
- After dying or winning the game you have 3 again.
- Drinking has an animation, and you cannot attack during it.

## Feedback: steam hammer, scatter cannon and safe zones (2026-12-25)

- The steam hammer and the scatter cannon are new weapons. They are bought, kept, shown and upgraded like the gauntlet.
- Hammer: a slow, wide smash that sends enemies flying. Hold the second attack for steam, and a rocket smash takes you ahead.
- Cannon: two barrels with eight pellets each, strong up close. Both at once throw you back, or up from the floor.
- You can only change which two weapons you carry in a safe zone, or on the title screen. Keys 1 and 2 work everywhere.

## Feedback: low health (2026-12-25)

- When you are low on health, the edges of the screen pulse red.

## Feedback: hammer swing (2026-12-25)

- The hammer has a better swing animation.

## Feedback: combo meter (2026-12-25)

- A combo meter with the ranks D, C, B, A and S. Mixing attacks without being hit raises it.
- Being hit costs one rank, but a blocked hit does not. It drops after a few seconds without a hit. Slides, wall jumps and
  the hook hold it up.
- Enemies drop more cogs: 20% more at C, 40% at B, 60% at A, and twice as many at S.
- It is a big letter with a bar at the right edge of the screen.

## Feedback: workbench (2026-12-25)

- Next to every shop is a workbench, where cogs buy upgrades that stay forever, also after dying.
- 10 more health, up to 3 times (30, 60 and 90 cogs). A 4th potion (100). A longer hook, up to 2 times (40 and 80).
  Better grip for wall jumps (80). Starting each round with 10 cogs (50), then 20 (100).
- After winning there is one last visit to the workbench. Dying still loses the cogs.

## Feedback: armor (2026-12-25)

- The shop has a new tab for armor, and the inventory has 2 armor slots.
- The first two armors are double jump boots (100 cogs) and dash legs (80 cogs).
- Boots: press jump again in the air, once until you land.
- Dash legs: X is a quick burst of about 6 m where you move, every 1.5 seconds and once in the air. It does not protect you.
- Armor is kept and changed like the weapons, and you see it on your character.
- The grapple is armor too, instead of something you always have. You start with it in your inventory, already on in slot 1. (Since 2026-12-31 it is sold in the shop instead.)
- Power gloves (100 cogs): you do 20% more damage with every weapon and with the ground slam.
- Chest plate (100 cogs): you take 20% less damage from everything, also from falling into a pit.

## Feedback: steampunk border (2026-12-25)

- A steampunk border goes around the screen while you play: pipes with rivets, and cogs that turn in the corners.
- The top left corner shows the stats of the enemy that you look at: name, health, attack, distance and what it is doing.
- A setting turns the border off. The stats stay.
- The dials on the border show your speed.

## Feedback: bridge and boss (2026-12-25)

- The fourth and last level is a big, open steampunk bridge: iron and brass at dusk, over a city in the smoke.
- It starts at a small station with a shop and a workbench. Then come about 60 m of bridge with a wrecked train, 3 drones
  and 2 spiders, and then the arena. A gate shuts behind you, and the exit opens only when the boss is destroyed.
- The boss is the Furnace Colossus, a walking furnace after a reference picture, about 9 m tall, with 5000 health.
- Claw smash 30 damage, shock wave 20, fire 8 per hit, charge 35. Below half of its health it also throws coals, 15 each.
- It is stunned for 4 seconds when it runs into a tower. Its furnace takes double damage.
- It leaves 100 cogs. A wide health bar at the top of the screen shows how it is doing.
- A piece of the bridge with the boss is in the sandbox, for practice.
- Later the same day it got harder: smash 40, wave 28, fire 11, charge 45, coals 20. It speeds up bit by bit with the
  damage it took. There is a cut scene at the start, and one at half health. Then cracks cover it, lava spews out, and
  it also erupts (20, puddles 6), opens geysers (25) and leaps (45, its wave 28).
- Later it got harder again: smash 50, wave 35, fire 14, charge 56, coals 25, eruption 25 (puddles 8), geysers 32,
  leap 56. It attacks more often, because its breaks are shorter. Its warnings stay as long as they were.
- Its end is a cut scene of 9 seconds: it staggers back, reaches for you with one claw, falls on its knees, glows
  brighter and brighter, and its last roar breaks off. Then the furnace blows up. The camera goes past the smoking wreck
  to the gate that opens, and "Furnace Colossus destroyed" appears. It can be skipped like the others.
- The cogs come when the scene is over. The wreck stays on the bridge, and does not block the way.

## Feedback: doorways between levels (2026-12-25)

- Instead of a wall of light, each level ends at a steampunk double door: a brass frame with rivets and a lamp on each
  side, and two halves of dark wood with a big cog in the middle.
- When you come close, the cog turns and splits, and the halves slide apart. Behind them is soft, warm light.
- A plate above the door shows the level you are about to enter. In the last level it says "The End".

## Feedback: giant mech (2026-12-27)

- Up arrow, left arrow, down arrow, right arrow, in that order, summons a giant mech. This works only in the sandbox.
- Its name is "Eva: unit zx". You can get in and walk around. It looks like a reference picture, without the flamethrower.
- It has two arms for weapons: missiles or a laser on the left, a giant sword or a rail gun on the right.
- It has cool animations.
- The sandbox has a GIANT open field without a roof to test it.
- Approved details: the field is 300 × 300 m, behind the start, without real enemies. The mech is 25 m tall and always
  lands in the field. `B` gets in and out, `V` changes the view, `1` and `2` switch the weapons. Nothing hurts you inside.
- Damage: 8 missiles of 120, laser 400 per second, sword 800, rail gun 1500, stepping on something 300.
- Later the same day: it should look more like the picture and be less round. It has no teeth and no mouth. The missile
  launcher is smaller.
- Then the laser and the rail gun got smaller too. It holds the sword in front, not behind its back. It has no purple
  cloth: no beard and no loincloth.
- Better animations for getting in: the mech kneels, the cockpit opens, your character hops onto its knee and flips into
  the cockpit. For getting out, it kneels, and your character jumps out and lands in a cool pose like in the second
  picture: a low crouch with wide knees and one hand on the ground.
- It has a jet pack to go to other places. Approved: they are outdoors around the field, without a loading screen, and you
  can land there, get out and walk around. All four were wanted: a ruined city, snowy mountains, floating sky islands and
  a volcano.
- The sprint is faster and has a better animation, and the mech has a dash. Chosen without asking: 44 m/s instead of 26,
  flying with the sprint key 96 instead of 72, and a dash of 45 m with the dash key every 1.5 seconds, also in the air.
- Speed warp effects when the mech is fast enough, at least in a sprint, and stronger the faster it is. The weapons are not
  visible while it sprints. The sprint is even faster and looks like that of a human, after a picture of a sprinter at the
  start. Approved: 70 m/s instead of 44; the warp starts at about 160 km/h, is about 40% in a full sprint and full in a dash;
  an attack in a sprint brings out only that weapon; the setting for flashes and shaking turns the warp off.
- The mech holds its sword like a real sword and fights like a samurai, with better animations. Approved: both hands in front
  of the body, a low stance, four cuts one after the other (800, 800, 800 and 1200 damage), and one cut in a dash.
- A fifth weapon that needs both hands, so nothing else can be used: a dagger that cuts reality itself, like the white line
  across the whole screen in a picture. Approved: key `3`; the left mouse button makes quick cuts of 500 damage; the right one
  makes everything quiet, cuts the picture apart and hits everyone along the line up to 150 m away for 2500, every 5 seconds.
- In first person you do not see the body of the mech, but still its hands.
- Better models for all weapons, also for the five that you carry on foot.

## Feedback: village and clocktower (2026-12-28)

- Two new areas after the first boss: a clockwork village on stilts above the water, and then a giant clocktower that
  floats in the sky.
- Approved plan, the village first and the clocktower right after, with pictures at the end:
  - Level 5, "The Tidewheel Village": a safe harbor, fishing docks with breaking planks, rafts and harpooners on the roofs,
    water wheels that you ride up, a market square with three buttons that open the gate, and a lighthouse that you climb on
    the outside. 4 drones, 3 harpooners, 2 spiders and 2 balloon mines. Early morning mist, crooked houses, lanterns, boats.
  - Level 6, "The Skyclock": floating rocks, a hall of big turning cogs, a shaft with giant pendulums, clock faces that you
    cross on the moving hands, and the bell room with the last fight. 4 spiders, 3 drones, 2 ninjas and 2 samurai. Sunset.
  - A pendulum takes 20 health. The water counts as a pit: 25 damage and back to the last checkpoint, no swimming.
  - No new enemies and no second boss. Both levels work without the grapple. The first four levels stay as they are.
  - A small piece of each level is in the sandbox, to try them without beating the boss.

## Feedback: inside the clocktower (2026-12-28)

- The clocktower looks like a reference picture: towers of dark bronze with gold ledges, huge cogs with spokes up the corner,
  round balconies with iron railings, warm clocks with Roman numerals, a glass dome with glowing clockwork on copper coils,
  pipes and gauges, iron bridges to a second tower, rails, cobbles and lamps, and a golden, hazy sky with more towers.
- You explore the inside of the tower, not the outside. It has lots of rooms going up, and not every room has a puzzle.
- The rooms, from the bottom (this replaces the floating rocks and the clocks on the outside of level 6 above):
  1. entrance hall, boiler room (steam, and a key), workshop
  2. library, study, storeroom
  3. gear hall (turning cogs), cog store
  4. dining room, bedroom, guard room, garden in the glass dome
  5. pendulum hall
  6. observatory, archive, shop of the clockmaker
  7. clock room (you ride the hand behind the big clock)
  8. bell room and exit
- Outside are only the start and a short bridge to the door. Enemies and damage stay the same.
- The piece in the sandbox and the tower that you see from the village have the new look too.

## Feedback: enemies of the stilt village (2026-12-28)

- The stilt village (level 5) has only ninjas and two new enemies. The drones, harpooners, spiders and balloon mines
  that it had are gone. This replaces the enemies in the plan of level 5 above. The other levels keep theirs.
- **Rusty diver** (big, 240 health): an old brass diving suit with a glowing window, tanks and an anchor. It swings the
  anchor when you are near (20 damage), and shoots water that shoves you away (10 damage). Then its tanks refill, and you
  can hit it. At the docks it hides under water, and bubbles show where it will climb out.
- **Clockwork gull** (small, 70 health): a brass bird with canvas wings, a key and a sharp beak. It circles above you,
  screeches and dives (15 damage). Step aside, and its beak is stuck in the planks for 2 seconds. You can shoot it, or
  pull it out of the air with the hook.
- 11 enemies, as many as before. Docks: 2 divers, 2 gulls, 1 ninja. Market: 2 divers, 1 gull, 1 ninja. Lighthouse: 2 gulls.
- The village piece in the sandbox has a diver and a gull instead of its harpooner and drone.

## Feedback: enemies of the clocktower (2026-12-28)

- The clocktower (level 6) has two new enemies, and of the old ones only its two samurai. The spiders, drones and ninjas that
  it had are gone. This replaces the enemies in the plan of level 6 above. The other levels keep theirs.
- **Tall clock** (big, 280 health): it looks like a grandfather clock, but its hands run backwards. When you come near, it
  grows legs. It swings its pendulum (20 damage), and its chime sends a ring over the floor (15 damage) that you jump over.
  After a chime its door hangs open for 2.5 seconds, and hits on the glowing clockwork do double damage.
- **Windup mouse** (small, 40 health): brass, with a key in its back and a chain as its tail. It runs in a zigzag, jumps and
  bites (8 damage). After about 5 seconds its spring has run down, and it stops for 2 seconds. The hook pulls it to you.
- 15 enemies. Boiler room: 3 mice. Gear hall: 1 clock, 2 mice. Guard room: 1 samurai. Archive: 1 clock, 2 mice. Clock room:
  1 clock. Bell room: 1 samurai, 1 clock, 2 mice. The pendulum hall has none, and the quiet rooms stay quiet.
- The clocktower piece in the sandbox has a tall clock and two mice instead of its drone.

## Feedback: more areas for the mech (2026-12-28)

- Four new places in the west of the open field, without a loading screen. The four old ones stay as they are. Each has a
  landing place with a sign and a checkpoint, its own sky, and practice targets that do not fight back.
- **The giants' graveyard:** a desert with a deep canyon of red rock, and rusty wrecks of old mechs. You can sprint through
  the canyon and below the ribs of a giant. Orange sky and blowing sand.
- **The storm harbor:** a rough sea, cranes, a lighthouse, piers and a stranded battleship. The mech wades through the sea
  and can land on the battleship. On foot, deep water sends you back to the last checkpoint. Dark sky and rain.
- **The glowing forest:** mushrooms taller than the mech, crystals and a small lake, at night. The caps throw the mech high
  into the air. Hold the crouch key to land on one.
- **The colosseum:** a plate in the middle starts five waves of targets against the clock. It shows your time and
  remembers the best one. Golden evening.

## Feedback: people and quests around the open field (2026-12-28)

- All nine areas of the mech have 5 to 8 people that you can talk to, 60 in total. They fit their area, and one in each area
  gives a small quest for an item with a small buff. You get out of the mech, walk up to them and press the shop key.
- You keep the items forever. They all work at once, also in the levels, and have their own part in the inventory.
- You and the mech cannot hurt the people. They duck when it comes close.

| Area | Quest | Item | Buff |
| --- | --- | --- | --- |
| Open field | Flatten the 24 dummies of the army with the mech | Lucky magnet | Cogs and EXP fly to you from 50% further away |
| Ruined city | Find 3 lost pages on the roofs | Mason's medal | 10 more health |
| Snowy mountains | Light 3 signal fires on the peaks | Warm flask | Potions give 10 more health |
| Volcano | Get 3 fire stones out of the lava | Ember stone | The sword does 8% more damage |
| Sky islands | Bring 3 letters to people on other islands | Feather charm | A pit costs 10 less health |
| Giants' graveyard | Find the heart cog at the end of the canyon | Giant's tooth | The ground slam does 5 more damage |
| Storm harbor | Get 3 lost crates out of the sea | Sailor's knot | The hook pulls you in 10% faster |
| Glowing forest | Catch 5 light seeds above the giant mushrooms | Spore cap | You jump about 10% higher |
| Colosseum | Beat all five waves | Champion's laurel | You can block again 10% sooner |

## Two more weapons and two more armors (2026-12-28)

- Saw launcher (80 cogs): shoots spinning saws that bounce off walls up to 3 times and cut everyone in their way, 30 damage.
  The right button calls all of them back, and they cut again. There are only 4 saws.
- Chain blade (80 cogs): a wide sweep that hits everyone within 6 m, 30 damage. The right button pulls a small enemy to you, or
  you to a big one. It is slower than the sword and cannot block. Its blade is a knife after the user's picture: steel with
  waves, a golden back, a collar of brass with cogs, and a walnut handle with a window.
- Glider wings (100 cogs): hold jump while falling to glide slowly and far. You always sink.
- Shock belt (80 cogs): when an enemy hurts you, it zaps everyone within 4 m and freezes them for a moment, once every 10 seconds.
- Each has its own model, sounds and shop picture, and can be tried for free in the sandbox. Each weapon has three upgrades.
- No level was changed for them.

## Steam revolver (2026-12-28)

- The user asked for a revolver with 6 shots and a pouch of coins, after a picture: engraved brass and copper, cogs, a pressure
  gauge with a pipe, a dark red wooden grip with a skull and a diamond, and smoke from the barrel.
- One shot for each click, 40 damage. R reloads in 1.5 seconds, and it reloads by itself when it is empty.
- The right button throws a coin up. If you shoot the coin, the bullet bounces to the nearest enemy within 50 m for double damage.
  With several coins in the air it goes from coin to coin first, with 40 more damage for each.
- The pouch holds 4 coins, and a new one comes every 3 seconds. Coins never cost cogs.
- 80 cogs in the shop, free in the sandbox. Three upgrades: more damage, a faster reload, and one more coin.
- No level was changed for it.

## Shorter shop cards (2026-12-28)

- The shop only shows each item, its name and what it costs. The description appears when you hover over the item.
- You buy by clicking the item instead of pressing its number.

## Randomized rooms (2026-12-29)

- The user asked for randomized rooms, and approved the plan for the factory "but for all the levels except the boss level".
- The start and the exit of a level stay the same. The rooms between them are picked at random, in a random order. Every Play and Retry
  gives a new mix, never the same twice in a row. Every room can be finished without the grapple and opens its own way on.
- Three new rooms for each level, one of them calm (in the Skyclock the music rooms). Each level keeps its own kinds of enemies.

| Level | Rooms in a round | New rooms | Mixes |
| --- | --- | --- | --- |
| The Foundry | 3 of 6 | casting hall, cog hall, store room (calm) | 120 |
| The Sky Fleet | 3 of 6 | cargo ship, wreck, greenhouse ship (calm) | 120 |
| The Clockwork Temple | 2 of 5 | theatre, cog floor, garden (calm) | 20 |
| The Iron Span | always the same | | 1 |
| The Tidewheel Village | 3 of 6 | boatyard, bell pier, tea pier (calm) | 120 |
| The Skyclock | 4 of 7 | weight shaft, toy works, music rooms (calm) | 432 |

- For this, some old rooms had to change: the village is at one height, the stairs of the Skyclock are at its side walls, and the glass
  dome can be on either side of the tower.

## Boss after the clocktower (2026-12-29)

- The user asked for a boss level after the clocktower, and approved the whole plan with one change: the boss looks like the user's
  picture of a warrior with white hair, purple cloth, golden edges and two glowing swords, but its mask is copper.
- **Level 7, The Midnight Dial:** the top of the tower at night, above the clouds. A balcony with shop and workbench, a short stair
  between turning cogs, and a round clock 44 m wide as the arena. It was the last level until the night train, and is always the same.
- **The Hourkeeper:** a little bigger than you (first 7 m tall, then the user asked for this), 6000 health, 150 cogs. Its chest opens when its sword is stuck and after each chime. Hits on
  its golden heart do double damage then.
- At half of its health the clock strikes midnight: four of the twelve numbers fall out of the floor, it gets faster, and it has
  three more attacks.
- Three cut scenes that can be skipped: it wakes, midnight strikes, and its clock stops.
- A piece for practising is in the sandbox.

| Attack | Damage | What to do |
| --- | --- | --- |
| Two or three quick cuts | 30 each | step back or dash |
| Long thrust | 50 | step aside, then hit the heart |
| Low sweep | 35 | jump |
| Chime ring | 30 | jump, then hit the heart |
| Lightning on the numbers that glow | 35 | leave them |
| Vanishes and appears behind you (stage 2) | 45 | listen for the ticking, turn or dash |
| Throws its short sword, which comes back (stage 2) | 30 | dodge twice |
| The hands of the dial turn once (stage 2) | 25 | jump |

- **Smaller boss (2026-12-29):** the user asked for a boss "around the same size as you but a little bit bigger". It is about 1.9 m
  tall while it hunches and 2.5 m when it stands upright. Its swords reach as far as they look, so less far than before. Its
  health, its damage and its warnings are the same.
- **Faster boss (2026-12-29):** the user asked for faster attacks, saw the times before, and chose the fastest of three offers: all
  warnings and the wait between attacks are 45% shorter. It also runs at 9 m/s instead of 7. Damage, health, the rest after an
  attack and the time its chest stays open are the same.

## Night train after the Hourkeeper (2026-12-29)

- The user asked for a level after the final boss with two new enemies, and approved the plan with two changes: no train boss, and
  none of the other enemies except the windup mice.
- **Level 8, The Midnight Express:** a steam train above the clouds. It was the last level until the Brass Colosseum. You get on at a platform with shop and
  workbench, and fight your way to the engine while the night rushes past the windows. There you pull the big brake, the train stops
  at a station, and the exit opens.
- Three of six wagons in each round, so 120 mixes, with 10 to 13 enemies. It can be finished without the grapple. Falling off costs
  25 health and brings you back to the last checkpoint.
- **Ticket Inspector:** strong and slow, with giant ticket pliers. Its whistle makes all enemies near it faster, unless you hit it
  hard enough before it blows. Then it is stunned.
- **Snapping Suitcase:** looks like the other luggage until you are near. After a bite it stays open for a moment and takes double
  damage.
- A wagon for practising against both is in the sandbox.

| Wagon | What is in it |
| --- | --- |
| Dining car | a fight between tables and chandeliers |
| Luggage car | climb the trunks to a key; some suitcases are alive |
| Mail car | a belt that runs against you, below stamping hammers |
| Boiler car | steam, and two buttons that open the door |
| Roof run | outside on the roof: jump over the low signal beams, duck under the high ones |
| Sleeping car | calm, no enemies |

## Final boss in the Brass Colosseum (2026-12-29)

- The user asked for a final boss in a giant colosseum, fought with the mech against a person in another giant mech, with three phases,
  and a cut scene for each of them and for its death. They approved the whole plan with three additions: the enemy mech looks like their
  picture (a bronze and gold knight robot), a third stand right before the boss sells the weapons of the mech, and the mech starts with
  only the katana.
- **Level 9, The Brass Colosseum:** a tunnel with shop, workbench and the stand for the mech, then sand 240 m wide with thousands of
  spectators. The keys on a tablet call the Eva. Nothing attacks before you sit in it.
- **Weapons of the mech:** missiles, laser and rail gun cost 700 cogs each, the reality dagger 1100. What you buy is yours forever. In the
  sandbox you can try all of them for free.
- **Baron Ferrum in the Crown Engine:** 32 m tall, 90,000 health, 300 cogs. Its phases begin at two thirds and one third of its health.
- **The Eva has 1000 armor in this level,** and two repairs of 350 on the key for potions. If it is destroyed, the phase begins again with full
  armor and both repairs. You cannot get out during the fight.
- **The jet pack is off during the fight** (asked for later the same day), also in the practice copy. The Eva can still jump and dash.
- In the cut scenes you see the whole Eva, also if you play in first person. In the fight, first person still shows only its hands.
- Four cut scenes that can be skipped: the Baron greets the crowd and comes up in his mech, its armor bursts, its core lights up, and the
  Eva drives its katana through the core.
- **The last cut scene** was made better on request later the same day. The user approved this plan, about 21 seconds, still skippable:
  the boss drops to one knee, and the Eva slowly raises its katana; it dashes in, with a slow, quiet moment before the hit; a white flash,
  the blade comes out of the back, and the Baron looks down at it; the Eva pulls it out and turns its back while the four chimneys go out
  and light bursts from the cracks; the boss blows up behind it, with a wave of sand; the camera follows the Baron, who tumbles over the
  stands and shakes his fist (nobody dies); his hat lands in the sand, and the Eva raises its katana to the crowd under confetti while the
  title appears and the gate opens. The setting for flashes and shaking turns off the white flash and the shaking here too.

| Attack | Phase | Damage | What to do |
| --- | --- | --- | --- |
| Hammer smash, with a ring | 1 | 180, ring 100 | dash back, jump over the ring |
| Wide swing | 1 | 130 | dash back |
| Cannon volley | 1 | 80 each | run, and change direction |
| Charge | 1 | 170 | dash aside. It hits the wall and is stunned: hit the boiler on its back, for double damage |
| Two saws that come back | 2 | 110 each | dodge twice |
| Chain hook, pulls you to it | 2 | 80 | dash aside |
| Pistons out of the sand | 2 | 120 | leave the glowing circles |
| Rocket leap | 2 | 200 | get out of the red circle |
| Four fast cuts | 3 | 110 each | dash away, then hit the open core, for double damage |
| Sweeping steam beam | 3 | 140 | jump over it, then hit the core |
| Raining fire | 3 | 90 each | leave the circles, then hit the core |
| Molten brass at the edge | 3 | 40 every 0.7 seconds | stay off the edge |

## Three more weapons and three more armors (2026-12-29)

- Furnace thrower (80 cogs): a stream of fire that reaches 8 m, for as long as you hold the button and the tank lasts. Enemies burn
  on for 3 seconds. The right button blasts steam that pushes everyone in front of you back, once every 5 seconds.
- Bomb launcher (80 cogs): 4 sticky bombs for walls and enemies, 45 damage each. The right button blows them all up. They do not
  hurt you, but throw you up when you stand near one.
  Bombs press buttons, but levers still need a direct hit.
- Big wrench (80 cogs): quick, heavy hits, 40 damage. The right button builds a small turret that shoots the nearest enemy for
  15 seconds. Hit it with the wrench to wind it up again. There is only one turret at a time.
- Ram shoulders (80 cogs): sprint or dash into enemies to hurt them and knock them away. Big ones only stumble.
- Spare heart (120 cogs): once per level you get back up with 40 health instead of dying.
- Shadow cloak (100 cogs): press `T` and enemies cannot see you for 4 seconds, or until you attack. Bosses still see you.
- All of them can be tried for free in the sandbox. Each weapon has its own model, sounds and three upgrades. The armors use the
  2 armor slots like the others.

## Feedback: portal, sign and a sample of the last boss (2026-12-29)

- The last level has one sign that shows how to call the mech.
- A portal at the start of the long hallway of the sandbox asks where you want to go, and takes you there. It leads only to the samples of
  the levels, not to the places of the mech.
- The final boss has a sample in the sandbox too.

## Desktop app (2026-12-30)

- The game is an app on the desktop, and it updates when the game is changed.

## Characters and clothes (2026-12-30)

The user asked for more characters and clothes, after a picture of a robot detective in a trench coat. They approved the whole
plan. The designs are our own, in the mood of the picture.

- **Four characters:** the adventurer, the Clockwork Detective (a robot with a face of brass and glowing eyes), the Clockwork
  Butler (a polished robot with one round eye and a moustache) and the Masked Stranger (a human with a gas mask and green lenses).
- **Five outfits:** vest, trench coat, tailcoat, pilot jacket and hooded coat. **Neck:** none, tie, bow tie or scarf. **New hat:** fedora.
- Outfit, trousers and neck each have their own colour. Robots have a colour for their metal and their eyes instead of skin, hair and beard.
- A character comes with a whole outfit, and everything can be mixed afterwards.
- All of it is free and only for show. You see it in third person, in the menu and on the title screen. In first person you see the sleeves and hands.

## More characters and clothes (2026-12-31)

The user asked for more, approved the plan and asked for even more on top of it.

- **Eight more characters:** Clockwork Knight, Boiler Stoker, Porcelain Doll, Plague Doctor, Sky Pirate, Owl Professor, Lantern Keeper and Clockwork Jester. The doctor and the pirate are human, the others are robots.
- **Nine more outfits:** plate suit, work overalls, ball gown, doctor's robe, sky captain's coat, explorer outfit, tweed suit, raincoat and jester suit. The plate suit does not protect you.
- **Ten more hats:** small top hat, wide hat, tricorn, captain's cap, fur hat, rain hat, jester cap, explorer helmet, miner's helmet and plumed helmet.
- **Four more neck pieces:** bandana, lace collar, pocket watch and medal.
- **A new row, Face:** monocle, round glasses, eye patch, half mask or breathing mask. Only for the adventurer and the pirate.
- Left out on purpose: capes, because of the wings and the shadow cloak, and a diver, a samurai and a ninja, because those are enemies.

## Grapple in the shop (2026-12-31)

- You no longer start with the grapple. You unlock it for 80 cogs in the Armor tab of any shop, and then it is yours forever.
- Both armor slots are empty at the start. Saves from before lose the grapple once, and keep cogs, other armor and workbench upgrades.
- In the sandbox it is free to try, like the other armor. No level was changed.

## Six more weapons and six more armors (2026-12-31)

The user asked for new weapons and armors, then for three more of each, and approved all twelve. No level was changed.

- Clockwork bow (80 cogs): hold to draw, let go to shoot. The wire arrow ties three enemies together: hit one, and it hurts them all.
- Steel umbrella (80 cogs): quick stabs. Held open it stops shots from the front, and closing it blasts their power back.
- Drill lance (80 cogs): the longer the drill stays on an enemy, the more it hurts. Rush ahead and slam a small enemy into a wall.
- Magnet cannon (80 cogs): grab a small enemy and throw it at the others. It can also shoot scrap, and pull them all into one heap.
- Piston fists (80 cogs): very fast punches, and every fourth one hits twice as hard. The uppercut throws small enemies up.
- Gramophone (80 cogs): wide rings of sound that go through everyone. Its tune makes a small enemy fight for you, and a big one dance.
- Slow watch (120 cogs): press `Z` to slow enemies and their shots to a third for 3 seconds, then it winds up for 15. Bosses only
  slow down a little.
- Mirror plates (100 cogs): a shot that hits you does no damage and flies back at the shooter, once every 5 seconds. Punches and
  swords still hurt.
- Pressure engine (100 cogs): the higher your combo rank, the harder you hit, from 5% more at D to 35% more at S.
- Clockwork owl (100 cogs): sits on your shoulder and flies at the enemy you hit last, 10 damage every second.
- Steam skates (80 cogs): slides last twice as long and leave hot steam behind that burns enemies.
- Anvil boots (100 cogs): the higher you fall from, the harder your ground slam: 15 to 75 damage, and up to 7 m wide.
- All of them are free to try in the sandbox. Each weapon has three upgrades. The armors use the 2 armor slots like the others.

## Three armors at once (2026-12-31)

- You can wear three pieces of armor instead of two. The two weapon slots stay as they are.
- Everything you had on stays on, and the third slot starts empty.

## Longer levels with five more rooms each (2026-12-31)

The user asked for "5 more rooms for each level except the boss levels", and for all of them to be 4 rooms longer or taller, and
approved the plan with "build it all". The levels with a boss stay as they were.

- Each of the six other levels has five new rooms, one of them calm, and four more rooms in each round. That makes 69 rooms from
  the first level to the last instead of 45, picked from 93 instead of 63.
- The rules stay the same: every room can be finished without the grapple and without armor, the order is random and never the same
  twice in a row, and each level keeps its own kinds of enemies.
- The temple is 28 m taller and the Skyclock 36 m. Shops, prices and the strength of the enemies did not change.
- Only the 16 lamps nearest to you shine, so that the longer levels do not run slower.

| Level | Rooms in a round | New rooms (the last one is calm) | Mixes |
| --- | --- | --- | --- |
| The Foundry | 7 of 11 | rolling mill, crane yard, chimney hall, pipe maze, canteen | 1.7 million |
| The Sky Fleet | 7 of 11 | rotor ship, twin ship, storm ship, gun deck, kitchen ship | 1.7 million |
| The Clockwork Temple | 6 of 10 | armory, bridge of blades, drum hall, lantern maze, tea house | 151,200 |
| The Tidewheel Village | 7 of 11 | fish market, sunken street, rope works, water mill, bathhouse | 1.7 million |
| The Skyclock | 8 of 12 | spring hall, chime tower, elevator shaft, mirror rooms, bedroom of the clockmaker | 9.1 million |
| The Midnight Express | 7 of 11 | kitchen car, coal car, cattle car, vault car, observation car | 1.7 million |
