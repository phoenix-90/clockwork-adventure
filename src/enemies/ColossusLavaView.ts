import { CircleGeometry, CylinderGeometry, Group, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { STEP_SECONDS } from '../core/GameLoop';
import { makeGlow } from '../render/glow';
import type { Sparks } from '../render/Sparks';
import type { Colossus } from './Colossus';
import { FLAT_LIGHT, FloorMark } from './FloorMark';
import { coalAt, type Geyser } from './LavaField';

const MARK_COLOR = '#ff5a1e';
/** The leap has a mark of another color, because it is the most dangerous one. */
const LEAP_COLOR = '#ff2a1a';
const HOT = '#ff8a1e';
const MOLTEN = '#f2400a';
const LAVA_COLORS = ['#ffa02e', '#ff5a12', '#ff3208'];
/** Puddles of an eruption can still burn when the next gobs land. */
const MOST_PUDDLES = 24;
const PUDDLE_SIDES = 18;
const PUDDLE_GROWS = 0.15;
const PUDDLE_COOLS = 0.7;

/** A puddle with an uneven edge: a hot middle on darker lava. */
function createPuddle(radius: number, seed: number): Group {
  const disc = (size: number, color: string, height: number) => {
    const shape = new CircleGeometry(size, PUDDLE_SIDES).rotateX(-Math.PI / 2);
    const { position } = shape.attributes;
    for (let i = 1; i < position.count; i++) {
      // The last corner is the same as the first one.
      const angle = (((i - 1) % PUDDLE_SIDES) / PUDDLE_SIDES) * 2 * Math.PI;
      const wide = 0.9 + 0.07 * Math.sin(angle * 3 + seed) + 0.06 * Math.sin(angle * 5 + seed * 2.3);
      position.setXYZ(i, position.getX(i) * wide, height, position.getZ(i) * wide);
    }
    return new Mesh(shape, new MeshBasicMaterial({ color, transparent: true, fog: false, depthWrite: false }));
  };
  return makeGlow(new Group().add(disc(radius, MOLTEN, 0), disc(radius * 0.62, HOT, 0.006)));
}

/** A jet: a bright inside in a wider cloud of light. It stands on its foot. */
function createJet(radius: number, height: number): Group {
  const column = (size: number, color: string, opacity: number) =>
    new Mesh(new CylinderGeometry(size * 0.55, size, height, 14, 1, true).translate(0, height / 2, 0), new MeshBasicMaterial({ ...FLAT_LIGHT, color, opacity }));
  return makeGlow(new Group().add(column(radius * 0.8, MOLTEN, 0.5), column(radius * 0.42, HOT, 0.6)));
}

/** Draws the lava of the second stage outside of the boss, and where its leap will end. */
export class ColossusLavaView {
  readonly parts: Object3D[];
  private readonly gobs: { model: Mesh; mark: FloorMark }[];
  private readonly puddles: Group[];
  private readonly geysers: { jet: Group; mark: FloorMark }[];
  private readonly landing: FloorMark;
  private readonly blown = new WeakSet<Geyser>();
  private landed = 0;

  constructor(
    private readonly boss: Colossus,
    private readonly drops: Sparks,
  ) {
    const { eruption, geysers, leap } = boss.tuning;
    const gob = new IcosahedronGeometry(0.42, 1);
    this.gobs = Array.from({ length: eruption.count }, (_, i) => ({
      model: makeGlow(new Mesh(gob, new MeshBasicMaterial({ color: i % 2 ? HOT : MOLTEN, fog: false }))),
      mark: new FloorMark(eruption.radius, MARK_COLOR, i),
    }));
    this.puddles = Array.from({ length: MOST_PUDDLES }, (_, i) => createPuddle(eruption.radius, i * 1.7));
    this.geysers = Array.from({ length: geysers.count }, (_, i) => ({ jet: createJet(geysers.radius, geysers.height), mark: new FloorMark(geysers.radius, MARK_COLOR, i) }));
    this.landing = new FloorMark(leap.radius, LEAP_COLOR, 12);
    this.parts = [
      ...this.puddles,
      ...this.gobs.flatMap(({ model, mark }) => [model, mark.group]),
      ...this.geysers.flatMap(({ jet, mark }) => [jet, mark.group]),
      this.landing.group,
    ];
  }

  update(blend: number, seconds: number, time: number): void {
    this.drawGobs(blend, time);
    this.drawPuddles(seconds, time);
    this.drawGeysers(seconds, time);
    const { tuning, mood } = this.boss;
    // Destroyed in the air, it only falls down.
    const leap = mood === 'leaping' ? this.boss.leap : null;
    this.landing.show(leap && leap.to, leap ? leap.age / tuning.leap.flightTime : 0);
  }

  private drawGobs(blend: number, time: number): void {
    const { gobs } = this.boss.lava;
    this.gobs.forEach(({ model, mark }, i) => {
      const gob = gobs[i];
      model.visible = gob !== undefined;
      mark.show(gob?.to ?? null, gob && gob.age / gob.flightTime);
      if (!gob) return;
      model.position.copy(coalAt(gob, (blend - 1) * STEP_SECONDS));
      // It wobbles like something liquid.
      const wobble = 0.16 * Math.sin(time * 17 + i);
      model.scale.set(1 + wobble, 1 - wobble, 1 + wobble);
    });
  }

  private drawPuddles(seconds: number, time: number): void {
    const { puddles } = this.boss.lava;
    const { puddle, radius } = this.boss.tuning.eruption;
    // Drops fly where a gob just landed.
    for (const { at, age } of puddles) if (age <= seconds + STEP_SECONDS && seconds > 0) this.splash(at.clone(), 6);
    this.puddles.forEach((group, i) => {
      const each = puddles[i];
      group.visible = each !== undefined;
      if (!each) return;
      const { at, age } = each;
      group.position.copy(at).y += 0.03 + i * 0.002;
      group.scale.setScalar(Math.min(1, 0.4 + age / PUDDLE_GROWS));
      const heat = MathUtils.clamp((puddle.time - age) / PUDDLE_COOLS, 0, 1);
      group.children.forEach((disc, inner) => {
        const { material } = disc as Mesh<CircleGeometry, MeshBasicMaterial>;
        material.opacity = heat * (inner ? 0.75 + 0.25 * Math.sin(time * 6 + i * 2) : 0.92);
      });
      if (Math.random() > 3 * seconds * heat) return;
      const [angle, reach] = [Math.random() * 2 * Math.PI, Math.random() * radius * 0.8];
      const bubble = at.clone();
      bubble.x += Math.cos(angle) * reach;
      bubble.z += Math.sin(angle) * reach;
      this.splash(bubble, 2, 0.5);
    });
  }

  private drawGeysers(seconds: number, time: number): void {
    const { lava, tuning } = this.boss;
    const { delay, time: lasts, radius } = tuning.geysers;
    this.geysers.forEach(({ jet, mark }, i) => {
      const geyser = lava.geysers[i];
      const blows = geyser !== undefined && lava.blows(geyser);
      jet.visible = blows;
      mark.show(geyser && !blows ? geyser.at : null, geyser && geyser.age / delay);
      if (!blows) return;
      const share = (geyser.age - delay) / lasts;
      jet.position.copy(geyser.at);
      const wide = 1 + 0.1 * Math.sin(time * 40 + i);
      jet.scale.set(wide, Math.max(0.02, Math.min(1, share / 0.18) * Math.min(1, (1 - share) / 0.3)), wide);
      if (!this.blown.has(geyser)) {
        this.blown.add(geyser);
        this.splash(geyser.at.clone(), 16, 1.6);
      } else if (seconds > 0) {
        const place = geyser.at.clone();
        place.x += (Math.random() - 0.5) * radius;
        place.z += (Math.random() - 0.5) * radius;
        this.splash(place, 1, 1.6);
      }
    });
  }

  private splash(at: Parameters<Sparks['burst']>[0], count: number, strength = 1): void {
    at.y += 0.15;
    const up = at.clone().set(0, 6 * strength, 0);
    this.drops.burst(at, LAVA_COLORS[this.landed++ % LAVA_COLORS.length], count, 3 * strength, up);
  }
}
