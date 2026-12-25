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
src/enemies   spider, drone, balloon mine, harpooner, samurai, ninja, fire blobs and their lava bits, dummies
src/puzzles   switches, keys and doors
src/rewards   cogs, EXP, upgrades, shops, workbenches and the inventory: what enemies drop, and what the player has earned
src/render    screen output, the low-res look, loading of models, sparks
src/title     the scene behind the title: a room, and your character at rest
src/ui        title, HUD, menu and death screen (plain HTML/CSS)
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
- **A step that Rapier swallows is tried again** from 5 mm further away, along the surface (`CharacterBody`).
  Without this you got stuck on lifts, on the edge next to them, and in the air on walls. Surfaces that are too
  steep to climb count as walls there, or you could walk up them.
- **The rope only gets shorter by reeling in with E.** Swinging on Q alone keeps the
  length it had when the hook hit.
- **The claw and the coils of the rope are decoration** (`HookMotion`, `RopeView`). The claw is folded in the
  launcher, springs open when it is shot, shuts when it bites and springs open again when you let go. The rules
  only know a point and a straight rope.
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
  health you die.
- **The sword hits everything in front of you** with each swing, but not through walls.
  Holding the button keeps swinging.
- **Crouching makes you 0.9 m tall** (`src/player/Stance.ts`), so you fit through gaps of 1 m. Without
  space above you, you stay low after letting go of the key, and cannot jump. On the rope you hang upright.
- **A slide starts when you hold the crouch key while sprinting,** also when you land from a sprinting
  jump. It speeds you up from 15 to 19 m/s, then loses 2 m/s each second. It ends when you let go,
  after 5 seconds, at a wall, or with a jump, which keeps the speed. One slide each time you hold the
  key. The extra speed needs 2 seconds of rest, or tapping the key would be better than sprinting.
- **Pressing the crouch key in the air is a ground slam** (`src/player/GroundSlam.ts`, `Battlefield.slam`, numbers
  under `slam` in `player.json`). It keeps your speed ahead, so a slam from a sprint goes on as a slide. It needs
  0.8 m of air below you: pressed lower on the way up it waits, and just before landing you only crouch or slide.
  Crouching before the jump is no slam. On the rope it waits until you let go. Walls and safe zones stop the
  shock, and switches ignore it, or it would solve puzzles.
- **A jump within 0.3 seconds after a slam starts 1.2 times faster,** which is 2.4 m high instead of 1.7 m. It does
  not add up when you do it again and again.
- **The game plays in full screen,** because browsers close the tab on Ctrl + W and only leave such keys
  to a page in full screen (`src/core/browserKeys.ts`). Chrome and Edge can do this, Firefox and Safari
  cannot. In a window the browser asks before it closes the tab while you hold Ctrl. C crouches too.
- **Players choose their own keys in the settings** (`src/core/KeyBinds.ts`). `controls.json` has the keys at the
  start, and only the actions that a player changed are saved. A key does one thing: whoever had it before loses
  it, and the menu says so. The wheel only works for actions that you do not hold. Esc cannot be chosen, because
  browsers use it to give the mouse back. The keys for upgrades and the secret code are always the same. Texts in
  the game ask for the player's key, so signs name an action (`{jump}`) and not a key.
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
- **The hook grabs enemies** (`Catch` in `src/player/GrapplingHook.ts`, numbers under `enemies` in `grapple.json`).
  `small` in `enemies.json` says which way it goes: drones, balloon mines and ninjas come to you, spiders, captains and samurai pull
  you to them, without E. It lets go by itself 2.3 m apart, which is in reach of the sword. A small enemy is then
  dazed for a second. You can walk and jump while one is on the rope. A mine still ticks and explodes when it is
  near you. The hook does no damage, but it makes them angry. It goes along with the enemy you aimed at, so that you
  need not aim ahead. It flies through practice targets, fire blobs and switches.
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
- **Your arms in first person are those of your character** (`src/player/FirstPersonArms.ts`), with its skin and
  gauntlet. The hands are fixed to the weapon, and the arms follow, so they fit every swing and reload without
  poses of their own. The left hand carries the rifle, brings the new batteries, and points along the rope. A
  shoulder that is too far away comes along, which you cannot see.
- **Your weapon and arms bounce with your jumps in first person** (`src/combat/JumpBounce.ts`), and move a
  little with your breath. They hang together on a spring that feels every change of your speed up or down, so
  jumps, wall jumps, falls and landings need no animations of their own, and a longer fall gives a bigger
  bounce. It is only for show: attacks go where you aim, and the rifle stays still while you look through the
  scope.
