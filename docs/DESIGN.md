# Design decisions

Choices made to fulfil [SPECIFICATIONS.md](SPECIFICATIONS.md). Anything here can be
changed; if it conflicts with the specifications, the specifications win.

## Stages

1. Movement playground (done)
2. Laser sword, rifle and practice targets; health and weapon on the HUD; sounds (done)
3. Spider, drone and fire blobs (done)
4. Rooms shuffled into a level, with keys, doors and buttons (done)
5. XP and level-ups, cogs, workbenches, permanent upgrades, saving
6. First boss, second level, and the shortcut to it
7. Desktop app (done, for the computer with this folder)

## Technology

| Choice | Reason |
| --- | --- |
| Rapier for physics | Fast, runs in browser and in tests, has a character controller |
| Vite | Quick start, reloads the game when a file is saved |
| Vitest | Movement is tested by simulating a real player without a screen |
| Electron for desktop | Runs the same code; needs no second language |

## Desktop app

- **The app plays the project folder, not a finished build** (`desktop/main.mjs`), so every saved change shows up at once,
  also while it is open. The price: it needs this folder and `node_modules`, so it cannot be given to others. That
  would need a packed build.
- **It has its own Vite server** (`desktop/server.mjs`), which starts and ends with the window. Its port is fixed, because
  what players unlock is saved for one address, and is not the port of `npm run dev`, so both can run together.
- **A change of code or data starts the game again at the title,** like in the browser, so the round is lost.
  Changes of `.css` files keep it going.
- **The app has no menu,** because Ctrl + W and Ctrl + R are keys for playing.
- **Only one app can be open.** Starting it again brings its window to the front.

## Architecture

