import { Color, IcosahedronGeometry, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import type { SteamRifle } from './SteamRifle';

const EMPTY_COLOR = new Color('#2a2f38');
const ORB_SIZE = 0.13;

/** Shows the charge and power of the rifle on its model, in first and third person. */
export class RifleGlow {
  private readonly lamps: MeshBasicMaterial[] = [];
  private readonly orb = new Mesh(
    new IcosahedronGeometry(1, 0),
    new MeshBasicMaterial({ fog: false }),
  );

  constructor(
    model: Object3D,
    private readonly rifle: SteamRifle,
  ) {
    model.traverse((part) => {
      if (!(part instanceof Mesh && part.material instanceof MeshBasicMaterial)) return;
      // Without its texture, the lamp can take on any colour.
      part.material.map = null;
      this.lamps.push(part.material);
    });
    this.orb.position.set(...rifle.tuning.muzzle);
    model.add(makeGlow(this.orb));
  }

  update(seconds: number): void {
    const { rifle, orb } = this;
    for (const lamp of this.lamps) {
      lamp.color.set(rifle.color);
      if (rifle.power === null) lamp.color.lerp(EMPTY_COLOR, 1 - rifle.charge);
    }
    orb.visible = rifle.poweringUp;
    orb.material.color.set(rifle.color);
    orb.scale.setScalar(ORB_SIZE * (0.25 + 0.75 * rifle.strength) * (0.9 + Math.random() * 0.2));
    orb.rotation.z += seconds * (4 + 14 * rifle.strength);
  }
}