- **Standing still, your character is never stiff** (`src/player/Idle.ts`). It breathes and moves its weight from
  leg to leg, while the feet stay on their spots. After 3 seconds of doing nothing it stands at ease: it lowers
  the weapon, looks around, and looks at the weapon from both sides. Moving, turning or fighting ends that
  within a quarter of a second. Like all poses, it is only for show, so a shot is never late.
- **Third person has two cameras,** chosen in the settings:
  - `Lock-on` stays behind you. F locks it on to the enemy or practice target closest to the crosshair
    (`src/player/LockOn.ts`), and lets go again. A flick of the mouse goes on to the next one, and so does
    destroying it. It lets go of someone who is far away or behind a wall for 1.5 seconds. It never locks on by
    itself, because then you could not aim the hook.
  - `Free` turns around you, and your character faces where it walks (`src/player/Facing.ts`). It turns to the
    crosshair while you attack, block or use the hook. That is only for show: attacks always go where you aim.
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
- **A balloon mine drifts to you, ticks for 1.2 seconds, and explodes.** You can walk out of its reach in that
  time. One quick rifle shot bursts it. A swing of the sword does not, but sends it flying and sets it off, so you
  can hit it towards other enemies.
- **Explosions are nobody's attack** (`Battlefield.explode`). They hurt everyone in reach, less towards the edge,
  and set off other mines. Walls, safe zones and blocking stop them. Enemies do not blame you for them.
- **A harpooner pulls you in and then hits you with its anchor.** It stops following you 0.25 seconds before the
  throw, so stepping aside works. Blocking stops the pull too. It rests after each strike and each miss, and that
  is the time to hit back.
- **The pull is one throw in an arc** that ends right in front of the harpooner, so it carries you over the gap
  between two ships instead of dropping you into it. You can steer against it a little. `PLAYER_GRAVITY` in
  `Harpooner.ts` must be the same as `gravity` in `player.json`.
- **Harpooners never leave their deck,** not even when they are pushed. Their place in the room file has to be less
  than 2 m above the floor. The same goes for samurai: both walk with `src/enemies/Walker.ts`.
- **A samurai's crossed swords stop every hit from the front** (`guard` in `enemies.json`), also while it raises them.
  It is open from behind, for 1.1 seconds after its slash, and while it is stunned. Explosions go through.
- **Only a rifle shot at nearly full power breaks its guard.** It does 30% of its damage and stuns the samurai for
  2.5 seconds, so a second shot or the sword can finish it. The strength of a shot is told by its push (`breakPush`).
- **A samurai raises its swords for 0.7 seconds and then lunges.** It stops turning 0.2 seconds before, so stepping
  aside or back works. It turns slowly, so you can also run around it. Its light gets brighter while it winds up.
- **Three samurai guard the temple:** the ways to the stairs in the hall and the dojo, and the exit in the shrine.
  They stand more than 8 m from every checkpoint. `turn` in the room file says where they look while they wait.
- **A ninja throws three blades in a fan** after a warning of 0.5 seconds, in which its goggles light up. From far away
  only one can hit you, and there is room between them. It stops aiming 0.12 seconds before the throw.
- **A ninja leaps between its perches** (`perches` in the room file, besides its home). It leaves when you are nearer
  than 6 m, when you hit it, and when it cannot see you for a while. After landing it needs 0.7 seconds to find its
  balance, which is the time to hit it. Put perches where it can see far, and between the posts of a railing.
- **If something is in the way of every leap, it uses smoke** and appears on the perch. So it never gets stuck, for
  example when you pulled it under a ceiling with the hook.
- **The blades are bolts that look different** (`look` in `LaserBolts.ts`), so walls, blocking and safe zones stop them
  like the drone's shots. `throwingStar.ts` draws them.
- **Three ninjas are in the temple,** one on each upper floor. They leap across the open middle between the railings at
  its back and front. The temple has no drones. One more ninja and samurai are in its piece in the sandbox.
- **Fire blobs live in the lava areas of a room file** (`lava`), each with a number of blobs.
  A blob only jumps where nothing solid is above it, so it never hits a beam or an island.
- **Fire blobs burn what they touch:** 8 to 20 health for you, 10 to 30 for enemies and
  practice targets, more for bigger blobs. Enemies do not blame you for it. The push is too
  weak to knock a spider off a wall, so blobs do not clear the pits of spiders.
