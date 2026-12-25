# Design decisions

Choices made to fulfil [SPECIFICATIONS.md](SPECIFICATIONS.md). Anything here can be
changed; if it conflicts with the specifications, the specifications win.

## Stages

1. Movement playground (done)
2. Laser sword, rifle and practice targets; health and weapon on the HUD; sounds (done)
3. **Spider, drone and fire blobs** (current)
4. Rooms shuffled into a level, with keys, doors and buttons
5. XP and level-ups, cogs, workbenches, permanent upgrades, saving
6. First boss, second level, and the shortcut to it
7. Desktop app

## Technology

| Choice | Reason |
| --- | --- |
| Rapier for physics | Fast, runs in browser and in tests, has a character controller |
| Vite | Quick start, reloads the game when a file is saved |
| Vitest | Movement is tested by simulating a real player without a screen |
| Electron for desktop (planned) | Wraps the same build; needs no second language |

## Architecture

```
src/core      loop, input, settings, file loading, sound: knows nothing about the game
src/physics   the only code that talks to Rapier
src/world     turns room files into visuals and colliders
src/player    movement, grappling hook, camera, player model
src/combat    weapons, laser bolts, damage, hit effects, practice targets
src/enemies   spider, drone, fire blobs and their lava bits, dummies that look like them
src/puzzles   switches, keys and doors
src/render    screen output, the low-res look, loading of models, sparks
src/title     the scene behind the title: a room, and your character at rest
src/ui        title, HUD and menu (plain HTML/CSS)
src/Game.ts   connects the parts
assets/       everything meant to be edited without touching code
```

- **Game logic runs at a fixed 60 steps per second**, and drawing interpolates
  between steps. Movement therefore feels the same on slow and fast computers.
- **Game logic never touches the screen.** `PlayerController`, `Combat` and `Enemies` run without
  graphics, which is what makes them testable. Files that draw end in `View` or `Model`.
- **Weapons damage anything that is a `Hittable`.** Practice targets, enemies and fire blobs
  are. Laser bolts are shared: each one hits either enemies or the player, and fire blobs always.
- **Fights report what happens as events** (`src/combat/events.ts`). Sounds, sparks and
  impact frames react to those, so the rules do not know about them.
- **Tuning numbers live in `assets/data/`**, not in code.

## Gameplay choices

- **The hook is an object with position and velocity.** It starts with the player's
  momentum, falls slightly, and has to turn around before it comes back. The
  launcher corrects its aim for both, so it still hits what the crosshair is on.
- **The rope only gets shorter by reeling in with E.** Swinging on Q alone keeps the
  length it had when the hook hit.
- **Pressing Q too early** is remembered while Q is held, and fires when the hook is
  ready. After a miss, Q has to be pressed again.
- **"No jumping during the grapple"** applies while the hook is stuck in a surface,
  on the ground too. You can still jump while the hook is flying or returning.
- **The rope does not wrap around corners.** It passes through obstacles, and so does
  the hook on its way back.
- **A wall jump is a physical kick, without a limit on how many** (`src/player/wallJump.ts`):
  - The wall stops your speed into it, and your legs push you away at `wallKickSpeed`. Both
    together are how hard you press against the wall.
  - The wall can only carry you upwards by friction, so height is that press times
    `wallGrip`. Hitting the wall fast gives a high kick, just touching it a weak one.
  - Your legs are as strong as in a normal jump, and share that strength between pushing you
    away and lifting you. Pressing the key again while you leave the wall adds nothing.
  - Your legs hold on to the impact for `wallImpactTime`, so kicking just after you hit the
    wall still works.
- **What follows from that:** on a single wall the second kick adds almost no height, because
  the way back to the wall costs more speed than a kick gives. Between two facing walls you
  can climb a shaft of up to about 3 m wide. In a wider
  one the kicks fade. Keep that in mind when building rooms.
- **A power-up for wall jumps** can raise `wallGrip` or `wallKickSpeed`, instead of a number
  of jumps.
- **Air movement keeps momentum.** Speed gained from the hook is only lost by
  touching the ground or steering against it.
- **Falling into a pit** costs 25 health and returns you to the last checkpoint. At 0
  health you start again with full health.
- **The sword hits everything in front of you** with each swing, but not through walls.
  Holding the button keeps swinging.
- **Crouching makes you 0.9 m tall** (`src/player/Stance.ts`), so you fit through gaps of 1 m. Without
  space above you, you stay low after letting go of the key, and cannot jump. On the rope you hang upright.
