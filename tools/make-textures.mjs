// Creates the placeholder textures in assets/textures.
// Existing files are kept, so hand-painted textures are never overwritten.
// Run with: node tools/make-textures.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng, noise, shade } from './png.mjs';

const SIZE = 32;
const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'textures');

/** Metal plates with a dark seam, a light top edge and rivets in the corners. */
function plates(color, plateSize, seed) {
  return (x, y) => {
    const px = x % plateSize;
    const py = y % plateSize;
    let light = 0.88 + noise(x, y, seed) * 0.16;
    light *= 0.93 + noise(Math.floor(x / plateSize), Math.floor(y / plateSize), seed + 1) * 0.14;
    if (px === 0 || py === 0) light *= 0.5;
    else if (px === 1 || py === 1) light *= 1.2;
    const nearEdge = (p) => p === 3 || p === plateSize - 3;
    if (nearEdge(px) && nearEdge(py)) light *= 1.45;
    return shade(color, light);
  };
}

function bricks(color, seed) {
  return (x, y) => {
    const row = Math.floor(y / 8);
    const shifted = (x + (row % 2) * 8) % SIZE;
    if (y % 8 === 0 || shifted % 16 === 0) return shade([62, 52, 48], 0.9 + noise(x, y, seed) * 0.2);
    const brick = noise(Math.floor(shifted / 16), row, seed);
    return shade(color, 0.72 + brick * 0.35 + noise(x, y, seed) * 0.14);
  };
}

function planks(color, seed) {
  return (x, y) => {
    const board = Math.floor(y / 8);
    if (y % 8 === 0) return shade(color, 0.4);
    const grain = noise(Math.floor(x / 5), y, seed) * 0.2;
    return shade(color, 0.72 + noise(board, 0, seed) * 0.25 + grain);
  };
}

function molten(seed) {
  return (x, y) => {
    const wave = Math.sin((x * Math.PI * 4) / SIZE) + Math.sin((y * Math.PI * 4) / SIZE);
    const heat = 0.55 + wave * 0.15 + noise(Math.floor(x / 2), Math.floor(y / 2), seed) * 0.3;
    return [255 * Math.min(1, heat + 0.35), 150 * heat, 30 * heat];
  };
}

/** Dusty glass with daylight behind it, in dark bars. The dirt gathers along the bars. */
function skylight(glass, bars, paneSize, seed) {
  const toBar = (p) => Math.min(p, paneSize - 1 - p);
  return (x, y) => {
    const distance = Math.min(toBar(x % paneSize), toBar(y % paneSize));
    if (distance === 0) return shade(bars, 0.85 + noise(x, y, seed) * 0.3);
    const pane = noise(Math.floor(x / paneSize), Math.floor(y / paneSize), seed);
    const dirt = noise(x, y, seed + 1) * (distance < 3 ? 0.28 : 0.1);
    return shade(glass, 0.86 + pane * 0.14 - dirt);
  };
}

/** Silver glass with slanted streaks of light, as mirrors are drawn. */
function mirror(color, seed) {
  const streaks = [[4, 5], [11, 2], [22, 3]];
  return (x, y) => {
    const across = (x + y) % SIZE;
    const streak = streaks.some(([from, wide]) => across >= from && across < from + wide);
    return shade(color, (streak ? 1.5 : 0.92) + noise(x, y, seed) * 0.08);
  };
}

/** A steel floor with a pattern of raised bars, against slipping. */
function grate(color, seed) {
  return (x, y) => {
    const tilted = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0;
    const across = tilted ? (x + y) % 8 : (x - y + SIZE) % 8;
    const raised = across === 3 || across === 4;
    return shade(color, (raised ? 1.25 : 0.82) + noise(x, y, seed) * 0.14);
  };
}

/** Slanted stripes in two colours, a bit worn. */
function stripes(first, second, width, seed) {
  return (x, y) => {
    const color = Math.floor((x + y) / width) % 2 === 0 ? first : second;
    return shade(color, 0.82 + noise(x, y, seed) * 0.22);
  };
}

/** Cloth panels that run upwards, with seams between them. */
function canvas(first, second, seed) {
  return (x, y) => {
    const panel = Math.floor(x / 8);
    const color = panel % 2 === 0 ? first : second;
    const seam = x % 8 === 0 || y === 0;
    const rounded = 0.86 + 0.14 * Math.sin(((x % 8) / 8) * Math.PI);
    return shade(color, (seam ? 0.72 : rounded) + noise(x, y, seed) * 0.07);
  };
}