- **Fire blobs do not block anyone,** they burst instead. They do not burst each other.
- **Lava bits are harmless.** They stick to floors and walls, turn red, and fade.
- **Fire blobs have no model file.** Fire needs to move all the time, so `FireBlobView.ts`
  draws them. Their colours are in `enemies.json`.
- **Enemies come back after a while only in the sandbox,** for practice. `enemiesReturn` in the room file does this,
  and `respawnTime` in `enemies.json` says when. In the levels they stay destroyed until a new round starts: after
  you die, finish the last level, restart, or go back to the title. Falling into a pit does not bring them back.
  Fire blobs are part of the lava, so they jump again everywhere.
- **Cogs and EXP fly out of every destroyed machine** and come to you when you are within 6 m
  (`rewards.json`). After 8 seconds, or when they fall into a pit, they come from anywhere, and the exit takes
  along what is left. So a drone shot down over a pit is worth as much as any other.
- **Big enemies drop twice as many cogs:** spiders, captains and samurai leave 10 cogs and 5 EXP, small enemies
  5 cogs and 2 EXP. `drops` in `enemies.json` says how much.
- **It does not matter what destroyed the enemy.** Fire blobs and dummies drop nothing: blobs come back
  within seconds, so they would be an endless supply.
- **Enemies in the sandbox drop only EXP,** because they come back too. `noCogs` in the room file does this.
- **Level-ups need 10 EXP at first, and 2 more each time,** which is one more small enemy per level.
- **A level-up stops the game and offers 3 different upgrades.** You choose with the keys 1, 2 and 3, so the
  browser does not have to hand the mouse back and forth. Keys do nothing for the first half second, because
  1 and 2 also switch weapons. Several level-ups at once are chosen one after the other. A level-up at
  the exit is chosen at the start of the next level.
- **Upgrades change the tuning numbers in memory** (`src/rewards/Upgrades.ts`), and the end of the round
  puts them back. The rules read these numbers in every step, so most new upgrades are only an entry in
  `upgrades.json`. Do not copy tuning numbers in constructors, or upgrades will not reach them.
- **Upgrades add up:** taking one twice multiplies twice. `most` limits that.
- **Cogs, EXP, levels and upgrades last for one round.** They are kept from level to level, and are gone when you
  are defeated, restart, or go back to the title. Falling into a pit costs only health.
- **Dying** stops the level and shows the death screen in front of it. `Retry` starts a new round in the first
  level of `levels.json` (the factory), also if you died in a later level. If you died in the sandbox, it starts
  at the start of the sandbox. `Title` goes back to the title screen. The buttons appear after 0.7 seconds, so clicks from the fight do not press them.
- **Safe zones** are boxes in a room file (`safeZones`). Inside one, attacks do nothing to you,
  enemies lose interest and go home, and they cannot walk, jump or fly in. A green curtain of light shows its doorways, and the HUD says `Safe zone`.
- **No attack crosses the edge of a safe zone,** in or out. Lasers spark on it as on a wall, and
  the sword does not reach through. `Battlefield` checks this for all weapons, new ones too.
  The grappling hook is not a weapon, so it does pass.
- **Dummies that look like enemies** are practice targets. In `targets.json` they only say which enemy
  they look like, and take model, size and health from `enemies.json`. Their health bars are blue.
  The samurai, ninja and harpooner dummies stand as if they were about to attack (`fightingPoses.ts`). They use the
  same poses as the real ones (`samuraiPoses.ts`, `ninjaPoses.ts`), but never move or block.
- **Door puzzles need no extra button.** You stand on plates, hit buttons with any weapon, and touch
  keys. Lamps on a door show which of its switches are on, and blink when their time is nearly up.
  A closing door goes back up when somebody is under it. A new round resets all puzzles.
- **The hook lets go of a door** as soon as the door moves.
- **Samples of all levels are in the sandbox,** behind a door on the right of the start. A safe gallery leads to
  a short piece of each level: hammers and belts, two floors of a temple, and two airships. They are
  made with the building blocks of the real levels (`tools/rooms/samples.mjs`). Each list in `sandbox.json` has
  them at its end, after a part whose note says `LEVEL SAMPLES`. `node tools/make-rooms.mjs --replace samples`
  makes them again. That overwrites changes made by hand after that note, but nothing before it. A change to
  a real level does not change its sample.
