import { MathUtils, Mesh, MeshBasicMaterial, SphereGeometry, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { makeGlow } from '../render/glow';
import { findPart, findRotors, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { BalloonMine } from './BalloonMine';
import type { EnemyPicture } from './EnemiesView';

const ROTOR_SPEED = 14;
const BAR_HEIGHT = 1.25;
/** How much the balloon has grown right before the explosion. */
const SWELLING = 0.45;
/** It sways slowly in the air, in metres and radians. */
const BOB = 0.08;
const SWAY = 0.06;
/** Light of the lamps: at rest, and when they blink. */
const LAMP_LIGHT = [0.35, 1.6] as const;
const BLINKS = [3, 14] as const;
const FIREBALL_SECONDS = 0.35;

/** Draws a balloon mine: it swells and blinks faster and faster, and ends in a ball of fire. */
export class BalloonMineView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly bag: Object3D;
  private readonly rotors: Object3D[];
  private readonly lamps: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  /** Shows how far the explosion reaches. */
  private readonly fireball = makeGlow(
    new Mesh(new SphereGeometry(1, 14, 10), new MeshBasicMaterial({ color: '#ff9a3c', transparent: true, depthWrite: false, fog: false })),
  );
  private fireballAge = Infinity;
  private wasAlive = true;
  private seconds = Math.random() * 10;
  private blink = 0;

  constructor(
    private readonly mine: BalloonMine,
    library: ModelLibrary,
  ) {
    const { model } = mine.tuning;
    this.model = library.create(model);
    this.bag = findPart(this.model, 'bag', model);
    this.rotors = findRotors(this.model);
    findPart(this.model, 'lamps', model).traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.lamps.push(part.material);
    });
    this.bar = new HealthBar(mine.health, '#ff6a4d');
    this.fireball.visible = false;
    this.parts = [this.model, this.bar.group, this.fireball];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { mine, model } = this;
    if (this.wasAlive && !mine.alive) {
      scatterPieces(sparks, mine.position, 40, 11);
      sparks.burst(mine.position, '#ffb04a', 45, 14);
      steam.burst(mine.position, '#5b504a', 40, 6);
      this.fireball.position.copy(mine.position);
      this.fireballAge = 0;
    }
    this.wasAlive = mine.alive;
    this.burn(seconds);

    this.seconds += seconds;
    model.visible = mine.alive;
    model.position.copy(mine.drawPosition(blend));
    model.position.y += Math.sin(this.seconds * 1.7) * BOB;
    model.rotation.set(Math.sin(this.seconds * 1.3) * SWAY, this.seconds * 0.4, Math.cos(this.seconds * 1.1) * SWAY);
    for (const rotor of this.rotors) rotor.rotation.y += ROTOR_SPEED * seconds;
    this.swell(seconds);
    flashAfterHit(model, mine.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private swell(seconds: number): void {
    const { swelling } = this.mine;
    const pulse = swelling > 0 ? Math.sin(this.blink) * 0.05 : 0;
    this.bag.scale.setScalar(1 + SWELLING * swelling ** 2 + pulse);
    this.blink += seconds * 2 * Math.PI * MathUtils.lerp(...BLINKS, swelling);
    const light = MathUtils.lerp(...LAMP_LIGHT, 0.5 + 0.5 * Math.sin(this.blink));
    for (const lamp of this.lamps) lamp.color.setScalar(light);
  }

  private burn(seconds: number): void {
    const { fireball } = this;
    this.fireballAge += seconds;
    const share = this.fireballAge / FIREBALL_SECONDS;
    fireball.visible = share < 1;
    if (!fireball.visible) return;
    fireball.scale.setScalar(this.mine.tuning.blast.radius * (1 - (1 - share) ** 3) + 0.01);
    fireball.material.opacity = 0.65 * (1 - share);
  }
}