- **A slide starts when you hold the crouch key while sprinting,** also when you land from a sprinting
  jump. It speeds you up from 15 to 19 m/s, then loses 2 m/s each second. It ends when you let go,
  after 5 seconds, at a wall, or with a jump, which keeps the speed. One slide each time you hold the
  key. The extra speed needs 2 seconds of rest, or tapping the key would be better than sprinting.
- **The game plays in full screen,** because browsers close the tab on Ctrl + W and only leave such keys
  to a page in full screen (`src/core/browserKeys.ts`). Chrome and Edge can do this, Firefox and Safari
  cannot. In a window the browser asks before it closes the tab while you crouch. C crouches too.
- **You walk at 10 m/s and sprint at 15 m/s.** Starting and stopping are quick enough to take as long as
  at lower speeds, and slides are scaled along. Steering in the air is not stronger, because that would
  make wall jumps climb higher. A walking jump goes 7.5 m far, a sprinting jump 11 m.
- **Holding the right mouse button blocks with the sword** (`LaserSword.catches`). You hold it
  across, and it makes a shield of light in the shape of a cog. It stops the push and all but 2 damage of
  each attack from the front half, also from above. Attacks from behind still hit in full. A swing that
  has begun is finished first. Falling into a pit still hurts. `block` in `weapons.json` has the
  numbers: `damageTaken`, `cooldown`, and `arcDegrees` for how much is covered (360 is all around).
- **After a block you wait 10 seconds for the next one.** A block lasts as long as you hold the button,
  and the wait begins when it ends, also by changing the weapon or pausing. It goes on while the sword
  is put away. The weapon panel shows it, and trying too early says how long it still takes.
- **Blocking slows you down** by a share that the player chooses in the settings, 50% at first. With any
  slowdown you cannot slide while blocking.
- **Enemies and practice targets are soft** (`PhysicsWorld.findSoftPush`). Inside one you are pushed away
  from its middle, more strongly the deeper you are, and never through walls. So you sink in a little
  and glide around it. `enemyPushSpeed` in `player.json` sets the strength. It is above sprinting speed,
  or you could sprint right through. You cannot stand on enemies.
- **The rifle holds one charge.** A quick shot uses a quarter of it. Holding the trigger
  uses more, up to everything after four seconds, and the shot leaves on release.
- **A shot at full power kicks** (`recoil` in `weapons.json`): your view and aim jump up by 8 degrees and
  come back by themselves within about half a second. Weaker shots only move the rifle. The setting for
  flashes and shaking also turns this off.
- **R refills the charge** in 1.5 seconds, or less if some is left. The bolt opens, the empty batteries
  fly out, and new ones with blue liquid are pushed in one by one (`src/combat/RifleBatteries.ts`). Each
  of the four batteries holds one quick shot, so their liquid always shows how many are left. One that
  is not completely full is replaced too. You can stop early by shooting; the other slots then stay
  open. The movement follows the charge and has no clock of its own: a new `reloadTime` needs no other
  change. Putting the rifle away or pausing lets go of a powered-up shot without firing.
- **Power colours** go from blue over violet and pink to gold. They show on the rifle, the
  ring around the crosshair, the batteries on the weapon panel and the laser itself.
- **A rifle shot at full power goes through everyone in its way,** with full damage and push for each,
  until a wall, a closed door or the edge of a safe zone stops it. Any weaker shot stops at the first
  hit. `piercing` on a `Strike` does this, so other weapons can use it too. In third person the shot
  leaves from the eyes, so behind a close victim it drifts away from the crosshair.
- **Impact frames:** a rifle hit freezes the game for a moment, turns the picture black
  and white, and shakes it. All of it grows with power. The flashes and the shaking can be
  turned off in the settings, because they are unpleasant or unsafe for some people. A shot through
  several victims freezes and flashes only for the first, or it would feel like stuttering.
- **The rifle's laser is a fast bolt** that has to travel, not an instant beam.
- **You can fight while grappling.** The left hand holds the rope, the right the weapon.
- **The hook ignores targets** and only sticks to the level itself.
- **The secret code** (`secret-code.json`) works while you play, not in the menu, and counts keys only, so
  mouse clicks in between do no harm. It lasts until the round ends, by dying or restarting. Entering it
  again fills your health up again. The damage counts for every hit of the player
  (`Battlefield.playerDamage`), so new weapons need nothing extra. Enemies and lava stay as they are.
