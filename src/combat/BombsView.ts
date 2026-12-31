import { Color, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { Puffs } from '../render/Puffs';
import { HOT_METAL, Sparks } from '../render/Sparks';
import type { Bomb, BombLauncher } from './BombLauncher';
import type { CombatEvent } from './events';
import type { ImpactStars } from './ImpactStars';

/** Bigger than in the drum, so that you can see it from afar. */
const SIZE = 2.1;
/** It comes out of the launcher, and is on its real way after this many seconds. */
const JOIN_SECONDS = 0.18;
const SPIN = 11;
const UP = new Vector3(0, 1, 0);
/** The light on a bomb: slow while it waits, and quick when it is about to go off. In blinks a second. */
const BLINK = { waiting: 1.4, lit: 14 };
const FIRE = ['#ffe0a0', '#ffb04a', '#ff7a28'];
const SMOKE = ['#4a423e', '#7a7068'];

interface DrawnBomb {
  model: Object3D;
  light: { material: MeshBasicMaterial; color: Color };
  fromMuzzle: Vector3;
}

/** Draws the bombs that are out, and how they explode. */
export class BombsView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly drawn = new Map<Bomb, DrawnBomb>();
  private readonly fire = new Puffs(240, 'fire');
  private readonly smoke = new Puffs(120, 'smoke');
  private readonly sparks = new Sparks({ ...HOT_METAL, size: 0.07, lifetime: 0.6 }, 160);

  constructor(
    private readonly launcher: BombLauncher,
    library: ModelLibrary,
    private readonly stars: ImpactStars,
  ) {
    const { model } = launcher.tuning;
    this.model = findPart(library.create(model), 'bomb_1', model);
    this.model.position.set(0, 0, 0);
    this.model.scale.setScalar(SIZE);
    this.group.add(this.fire.mesh, this.smoke.mesh, this.sparks.mesh);
  }

  /** `muzzle` tells where the end of the barrel is, or is null while it is not in your hands. */
  update(events: readonly CombatEvent[], blend: number, seconds: number, muzzle: (() => Vector3) | null): void {
    for (const event of events) {
      if (event.type === 'bombExplodes') this.explode(event.point, event.radius);
      if (event.type === 'bombSticks') this.sparks.burst(event.point, '#ffd27a', 7, 2.5);
      if (event.type === 'bombFlies' && muzzle) this.smoke.burst(muzzle(), SMOKE[1], 5, 1.6, 0.35, 0.5);
    }
    const out = new Set(this.launcher.bombs);
    for (const [bomb, { model }] of this.drawn) {
      if (out.has(bomb)) continue;
      this.group.remove(model);
      this.drawn.delete(bomb);
    }
    for (const bomb of out) this.draw(bomb, blend, seconds, muzzle);
    for (const effect of [this.fire, this.smoke, this.sparks]) effect.update(seconds);
  }

  private draw(bomb: Bomb, blend: number, seconds: number, muzzle: (() => Vector3) | null): void {
    const { model, light, fromMuzzle } = this.drawn.get(bomb) ?? this.add(bomb, muzzle);
    model.position.copy(bomb.drawPosition(blend));
    if (bomb.stuck) {
      model.quaternion.slerp(new Quaternion().setFromUnitVectors(UP, bomb.normal), 1 - Math.exp(-30 * seconds));
    } else {
      model.position.addScaledVector(fromMuzzle, Math.max(0, 1 - bomb.age / JOIN_SECONDS));
      model.rotateX(-SPIN * seconds);
    }
    const speed = bomb.fuse === null ? BLINK.waiting : BLINK.lit;
    const on = Math.sin(bomb.age * speed * 2 * Math.PI) > -0.2;
    light.material.color.copy(light.color).multiplyScalar(on ? 1.5 : 0.25);
  }

  private add(bomb: Bomb, muzzle: (() => Vector3) | null): DrawnBomb {
    const model = this.model.clone(true);
    let light: DrawnBomb['light'] | null = null;
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      child.material = child.material.clone();
      light = { material: child.material, color: child.material.color.clone() };
    });
    this.group.add(model);
    const each = { model, light: light ?? { material: new MeshBasicMaterial(), color: new Color() }, fromMuzzle: muzzle ? muzzle().sub(bomb.start) : new Vector3() };
    this.drawn.set(bomb, each);
    return each;
  }

  private explode(point: Vector3, radius: number): void {
    const { fire, smoke, sparks, stars } = this;
    FIRE.forEach((color, i) => fire.burst(point, color, 20, radius * (2.4 + 1.1 * i), radius * (0.42 - 0.09 * i), 0.26 + 0.08 * i));
    SMOKE.forEach((color) => smoke.burst(point, color, 14, radius * 2.4, radius * 0.45, 1));
    sparks.burst(point, FIRE[0], 26, 11, new Vector3(0, 2, 0));
    stars.place(point, '#ffe9c0', radius * 0.75, 0.07);
  }
}