- **The third level is a town stacked around a temple** (`tools/rooms/temple.mjs`), floating in a blue sky. You start
  on a small island, so that you see all of it before you cross the bridge. The houses (`tools/rooms/townParts.mjs`)
  stand in rows on the walls, with width, depth, colour and windows from repeatable "random" numbers. Higher rows
  stick out further, and some blocks hang out over the edge. Only their walls, roofs and balconies are solid.
- **The way through the third level is inside the temple.** Its four floors lie around an
  open middle, so you see where you have been and where you will go: a hall with a hot spring, a dojo with laser fences, the machines, and the bell loft. The stairs are at the back, the front, and the
  back again, so you cross each floor from end to end.
- **The upper floors have balconies** in openings of the side walls. The shrine with the exit has none, because its
  door has to be the only way in. Whoever falls off is back at the last checkpoint, like after any fall.
- **Only the sandbox has signs.** In the levels you find out for yourself what to do.
- **Every floor of the temple has a gong or a key** that opens the way up. The hook can take you up through the open
  middle, so the shrine with the exit checks all three gongs again. The gongs hang where no shot from outside
  reaches them.
- **Falling through the open middle** ends in the hot spring, which counts as a pit. Checkpoints are on every floor,
  so that costs health but not the climb. The gap between the machines only drops you into the dojo.
- **The training yard and the puzzle rooms** are on the other side of the safe room. Each puzzle
  teaches one thing: hit a button, find a key, use two switches at once, be quick, crawl, and slide.
  The slide has to reach a door within 4 seconds: sliding takes about 1, crawling more than 6. The last
  door leads back to the yard. Nothing is won there yet. On the left of the yard is a lower side area with a
  dummy of each of the newer enemies. That was the only side with free space.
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

### Tesla gauntlet, shops and inventory

- **The gauntlet hits whoever is near the crosshair** within 14 m, and its lightning jumps to 3 more machines
  within 7 m, weaker each time (`gauntlet` in `weapons.json`). Energy comes back by itself, also while it is put
  away, so it needs no reload.
- **Its second attack freezes one enemy:** 2 seconds for small ones, 1 second for big ones, every 8 seconds.
  Spiders fall off walls. A samurai's swords stop lightning from the front, but it can jump to them from an enemy
  behind them. `freeze` on a `Strike` does this, so other weapons can use it too.
- **You carry two weapons,** in slot 1 and 2. The keys choose a slot, not a weapon, and the wheel goes to the other.
- **Bought weapons are saved apart from the settings** (`src/rewards/Inventory.ts`, `inventory` in the browser's
  storage), so no reset, death or new round takes them away. Clearing the browser's data does.
- **In the sandbox weapons are lent for free,** because there are no cogs to earn. They go back when you leave it.
- **One stall for each safe zone** (`shops` in the room files; a test checks it). The game stops while you buy, and
  you choose with the number keys, like the upgrades. `shop.json` has the weapons and prices.
- **Upgrades for a weapon are only offered while you carry it.**
- **The inventory and the title screen share one pose** (`src/title/restingPose.ts`). The sword needs the left hand
  and the gauntlet the right one, so the rifle goes on the shoulder that is free.
- **The edges of the screen pulse red below 30 % health** (`lowHealth` in `player.json`), stronger the closer you are to
  dying. It is a share, so it also fits when upgrades give you more health. The pulse is slow, about once a second, and
  stands still for people who turned off animations in their system.
- **The picture of the gauntlet is drawn by hand** (`src/ui/gloveIcon.ts`). From the side its fist is only a lump.

### Steam hammer, scatter cannon and changing weapons

- **The hammer is slow, wide and strong.** Its push breaks a samurai's guard, and throws enemies into pits.
- **A swing is one round way through a few poses** (`src/combat/hammerPose.ts`), the same for first and third person. It
  goes far back, gets faster on its way down with a push from its rocket, is ahead of you at the moment that it hits
  (`hitMoment`), bounces off the floor and is picked up slowly. The timing of the attack itself does not depend on it.
- **Your weight goes along** (`effort` in `HammerParts`): in third person the body turns and bends, the knees give way
  and the right hand slides down the handle. In first person the view nods, but not your aim. The setting for impact
  frames turns that off.
- **Its rocket throws you, not a rope or a dash** (`Mover` in `src/combat/Weapon.ts`). Weapons change your speed through
  it, and gravity and walls do the rest, so it goes on over gaps. With full steam it takes you 8 m. Whoever lets go
  sooner flies less far and hits less hard: pairs in `rocket` (`weapons.json`) are for no steam and for full steam.