- **Weapons unfold when you draw them** (`Unfolding`, used by `SwordParts` and `RifleParts`). The sword's
  blade slides out in two parts, its feathers spring open, and its lights come on. The rifle's barrel
  slides out in two parts, the scope swings up, the batteries light up, and the bolt closes. This takes
  0.7 and 0.8 seconds, but is only for show: you can attack after `switchTime` as before, and then the
  rest of it goes faster.
- **A swing is one flowing movement** (`src/combat/swing.ts`). It winds up from wherever the sword is,
  slashes on a slope, and goes on a bit. The next swing goes back the same way, so if you hold the
  button, the sword does not return to rest in between. The blade passes the middle at `hitMoment`, so
  what you see fits what is hit. The trail of light is worked out from the same movement and not
  recorded, so it is smooth at any frame rate and stands still in the pause.
- **The cutting edge points away from you,** and goes first in swings. When you block, it points ahead.
- **A block shows when it works** (`src/combat/SwordShield.ts`): the shield flashes and the sword is
  pushed back. The middle of the shield is nearly clear, so that you can see who attacks.
- **The title screen has its own scene** (`src/title`, `assets/rooms/title.json`). The level is loaded and
  waits behind it, but not one step of it runs before you press Play. The rifle there hangs on the body
  and the sword stands on the floor. Only the hands are told where to go. The sword is folded and a bit
  smaller than in a fight, or its handle would be at chest height.
- **Walking and running are key poses** (`src/player/gait.ts`): eight moments of one stride, for walking and
  for running, with a smooth curve between them and a mix by speed. At 10 m/s you see a run. The foot that
  reaches the lowest carries the body, so feet do not sink into the floor. Steps get longer with speed. At
  these speeds legs of this length cannot keep up fully, so feet glide a little.
- **The hips turn towards where you go,** while the chest keeps aiming. Backwards, the stride runs in reverse.
- **Hands go to a place, and the elbow follows** (`bendLimb` in `src/player/PlayerRig.ts`). In third person the
  rifle points exactly where you aim, and both hands hold on to it. It is the same for the hook and the title.
- **Changing the gender also picks a hair style and beard that fit,** but every mix is possible afterwards.
  The look changes nothing about how the game plays. You see it in third person and in the menu, where a
  small second picture (`src/ui/characterPreview.ts`) turns while the menu is open.
- **All texts are at the bottom of the screen,** between the health and the weapon, or below them in a
  narrow window. The middle only has the crosshair.
- **The crosshair tells what would happen** (`src/ui/Crosshair.ts`). Its marks are lines for the rifle and
  arcs for the sword. They turn red with a white edge and close in when an attack now would really hit
  someone (`Weapon.canHit`), so for the sword only within reach. Brass corners mean that the hook can
  reach, blue ones that it holds. The ring of a powered-up shot has four parts, one for each battery.
  Its look can be changed in the settings, where a preview uses the same `Crosshair` class as the game.
- **The weapon panel shows a silhouette of the weapon** (`src/ui/silhouette.ts`). It is drawn from the
  model when the game starts, so a changed or new model needs no extra picture.
- **The rifle's charge is shown as four batteries,** the same four that you put into it. Each is enough
  for one quick shot. While you power up a shot, the part it will use takes its colour. Empty ones blink.
- **The sword's light is cyan,** like in the picture it was made after. It is close to the blue of a weak
  rifle shot, but enemies shoot red, so you can still tell your own light from theirs. `color` in
  `weapons.json` sets the sparks when you block. The light on the model itself has its own colour in
  the model file.
- **The spider has no map.** It looks at what is in front, below and behind the next edge
  (`src/enemies/SurfaceCrawler.ts`). It climbs whatever is in the way, walks around thin
  posts, and looks for a wall when you are above it.
- **Spiders cross pits** (`src/enemies/SpiderPath.ts`): they jump over gaps up to 6.5 m and
  walk along a side wall past wider ones. Only a wide pit without a wall stops them.
- **A spider's fight** (`src/enemies/Spider.ts`) is a chain of moods: it stalks you, attacks,
  backs off, circles, and comes again, often along a wall. It leaps when you are 3.5 to 11
  metres away, bites when you are near, and blows steam when you stay near for too long.
- **It aims a leap before it jumps** and cannot steer in the air, so stepping aside works.
- **Rifle shots knock a spider off a wall** when powered up for about 1.4 seconds or more.
  It lies on its back for 2.5 seconds. Above a pit, the fall destroys it.
- **Rifle shots push enemies back,** more with more power (`knockback` in `weapons.json`). A spider
  on the floor slides 0.2 to 2 metres, and stops at walls, pits and safe zones. In a leap, the push
  shortens the leap or knocks it down.