/** Old metal with a few dull spots. */
function weathered(pixelAt, seed) {
  return (x, y) => {
    const spot = noise(Math.floor(x / 4), Math.floor(y / 4), seed);
    return shade(pixelAt(x, y), spot > 0.75 ? 0.88 : 1);
  };
}

/** Rows of round roof tiles, that run down the slope. */
function roofTiles(color, seed) {
  return (x, y) => {
    const round = Math.sin((((x % 8) + 0.5) / 8) * Math.PI);
    const edge = y % 8 === 0 ? 0.55 : y % 8 === 1 ? 1.2 : 1;
    return shade(color, (0.5 + round * 0.55) * edge * (0.9 + noise(Math.floor(x / 8), Math.floor(y / 8), seed) * 0.2));
  };
}

/** Paper windows with light behind them, in a wooden grid. */
function paperWindow(paper, wood, seed) {
  return (x, y) => {
    if (x % 16 < 2 || y % 11 === 0) return shade(wood, 0.85 + noise(x, y, seed) * 0.3);
    return shade(paper, 0.9 + noise(x, y, seed) * 0.1);
  };
}

/** Upright boards with old paint, which has come off in a few places. */
function paintedBoards(color, seed) {
  const wood = [92, 64, 46];
  return (x, y) => {
    if (x % 8 === 0) return shade(color, 0.6);
    const worn = noise(x, Math.floor(y / 3), seed) > 0.95;
    const board = noise(Math.floor(x / 8), 0, seed) * 0.16;
    return shade(worn ? wood : color, 0.84 + board + noise(x, Math.floor(y / 4), seed + 1) * 0.1);
  };
}

/** The paper of a lantern, with a thin rib every few pixels. */
function lanternPaper(color, seed) {
  return (x, y) => shade(color, (y % 8 === 0 ? 0.62 : 0.94) + noise(x, y, seed) * 0.06);
}

/** Something without a pattern: plaster, paint, clouds or grass. More `roughness` makes more spots. */
function plain(color, roughness, seed) {
  return (x, y) => {
    const patch = noise(Math.floor(x / 4), Math.floor(y / 4), seed) * 0.5 + noise(x, y, seed + 1) * 0.5;
    return shade(color, 1 + (patch - 0.5) * roughness);
  };
}

/** Flat stones that do not line up. */
function cobbles(color, seed) {
  return (x, y) => {
    const row = Math.floor(y / 8);
    const shifted = (x + row * 5) % SIZE;
    const stone = Math.floor(shifted / 11);
    if (y % 8 === 0 || shifted % 11 === 0) return shade(color, 0.55 + noise(x, y, seed) * 0.15);
    return shade(color, 0.78 + noise(stone, row, seed) * 0.28 + noise(x, y, seed + 1) * 0.12);
  };
}

/** Green poles next to each other, with a dark ring at every joint. */
function bamboo(color, seed) {
  return (x, y) => {
    const pole = Math.floor(x / 8);
    const joint = (y + pole * 7) % 16;
    const round = Math.sin((((x % 8) + 0.5) / 8) * Math.PI);
    return shade(color, (0.5 + round * 0.55) * (joint === 0 ? 0.6 : joint === 1 ? 1.2 : 1) + noise(x, y, seed) * 0.06);
  };
}

/** Woven straw, with a thread that runs through it every few pixels. */
function straw(color, seed) {
  return (x, y) => {
    const woven = (x + (y % 2) * 2) % 4 === 0 ? 0.86 : 1;
    const thread = x % 16 === 0 ? 0.8 : 1;
    return shade(color, woven * thread * (0.88 + noise(Math.floor(x / 6), y, seed) * 0.2));
  };
}

/** Gold leaf in squares, with dark mountains and a red sun painted on it. */
function goldLeaf(gold, ink, sun, seed) {
  return (x, y) => {
    const mountain = 7 + 4 * Math.sin((x * Math.PI * 2) / SIZE) + 2.5 * Math.sin((x * Math.PI * 6) / SIZE);
    const height = SIZE - 1 - y;
    if (height < mountain) return shade(ink, 0.8 + noise(x, y, seed) * 0.3 + (height > mountain - 1.5 ? 0.5 : 0));
    if (Math.hypot(x - 22, y - 9) < 4.5) return shade(sun, 0.92 + noise(x, y, seed) * 0.12);
    const seam = x % 8 === 0 || y % 8 === 0 ? 0.86 : 1;
    return shade(gold, seam * (0.88 + noise(Math.floor(x / 8), Math.floor(y / 8), seed) * 0.16 + noise(x, y, seed + 1) * 0.06));
  };
}

