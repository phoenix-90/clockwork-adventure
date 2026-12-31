import { BoxGeometry, BufferGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, Shape, ShapeGeometry, Vector3, type Object3D } from 'three';
import { dialWay, WEDGE_ANGLE, WEDGES, wedgeOutline } from '../obstacles/dialShape';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { Sparks } from '../render/Sparks';
import { FLAT_LIGHT } from './FloorMark';
import type { Hourkeeper } from './Hourkeeper';
import { ShockWavesView } from './ShockWavesView';

const EMBER = '#ff8a3a';
const WAVE_COLOR = '#ffc060';
const BOLT_COLOR = '#ffb45a';
const ABOVE_FLOOR = 0.09;
/** Lightning comes from this high, and stays for so many seconds. */
const SKY = 26;
const BOLT_SECONDS = 0.4;
const BOLTS_PER_HOUR = 3;
const BOLT = { pieces: 11, jag: 1.3, thickness: 0.16 };
/** Turns of the thrown sword in a second. */
const SPIN = 3.2;
const HAND_WIDTHS = [0.55, 0.8];

/** Draws what the Hourkeeper sends out: rings, lightning, its thrown sword and the hands of the dial. */
export class HourkeeperAttacksView {
  readonly parts: Object3D[];
  private readonly waves: ShockWavesView;
  private readonly hours: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  private readonly dial = new Group();
  private readonly hands: { group: Group; light: MeshBasicMaterial; floor: MeshBasicMaterial }[] = [];
  private readonly bolts = new Lightning(BOLT_COLOR, WEDGES * BOLTS_PER_HOUR * BOLT.pieces);
  private readonly path: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly ring: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly sword = new Group();
  private lastStrike: Hourkeeper['struck'] = null;