```
src/core      loop, input, settings, file loading, sound: knows nothing about the game
src/physics   the only code that talks to Rapier
src/world     turns room files into visuals and colliders
src/player    movement, grappling hook, camera, player model
src/combat    weapons, laser bolts, damage, hit effects, practice targets
src/enemies   spider, drone, balloon mine, harpooner, samurai, ninja, diver, gull, tall clock, mouse, the boss, fire blobs and their lava bits, dummies
src/puzzles   switches, keys and doors
src/people    the people around the open field, what they say, and their quests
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
- **Falling into a pit** costs 25 health (20 with the chest plate) and returns you to the last checkpoint. At 0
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
  `small` in `enemies.json` says which way it goes: drones, balloon mines, ninjas, gulls and mice come to you, spiders, captains, samurai, divers and tall clocks pull
  you to them, without E. It lets go by itself 2.3 m apart, which is in reach of the sword. A small enemy is then
  dazed for a second. You can walk and jump while one is on the rope. A mine still ticks and explodes when it is
  near you. The hook does no damage, but it makes them angry. It goes along with the enemy you aimed at, so that you
  need not aim ahead. It flies through practice targets, fire blobs and switches.
- **The secret code** (`secret-code.json`) works while you play, not in the menu, and counts keys only, so
  mouse clicks in between do no harm. It lasts until the round ends, by dying or restarting. Entering it
  again fills your health up again. The damage counts for every hit of the player
  (`Battlefield.playerDamage`), so new weapons need nothing extra. A boost of 200%
  makes you three times as fast (`Battlefield.attackSpeed`): swings, shots, powering up, reloading, and the use and return of
  energy and fuel. New weapons have to pass their seconds through `Battlefield.quicken` for that. Blocks, special attacks, coins, the turret,
  burning and everything that flies keep their time. The mech does not get faster. Every hit of the mech has a number of its own
  (`mechDamage`), also its steps and landings. The last boss still shows all of its stages, so it takes three hits.
  Enemies and lava stay as they are.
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
- **Hats are free and only for show,** like hair and beards. The hat stays on when you change the gender. The top
  of your hair is hidden under a hat, or it would stick through. Goggles leave all of it free. A hat has no
  influence on where you fit, so the top hat can go through a very low roof.
- **Characters and clothes are free and only for show, too.** There is one player model with everybody in it, so all
  characters move, fight and wear armor alike. Choosing a character puts on a whole outfit
  (`CHARACTER_CLOTHES` in `src/ui/settingControls.ts`), but never changes the gender, skin or hair, and every mix is
  possible afterwards. Rows that would do nothing, such as the beard of a robot, are hidden.
- **A long coat hangs in four pieces from the hips** (`src/player/CoatTails.ts`): one in front of each leg and one
  behind it. The legs push them, and they fly up behind you when you run. Without that, the legs stick through.
- **Armor goes over the clothes.** Over a coat it is made a bit wider (`armorFit` in `src/player/outfitLook.ts`), so there
  is only one model of each piece of armor.
- **The Face row is only there for a bare face**, which the adventurer and the pirate have (`BARE_FACES` in
  `src/player/outfitLook.ts`). Everybody else has a mask or a head of metal.
- **The jester has two halves in two colours:** that of the outfit, and that of the trousers.
- **Whatever hangs in front of the thighs has room for the dash legs**, which are thicker than a leg.
- **The hood belongs to the hooded coat.** It is up when you have no hat, and lies on your back when you do.
- **All texts are at the bottom of the screen,** between the health and the weapon, or below them in a
  narrow window. The middle only has the crosshair.
- **The crosshair tells what would happen** (`src/ui/Crosshair.ts`). Its marks are lines for the rifle and
  arcs for the sword. They turn red with a white edge and close in when an attack now would really hit
  someone (`Weapon.canHit`), so for the sword only within reach. Every weapon has
  a shape of its own (`SHAPES`): the furnace thrower a flame, the big wrench two jaws, and the bomb launcher a ladder,
  because bombs fall on their way. Brass corners mean that the hook can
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
- **Only ninjas, divers and gulls are in the stilt village.** One ninja leaps between the two roofs at the docks, and one
  between the roofs of the market and the wall with the gate.
- **A diver waits under water beside a pier** (`hides` in the room file is that place on the surface). Nothing can hit it
  there. It comes out when you are within 8 m of where it climbs up, after 1 second of bubbles, and goes back when you
  are gone. Without `hides` it just stands at its home, as at the market.
- **Its blast of water does little damage, but carries you about 3 m away.** `lift` in `enemies.json` takes you off the
  floor, or friction would stop you at once. It stops aiming 0.25 seconds before the shot, and blocking stops the push.
  Then its tanks refill for 1.6 seconds, which is the time to hit it.
- **A gull only dives when it is above you and sees you.** It screeches for 0.8 seconds, stops aiming 0.2 seconds before
  the dive, and then flies straight. If it hits something solid, its beak is stuck for 2 seconds and the plate says that it is
  stunned. Over water it pulls up instead. It lets go early if the floor moves away, such as a raft.
- **Only samurai, tall clocks and windup mice are in the clocktower.** The clocks stand in the gear hall, the archive, the
  clock room and the bell room, the mice run in twos and threes. The pendulum hall has no enemy, only its pendulums.
- **A tall clock is furniture until you come near** (`disguised`): no plate, no lock-on, and the crosshair
  does not count it as an enemy. Its hands run backwards, which gives it away. It wakes within 6.5 m, or when it is hit. When you are gone
  it walks back to its place, and folds its legs in again.
- **It hits with its pendulum when you are near, and chimes from further away.** The chime sends a ring over the floor
  (`ShockWave`, the same as from the boss), so you jump over it. Then its door hangs open for 2.5 seconds, and hits from
  the front do double damage.
- **A windup mouse runs in a zigzag, jumps and bites,** until its spring has run down after about 5 seconds. Then it stands
  still for 2 seconds while its key winds it up, which is the time to hit it. Every mouse has a slightly different spring,
  so that they do not all stop at once.
- **A mouse is so low that it could get between the bars of a railing.** So it looks for walls at three heights (`PROBES` in
  `Mouse.ts`), runs along what is in its way with the wall always on the same side, and hops when it gets nowhere.
- **The Furnace Colossus is the boss at the end of the fourth level** (`colossus` in `enemies.json`). Every attack has a
  warning (`windup`) and its own answer: step aside from the claw, jump over the wave, hide from the fire, leave the
  circles of the coals. It stops following you 0.35 seconds before a blow and a charge.
- **Its claws stick in the floor after a blow** (`recovery`), and it is stunned for 4 seconds when a charge ends at
  something solid. Then its furnace is so low that the sword reaches it. Hits on the furnace count twice (`weakness`).
- **A charge ends a few metres behind you** (`past`). It used to run on for 40 m, and was hardly ever close to you.
- **It has eight hit boxes** (`PARTS` in `Colossus.ts`), because one box as big as a house would stop shots in thin air.
  They all name the same owner (`partOf` in `Hittable`), so an attack that reaches several of them counts only once.
- **Its pose is worked out in one place** (`colossusPose.ts`), for the hit boxes and for the picture. So you hit what you see.
- **The wave is 48 pieces that go on by themselves** (`ShockWave.ts`). Each stops at walls and edges, so cover works.
- **It gets faster with every hit** (`fury`): at the very end its breaks are 1.5 times as fast, its warnings only 1.2 times.
- **At half of its health it breaks open** (`secondStage`), however hard the hit was. Then it also throws coals, erupts,
  opens geysers and leaps. `LavaField.ts` has the gobs, puddles and geysers. After a geyser hit you, the others spare you
  for a moment (`mercy`), or one mistake would be the end.
- **It has three cut scenes** (`colossusScenes.ts` for the times, `SceneCamera.ts` for the camera). `Level.scene` is set
  while one goes on: you cannot move and nothing hurts anybody. The jump key skips it. In an arena it sleeps until then.
- **It only counts as destroyed when its last scene is over** (`dying`, 9 seconds). Until then `alive` is true although
  its health is gone, so the cogs come when you can see them. The gates open 2 seconds earlier (`beaten`), in view of
  the camera. In the middle of a leap it lands first, and the scene waits. Its waves, coals and lava are gone at once.
- **Its wreck is a second copy of the model, taken apart** (`ColossusWreckView.ts`). `RESTS` says where each piece ends
  up. The rules look for floor there (`floorAround`), so nothing hangs over the edge. You can walk through it. After a
  skipped scene there is no flash and no fireball, because you can stand right in front of it.
- **Both bosses share `Boss.ts` and `bossScenes.ts`.** `Enemies.bosses` lists them, so the gates, the health bar, the titles and
  the camera work for each boss. Its shots are in `SceneCamera.ts`, by the kind of the boss.
- **The Hourkeeper is the boss on top of the clocktower** (`Hourkeeper.ts`, `hourkeeper` in `enemies.json`). Each attack has one
  clear answer, and its heart is only open after the two attacks that you have to get past. It has three hit boxes and one pose
  (`hourkeeperPose.ts`) for the hit boxes and the picture.
- **The dial is a floor of 13 pieces** (`Dial.ts`): the middle and twelve numbers. Four numbers fall at midnight, always every
  third one, never the one below you, and never XII and VI, because the gates are there. It is whole again after a restart.
- **The dial is dark, and only its numbers glow.** On a pale one the warnings on the floor were hard to see.
- **Its model is 7 m tall and drawn smaller,** by `size` in `enemies.json`. Its pose is in metres of the model. If you change
  `size`, also change its hit boxes and distances in `Hourkeeper.ts`, its reach in `enemies.json` and its shots in `SceneCamera.ts`.
- **It appears between you and the camera,** so you see its back when it is behind you. It never appears outside of the dial, or
  it could stand behind a shut gate.
- **The Crown Engine is the last boss, and only the mech fights it** (`CrownEngine.ts`, `crownEngine` in `enemies.json`). It hits the mech
  through `battlefield.giant`, so nothing in this fight can hurt who is on foot. Its three stages are thirds of its health, and a single hit
  never skips one. The boiler on its back is open while it is stunned, but only from behind. In the last stage its core is open while it rests
  after its big attacks.
- **The jet pack is off while the fight goes on** (`canFly` in `Mech.ts`), so whatever sweeps the floor has to be low enough for a jump.
- **One pose for its hit boxes and its picture** is in `crownPose.ts`, as keyframes for each attack. What it throws is in `crownAttacks.ts`
  (rules) and `CrownAttacksView.ts` (picture). The times of its scenes are in `crownScenes.ts`, for the camera, the baron and the sounds.
- **Its saws cross the place where you stand, twice:** on the way out, and again where you are when they turn. An even curve missed whoever stood still.
- **Two of three shells of a volley aim ahead of you,** so you have to change direction and not only run.
- **Its last scene is always in the middle of the arena,** and the wreck never flies to where the hat lands.
- **The Baron flies away over the stands and shakes his fist.** The game does not show that anybody dies. Where he is (`driver`) belongs to
  the rules, because the camera follows him.
- **The part of the Eva in the last scene is in `finish.ts`.** The boss, the camera, the blade (`bladePoses.ts`) and the sounds go by the
  same times. `paceAt` slows down the whole level just before the hit, so nothing gets out of step.
- **What lies on the sand is cleared when the last scene begins.** The hammer lay in front of the camera.
- **`night` in the sky of a room** gives it stars and a moon (`NightSky.ts`). The moon is where the sun would be.
- **Its cracks are groups in the model that start with `cracks`.** They grow in the order of their shapes, and lava comes
  out of random corners of them. Its metal gets darker at the same time (`SCORCHED`), or they would not stand out.
- **Nothing pushes or freezes it,** and it never leaves its floor. The hook pulls you to it and lets go beside its body.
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
- **Big enemies drop twice as many cogs:** spiders, captains, samurai and tall clocks leave 10 cogs and 5 EXP, small enemies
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
- **The rooms of a level are shuffled** (`src/world/shuffle.ts`). The file of a level has its start, and says under `shuffle` how
  many rooms of each kind a round gets. Each room is a file of its own in the folder of the level (a "piece"). You come in at
  `[0, 0, 0]`, and `end` is where the next piece begins, so any piece fits after any other. The last piece has the exit.
- **Every second floor of the temple is turned around, and every second storey of the Skyclock is mirrored,** so that the
  stairs of one end where the next one begins. Clocks are not mirrored (`readable`).
- **A new mix comes with Play and Retry,** never the same one twice in a row. `Restart` in the menu keeps the rooms, so that you
  can try the same ones again. The levels that are only a boss are not shuffled.
- **Each room opens its own way on.** Doors at the end of a level that need all buttons take `@pieces`, which stands for the buttons
  (`opens`) of the rooms of this round.
- **Programs check the mixes:** `tests/shuffle.test.ts` puts all of them together, and the `*Mixes` tests play through as many as it takes
  for every room to be first, last, and at an odd and at an even place (`coveringMixes`), because most levels have more than a million
  mixes. `playMixes.ts` has the walking, `tests/routes` the way through each room.
- **Only the 16 lamps nearest to you shine** (`src/world/LampLights.ts`). Each real light costs time for everything that is drawn, and
  the Skyclock has about fifty lamps. The others still glow, and they fade in and out where you do not notice it.
- **Enemies that the fog hides are not drawn** (`EnemiesView.update`). Each one has many small parts, which cost more time than the rooms.
- **A door that opens upwards needs as much room above it as it is high,** or it sticks out of the floor of the next storey.
- **Springs are only for show** (`spring` of a lift): the platform on top moves like any other, and the coils are stretched to it.
- **Rods of hammers end at a ceiling** if the room file says how high it is (`hangsFrom`).
- **Samples of all levels are in the sandbox,** behind a door on the right of the start. A safe gallery leads to
  a short piece of each level: hammers and belts, two floors of a temple, two airships, a bridge with the boss, a pier with
  a water wheel, and a clock with pendulums. They are
  made with the building blocks of the real levels (`tools/rooms/samples.mjs`). Each list in `sandbox.json` has
  them at its end, after a part whose note says `LEVEL SAMPLES`. `node tools/make-rooms.mjs --replace samples`
  makes them again. That overwrites changes made by hand after that note, but nothing before it. A change to
  a real level does not change its sample.
- **The third level is a town stacked around a temple** (`tools/rooms/temple.mjs`), floating in a blue sky. You start
  on a small island, so that you see all of it before you cross the bridge. The houses (`tools/rooms/townParts.mjs`)
  stand in rows on the walls, with width, depth, colour and windows from repeatable "random" numbers. Higher rows
  stick out further, and some blocks hang out over the edge. Only their walls, roofs and balconies are solid.
- **The way through the third level is inside the temple.** Its eight floors lie around an
  open middle, so you see where you have been and where you will go: a hall with a hot spring, six of ten floors (`templeFloors.mjs` and `templeHalls.mjs`), and the bell loft. The stairs are at the back, the front, and the
  back again, so you cross each floor from end to end.
- **The upper floors have balconies** in openings of the side walls. The shrine with the exit has none, because its
  door has to be the only way in. Whoever falls off is back at the last checkpoint, like after any fall.
- **The fourth level is a bridge** (`tools/rooms/bridge.mjs`, with its parts in `bridgeParts.mjs`) over a city in the
  smoke. A station with a shop is at both ends. On the way to the arena, half of the deck is missing in two places,
  but nobody has to jump. The towers and wrecks in the arena are cover, and what the boss runs into.
- **The fifth level is a village above the sea** (`tools/rooms/village.mjs`, with its parts in `villageParts.mjs`). All
  its places are at one height, so that they fit together in any order, and the lighthouse is always the last. The clocktower of the next
  level hangs in the mist all the time. The door at the top of the lighthouse needs all buttons of the places before it, so
  nobody gets around them with the hook or armor, even if some gates over the water can be passed that way.
- **The sixth level is a climb inside a clocktower** (`tools/rooms/skyclock.mjs`, with clocks and pendulums in
  `clockParts.mjs`, and walls, stairs and furniture in `towerParts.mjs`). Each storey has its own stairs to the next one,
  in another corner, so that you cross its rooms. Nobody can fall out: there is glass in the bell room and the dome, and
  whoever falls inside lands on the floor of that storey without damage.
- **A button on the post under the bell** rings it and opens the way to the exit, so that you have to cross the bell room.
  That room is large enough for a boss.
- **The outside of the clocktower is only a picture** (`skyclockOutside.mjs`): cogs, coils, balconies, the second tower and
  the city in the haze are not solid, so the hook finds no way around the rooms. Cogs have spokes with `spokes` in the room
  file, and glass is a material with `opacity` in `materials.json`.
- **The seventh level is only the fight** (`tools/rooms/dial.mjs`): a balcony, a stair, the dial and a last balcony. So you are
  quickly back at the boss after dying in its level.
- **The ninth level is only the last fight** (`tools/rooms/brassColosseum.mjs`): a tunnel with shop, workbench and the stand for the mech, and
  a round arena. `arena.mech` says where the mech stands in the scenes. The boss sleeps below the sand until you sit in the mech.
- **All spectators are one instanced mesh** (`CrowdView.ts`), and hop in the shader. They get wilder with the events in `CHEERS`.
- **The shadows of an open arena cover all of it,** and do not follow you. Its high walls throw them far.
- **Its sample is a room of its own,** because the arena is too big for the sandbox. `practice.json` says what is different from the
  level (`practiseIn` in `roomData.ts`), so a change to the level changes its sample too. It counts as the sandbox: everything is
  lent, there are no cogs, and dying or the exit takes you back to the sandbox.
- **Portals** (`portals` in a room file, `PortalView.ts`) ask where you want to go, or lead to one place with `to`. The places are the
  `destinations` of the sandbox. Both are made by `samples.mjs`. You arrive in front of a door, in the safe hallway, and a fall brings
  you back there. The cards are drawn by `ShopScreen`, with a picture for each level in `levelIcons.ts`.
- **The train of the eighth level stands still, and the world moves** (`src/level/Train.ts`, `TrainView.ts`). So walking, enemies and
  checkpoints work as everywhere else. The `train` in `express.json` has stretches of scenery that come again after `every` metres. Those
  with `track` are in the way of the platforms, so they are hidden there. What has `station: true` comes nearer while it brakes, and
  everything behind `platform` stays behind. `stopTime` is 6 seconds, as long as the sound of the brakes.
- **The train leaves as soon as you are inside,** and its door shuts. Whoever is still at the platform then is treated like after a
  fall. The exit opens when the train has stopped, not when the brake is pulled.
- **Signals pass over the roof every 44 m** (`Signals.ts`), so about every two seconds, and ring a bell before. High beams are just too high
  to jump over without armor.
- **The gap between the two roofs is a real fall.** The walls there are flush with the floors, because a ledge would be a trap.
- **The wagons are built from `trainParts.mjs`** and stand in `trainCars.mjs` and `trainCarsMore.mjs`, the platform, the engine and the station in `express.mjs`, and
  the scenery in `trainScenery.mjs`. The windows have their own very clear material, `train glass`.
- **The inspector and the suitcase** are in `Inspector.ts` and `Suitcase.ts`. The suitcase and the mouse share `Scurrier.ts`. Normal luggage has the
  same size and colours as a sleeping suitcase, so if you change one, change `luggage` in `trainParts.mjs` too.
- **What turns carries you along** (`src/obstacles`): lifts, wheels, flat cogs (`Turntable`) and clock hands. Lifts and the
  platforms of wheels share `MovingFloor`. Flat cogs carry you in a circle, but do not turn your view. Clock hands move in steps of 15°
  each second. You slide off when they are steep, so you get off in time.
- **Pendulums follow a fixed rhythm** and swing across the way, so you wait at their side and walk when they have passed.
- **Water is only a picture** (`WaterView`). The height where you are sent back is just below it, and a splash is heard.
- **Every enemy of these two levels has a place on the way where it must see and hit you** (`tests/levelEnemies.test.ts`).
  Harpooners stand at the edge of their roof, because the roof itself hides you from them otherwise.
- **An arena has two gates** (`arena` in the room file, and on its doors). The way in shuts when you are inside, and
  the way out opens when the boss is destroyed. Whoever falls off comes back inside. The exit checks the boss
  too, because the hook could take you over the wall (`src/level/BossFight.ts`).
- **Only the sandbox has signs.** In the levels you find out for yourself what to do. The one exception is in the tunnel of the last
  level, because nobody can guess the keys that call the mech.
- **A double door leads to the next level** (`src/level/ExitDoor.ts`). The plate above it names that level, and says
  "The End" in the last one. The halves slide into the wall, because there is only about 1 m behind some doors. It
  opens when you are within 6 m and see it, so it waits behind a locked door that is still shut. It is solid only
  while it is shut, and stays shut until the boss is destroyed. You still go on by walking into the light behind it.
  In the first two levels it is lower, so that the plate is in view through the locked door in front of it.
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
  you choose with a click. `shop.json` has the weapons and prices.
- **The goods on the counter stand in two rows** (`ROWS` in `src/rewards/ShopsView.ts`), and every second one is further back.
  Nine weapons and a potion do not fit next to each other.
- **The cards of the shop stand in two rows of five,** so that the long names fit. In a low window the pictures get smaller.
- **The cards of the shop only show a picture, a name and the price.** The description is there while you point at a card.
  The game keeps the mouse in the shop, so `ShopScreen` draws its own pointer and moves it with the mouse.
  `Input` gives a click to the shop first, so that the click that closes it does not attack.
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
  so all pairs work without a pose of their own. The saw launcher counts as a gun, and the chain blade hangs down.
  The revolver is held up in the free hand. The furnace thrower, the bomb launcher and the big wrench lie on a shoulder.

### Saw launcher and chain blade

- **A saw flies until it has bounced three times** (`src/combat/SawLauncher.ts`), then it sticks in the wall for 4 seconds and
  comes back by itself. It goes through everyone in its way and hits each of them once per flight.
- **Four saws are all you have.** There is no reload: you call them back with the right button, or wait. On the way back they
  cut again. A saw that comes back flies through walls, but cuts nobody from inside one.
- **The chain sweeps 6 m far and 140 degrees wide** (`src/combat/ChainBlade.ts`), twice as far as the sword. It is slower and cannot block.
- **Thrown, it catches whoever is near the crosshair** within 13 m. Small enemies (`small` as with the freeze) come to you and
  are dazed for a second, and you fly to big ones. It needs a free line, so it opens no way that the grapple does not.
- **The chain is drawn in the world, not on the weapon** (`src/combat/ChainView.ts`, `chainSweep.ts`), because it is much longer than
  the arm. The hand is a little ahead of the blade, and that makes it bend like a whip.
- **The knife is built in `tools/knife-shapes.mjs`** after a picture. The waves in its steel are shapes, not a texture, because each
  model only has a palette of plain colours: `foldAt` says which layer you see where, and the flat sides are cut along it.

### Steam revolver and coins

- **A bullet hits at once** (`src/combat/Revolver.ts`), unlike the bolts of the rifle. The whole way over the coins is worked out in
  the moment of the shot, so a bounce always hits whoever was the nearest.
- **A coin is easy to hit:** a bullet that passes within 45 cm counts. In third person the line of the camera counts as well as
  the line of the bullet, because the two are not the same close to you.
- **The bullet goes to the nearest enemy that the coin can see** within 50 m (`findNearest` in `Battlefield.ts`), so it reaches around corners
  but not through walls. Of the boss it takes the weak spot, if that is open. A ninja in disguise is left out, or coins would find it.
- **Several coins** are all visited first, always the nearest next, and each adds the damage of one more shot.
- **Coins come back with time and cost no cogs,** also while another weapon is in hand. You can throw them while you reload.
- **The bounce comes from the coin,** so a samurai only blocks it if the coin is in front of it.
- **The model is built in `tools/revolver-shapes.mjs`** after a picture. The cylinder swings out to the left for a reload.

### Furnace thrower, bomb launcher and big wrench

- **The fire is many small hits** (`src/combat/FurnaceThrower.ts`): 5 damage, ten times a second, to everyone in a narrow cone
  of 8 m. Walls stop it. So each hit gives only a few points for the combo meter.
- **Whoever it touches burns on** for 3 seconds, 5 damage every half second, also while another weapon is in hand. More fire
  starts the 3 seconds again, but does not add to them. A samurai who stops the fire with its swords does not burn.
- **A full tank lasts for 5 seconds of fire** and fills up by itself in 3, so there is no reload. An empty one gives fire again
  when it is one fifth full.
- **Its steam is for making space:** only 10 damage, but a strong push for everyone in front of you within 6 m, every 5 seconds.
  It needs no fuel.
- **Bombs cling to walls, enemies and lifts** (`src/combat/BombLauncher.ts`), and go along with them. If the enemy is
  destroyed, they fall and cling to the next thing. They wait until you light them, and then go off quickly one after the other.
- **A blast presses buttons** (`feelsBombs` in `Battlefield.ts`), so you can stick a bomb to one and set it off from far away. Walls
  stop it. Levers still need a direct hit. No other blast and no slam presses a button.
- **Four bombs are all you have.** An exploded one is replaced after 1.2 seconds, one at a time, also while another weapon is in hand.
- **Your own bombs do not hurt you, but throw you** up and away, more the closer you are. Several at once do not throw you
  higher than one.
- **The wrench is like a quicker, lighter hammer** (`src/combat/BigWrench.ts`): 40 damage, half a second for each swing. Both
  share the code that moves them (`src/combat/BlowMotion.ts`), with poses of their own.
- **The turret shoots the nearest enemy that it can see** within 18 m (`src/combat/Turret.ts`), found like the one for a coin. Its
  spring runs for 15 seconds, and a hit with the wrench winds it up fully. Nothing can hurt it.
- **There is one turret at a time.** After 8 seconds you can build the next one, which takes the place of the old one. It goes on
  while another weapon is in hand. It needs a level floor and some space, and cannot be built in a safe zone.
- **Fire, bombs and turret are drawn in the world** (`FireView.ts`, `BombsView.ts`, `TurretView.ts`), because they go on when you
  change the weapon.
- **The models are built in `tools/workshop-shapes.mjs`,** also the turret and the bombs.

### Bow, umbrella, lance, magnet cannon, fists and gramophone

- **The longer you draw the bow, the harder it hits** (`src/combat/ClockworkBow.ts`): 25 to 90 damage. The wire arrow ties up to
  three enemies within 9 m together for 6 seconds, and half of what one takes hurts the others too.
- **The open umbrella stops shots from the front, but no blows** (`src/combat/SteelUmbrella.ts`). It keeps up to 60 of their damage, and
  closing it blasts three times that much back, because the shots of enemies are weak.
- **The drill climbs from 40 to 120 damage a second** in 3 seconds on the same enemy (`src/combat/DrillLance.ts`). Its rush takes
  you 8 m ahead, level, also in the air. A small enemy comes along, and takes 70 damage at a wall.
- **The magnet holds one small enemy** (`src/combat/MagnetCannon.ts`). Thrown, it and everyone it hits take 70 damage. With nobody to
  grab it shoots scrap. The right button pulls all small enemies into one heap, every 8 seconds.
- **Every fourth punch hits twice as hard** (`src/combat/PistonFists.ts`). The uppercut keeps a small enemy in the air, and each hit
  keeps it there a bit longer, for 4 seconds at most. In the air it takes half as much more.
- **The tune of the gramophone** (`src/combat/Gramophone.ts`) makes a small enemy fight for you for 6 seconds. It uses its own attacks:
  while `Battlefield.ally` is set, whatever would hurt you hits its rival instead, four times as hard (`ALLY_POWER` in `Enemies.ts`),
  because enemies can take more than you. A big one only dances for 2 seconds.
- **Their models are built in `tools/new-weapon-shapes.mjs`**, and how you hold them is in `src/combat/newWeaponPoses.ts`.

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
- **After the last level you visit the workbench once more.** The cogs of the last level could not be spent anywhere else.
  It is skipped if you have everything. Leaving it, also with Esc, ends the round.
- **In the sandbox you can try everything for free,** on top of what you have. It goes back when you leave.
- **A new place for a potion comes with a potion in it.**

### Armor

- **Three slots, and every armor fits in all of them** (`src/rewards/Wardrobe.ts`, `armor` in the browser's storage). All
  are empty at the start. The rest is as with the weapons: yours forever, only changeable in a safe zone, free to try in the sandbox.
- **The shop has two tabs.** Left and right change them, and so does a click. Armor that you buy goes into a free
  slot. Only if there is none, the shop asks which one to swap.
- **The grapple is armor that you buy,** like the rest. It takes a slot, so
  you choose three of all of them. Without it there are no corners at the crosshair, and level-ups do not
  offer upgrades for the hook (`helpsWith` in `src/rewards/Upgrades.ts`). The workbench does, because those stay forever.
  Everybody used to own it from the start. A save from then loses it once (`SAVE_VERSION` in `Wardrobe.ts`) and keeps the rest.
- **Double jump boots:** the second jump is as strong as the first, so the best moment is the highest point: 3.4 m high, or
  about 19 m far while sprinting. Next to a wall the key is a wall jump, which does not use up the second jump. Just above
  the floor it means the next jump, so that you do not waste it when you hop along.
- **Dash legs** (`src/player/Dash.ts`): 6 m in 0.2 seconds at one height, where you move or else ahead. Afterwards you have
  the speed from before, or your running speed if that is more. A jump, a wall kick, the hook or a push ends the dash the
  same way, so nobody can carry its 30 m/s into a jump or a slide.
- **One dash in the air, until you land.** A wall jump does not give it or the second jump back, or you could stay up forever.
- **The dash protects from nothing.** Blocking and stepping aside stay useful.
- **Power gloves:** 20% more damage for everything that `Battlefield.land` counts as an attack of the player, so all weapons
  and the ground slam. It multiplies with the upgrades. Lava and explosions that hurt enemies stay the same, and so do the
  knockback and the secret code.
- **Chest plate:** you take 20% less damage from everything, also from what gets through a block and from pits
  (`hurt` in `src/level/Level.ts`). It does not stop the push.
- **Glider wings** (`src/player/Glide.ts`): hold the jump key while you fall, and you sink at 2.5 m/s. They only open on the
  way down, so they never take you higher. A sprinting jump goes about 16 m with them, about 32 m together with the boots, and
  6 m further for each metre that you start higher. A slam, a dash and the rope fold them up.
- **Opening them in a fast fall takes a moment** (`brake`), so you cannot fall until just above the floor and stop dead.
- **Shock belt** (`src/combat/ShockBelt.ts`): when an enemy hurts you, everyone within 4 m takes 10 damage and is frozen like by
  the gauntlet. Then it charges for 10 seconds. Hammers and jets do not set it off (`byEnemy` in `Battlefield.hurtPlayer`), and it
  stays charged if nobody is near enough, so it is never wasted. It strikes one step later, when the enemy is done with its attack.
- **Its charge is next to the health,** like that of the dash, because in first person you do not see your belt.
- **Ram shoulders** (`src/combat/Ram.ts`): whoever you run into takes 25 damage and flies away. You have to sprint or dash, at
  13 m/s or more, and only those ahead of you are hit. Big enemies feel less than a third of the push, so they only stumble. The same
  enemy can be rammed again after 0.8 seconds.
- **Spare heart** (`src/player/SpareHeart.ts`): once in each level you get back up with 40 health instead of dying. Then nothing
  hurts you for 1.5 seconds, or the same blast would kill you again.
- **Shadow cloak** (`src/player/Cloak.ts`): press `T`, and enemies do not see you for 4 seconds, or until you attack. You can
  use it again 12 seconds after it ends. Enemies also give up an attack that they have only begun. Bosses still see you
  (`seesThroughCloak` in `Enemy.ts`).
- **Slow watch** (`src/player/SlowWatch.ts`): press `Z`, and enemies and their shots move at a third of their speed for 3 seconds. Then
  it winds up for 15. Bosses still have 80% of their speed. Only their time gets slower (`Enemies.pace`, `LaserBolts.enemyPace`), so
  hammers, lifts and your own shots go on as ever, and so does an enemy that you pull or throw.
- **Mirror plates** (`src/combat/MirrorPlates.ts`): a shot that hits you does no damage and flies back at the shooter, once every 5
  seconds. It hits three times as hard as it would have hit you. Blows still hurt. A block comes first, so it does not use them up.
- **Pressure engine:** all your damage gets larger with your combo rank, 5% at D and 35% at S (`Level.pressure`). A hit costs you a rank,
  and with it some of that power. The number is next to the health, and the needle on your back shows it too.
- **Clockwork owl** (`src/combat/ClockworkOwl.ts`): it flies at the enemy that you hit last, and does 10 damage every second. It comes back
  when that one is destroyed or 28 m away. Its pecks do not count for the combo meter, or it would fight for your rank alone.
- **Steam skates** (`src/combat/SteamTrail.ts`): slides last twice as long and lose their speed half as fast. The steam stays for 3
  seconds and does 8 damage every half second, however many clouds somebody stands in.
- **Anvil boots:** a ground slam does 15 to 75 damage within 4 to 7 m, for a fall of 1.5 to 12 m. It counts from the highest point since
  you left the floor. The rope and open wings start it again (`slamHeight` in `PlayerController.ts`).
- **The models of these six are built in `tools/clockwork-armor-shapes.mjs`**, and their moving parts are in `src/player/MachineParts.ts`.
- **Armor is hung on the limbs and the body of the player's model** (`src/player/ArmorParts.ts`), so it moves with every animation. In
  first person you see the launcher of the grapple and the gloves, but not your legs, only their steam. The tesla gauntlet
  goes on the same hand as the right glove, so that glove is hidden, but still counts. While the hook is out, the claw
  in the launcher is hidden, because it is at the end of the rope. The rope comes out of the mouth of the launcher.
- **New armor** needs an entry in `ARMOR_IDS`, `player.json` and `shop.json`, a model, and a picture in `src/ui/armorIcons.ts`.
- **When building rooms:** a sprinting jump with boots and dash legs goes about 27 m, and with boots and wings 32 m or more. From high
  up you can glide across a whole hall. No distance keeps players out, only walls and doors do.
  And every way has to work without the grapple, because players may not have bought it, or leave it at home.

### The giant mech and the open field

- **The Eva: unit zx exists only in the sandbox.** `Level.mech` is there only if the room has a `field`, so the arrow
  keys do nothing in the levels. The keys, all speeds and all damage are in `mech.json`.
- **The rules are in `src/mech/Mech.ts`, without graphics.** It goes through phases: away, falling, landing, waiting,
  boarding, piloted, leaving. `MechArms.ts` has the weapons, `Missiles.ts` their flight, `MechView.ts` the poses and
  `MechEffects.ts` the smoke, dust and beams.
- **It always lands outdoors,** in the field or in one of the eight places, because it does not fit anywhere else. If you
  call it from indoors, it lands in the field and a message says so.
- **It moves without the physics engine, but feels its walls.** `Ground.ts` sends rays to find out how high the ground is,
  what is too high to step over, and where there is room to land. Small rocks do not stop it, and trees fall over.
- **Getting in and out is one fixed movement,** worked out in `PilotPath.ts` without graphics: where the pilot is, which
  way they look and how far a somersault has turned, for each moment. The mech kneels all that time. `stunts.ts` has the
  poses, and `PilotCamera.ts` films it, also in first person. The times are in `mech.json` (`boarding`, `leaving`).
- **The jets start when you hold the jump key after a jump, or press it again in the air.** Let go, and it hovers. It
  stays 3 m above the ground until you press the crouch key, so it does not land by accident.
- **Its dash uses the rules of the dash legs** (`src/player/Dash.ts`) with its own numbers in `mech.json`. In a jump there is
  one, and while the jets carry it there is always another. `ram` is what it does to whatever is in the way.
- **Ahead it sprints like a human** (`sprintPose.ts`, without graphics): the angles of the thigh, knee and foot over one
  step, and those of the arms. The foot on the ground stays on its spot. `Mech.push` is 1 at the start of a sprint, when it
  is deep down like out of a starting block. Back and to the side it runs in a simpler way (`footOf` in `MechView.ts`). If
  you change `runSpeed`, change `strideLength` too: at more than about 2.2 steps per second it looks light.
- **In a sprint its weapons are folded away** (`stow` in `MechArms.ts`). `Mech.sprints` decides when. A press of the button is
  kept until the weapon is out, so even a short click is never lost.
- **It holds its sword and its dagger in both hands, and fights like a samurai.** `cuts` in `mech.json` are the damage and
  the times of the blows, which follow each other while you click. `rush` is the one in a dash. How they look is in
  `src/mech/bladePoses.ts`: for a few moments of each blow, where the right hand is, where the blade and its edge point,
  and what the body does. The game goes smoothly through them. `hitMoment` should be where the blade is right ahead.
- **`BladeHold.ts` bends both arms to the handle.** The left hand lets go while that arm fires or changes its weapon, and
  when the mech kneels. If a hand cannot get there, the blade comes nearer.
- **The reality dagger needs both hands** (`daggerOut` in `MechArms.ts`), so the four other weapons are folded away while
  it is out. Its big cut hits everyone near the plane through the chest of the mech and the line that you see. They are
  only hurt when the world snaps back.
- **The cut across the screen is also part of the last step** (`src/render/realityCut.ts`). With the setting for flashes
  and shaking turned off, you only see a line in the world.
- **From its cockpit you see its hands and weapons, but not its body** (`hideBody` in `MechView.ts`). The body still casts a
  shadow. `GUARD_INSIDE` and `DAGGER_INSIDE` are where it holds the blades then.
- **The speed warp is part of the last step to the screen** (`src/render/speedWarp.ts`). `warp` in `mech.json` says at which
  speed it starts and is full. The setting for flashes and shaking turns it off, and the wider view with it.
- **The eight places are part of the same room,** so there is no loading screen (`tools/rooms/places.mjs`, and a file of
  its own for each of the four in the west). Each has its own sky and maybe weather, which take over as you come near.
  `light` in its sky makes the sun weaker there. All have a landing place with a checkpoint.
- **Lava burns you, but not the mech** (`hot` in `field.json`). On foot, it sends you back to the last checkpoint. Water
  is in the same list with `kind: 'water'`, and does that only where it is deeper than 1.2 m (`src/world/hot.ts`). The
  mech wades through it, but you cannot get out there.
- **The caps of the giant mushrooms throw the mech up** (`bouncers` in `field.json`, `src/world/caps.ts`), unless it flies or
  you hold the crouch key. The low ones have to stay lower than its jump, which is about 11.5 m.
- **The trial of the colosseum is in `src/mech/Trial.ts`, without graphics.** The plate starts it, and it ends when the
  mech goes too far away or you get out. The targets of each wave have a `wave` in `field.json`. The best time is saved
  in the browser (`TrialRecord.ts`).
- **Nothing hurts you inside,** and it cannot break. `Level.hurt` ignores all damage while you are in it. You can only
  get out while it stands on the ground.
- **The field is its own file** (`tools/rooms/field.mjs`, `field.json`), and `joinField` adds it to the sandbox when the
  game loads. `node tools/make-rooms.mjs --replace field` makes it again and overwrites changes made by hand.
- **Shadows in the field follow you** and reach 78 m around a point ahead of you, or they would be blurry. High up they reach further. Outside, the
  sky, the fog and the shadows change to those of the field (`goOutside` in `RoomView.ts`).

### The mech in the last arena

- **Only there it can be damaged** (`MechArmor.ts`, `armor` in `mech.json`). `Level` turns it on with `makeVulnerable`. After each hit nothing
  hurts it for 0.55 seconds. When it is destroyed, the stage of the boss begins again, and not the level.
- **You cannot get out while the fight goes on.** On foot nothing could hurt you, and you could not hurt the boss.
- **Its weapons belong to the player** (`Hangar.ts`, saved in the browser as `hangar`), like their own weapons. It starts with the
  katana. In the sandbox all of them are lent, so that the field and its trial work as before.

### People and quests

- **What they say is in `people.json`, where they stand is in `field.json`** (`tools/rooms/people.mjs`). Each of the nine
  areas has 5 to 8 people, and exactly one gives a quest. `tests/people.test.ts` checks that, and that every quest can be finished.
- **The rules are in `src/people`, without graphics.** `Quests.ts` knows how far each quest is, and saves it in the browser
  (`quests`). `People.ts` knows who is near and what is found. `Talk.ts` turns the pages of one talk.
- **A quest counts nothing before you say yes.** Its parts are things to find (`questThings`), people who wait for a letter
  (`letterOf`), targets to break with the mech, or the trial (`quest` in the target or the trial).
- **Nobody can hurt them.** They are not `Hittable`. When the mech moves within 20 m of them they duck. They stand at
  least 15 m from the landing places, so that the mech does not come down on them.
- **You talk on foot, and take most quest things with the mech.** Its reach is large (7.5 m around it), because its hands are
  high above the ground. While you talk you cannot walk or fight.
- **Keepsakes change the tuning numbers, like the workbench.** In `TunedNumbers.ts` they are a layer of their own between
  what you built forever and the upgrades of the round. You have them forever, everywhere, and all at the same time.
- **60 people cost little:** `PersonModel.ts` joins the shapes of each moving part into one, with the colours in the shape.
  They are built one per picture when you come near, seen within 190 m and move within 95 m.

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
- `furnace-thrower` needs the group `needle`, the hand of the gauge that shows how full the tank is.
- `bomb-launcher` needs the group `drum`, and in it `bomb_1` to `bomb_4`. The game hides those that are not loaded, and `bomb_1`
  is also what flies. `plunger` goes down when you light the bombs.
- `big-wrench` needs the groups `jaw`, which opens and bites, and `screw`, which turns with it. Both hands hold it, like the hammer.
- `clockwork-turret` stands on the floor. It needs `leg_1` to `leg_3`, which unfold, `key`, which turns while it runs, and `head`,
  in it `barrel_left` and `barrel_right`. If you move the head, change `HEAD_HEIGHT` in `src/combat/Turret.ts` too.
- `tesla-gauntlet` is worn: its origin is the elbow, and the arm hangs down. It needs the groups `coil`, the ring
  that spins, and `hand`, which turns with the hand around the wrist. If you move the hand, change `muzzle` too.
- `jump-boots` and `dash-legs` are built around the legs of `player` as it stands. They need a group for each part of a leg
  that they cover: `armor_left_leg`, `armor_left_shin`, `armor_left_foot`, and the same for the right.
- `grapple-launcher` is built around the left arm of `player` in the same way, in the group `armor_left_forearm`. In it, the
  group `launcher_claw` is hidden while the hook is out. Its origin is where the rope starts, so keep it in the mouth.
- `power-gloves` has the groups `armor_left_forearm` for the cuff and `armor_left_hand` for the glove, and the same for the right.
- `chest-plate` has the group `armor_body`, and in it `male_cuirass` and `female_cuirass`. The game shows the one that fits.
- `glider-wings` has the group `armor_body`, in it `wing_left` and `wing_right`, and in each `feather_left_0` to `feather_left_5`, from
  the front edge to the back edge. All hang straight down from the same point, and the game spreads them like a fan.
- `shock-belt` has the group `armor_body`, and in it `coil_charged` and `coil_empty`. The game shows one of them.
- `ram-shoulders` has `armor_left_shoulder` and `armor_right_shoulder`, which hang on the upper arms, and a strap in `armor_body`.
- `spare-heart` has the group `armor_body`, and in it `heart_full` and `heart_empty`, like the coil of the belt.
- `shadow-cloak` has the group `armor_body`, and in it `cloak_cloth`, which turns around the neck. Backwards is a negative turn around x.
- **No model may have a number that is not one** (`tests/modelNumbers.test.ts`), or parts of it cannot be drawn.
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
- Hats work the same (`tools/hat-shapes.mjs`): `hat_…` is one hat, and what is in its group `dyed_…` takes the
  colour of the hat. In a hair style, the group `crown_…` is hidden under a hat, and `tucked_…` is only
  shown under one. For another hat, add a group, its name to `Hat` in `src/core/Settings.ts` and a line in
  `CHARACTER_CONTROLS`.
- Characters (`tools/robot-shapes.mjs`, `tools/mask-shapes.mjs`), clothes (`tools/outfit-shapes.mjs`,
  `tools/costume-shapes.mjs`) and face pieces (`tools/face-shapes.mjs`, `face_…`) work the same, in
  `src/player/outfitLook.ts`. `who_a_b` is shown for the characters a and b, `outfit_a_b` with the outfits a and b, and
  `neck_…` is one neck piece. `cloth_…` takes the colour of the outfit, `trousers_…`, `tint_…` (neck), `metal_…` and
  `eyes_…` take theirs. An outfit needs parts on the body, both arms, both forearms and both shins, for both genders.
- What is in `over_…` gets wider over thick clothes, such as a medal on the chest. What is in a `crown_…` on the head of
  a robot is hidden under a hat, like hair.
- A model has room for 64 colours. The player uses about 40.
- The pieces of a long coat are in `left_coat_front`, `left_coat_back` and the same for the right, which the model needs.
- The measurements that clothes, armor and people share are in `tools/body-basics.mjs`.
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
- `furnace-colossus` (`tools/colossus-shapes.mjs`) needs `body`, and in it `head` with `jaw`, `furnace` with `flames`, and
  for both sides `left_arm` with `left_forearm` with `left_claw`. The back legs are `leg_1` to `leg_4`, each with its
  `shin_1` to `shin_4`; odd ones are on the right. The game bends arms and legs so that claws and feet stand on the
  floor. If you move joints, chimneys or the mouth, change `WRIST` in `src/enemies/colossusPose.ts`, `PARTS` and
  `MOUTH` in `Colossus.ts`, and `FEET` and `CHIMNEYS` in `ColossusView.ts`. `burning-coal` is what it throws.
- `hourkeeper` (`tools/hourkeeper-shapes.mjs`) needs `hips`, and in them `body`, `front_sash`, `back_sash` and both legs with
  `shin` and `foot`. In `body` are `head` with `mane`, `left_flap` and `right_flap` over the heart, and both arms with `forearm`
  and `hand`. The hands hold `short_sword` (left) and `great_sword` (right). If you move joints, change `JOINTS` in
  `src/enemies/hourkeeperPose.ts`, and `HEART` and `PARTS` in `Hourkeeper.ts`.
- `crown-engine` (`tools/crown-shapes.mjs`) is made after a picture of the user. Parts that start with `armor_` fly off before its second
  stage. If you move joints, change `src/enemies/crownPose.ts` and the places at the top of `CrownEngine.ts`. `crown-piston`, `crown-shell`
  and `baron-hat` belong to it. The baron is the normal `person` with the clothes `ironarm` and `monocle`.
- `ninja` (`tools/ninja-shapes.mjs`) needs `body`, and in it `head`, `front_cloth` and `back_cloth` (which the legs lift),
  and for both sides `left_arm` with `left_forearm`, and `left_plates` for the shoulder. The `left_forearm` also needs
  `fan`, the blades that only show before a throw. Both sides need `left_leg` with `left_shin` with `left_foot`. If you
  change the length of a leg, change `LEG` in `src/enemies/NinjaView.ts` too. Its goggles get brighter before it throws.

- `rusty-diver` (`tools/diver-shapes.mjs`) needs `body`, and in it `hose_arm`, `anchor_arm` and `windows`, which light up
  before it attacks. It also needs `left_leg` and `right_leg`, and stands on the grid. If you move the nozzle, change
  `NOZZLE` in `src/enemies/Diver.ts` and `DiverView.ts` too, and `VALVES` there for the tanks.
- `clockwork-gull` (`tools/gull-shapes.mjs`) needs `body`, and in it `eyes`, `rotor_key`, and for both sides `left_wing` with
  `left_tip`. Its centre is the middle of its body. If you change the length of the beak, change `BEAK` in `src/enemies/Gull.ts` too.
- `tall-clock` (`tools/clock-shapes.mjs`) needs `body`, and in it `door` with `dial`, `eyes`, `hour_hand` and
  `minute_hand`, `heart` behind the door, and `pendulum` with `bob`. It also needs `left_leg` and `right_leg`, and stands on
  the grid with its legs out. If you change `LIFT`, the height of its legs, change it in `src/enemies/TallClockView.ts` too.
- `windup-mouse` (`tools/mouse-shapes.mjs`) needs `body`, and in it `head` with `eyes`, `rotor_key`, and `tail` with
  `tail_tip`. It also needs `front_left_leg`, `front_right_leg`, `back_left_leg` and `back_right_leg`, and stands on the grid.
- `ticket-inspector` (`tools/inspector-shapes.mjs`), `snapping-suitcase` (`tools/suitcase-shapes.mjs`) and `brake-lever` (`tools/train-shapes.mjs`):
  the parts that move are the ones that `InspectorView.ts`, `SuitcaseView.ts` and `SwitchView.ts` ask for by name.
- `eva-unit-zx` (`tools/eva-shapes.mjs`) needs `hips`, `torso`, `head`, `hatch_left` and `hatch_right`, and for both
  sides an arm like `left_arm` with `left_forearm` and its flaps. The weapons are `left_missiles`, `left_laser`,
  `right_sword`, `right_dagger` (with `dagger_shards`) and `right_rail` (`tools/eva-weapon-shapes.mjs`), with `missile_1` to `missile_8` and `coil_1` to `coil_5`. If you change its legs, change
  `HIP_HEIGHT` and `ANKLE` in `src/mech/MechView.ts` too, and `TIPS` for the ends of its weapons. Its armor is made of
  `slab` and `panel` (`tools/round-shapes.mjs`) with hard edges, and shines less than other metal (`DULL`). It has no mouth
  and no cloth. The pivot of both blades is the middle of the right hand, and they hang down with the edge ahead. The left hand
  has two shapes: `left_open`, and `left_fist` on a handle. `LASER_SIZE` and `RAIL_SIZE` make its guns larger or smaller. `TIPS` has to change with them. `eva-missile` is what it fires.

- `person` (`tools/person-shapes.mjs`) has the same moving parts as the player, and all clothes at once. `wear_…`, `hold_…`,
  hats and hair are shown or hidden by what `look` in `people.json` says. The colours come from there too: `top_…`, `legs_…`,
  `boots_…`, `cloth_…`, `skin_…`. Clothes over the legs need room in front, because one leg stands ahead of the other.
  `quest-cog` floats above whoever has a quest.

### Steampunk border and enemy stats

- **The border is drawn with CSS and small SVG cogs** (`src/ui/steampunkFrame.ts`, `src/ui/frame.css`), so it is sharp at
  any resolution of the 3D picture. Its size follows the window. The cogs stand still for people who turned off
  animations in their system.
- **Both gauges show your speed**, the same as the number in m/s. They are full at 30 m/s, the speed of a dash. When you
  sprint the needles point straight up, and the red zone starts at 22.5 m/s, faster than a slide.
- **Everything else on the screen makes room for it** through `--side`, `--rise` and `--inset` on `.hud`. In shops and
  while you choose an upgrade the border is hidden but keeps its space, so nothing jumps.
- **The stats are of whoever is under the crosshair** within 45 m and not behind a wall (`src/combat/Spotter.ts`), or
  of the one you are locked on to. They stay for 1 second after you look away, also to show the empty bar of someone
  you destroyed.
- **"Attack" is the damage of the strongest attack.** For the ninja it is one blade, because rarely more than one hits.
  Your chest plate is not counted. Each enemy says it in `attack`, so it follows `enemies.json`.
- **Names are in `enemies.json` and `targets.json`.** Practice targets have no attack.