- **It only hurts where it lands,** with the same code as your ground slam. A rope that catches you, or 4 seconds in the
  air, ends it without a landing.
- **All pellets that hit the same enemy count as one hit.** Otherwise a samurai would stop each of them, however strong
  they are together. One barrel does not break its guard, two up close do.
- **Both barrels throw you back only once until you stand again,** and they set your speed instead of adding to it. So
  you fly 4 m high, but cannot climb through the air or add it to a jump.
- **The cannon reloads by itself when it is empty,** and a click fires only one barrel, so that you do not waste the other.
- **You can only change your two weapons in a safe zone** (`canChangeWeapons` in `Level.ts`), or before a round. The keys
  for weapon 1 and 2 work everywhere, because each level has only one safe zone. The inventory is `locked` while
  the game is paused somewhere else.
- **Title screen:** a gun lies on a shoulder and the hammer stands on its head. Each goes to the side whose hand is free,
  so all ten pairs work without a pose of their own.

### Combo meter

- **Hits raise a rank from D to S** (`src/combat/Combo.ts`, numbers under `combo` in `rewards.json`). Each attack has its
  own points, named by `move` on a `Strike`. A quick and a strong rifle shot are two different attacks, and so are one and
  two barrels of the cannon. A new attack needs a `move` and an entry in `points`.
- **Repeating yourself is worth less.** What counts is how often the same attack is among your last three. Everyone else
  that one attack hits gives half the points, and is no repeat.
- **Only hits that get through count:** not on walls, switches, fire blobs, or the swords of a samurai. Dummies do count, so
  that you can practise.
- **After 4 seconds without a hit the meter drops.** Sliding, wall kicks and swinging leave at least 2.5 seconds, so you can
  carry a combo through the parkour from one fight to the next. They do not raise it. Hanging still on the rope does not help.
- **Being hit costs one rank,** also by hammers, steam and lasers, but at most every 1.5 seconds. Otherwise the steam of a
  spider would take everything at once. What you block costs nothing, and neither does falling into a pit.
- **The rank at the moment an enemy breaks decides its cogs,** whatever destroyed it. EXP stays the same. The sandbox has the
  meter without extra cogs.
- **Every level starts without a combo.**

### Workbench

- **What you build stays forever** (`src/rewards/Workbench.ts`, `workbench.json`), also after dying. It is saved like the
  inventory, under `workbench` in the browser's storage. Clearing the browser's data takes it away.
- **The upgrades of the round build on top of it.** `src/rewards/TunedNumbers.ts` always starts from the numbers in the
  files, then adds what is forever, then what is for the round. So the order in which you get them does not matter.
- **One workbench for each safe zone,** next to the shop (`workbenches` in the room files; a test checks it). The key for
  the shop opens whichever is nearer. In the middle room of the sandbox it stands across from the shop, for lack of space.
- **After the last level you visit the workbench once more.** The cogs of the temple could not be spent anywhere else.
  It is skipped if you have everything. Leaving it, also with Esc, ends the round.
- **In the sandbox you can try everything for free,** on top of what you have. It goes back when you leave.
- **A new place for a potion comes with a potion in it.**

### Armor