- **Sword hits push too,** always level and away from you. A swing pushes a little, so enemies stay in
  reach and can still fight back: with the push of a quick shot, constant swinging would lock a
  spider completely.
- **Spiders wait in ambush** on the surface closest to their place in the room file, so put
  that place next to a wall or ceiling. They go back there when you get away.
- **Both enemies warn you.** The spider rears up, ducks or shakes before it attacks, and
  the drone's furnace and the gun it will use light up, and it whines before it shoots. Moving away in time avoids both.
- **Enemies have a home.** They notice you when they see you and give up when you are far
  from it, which keeps the start of the room quiet. Shooting one makes it angry anyway.
- **The drone's two guns point at you and shoot in turns.** Its fire gets longer the faster it flies. All
  of that is only for show, except that bolts really leave from the muzzle.
- **You can hit the drone's fans too,** so its hit box is as wide as they are. It does not turn along.
- **The drone survives any single quick hit,** but a rifle shot that was powered up for
  about 0.8 seconds or longer destroys it at once.
- **Fire blobs live in the lava areas of a room file** (`lava`), each with a number of blobs.
  A blob only jumps where nothing solid is above it, so it never hits a beam or an island.
- **Fire blobs burn what they touch:** 8 to 20 health for you, 10 to 30 for enemies and
  practice targets, more for bigger blobs. Enemies do not blame you for it. The push is too
  weak to knock a spider off a wall, so blobs do not clear the pits of spiders.
- **Fire blobs do not block anyone,** they burst instead. They do not burst each other.
- **Lava bits are harmless.** They stick to floors and walls, turn red, and fade.
- **Fire blobs have no model file.** Fire needs to move all the time, so `FireBlobView.ts`
  draws them. Their colours are in `enemies.json`.
- **Enemies come back after a while** in the playground, for practice. `respawnTime` 0 in
  `enemies.json` turns that off.
- **Being defeated** sends you to the start of the room, in the safe zone, and restores everything.
- **Safe zones** are boxes in a room file (`safeZones`). Inside one, attacks do nothing to you,
  enemies lose interest and go home, and they cannot walk, jump or fly in. A green curtain of light shows its doorways, and the HUD says `Safe zone`.
- **No attack crosses the edge of a safe zone,** in or out. Lasers spark on it as on a wall, and
  the sword does not reach through. `Battlefield` checks this for all weapons, new ones too.
  The grappling hook is not a weapon, so it does pass.
- **Dummies that look like enemies** are practice targets. In `targets.json` they only say which enemy
  they look like, and take model, size and health from `enemies.json`. Their health bars are blue.
- **Door puzzles need no extra button.** You stand on plates, hit buttons with any weapon, and touch
  keys. Lamps on a door show which of its switches are on, and blink when their time is nearly up.
  A closing door goes back up when somebody is under it. Being defeated resets all puzzles.
- **The hook lets go of a door** as soon as the door moves.
- **The training yard and the puzzle rooms** are on the other side of the safe room. Each puzzle
  teaches one thing: hit a button, find a key, use two switches at once, be quick, crawl, and slide.
  The slide has to reach a door within 4 seconds: sliding takes about 1, crawling more than 6. The last
  door leads back to the yard. Nothing is won there yet.
- **The test level has two halls** behind the safe room. The second one can be crossed on pillars,
  on a narrow beam, by swinging, or on a high road from the balcony of the first hall.
- **The high rooms have ceilings with skylights.** The windows are as solid as walls, but the sun shines
  through them: `"castsShadow": false` in `materials.json` does that for a material. You can hang from
  the ceiling with the hook, and angry spiders may walk on it.
- **Drones stay 1.8 m below ceilings,** or the girders would hide you from them.
- **Build long walls from pieces** of up to about 65 m. The physics gets slightly less exact with
  longer boxes, which makes wall kicks weaker.
- **Low-res look:** the 3D picture is drawn at a small size and enlarged with hard
  pixels. The HUD stays sharp so it can be read.
- **Things made of light glow** (`src/render/glow.ts`): lasers, the spider's tank, lamps, sparks, fire
  blobs, lava bits and the curtain of a safe zone. They are drawn a second time on black, blurred,
  and added to the picture. `makeGlow` marks an object as made of light. The lava itself, signs and
  health bars do not glow. Impact frames have no glow, so they stay hard black and white. The
  setting `Glowing lights` turns it off, which saves about 2.5 ms per picture on the test computer.
