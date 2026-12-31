/** What the night train goes past: its viaduct, clouds, and the tops of a city. Each part comes again after `every` metres. */
import { RoomBuilder } from './RoomBuilder.mjs';
import { scatter } from './scenery.mjs';
import { distantSpire } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
const RAILS = -2.55;
const CLOUD_TOPS = -17;

function stretch(note, every, build, more = {}) {
  const parts = new RoomBuilder({});
  build(parts);
  return { note, every, ...more, ...parts.lists };
}

export function trainScenery() {
  return [
    stretch('rails and sleepers', 24, (room) => {
      for (const side of BOTH_SIDES) {
        room.box([side * 1.95, RAILS, -12], [0.18, 0.16, 24], 'gold', SHOW_ONLY);
        room.box([side * 3.2, RAILS - 1.3, -12], [0.8, 1.2, 24], 'dark bronze', SHOW_ONLY);
        room.box([side * 6.6, RAILS - 0.7, -12], [0.5, 0.4, 24], 'dark bronze', SHOW_ONLY);
      }
      for (let i = 0; i < 16; i++) room.box([0, RAILS - 0.18, -0.75 - i * 1.5], [5.6, 0.18, 0.5], 'dark wood', SHOW_ONLY);
      for (let i = 0; i < 4; i++) room.box([0, RAILS - 0.62, -3 - i * 6], [13.6, 0.4, 0.5], 'dark bronze', SHOW_ONLY);
    }, { track: true }),
    stretch('pillars of the viaduct, and lamps beside the rails', 36, (room) => {
      room.box([0, -46, -18], [5.4, 42.2, 2.6], 'tower bronze', SHOW_ONLY);
      room.taper([0, -7.6, -18], [5.4, 3.6, 2.6], [12, 3], 'tower bronze', SHOW_ONLY);
      for (const y of [-9, -15]) room.box([0, y, -18], [6.2, 0.6, 3.4], 'gold', SHOW_ONLY);
      BOTH_SIDES.forEach((side, i) => {
        const z = -8 - i * 18;
        room.post([side * 9.4, -6, z], 0.13, 11.6, 'dark bronze', SHOW_ONLY);
        room.box([side * 8, -3.4, z], [3, 0.2, 0.2], 'dark bronze', SHOW_ONLY);
        room.ball([side * 9.4, 6, z], [0.6, 0.75, 0.6], 'lantern', SHOW_ONLY);
        room.taper([side * 9.4, 6.3, z], [0.9, 0.4, 0.9], [0.15, 0.15], 'gold', SHOW_ONLY);
      });
    }, { track: true }),
    stretch('a gate of iron over the rails', 156, (room) => {
      const z = -30;
      for (const side of BOTH_SIDES) {
        room.box([side * 13, -40, z], [3, 56, 4], 'tower bronze', SHOW_ONLY);
        room.box([side * 13, 6, z], [3.8, 0.7, 4.8], 'gold', SHOW_ONLY);
        room.taper([side * 13, 16, z], [4, 5, 5], [0.2, 0.2], 'copper', SHOW_ONLY);
        for (const y of [2, 9]) for (const face of BOTH_SIDES) room.box([side * 13, y, z + face * 2.03], [1.1, 2.4, 0.1], 'amber window', SHOW_ONLY);
      }
      room.box([0, 12.4, z], [23, 2, 2.6], 'dark bronze', SHOW_ONLY);
      room.box([0, 14.4, z], [23, 0.4, 3.4], 'gold', SHOW_ONLY);
      room.box([0, 12, z], [23, 0.4, 3.2], 'gold', SHOW_ONLY);
      room.add('rings', { at: [0, 13.4, z], radius: 2.6, thickness: 0.3, material: 'gold' });
      room.pipe([0, 13.4, z], 3, 'z', 2.5, 'clock cream', SHOW_ONLY);
    }, { track: true }),
    stretch('roofs of the city beside the viaduct', 132, (room) => {
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1;
        const [wide, deep, top] = [7 + scatter(i, 21) * 6, 7 + scatter(i, 22) * 5, -7 + scatter(i, 23) * 12];
        const [x, z] = [side * (22 + scatter(i, 24) * 15), -6 - i * 10.4];
        const body = ['midnight plates', 'tower bronze', 'brick'][i % 3];
        room.box([x, -40, z], [wide, 40 + top, deep], body, SHOW_ONLY);
        room.box([x, top, z], [wide + 0.7, 0.5, deep + 0.7], 'gold', SHOW_ONLY);
        room.taper([x, top + 0.5, z], [wide, 3 + scatter(i, 25) * 4, deep], [i % 3 ? 0.2 : wide * 0.7, 0.2], i % 2 ? 'copper' : 'roof tiles', SHOW_ONLY);
        const face = x - side * (wide / 2 + 0.03);
        for (let row = 0; row < 3; row++) for (let column = -1; column <= 1; column++) {
          if (scatter(i * 9 + row * 3 + column, 26) < 0.35) continue;
          room.box([face, top - 3 - row * 3.4, z + column * deep * 0.3], [0.1, 1.7, 1.1], 'amber window', SHOW_ONLY);
        }
        if (i % 4 === 0) room.post([x + wide * 0.3, top, z + deep * 0.3], 0.6, 7, 'dark bronze', SHOW_ONLY);
      }
    }),
    stretch('sea of clouds, and spires far away', 420, (room) => {
      for (let i = 0; i < 60; i++) {
        const wide = 36 + scatter(i, 1) * 30;
        const high = 8 + scatter(i, 2) * 6;
        room.ball([(i % 5) * 46 - 92 + scatter(i, 3) * 26, CLOUD_TOPS - high / 2 - scatter(i, 4) * 3, -Math.floor(i / 5) * 35 - scatter(i, 5) * 20], [wide, high, wide * (0.7 + scatter(i, 6) * 0.4)], 'cloud', SHOW_ONLY);
      }
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1;
        distantSpire(room, [side * (50 + scatter(i, 11) * 38), -28, -16 - i * 34 - scatter(i, 12) * 12], [7 + scatter(i, 13) * 5, 40 + scatter(i, 14) * 26], i);
      }
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1;
        const [x, y, z] = [side * (34 + scatter(i, 31) * 20), 12 + scatter(i, 32) * 14, -40 - i * 82];
        room.ball([x, y, z], [17, 5, 12], 'cloud', SHOW_ONLY);
        room.ball([x + 6, y - 1, z + 5], [12, 4, 9], 'cloud', SHOW_ONLY);
      }
    }),
  ];
}