  constructor(
    private readonly boss: Hourkeeper,
    library: ModelLibrary,
  ) {
    const { tuning, hands } = boss;
    this.waves = new ShockWavesView(tuning.chime, WAVE_COLOR);
    if (hands) {
      const { dial } = hands;
      this.dial.position.copy(dial.center).y += ABOVE_FLOOR;
      this.dial.rotation.y = dial.turn;
      for (let i = 0; i < WEDGES; i++) {
        const shape = new Shape();
        wedgeOutline(i, dial.inner, dial.outer * 0.98).forEach(({ x, z }, at) => (at === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
        this.hours.push(makeGlow(new Mesh(new ShapeGeometry(shape).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...FLAT_LIGHT, color: EMBER, opacity: 0 }))));
      }
      hands.lengths.forEach((length, i) => {
        const wide = HAND_WIDTHS[i];
        const light = new MeshBasicMaterial({ ...FLAT_LIGHT, color: EMBER, opacity: 0.9 });
        const floor = new MeshBasicMaterial({ ...FLAT_LIGHT, color: EMBER, opacity: 0.3 });
        const blade = new Mesh(new BoxGeometry(wide, wide * 0.7, length).translate(0, 0.42, -length / 2), light);
        const tip = new Mesh(new BoxGeometry(wide * 1.5, wide * 0.7, wide * 1.5).rotateY(Math.PI / 4).translate(0, 0.42, -length + wide * 1.4), light);
        const below = new Mesh(new PlaneGeometry(wide * 3, length).rotateX(-Math.PI / 2).translate(0, 0, -length / 2), floor);
        this.hands.push({ group: makeGlow(new Group().add(blade, tip, below)), light, floor });
      });
      this.dial.add(...this.hours, ...this.hands.map(({ group }) => group));
    }
    this.path = makeGlow(new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new MeshBasicMaterial({ ...FLAT_LIGHT, color: EMBER })));
    const { reach } = tuning.sweep;
    this.ring = makeGlow(new Mesh(new RingGeometry(reach - 0.12, reach, 56, 1, -0.9, Math.PI + 1.8).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...FLAT_LIGHT, color: EMBER })));

    // A copy of its short sword that turns around its middle.
    const model = library.create(tuning.model);
    const blade = findPart(model, 'short_sword', tuning.model);
    blade.position.set(0, 0, 1.2);
    blade.rotation.set(0, 0, 0);
    // It flies flat.
    const flat = new Group().add(blade);
    flat.rotation.z = Math.PI / 2;
    this.sword.add(flat);
    this.sword.scale.setScalar(tuning.size);
    this.sword.visible = false;
    this.parts = [this.waves.mesh, this.dial, this.bolts.mesh, this.path, this.ring, this.sword];
  }

  update(blend: number, time: number, sparks: Sparks): void {
    const { boss } = this;
    this.waves.update(boss.waves, blend);
    this.showHours(time, sparks);
    this.showHands(time);

    const { mood, winding, tuning } = boss;
    const place = boss.drawPosition(blend);
    this.path.visible = mood === 'thrusting' && !boss.runs;
    if (this.path.visible) {
      this.path.position.copy(place).y += ABOVE_FLOOR;
      this.path.quaternion.copy(boss.drawRotation(blend));
      this.path.scale.set(tuning.thrust.radius * 2, 1, boss.thrustLength * (0.2 + 0.8 * winding));
      this.path.material.opacity = 0.12 + 0.3 * winding;
    }
    this.ring.visible = mood === 'sweeping';
    if (this.ring.visible) {
      this.ring.position.copy(place).y += ABOVE_FLOOR;
      this.ring.quaternion.copy(boss.drawRotation(blend));
      this.ring.material.opacity = 0.2 + 0.6 * winding;
    }

    const { thrown } = boss;
    this.sword.visible = thrown !== null;
    if (!thrown) return;
    this.sword.position.lerpVectors(thrown.previousPosition, thrown.position, blend);
    this.sword.rotation.y = time * SPIN * 2 * Math.PI;
  }

  private showHours(time: number, sparks: Sparks): void {
    const { boss, bolts } = this;
    const { struck, marks, winding, hands } = boss;
    const flash = struck && struck.age < BOLT_SECONDS ? 1 - struck.age / BOLT_SECONDS : 0;
    this.hours.forEach(({ material }, i) => {
      const warns = marks.includes(i) ? 0.12 + 0.4 * winding + 0.12 * winding * Math.sin(time * 26) : 0;
      material.opacity = Math.max(warns, struck?.wedges.includes(i) ? flash * 0.95 : 0);
    });
    this.hours.forEach((hour) => (hour.visible = hour.material.opacity > 0.001));
    bolts.begin(time);
    if (struck && hands && flash > 0) {
      const { dial } = hands;
      const random = MathUtils.seededRandom;
      random(Math.floor(time * 18) + 1);
      for (const wedge of struck.wedges) {
        for (let i = 0; i < BOLTS_PER_HOUR; i++) {
          const out = MathUtils.lerp(dial.inner + 1, dial.outer - 1, random());
          const end = dialWay(dial, (wedge + (random() - 0.5) * 0.7) * WEDGE_ANGLE).multiplyScalar(out).add(dial.center);
          bolts.add(end.clone().add(new Vector3(0, SKY, 0)), end, { ...BOLT, thickness: BOLT.thickness * (0.4 + flash) });
          if (struck !== this.lastStrike) sparks.burst(end, BOLT_COLOR, 9, 9);
        }
      }
    }
    bolts.end();
    this.lastStrike = struck;
  }

  private showHands(time: number): void {
    const { hands } = this.boss;
    const angles = hands?.age == null ? null : hands.anglesAt();
    this.hands.forEach(({ group, light, floor }, i) => {
      group.visible = angles !== null;
      if (!hands || !angles) return;
      const { winding } = hands;
      // First it only lies there and flickers.
      group.rotation.y = -angles[i];
      light.opacity = winding < 1 ? winding * (0.25 + 0.2 * Math.sin(time * 34)) : 0.95;
      floor.opacity = 0.15 + 0.2 * winding;
    });
  }
}
