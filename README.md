# Clockwork Adventure

A 3D fighting and parkour game for the browser, and later for desktop.

- What the game should be: [docs/SPECIFICATIONS.md](docs/SPECIFICATIONS.md)
- How it is built and why: [docs/DESIGN.md](docs/DESIGN.md)

## Play

Double-click `Start game.cmd`. It opens the game in your browser.

## Change things without programming

Save a file while the game is running and it reloads by itself. If a file has a
typing mistake, the game shows which file it is in.

| File | What it changes |
| --- | --- |
| `assets/data/player.json` | Walking, sprinting, crouching, sliding, the ground slam, jumping, wall jumps, gravity, the healing potions (`potions`), and the boots and dash legs (`armor`) |
| `assets/data/grapple.json` | Range, flight, cooldown, reeling, swinging, and pulling enemies with the grappling hook |
| `assets/data/weapons.json` | Damage, speed, reload time and range of the weapons |
| `assets/data/enemies.json` | Health, speed, damage and distances of the spider, the drone, the balloon mine, the harpooner, the samurai and the ninja, and the cogs and EXP they drop. Size, jumps, damage and colours of the fire blobs |
| `assets/data/rewards.json` | The cogs at the start of a round, how much EXP a level-up needs, how cogs and EXP fly to you, and the combo meter (`combo`): points for each attack, ranks and extra cogs |
| `assets/data/upgrades.json` | The upgrades you can choose at a level-up, see below |
| `assets/data/shop.json` | The weapons, potions and armor in the shops, with their prices in cogs |
| `assets/data/workbench.json` | What you can build at the workbenches and keep forever. `prices` has one price in cogs for each time you can build it. Do not change an `id`, or players lose what they built |
| `assets/data/sounds.json` | Which sound file is used for what, and how loud |
| `assets/data/targets.json` | Health and size of the practice targets |
| `assets/data/controls.json` | Keys and mouse buttons at the start. Players can choose their own in the settings |
| `assets/data/secret-code.json` | The secret code, and the health and damage it gives |
| `assets/data/materials.json` | Which texture belongs to which material |
| `assets/textures/*.png` | The textures themselves (any paint program works) |
| `assets/models/*.bbmodel` | The models, see below |
| `assets/sounds/*.wav` | The sounds. Replace a file with your own, keeping the name |
| `assets/rooms/title.json` | The room behind the title screen |
| `assets/rooms/sandbox.json` | The sandbox, with samples of all levels at the end of each list. Blocks, pipes, cogs, lamps, signs, shops, workbenches, targets, enemies, lava, switches, keys and doors in the room |

Sizes are in metres, speeds in metres per second, angles in degrees. In a room,
`at` is the middle of an object's underside, as `[right, up, back]`. On signs, write an action from
`controls.json` in curly brackets, like `{jump}`, and the player's own key appears there.

### Adding an upgrade

Copy an entry in `assets/data/upgrades.json` and change it. `for` is `Sword`, `Rifle`, `Gauntlet`, `Hammer`, `Cannon`, `Body` or
`Hook`, and `most` is how often you can take it in one round. Each line in `changes` names a number in
`player.json`, `grapple.json`, `weapons.json` or `rewards.json`, like `weapons.sword.swing.damage`, and what
happens to it: `times` multiplies it, `plus` adds to it.

### Changing a model

1. Open the `.bbmodel` file in [Blockbench](https://www.blockbench.net) (free, also
   works in the browser). To recolour, paint its texture.
2. Save it, then choose File > Export > Export as glTF. Pick the binary format (`.glb`).
3. Replace the `.glb` file with the same name in `assets/models`. The game loads that one.

Keep the names of groups and boxes. The rules are in
[docs/DESIGN.md](docs/DESIGN.md#rules-for-models).

## Commands for developers

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game with automatic reloading |
| `npm test` | Tests movement and fighting by playing without a screen |
| `npm run build` | Checks the code and makes the browser version in `dist/` |
