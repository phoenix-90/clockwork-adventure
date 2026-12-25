import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3, type Material } from 'three';
import { makeGlow } from '../render/glow';
import type { Bolt, LaserBolts } from './LaserBolts';
import { createStar, starShape } from './throwingStar';

const LENGTH = 2.2;
/** Throwing stars only have a short, thin streak behind them. */
const STAR_LENGTH = 0.9;
const STAR_THICKNESS = 0.45;
/** Radians that a star turns on each metre. */
const STAR_SPIN = 1.7;
const THICKNESS = 0.07;
/** How much thicker a bolt at full power is. */
const POWER_THICKNESS = 2.5;
/** Bolts start at the muzzle and join their real path over this distance. */
const JOIN_DISTANCE = 12;
const FORWARD = new Vector3(0, 0, 1);

interface DrawnBolt {
  mesh: Mesh<BoxGeometry, MeshBasicMaterial>;
  fromMuzzle: Vector3;
  /** Only for throwing stars. */
  star: Mesh | null;
}

/** Draws laser bolts as glowing streaks, and throwing stars. */
export class BoltsView {
  readonly group = new Group();
  private readonly geometry = new BoxGeometry(THICKNESS, THICKNESS, 1);
  private readonly star = starShape();
  private readonly drawn = new Map<Bolt, DrawnBolt>();

  /** `muzzle` tells where new bolts come out of the weapon. */
  update(bolts: LaserBolts, blend: number, muzzle: () => Vector3): void {
    const flying = new Set(bolts.flying);
    for (const [bolt, { mesh, star }] of this.drawn) {
      if (flying.has(bolt)) continue;
      this.group.remove(mesh);
      mesh.material.dispose();
      if (star) {
        this.group.remove(star);
        (star.material as Material).dispose();
      }
      this.drawn.delete(bolt);
    }
    for (const bolt of flying) {
      const drawn = this.drawn.get(bolt) ?? this.add(bolt, bolt.data.hits === 'player' ? bolt.data.origin.clone() : muzzle());
      const head = bolt.previousTravelled + (bolt.travelled - bolt.previousTravelled) * blend;
      const front = this.visiblePoint(bolt, drawn, head);
      const back = this.visiblePoint(bolt, drawn, Math.max(0, head - (drawn.star ? STAR_LENGTH : LENGTH)));
      const length = front.distanceTo(back);
      drawn.star?.position.copy(front);
      if (drawn.star) drawn.star.rotation.y = head * STAR_SPIN;
      drawn.mesh.visible = length > 0.01;
      drawn.mesh.position.copy(front).add(back).multiplyScalar(0.5);
      drawn.mesh.scale.z = length;
      drawn.mesh.quaternion.setFromUnitVectors(FORWARD, front.sub(back).normalize());
    }
  }

  private add(bolt: Bolt, muzzle: Vector3): DrawnBolt {
    const material = new MeshBasicMaterial({ color: bolt.data.strike.color, fog: false });
    const mesh = makeGlow(new Mesh(this.geometry, material));
    const star = bolt.data.look === 'blade' ? createStar(this.star) : null;
    if (star) this.group.add(star);
    const thickness = star ? STAR_THICKNESS : 1 + POWER_THICKNESS * (bolt.data.strike.shotStrength ?? 0);
    mesh.scale.set(thickness, thickness, 1);
    const drawn = { mesh, fromMuzzle: muzzle.sub(bolt.data.origin), star };
    this.group.add(mesh);
    this.drawn.set(bolt, drawn);
    return drawn;
  }

  private visiblePoint(bolt: Bolt, { fromMuzzle }: DrawnBolt, distance: number): Vector3 {
    const offset = Math.max(0, 1 - distance / JOIN_DISTANCE);
    return bolt.pointAt(distance).addScaledVector(fromMuzzle, offset);
  }
}