/** Shelves full of books, each with its own colour, width and height. */
function books(covers, wood, seed) {
  return (x, y) => {
    const [row, down] = [Math.floor(y / 8), y % 8];
    if (down === 7) return shade(wood, 0.8 + noise(x, y, seed) * 0.2);
    const book = Math.floor((x + row * 5) / 2);
    const short = noise(book, row, seed) > 0.6 ? 2 : 1;
    if (down < short) return shade(wood, 0.3);
    const color = covers[Math.floor(noise(book, row, seed + 1) * covers.length) % covers.length];
    const band = down === 3 && noise(book, row, seed + 2) > 0.5 ? 1.5 : 1;
    return shade(color, band * ((x + row * 5) % 2 === 0 ? 0.72 : 0.95));
  };
}

/** Wallpaper with wide stripes and small golden diamonds. */
function wallpaper(color, gold, seed) {
  return (x, y) => {
    const [px, py] = [(x % 16) - 8, ((y + (x < 16 ? 0 : 8)) % 16) - 8];
    const diamond = Math.abs(px) + Math.abs(py);
    if (diamond === 3 || diamond === 0) return shade(gold, 0.85 + noise(x, y, seed) * 0.15);
    return shade(color, (Math.floor(x / 8) % 2 === 0 ? 0.9 : 1) * (0.94 + noise(x, y, seed) * 0.1));
  };
}

/** Layers of rock on top of each other, each with its own shade. */
function strata(color, seed) {
  return (x, y) => {
    const bent = (y + Math.round(1.6 * Math.sin((x / SIZE) * Math.PI * 2)) + SIZE) % SIZE;
    const layer = noise(Math.floor(bent / 5), 0, seed);
    const edge = bent % 5 === 0 ? 0.84 : 1;
    return shade(color, (0.76 + layer * 0.42) * edge + (noise(x, y, seed + 1) - 0.5) * 0.12);
  };
}

