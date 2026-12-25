# Steampunk roguelite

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
| `assets/data/player.json` | Walking, sprinting, crouching, sliding, jumping, wall jumps, gravity |
| `assets/data/grapple.json` | Range, flight, cooldown, reeling and swinging of the grappling hook |
| `assets/data/weapons.json` | Damage, speed, reload time and range of the weapons |
| `assets/data/enemies.json` | Health, speed, damage and distances of the spider and the drone. Size, jumps, damage and colours of the fire blobs |
| `assets/data/sounds.json` | Which sound file is used for what, and how loud |
| `assets/data/targets.json` | Health and size of the practice targets |
| `assets/data/controls.json` | Keys and mouse buttons |
| `assets/data/secret-code.json` | The secret code, and the health and damage it gives |
| `assets/data/materials.json` | Which texture belongs to which material |
| `assets/textures/*.png` | The textures themselves (any paint program works) |
| `assets/models/*.bbmodel` | The models, see below |
| `assets/sounds/*.wav` | The sounds. Replace a file with your own, keeping the name |
| `assets/rooms/title.json` | The room behind the title screen |
| `assets/rooms/playground.json` | Blocks, pipes, cogs, lamps, signs, targets, enemies, lava, switches, keys and doors in the room |

Sizes are in metres, speeds in metres per second, angles in degrees. In a room,
`at` is the middle of an object's underside, as `[right, up, back]`.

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