- **Enemies and weapons are shiny metal** (`src/render/metal.ts`). They reflect a simple painted hall with
  lamps, not the real room, which would cost much more. Their box faces catch the light as if
  they were slightly rounded, so highlights move across them. The first person weapon has its
  own camera that never turns, so its reflections are turned along with the player's view.
- **Low-poly look:** adjustable through how many sides round shapes get.

## Checking the game in an automated browser

Embedded and hidden browsers refuse to capture the mouse and barely run the game
loop. In development the game is available as `window.game`: keep `game.loop.paused`
on and call `game.step(1 / 60)` and `game.draw(1, 0)` to advance it exactly.

## Assumptions to confirm later

- Cogs are spent at workbenches in the quiet rooms, not from a menu anywhere.
- A level-up offers a choice of 1 out of 3 upgrades.

## Known placeholders

- Models, textures and sounds were generated by `tools/make-models.mjs`,
  `tools/make-textures.mjs` and `tools/make-sounds.mjs`. They are ordinary files and can be changed or replaced.
- There is no music, and walking, jumping and the hook make no sound yet.

## Rules for doors and gaps in room files

- Gaps to crawl through are 1 m high. The way to the next place where you can stand should be short.
- A door slides up by its own height, so put wall above it that is at least 0.25 m thicker.
- Plates and keys must be reachable, and keys work through walls: keep them more than 1.2 m away
  from places where they should be out of reach.
- Leave a way out of every room whose door closes again.

## Rules for ceilings in room files

- Planks have their underside at 18 m, windows at 18.3 m with their edges hidden in the planks, and
  girders are lower. Boxes that overlap must not have their undersides at the same height, or they flicker.
- Cogs stay below 18 m, and chimneys end inside planks, not under glass.

## Rules for models

- 16 Blockbench units are 1 metre, and models look towards north (-Z).
- Boxes whose name starts with `glow` are made of light: fully lit, with a soft halo.
- On enemies and weapons, everything that does not glow is shiny metal, except boxes whose
  name starts with `matte`, like wood and leather. The colour comes from the texture.
- Weapons have their grip at the centre of the grid.
- `laser-sword` needs the groups `blade`, in it `blade_front`, and `feather_1` to `feather_3`. The blade
  grows from its pivot point, and the feathers fold around theirs. The cutting edge is on the right (+x).
- `steam-rifle` needs the groups `barrel_back`, in it `barrel_front`, `sight`, `bolt`, `needle` and
  `battery_1` to `battery_4` (back to front). Each battery needs one `glow` box, the liquid, which
  shrinks towards its pivot point. All `glow` boxes take the colour of the charge: blue, violet, pink,
  then gold. If you move the end of the barrel, change `muzzle` in `weapons.json` too.
- `player` needs `hips`, and in it `left_leg` with `left_shin` with `left_foot`, and the same for the right. It
  also needs `body`, and in it `head` and `left_arm` with `left_forearm` with `left_hand`, and the same for the
  right. The game bends them around their pivot points: hip, knee, ankle, shoulder, elbow and wrist. If you
  change the length of a leg, change `LEG` in `src/player/gait.ts` too.
- The player is made of smooth meshes instead of boxes (`tools/player-shapes.mjs`, `tools/round-shapes.mjs`).
  Boxes and meshes can be mixed in every model.
- The player's look comes from the settings (`src/player/characterLook.ts`), by the names of groups. Groups
  starting with `male` or `female` are only shown for that gender, `style_…` for one hair style and
  `beard_…` for one beard. Everything in `skin…` and `hair…` takes the chosen colour, so paint it white or
  light grey. For another hair style, add a group and a line in `CHARACTER_CONTROLS`.
- Use as many boxes as you like. The game joins the boxes of each group when it loads a
  model, so only the number of groups matters for speed.
- Groups whose name starts with `rotor` spin, in targets and drones.
- `steam-spider` needs `leg_1` to `leg_8` (odd is right, even is left, front to back),
  `left_jaw`, `right_jaw` and `nose_cog`. Each leg contains a group `shin_1` to `shin_8`
  with everything below the knee, and its pivot point is that knee.
- `floor-plate` needs `top` and `lamp`, `wall-button` needs `knob` and `lamp`, and `door-key` needs
  `colored`, which takes the colour from the room file.
- `laser-drone` needs `gun_left` with `muzzle_left` in it, the same for `right`, `furnace` (the light behind
  the grille) and `flame`. Its centre is the middle of its body. If you move the guns, change `GUN` and
  `GUN_LENGTH` in `src/enemies/Drone.ts` too.
