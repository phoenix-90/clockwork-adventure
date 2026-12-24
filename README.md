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
| `assets/data/player.json` | Walking, sprinting, jumping, wall jumps, gravity |
| `assets/data/grapple.json` | Range, flight, cooldown, reeling and swinging of the grappling hook |
| `assets/data/controls.json` | Keys and mouse buttons |
| `assets/data/materials.json` | Which texture belongs to which material |
| `assets/textures/*.png` | The textures themselves (any paint program works) |
| `assets/rooms/playground.json` | Blocks, pipes, cogs, lamps and signs in the room |

Sizes are in metres, speeds in metres per second, angles in degrees. In a room,
`at` is the middle of an object's underside, as `[right, up, back]`.

## Commands for developers

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game with automatic reloading |
| `npm test` | Tests movement by playing the real room without a screen |
| `npm run build` | Checks the code and makes the browser version in `dist/` |
