import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { Battlefield } from './Battlefield';
import type { ChainBlade } from './ChainBlade';
import { chainAt, sweepSide } from './chainSweep';
import { slashStart } from './swing';
import { SwingTrail } from './SwingTrail';

/** Bigger than on the handle, and even bigger with every metre, so that you can see it from afar. */
const SIZE = 1.15;
const GROWTH_PER_METRE = 0.15;
/** One link of the chain, in metres. */
const LINK = { radius: 0.045, thick: 0.014, length: 0.105 };
const MOST_LINKS = 160;
const PIECES = 24;
/** A loose chain hangs down this much in its middle, as a share of its length. */
const SAG = 0.05;
const AHEAD = new Vector3(0, 0, -1);
/** The part of the chain that leaves light: its last piece and the blade. As shares of its length. */
const TRAIL = { inner: 0.82, outer: 1.06, innerLight: 0.05, outerLight: 0.8, seconds: 0.11 };
/** The blade stops this far in front of a wall. */
const WALL_GAP = 0.15;

/** Draws the chain and its blade while it is not at the handle, in the world. */
export class ChainView {
  readonly group = new Group();
  private readonly blade: Object3D;
  private readonly links: InstancedMesh;
  private readonly trail: SwingTrail;

  constructor(
    private readonly chain: ChainBlade,
    private readonly battlefield: Battlefield,
    library: ModelLibrary,
  ) {
    const { model, color } = chain.tuning;
    this.blade = findPart(library.create(model), 'tip', model);
    // A torus lies in the x-y plane, and a link is longer than it is wide.
    const link = new TorusGeometry(LINK.radius, LINK.thick, 5, 8).scale(0.72, 1.5, 1).rotateX(Math.PI / 2);
    this.links = new InstancedMesh(link, new MeshStandardMaterial({ color: '#8d8f9c', metalness: 0.6, roughness: 0.4 }), MOST_LINKS);
    this.links.instanceMatrix.setUsage(DynamicDrawUsage);
    this.links.frustumCulled = false;
    const { inner, outer, ...look } = TRAIL;
    this.trail = new SwingTrail({ color, inner: new Vector3(inner, 0, 0), outer: new Vector3(outer, 0, 0), ...look });
    this.group.add(this.blade, this.links, this.trail.mesh);
    this.hide();
  }

  /** `muzzle` tells where the chain leaves the handle. */
  update(blend: number, muzzle: () => Vector3): void {
    const { chain } = this;
    const { thrown, progress } = chain;
    this.group.visible = thrown !== null || progress !== null;
    if (!this.group.visible) return;
    const hand = muzzle();
    if (thrown) {
      this.trail.draw(null, () => {});
      const tip = thrown.previousTip.clone().lerp(thrown.tip, blend);
      const sag = thrown.phase === 'pulling' ? 0 : SAG * hand.distanceTo(tip);
      this.lay((share) => {
        const point = hand.clone().lerp(tip, share);
        point.y -= sag * 4 * share * (1 - share);
        return point;
      });
      return;
    }
    const { swing } = chain.tuning;
    const side = sweepSide(chain.swingCount);
    const at = (ago: number) => {
      const sweep = { age: Math.max(0, chain.swingAge - ago), side, direction: chain.swingDirection };
      const free = this.freeShare(chainAt(sweep, 1, swing));
      // It starts at the hand, and its end is where the rules look for enemies.
      return (share: number) => chainAt(sweep, share, swing).multiplyScalar(free).add(hand).addScaledVector(this.toEyes(hand), share);
    };
    this.lay(at(0));
    const began = slashStart(swing);
    const { swingAge } = chain;
    this.trail.draw(swingAge > began ? swingAge - began : null, (ago, points) => {
      const chainThen = at(ago);
      for (const point of points) point.copy(chainThen(point.x));
    });
  }

  private hide(): void {
    this.group.visible = false;
  }

  private toEyes(hand: Vector3): Vector3 {
    return this.chain.eyes.clone().sub(hand);
  }

  /** How much of the way to the blade there is before a wall, from 0 to 1. */
  private freeShare(way: Vector3): number {
    const length = way.length();
    if (length < 0.01) return 1;
    const wall = this.battlefield.physics.raycast(this.chain.eyes, way.clone().divideScalar(length), length);
    return wall ? Math.max(0, wall.distance - WALL_GAP) / length : 1;
  }

  /** Puts links along a curve, and the blade at its end. */
  private lay(curve: (share: number) => Vector3): void {
    const { blade, links } = this;
    const points = Array.from({ length: PIECES + 1 }, (_, i) => curve(i / PIECES));
    const lengths = points.slice(1).map((point, i) => point.distanceTo(points[i]));
    const total = lengths.reduce((sum, each) => sum + each, 0);
    const step = Math.max(LINK.length, total / MOST_LINKS);
    const matrix = new Matrix4();
    const size = new Vector3(1, 1, step / LINK.length);
    const twist = new Quaternion().setFromAxisAngle(AHEAD, Math.PI / 2);
    let count = 0;
    let passed = 0;
    lengths.forEach((length, i) => {
      if (length < 1e-4) return;
      const way = points[i + 1].clone().sub(points[i]).divideScalar(length);
      const turn = new Quaternion().setFromUnitVectors(AHEAD, way);
      for (; count < MOST_LINKS && (count + 0.5) * step <= passed + length; count++) {
        const place = points[i].clone().addScaledVector(way, (count + 0.5) * step - passed);
        // Every other link stands upright.
        matrix.compose(place, count % 2 ? turn : turn.clone().multiply(twist), size);
        links.setMatrixAt(count, matrix);
      }
      passed += length;
    });
    links.count = count;
    links.instanceMatrix.needsUpdate = true;

    const end = points[PIECES];
    const way = end.clone().sub(points[PIECES - 2]);
    blade.position.copy(end);
    if (way.lengthSq() > 1e-6) blade.quaternion.setFromUnitVectors(AHEAD, way.normalize());
    blade.scale.setScalar(SIZE + GROWTH_PER_METRE * total);
  }
}
