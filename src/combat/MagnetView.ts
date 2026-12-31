import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3, BoxGeometry } from 'three';
import { Lightning } from '../render/Lightning';
import type { MagnetCannon, Scrap } from './MagnetCannon';

/** Lines of force: from the magnet to whoever it holds, and between everyone in a heap. */
const PULL = { jag: 0.22, thickness: 0.026, pieces: 9 };
const LINES = 3;
const JOIN_SECONDS = 0.12;
/** The pieces of one shot: where they fly, in metres from its middle. */
const PIECES = [new Vector3(0, 0, -0.12), new Vector3(0.09, 0.05, 0.08), new Vector3(-0.08, -0.06, 0.12), new Vector3(0.02, 0.1, 0.22)];
const SPIN = 13;

interface DrawnScrap {
  group: Group;
  fromMuzzle: Vector3;
}

/** Draws the force of the magnet cannon, and the scrap that it shoots. */
export class MagnetView {
  readonly group = new Group();
  private readonly lines: Lightning;
  private readonly drawn = new Map<Scrap, DrawnScrap>();
  private readonly shapes = [new CylinderGeometry(0.09, 0.09, 0.06, 6), new BoxGeometry(0.05, 0.05, 0.26), new CylinderGeometry(0.05, 0.05, 0.16, 6)];
  private readonly metals = [new MeshStandardMaterial({ color: '#b98a44', roughness: 0.4, metalness: 0.6 }), new MeshStandardMaterial({ color: '#8d93a2', roughness: 0.4, metalness: 0.6 })];
  private time = 0;

  constructor(private readonly magnet: MagnetCannon) {
    this.lines = new Lightning(magnet.tuning.color, 260);
    this.group.add(this.lines.mesh);
  }

  /** `muzzle` tells where the poles are, or is null while the magnet is not in your hands. */
  update(blend: number, seconds: number, muzzle: (() => Vector3) | null): void {
    const { magnet, lines } = this;
    this.time += seconds;
    lines.begin(this.time);
    if (magnet.held && muzzle) {
      const from = muzzle();
      for (let i = 0; i < LINES; i++) lines.add(from, magnet.held.victim.hitBox.center, PULL);
    }
    for (const { victim } of magnet.thrown) {
      const { center } = victim.hitBox;
      lines.add(center.clone().add(new Vector3().randomDirection().multiplyScalar(0.6)), center.clone().add(new Vector3().randomDirection().multiplyScalar(0.6)), PULL);
    }
    for (const { victim } of magnet.heap?.members ?? []) {
      if (victim.alive) for (let i = 0; i < 2; i++) lines.add(magnet.heap!.center, victim.hitBox.center, PULL);
    }
    lines.end();

    const out = new Set(magnet.scraps);
    for (const [scrap, { group }] of this.drawn) {
      if (out.has(scrap)) continue;
      this.group.remove(group);
      this.drawn.delete(scrap);
    }
    for (const scrap of out) {
      const { group, fromMuzzle } = this.drawn.get(scrap) ?? this.add(scrap, muzzle);
      group.position.lerpVectors(scrap.previousPosition, scrap.position, blend).addScaledVector(fromMuzzle, Math.max(0, 1 - scrap.age / JOIN_SECONDS));
      for (const [i, piece] of group.children.entries()) piece.rotation.set(this.time * SPIN + i, this.time * SPIN * 0.7 + i * 2, 0);
    }
  }

  private add(scrap: Scrap, muzzle: (() => Vector3) | null): DrawnScrap {
    const group = new Group();
    PIECES.forEach((place, i) => {
      const piece = new Mesh(this.shapes[i % this.shapes.length], this.metals[i % this.metals.length]);
      piece.position.copy(place);
      group.add(piece);
    });
    group.lookAt(scrap.velocity);
    this.group.add(group);
    const drawn = { group, fromMuzzle: muzzle ? muzzle().sub(scrap.start) : new Vector3() };
    this.drawn.set(scrap, drawn);
    return drawn;
  }
}