- **Two slots, and every armor fits in both** (`src/rewards/Wardrobe.ts`, `armor` in the browser's storage). Both start
  empty. The rest is as with the weapons: yours forever, only changeable in a safe zone, free to try in the sandbox.
- **The shop has two tabs.** Left and right change them, because the number keys buy. Armor that you buy goes into a free
  slot. Only if there is none, the shop asks which one to swap.
- **Double jump boots:** the second jump is as strong as the first, so the best moment is the highest point: 3.4 m high, or
  about 19 m far while sprinting. Next to a wall the key is a wall jump, which does not use up the second jump. Just above
  the floor it means the next jump, so that you do not waste it when you hop along.
- **Dash legs** (`src/player/Dash.ts`): 6 m in 0.2 seconds at one height, where you move or else ahead. Afterwards you have
  the speed from before, or your running speed if that is more. A jump, a wall kick, the hook or a push ends the dash the
  same way, so nobody can carry its 30 m/s into a jump or a slide.
- **One dash in the air, until you land.** A wall jump does not give it or the second jump back, or you could stay up forever.
- **The dash protects from nothing.** Blocking and stepping aside stay useful.
- **Armor is hung on the limbs of the player's model** (`src/player/ArmorParts.ts`), so it moves with every animation. In
  first person you see its steam, but not your legs.
- **New armor** needs an entry in `ARMOR_IDS`, `player.json` and `shop.json`, a model, and a picture in `src/ui/armorIcons.ts`.
- **When building rooms:** a sprinting jump with both armors goes about 27 m. No distance keeps players out, only walls and doors do.

### Healing potions

- **You carry 3 at most, and a round starts with 3** (`potions` in `player.json`), or 4 with the workbench. What is left goes along to the next
  level. Dying, winning, restarting and the title screen begin a new round, so you have all of them again.
- **Drinking takes 1.2 seconds, and the health comes at the end** (`src/player/Drinking.ts`). Until then you cannot
  attack, block, reload, switch weapons or use the hook, but you can move. Being hit does not stop it.
- **A drink stops a reload.** What is loaded stays loaded. Otherwise the left hand would do two things at once.
- **Potions are never wasted:** you cannot drink at full health, and the potion is only gone when it worked.
- **The shop sells 3 in each level** (`potion` in `shop.json`), also if you go back to it. In the sandbox they are free
  and never sold out, because there are no cogs to earn.
- **Both views share one clock** (`src/player/drinkPose.ts`). The sound `potion-drink.wav` is made for 1.2 seconds, so
  make it again if you change `drinkTime`.

## Checking the game in an automated browser

Embedded and hidden browsers refuse to capture the mouse and barely run the game
loop. In development the game is available as `window.game`: keep `game.loop.paused`
on and call `game.step(1 / 60)` and `game.draw(1, 0)` to advance it exactly.

## Assumptions to confirm later

- The steam hammer and the scatter cannon cost 80 cogs each, like the gauntlet.
- The tesla gauntlet costs 80 cogs, more than the first level gives (50, 80 and 105). It is kept forever, so it may take a while.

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
- `steam-hammer` strikes with its lower end (-Y), and the rocket is at the upper one. It needs the group `needle`, the
  hand of its gauge. Both hands hold it, at the origin and 0.26 m behind it.
- `scatter-cannon` needs the group `barrels` with its hinge as the pivot, and in it `shell_1` and `shell_2`.
- `tesla-gauntlet` is worn: its origin is the elbow, and the arm hangs down. It needs the groups `coil`, the ring
  that spins, and `hand`, which turns with the hand around the wrist. If you move the hand, change `muzzle` too.
- `jump-boots` and `dash-legs` are built around the legs of `player` as it stands. They need a group for each part of a leg
  that they cover: `armor_left_leg`, `armor_left_shin`, `armor_left_foot`, and the same for the right.
- `heal-potion` stands upright, with its origin where the hand holds it. It needs the groups `drink`, which shrinks
  towards its pivot point, and `cork`, which flies off.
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
- `balloon-mine` needs `bag`, which grows from its pivot point, and `lamps`. Its centre is the middle of both.
- `harpooner` needs `body`, and in it `gun_arm`, `anchor_arm` and `eyes`. The `gun_arm` needs `crank` and
  `harpoon`, whose pivot point is its tip. It also needs `left_leg` and `right_leg`, and stands on the grid. If you
  move the harpoon, change `HARPOON` in `src/enemies/Harpooner.ts` and `REEL` in `src/enemies/HarpoonerView.ts` too.
  It is a captain made of smooth meshes (`tools/captain-shapes.mjs`). Each leg carries half of the coat's tails, so
  the legs never poke through. `eyes` is the lens of the monocle, which lights up when the captain aims.
- `samurai` (`tools/samurai-shapes.mjs`) needs `body`, and in it `head`, `front_plate` and `back_plate` (which the legs
  lift), and for both sides `left_arm` with `left_forearm` with `left_sword`, and `left_plates` for the shoulder. It also
  needs `left_leg` and `right_leg`, and stands on the grid. The swords point ahead (-Z) with their edge down. Everything
  that glows gets brighter before it strikes. If you move the boilers, change `BOILERS` in `src/enemies/SamuraiView.ts`.
- `ninja` (`tools/ninja-shapes.mjs`) needs `body`, and in it `head`, `front_cloth` and `back_cloth` (which the legs lift),
  and for both sides `left_arm` with `left_forearm`, and `left_plates` for the shoulder. The `left_forearm` also needs
  `fan`, the blades that only show before a throw. Both sides need `left_leg` with `left_shin` with `left_foot`. If you
  change the length of a leg, change `LEG` in `src/enemies/NinjaView.ts` too. Its goggles get brighter before it throws.