const textures = {
  'brass.png': plates([190, 142, 62], 16, 1),
  'iron.png': plates([92, 94, 102], 32, 2),
  'copper.png': plates([176, 96, 62], 16, 3),
  'brick.png': bricks([134, 74, 56], 4),
  'planks.png': planks([128, 88, 54], 5),
  'molten.png': molten(6),
  'skylight.png': skylight([240, 196, 128], [70, 52, 42], 16, 7),
  // Factory
  'grate.png': grate([112, 108, 104], 8),
  'hazard.png': stripes([222, 164, 36], [38, 34, 32], 8, 9),
  'rubber.png': plain([48, 44, 44], 0.3, 10),
  // Airships
  'canvas.png': canvas([226, 206, 164], [208, 184, 138], 11),
  'canvas-red.png': canvas([172, 58, 44], [214, 190, 148], 12),
  'canvas-blue.png': canvas([52, 92, 112], [208, 184, 138], 13),
  'dark-wood.png': planks([84, 54, 38], 14),
  'bronze-plates.png': weathered(plates([184, 134, 80], 16, 25), 26),
  'dark-bronze.png': weathered(plates([104, 74, 50], 32, 27), 28),
  'rose-copper.png': weathered(plates([206, 138, 116], 16, 29), 30),
  'canvas-amber.png': canvas([240, 164, 82], [228, 142, 62], 31),
  'turbine-light.png': plain([64, 214, 230], 0.12, 32),
  'porthole-light.png': plain([255, 190, 96], 0.1, 33),
  'cloud.png': plain([246, 236, 228], 0.06, 15),
  // Temple
  'lacquer.png': plain([188, 44, 32], 0.16, 16),
  'roof-tiles.png': roofTiles([74, 92, 106], 17),
  'paper-window.png': paperWindow([255, 224, 164], [70, 44, 32], 18),
  'plaster.png': plain([224, 210, 184], 0.14, 19),
  'stone.png': cobbles([138, 134, 128], 20),
  'moss.png': plain([92, 116, 62], 0.4, 21),
  'bamboo.png': bamboo([134, 160, 74], 22),
  'blossom.png': plain([240, 160, 184], 0.34, 23),
  'hot-water.png': plain([88, 178, 172], 0.3, 24),
  'tatami.png': straw([186, 182, 112], 34),
  'gold-screen.png': goldLeaf([226, 176, 74], [52, 66, 62], [196, 58, 40], 35),
  // The town around the temple
  'paint-yellow.png': paintedBoards([240, 180, 40], 36),
  'paint-green.png': paintedBoards([92, 140, 58], 37),
  'paint-red.png': paintedBoards([184, 44, 38], 38),
  'paint-teal.png': paintedBoards([38, 136, 130], 39),
  'paint-orange.png': paintedBoards([220, 110, 44], 40),
  'paint-violet.png': paintedBoards([122, 86, 156], 41),
  'jade-tiles.png': roofTiles([48, 122, 92], 42),
  'amber-window.png': paperWindow([255, 184, 84], [58, 36, 28], 43),
  'lantern.png': lanternPaper([240, 98, 22], 44),
  // The village on stilts and the clocktower
  'drift-wood.png': planks([158, 134, 108], 54),
  'midnight-plates.png': weathered(plates([58, 72, 112], 16, 55), 56),
  'gold.png': weathered(plates([232, 184, 88], 32, 57), 58),
  'clock-glass.png': plain([255, 234, 188], 0.08, 59),
  'tower-bronze.png': weathered(plates([128, 88, 50], 16, 60), 61),
  'clock-cream.png': plain([246, 216, 150], 0.1, 62),
  'dome-glass.png': plain([255, 226, 170], 0.06, 63),
  'mirror.png': mirror([104, 132, 150], 87),
  'cobbles.png': bricks([112, 100, 90], 64),
  'books.png': books([[128, 44, 36], [46, 84, 70], [58, 66, 104], [150, 104, 48], [96, 58, 40]], [84, 54, 38], 65),
  'wallpaper-wine.png': wallpaper([112, 40, 42], [204, 156, 84], 66),
  'wallpaper-teal.png': wallpaper([44, 86, 84], [204, 156, 84], 67),
  // The night train
  'leather.png': plain([134, 82, 46], 0.16, 74),
  'leather-red.png': plain([126, 48, 42], 0.16, 75),
  'carpet.png': plain([128, 32, 40], 0.18, 76),
  // The open field
  'field-grass.png': plain([112, 113, 84], 0.42, 45),
  'field-rock.png': plain([112, 104, 98], 0.4, 48),
  'field-earth.png': plain([112, 86, 64], 0.34, 46),
  'dead-wood.png': planks([92, 80, 76], 47),
  'mountain-rock.png': plain([84, 92, 106], 0.36, 53),
  'snow.png': plain([158, 178, 212], 0.1, 49),
  'ice.png': plain([142, 188, 212], 0.14, 50),
  'fir-needles.png': plain([52, 78, 60], 0.42, 51),
  'ash-rock.png': plain([62, 54, 56], 0.42, 52),
  // The giants' graveyard, the storm harbor, the glowing forest and the colosseum
  'desert-sand.png': plain([172, 122, 76], 0.2, 70),
  'red-rock.png': strata([152, 76, 50], 71),
  'rust-plates.png': weathered(plates([142, 84, 56], 16, 72), 73),
  'beach-sand.png': plain([140, 130, 112], 0.26, 74),
  'wet-stone.png': bricks([98, 106, 114], 75),
  'night-moss.png': plain([44, 84, 82], 0.5, 76),
  'mushroom-stem.png': plain([176, 196, 200], 0.2, 77),
  'cap-teal.png': plain([32, 150, 158], 0.3, 78),
  'cap-violet.png': plain([132, 74, 188], 0.3, 79),
  'cap-rose.png': plain([206, 74, 128], 0.3, 80),
  'crystal-cyan.png': plain([112, 236, 255], 0.24, 81),
  'crystal-violet.png': plain([196, 132, 255], 0.24, 82),
  'glow-water.png': plain([48, 178, 196], 0.3, 83),
  'arena-sand.png': plain([164, 130, 88], 0.22, 84),
  'sandstone.png': bricks([170, 134, 94], 85),
  'light-beam.png': plain([255, 240, 200], 0.02, 86),
};

mkdirSync(outputDir, { recursive: true });
for (const [name, pixelAt] of Object.entries(textures)) {
  const file = join(outputDir, name);
  if (existsSync(file)) {
    console.log(`kept    ${name}`);
  } else {
    writeFileSync(file, encodePng(SIZE, pixelAt));
    console.log(`created ${name}`);
  }
}
