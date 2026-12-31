import { AdditiveBlending, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, Vector3, type Object3D, type Quaternion } from 'three';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import type { ModelLibrary } from '../render/ModelLibrary';
import { HOT_METAL, Sparks, type SparkStyle } from '../render/Sparks';
import type { CombatEvent } from './events';
import type { ImpactStars } from './ImpactStars';
import type { Coin, Revolver } from './Revolver';

interface Trace {
  points: Vector3[];
  coins: number;
  age: number;
}

/** How long you see the way of a bullet, in seconds, and how thick it is: straight, and off a coin. */
const STRAIGHT = { seconds: 0.09, thickness: 0.03 };
const BOUNCED = { seconds: 0.34, thickness: 0.06 };
/** In the air it is larger than in the hand, so that you can see it. */
const COIN_SIZE = 2.1;
/** Radians per second. */
const COIN_SPIN = 19;
/** It leaves the hand, and is on its real way, after this many seconds. */
const JOIN_SECONDS = [0.05, 0.24] as const;
/** The light on a coin. It flashes each time that a face looks at you. */
const GLINT = { size: 0.2, least: 0.25, color: '#ffe6a0' };
const FLASH_COLOR = '#ffc36a';
const SMOKE: SparkStyle = { size: 0.08, lifetime: 0.6, gravity: -0.9 };
const SMOKE_COLOR = '#d4cbbd';
const COIN_COLOR = '#ffd873';

/** Draws the bullets of the revolver, and the coins in the air. */
export class RevolverView {
  readonly group = new Group();
  private readonly lines: Lightning;
  private readonly fire = new Sparks({ ...HOT_METAL, size: 0.045, lifetime: 0.18 }, 60);
  private readonly smoke = new Sparks(SMOKE, 60);
  private readonly glitter = new Sparks({ ...HOT_METAL, size: 0.055, lifetime: 0.5 }, 160);
  private readonly model: Object3D;
  private readonly glint = new ShapeGeometry(fourPoints());
  private readonly drawn = new Map<Coin, { group: Group; disc: Object3D; glint: Mesh<ShapeGeometry, MeshBasicMaterial> }>();
  private traces: Trace[] = [];

  constructor(
    private readonly revolver: Revolver,
    library: ModelLibrary,
    private readonly stars: ImpactStars,
  ) {
    this.lines = new Lightning(revolver.tuning.color, 120);
    this.model = library.create(revolver.tuning.coin.model);
    this.group.add(this.lines.mesh, makeGlow(this.fire.mesh), this.smoke.mesh, makeGlow(this.glitter.mesh));
  }

  /** `muzzle` and `hand` tell where the end of the barrel and the hand with the coins are now. */
  update(events: readonly CombatEvent[], blend: number, seconds: number, cameraRotation: Quaternion, muzzle: () => Vector3, hand: () => Vector3): void {
    for (const event of events) this.show(event, muzzle);
    this.lines.begin(0);
    for (const { points, coins, age } of this.traces) {
      const look = coins > 0 ? BOUNCED : STRAIGHT;
      const thickness = look.thickness * (1 - age / look.seconds);
      points.slice(1).forEach((to, i) => this.lines.add(points[i], to, { jag: 0, pieces: 1, thickness }));
    }
    this.lines.end();
    for (const trace of this.traces) trace.age += seconds;
    this.traces = this.traces.filter(({ age, coins }) => age < (coins > 0 ? BOUNCED : STRAIGHT).seconds);
    this.drawCoins(blend, seconds, cameraRotation, hand);
    for (const sparks of [this.fire, this.smoke, this.glitter]) sparks.update(seconds);
  }

  private show(event: CombatEvent, muzzle: () => Vector3): void {
    if (event.type === 'bulletFlies') {
      const from = muzzle();
      const points = [from, ...event.points.slice(1)];
      this.traces.push({ points, coins: event.coins, age: 0 });
      const ahead = points[1].clone().sub(from).normalize();
      this.fire.burst(from.clone().addScaledVector(ahead, 0.12), FLASH_COLOR, 12, 2.6, ahead.clone().multiplyScalar(4));
      this.smoke.burst(from.clone().addScaledVector(ahead, 0.35), SMOKE_COLOR, 4, 0.7, ahead);
    }
    if (event.type === 'coinHit') {
      this.glitter.burst(event.point, COIN_COLOR, 18, 5);
      this.stars.place(event.point, COIN_COLOR, 0.55 + 0.15 * event.count, 0.1);
    }
    if (event.type === 'coinLands') this.glitter.burst(event.point, COIN_COLOR, 4, 1.6);
  }

  private drawCoins(blend: number, seconds: number, cameraRotation: Quaternion, hand: () => Vector3): void {
    const flying = new Set(this.revolver.coins);
    for (const [coin, { group, glint }] of this.drawn) {
      if (flying.has(coin)) continue;
      this.group.remove(group);
      glint.material.dispose();
      this.drawn.delete(coin);
    }
    for (const coin of flying) {
      const { group, disc, glint } = this.drawn.get(coin) ?? this.add(coin);
      group.position.copy(coin.drawPosition(blend));
      const held = 1 - MathUtils.smoothstep(coin.age, ...JOIN_SECONDS);
      if (held > 0) group.position.lerp(hand(), held);
      group.scale.setScalar(MathUtils.lerp(COIN_SIZE, 1, held));
      // It tumbles over its edge, across the way that it flies.
      group.rotation.y = Math.atan2(-coin.velocity.x, -coin.velocity.z);
      disc.rotation.x += COIN_SPIN * seconds;
      const flash = Math.abs(Math.cos(disc.rotation.x)) ** 6;
      glint.quaternion.copy(group.quaternion).invert().multiply(cameraRotation);
      glint.scale.setScalar(GLINT.size * (GLINT.least + (1 - GLINT.least) * flash));
      glint.material.opacity = 0.35 + 0.65 * flash;
    }
  }

  private add(coin: Coin) {
    const group = new Group();
    const disc = this.model.clone(true);
    const material = new MeshBasicMaterial({ color: GLINT.color, transparent: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false });
    const glint = makeGlow(new Mesh(this.glint, material));
    group.add(disc, glint);
    this.group.add(group);
    const each = { group, disc, glint };
    this.drawn.set(coin, each);
    return each;
  }
}

/** A star with four thin points, like light on polished gold. */
function fourPoints(): Shape {
  const star = new Shape();
  for (let i = 0; i <= 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const reach = i % 2 === 0 ? 1 : 0.11;
    const [x, y] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  return star;
}
