import { Box3, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, type Object3D } from 'three';

interface Piece {
  /** Its origin is in the middle of the piece. */
  group: Group;
  velocity: Vector3;
  /** Radians per second around an axis. */
  axis: Vector3;
  spin: number;
  /** It lies when its middle is this high above the floor. */
  half: number;
  age: number;
  /** Seconds until it sinks into the floor. Infinity for a wreck. */
  stays: number;
  landed: boolean;
}

const GRAVITY = 24;
const BOUNCE = 0.24;
const SINK_SECONDS = 1.6;
/** What is left of the brightness of burnt metal, and of its lights. */
const BURNT = 0.09;
const EMBER = [0.55, 0.13, 0.03] as const;

/** Pieces that fly off something big, roll over the floor, and lie there. Decoration only. */
export class FlyingPieces {
  readonly group = new Group();
  /** Called when one of them hits the floor for the first time. */
  onLand: (at: Vector3, size: number) => void = () => {};
  private pieces: Piece[] = [];

  /**
   * Throws a copy of a part from where it is now. Parts inside it whose names are in `without` stay out of it, and
   * those that you do not see as well.
   */
  launch(part: Object3D, velocity: Vector3, spin: number, { stays = Infinity, burnt = false, without = [] as readonly string[] } = {}): void {
    part.updateWorldMatrix(true, true);
    const copy = copyOf(part, without, burnt);
    part.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
    copy.updateMatrixWorld(true);
    const box = new Box3().setFromObject(copy);
    if (box.isEmpty()) return;
    const middle = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const group = new Group();
    group.position.copy(middle);
    copy.position.sub(middle);
    group.add(copy);
    this.group.add(group);
    this.pieces.push({ group, velocity: velocity.clone(), axis: new Vector3().randomDirection(), spin, half: Math.min(size.x, size.y, size.z) * 0.42, age: 0, stays, landed: false });
  }

  clear(): void {
    this.pieces = [];
    this.group.clear();
  }

  update(seconds: number, floor: number): void {
    for (const piece of this.pieces) {
      const { group, velocity, axis } = piece;
      piece.age += seconds;
      velocity.y -= GRAVITY * seconds;
      group.position.addScaledVector(velocity, seconds);
      group.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, piece.spin * seconds));
      const lowest = floor + piece.half;
      if (group.position.y > lowest) continue;
      if (!piece.landed) this.onLand(group.position.clone().setY(floor), piece.half);
      piece.landed = true;
      velocity.y = Math.abs(velocity.y) * BOUNCE;
      if (velocity.y < 1.5) velocity.y = 0;
      const slower = 0.02 ** seconds;
      velocity.x *= slower;
      velocity.z *= slower;
      piece.spin *= 0.004 ** seconds;
      group.position.y = lowest - 2.4 * piece.half * MathUtils.clamp((piece.age - piece.stays) / SINK_SECONDS, 0, 1);
    }
    for (const { group, age, stays } of this.pieces) if (age > stays + SINK_SECONDS) this.group.remove(group);
    this.pieces = this.pieces.filter(({ age, stays }) => age <= stays + SINK_SECONDS);
  }
}

function copyOf(part: Object3D, without: readonly string[], burnt: boolean): Object3D {
  const copy = part.clone(true);
  const gone: Object3D[] = [];
  copy.traverse((piece) => {
    if (piece !== copy && (!piece.visible || without.includes(piece.name))) gone.push(piece);
    if (!burnt || !(piece instanceof Mesh)) return;
    const { material } = piece;
    if (material instanceof MeshBasicMaterial) {
      piece.material = material.clone();
      piece.material.color.setRGB(...EMBER);
    } else if (material instanceof MeshStandardMaterial) {
      piece.material = material.clone();
      piece.material.color.multiplyScalar(BURNT);
    }
  });
  for (const piece of gone) piece.removeFromParent();
  return copy;
}
