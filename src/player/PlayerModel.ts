import { BoxGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';

const COAT = 0x5a3a28;
const TROUSERS = 0x33303a;
const SKIN = 0xd9a47c;
const BRASS = 0xc99a45;
const HAT = 0x2b2226;

const STRIDE_PER_METRE = 1.9;
const MAX_SWING = 0.8;

/** Placeholder character made of boxes. Will be replaced by a .glb model. */
export class PlayerModel {
  readonly group = new Group();
  private readonly leftLeg = limb(TROUSERS, [0.2, 0.8, 0.22], [-0.13, 0.8, 0]);
  private readonly rightLeg = limb(TROUSERS, [0.2, 0.8, 0.22], [0.13, 0.8, 0]);
  private readonly leftArm = limb(COAT, [0.15, 0.62, 0.17], [-0.34, 1.38, 0]);
  private readonly rightArm = limb(COAT, [0.15, 0.62, 0.17], [0.34, 1.38, 0]);
  private stride = 0;

  constructor() {
    this.group.add(
      box(COAT, [0.5, 0.65, 0.28], [0, 1.1, 0]),
      box(BRASS, [0.52, 0.08, 0.3], [0, 0.84, 0]),
      box(SKIN, [0.28, 0.28, 0.28], [0, 1.58, 0]),
      box(BRASS, [0.3, 0.07, 0.06], [0, 1.61, -0.13]),
      box(HAT, [0.4, 0.04, 0.4], [0, 1.73, 0]),
      box(HAT, [0.27, 0.2, 0.27], [0, 1.85, 0]),
      box(BRASS, [0.28, 0.42, 0.16], [0, 1.15, 0.2]),
      this.leftLeg,
      this.rightLeg,
      this.leftArm,
      this.rightArm,
    );
  }

  /** Where the rope leaves the hand, in world space. */
  get hand(): Vector3 {
    return this.rightArm.localToWorld(new Vector3(0, -0.6, 0));
  }

  update(position: Vector3, yaw: number, speed: number, grounded: boolean, seconds: number): void {
    this.group.position.copy(position);
    this.group.rotation.y = yaw;

    this.stride += speed * STRIDE_PER_METRE * seconds;
    const swing = grounded
      ? Math.sin(this.stride) * Math.min(MAX_SWING, speed * 0.12)
      : MAX_SWING * 0.5;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing;
    this.rightArm.rotation.x = swing;
    this.group.updateMatrixWorld();
  }

  /** Points the right arm at the hook. Call after `update`. */
  reachFor(target: Vector3): void {
    const local = this.group.worldToLocal(target.clone()).sub(this.rightArm.position);
    this.rightArm.rotation.x = Math.atan2(-local.z, -local.y);
    this.group.updateMatrixWorld();
  }
}

type Triple = [number, number, number];

function box(color: number, size: Triple, position: Triple): Mesh {
  const mesh = new Mesh(
    new BoxGeometry(...size),
    new MeshLambertMaterial({ color, flatShading: true }),
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  return mesh;
}

/** A box that hangs from its joint, so rotating it swings it. */
function limb(color: number, size: Triple, joint: Triple): Mesh {
  const mesh = box(color, size, joint);
  mesh.geometry.translate(0, -size[1] / 2, 0);
  return mesh;
}
