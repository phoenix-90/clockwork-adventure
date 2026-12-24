import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);

/** Draws the rope and hook of the grappling hook. */
export class RopeView {
  readonly group = new Group();
  private readonly rope = new Mesh(
    new CylinderGeometry(0.025, 0.025, 1, 5),
    new MeshLambertMaterial({ color: 0x9a7a4a, emissive: 0x2a1c0c }),
  );
  private readonly hook = new Mesh(
    new ConeGeometry(0.12, 0.3, 5),
    new MeshLambertMaterial({ color: 0xd9aa50, emissive: 0x3a2808, flatShading: true }),
  );

  constructor() {
    this.group.add(this.rope, this.hook);
    this.group.visible = false;
  }

  show(from: Vector3, to: Vector3): void {
    const along = to.clone().sub(from);
    const length = along.length();
    const direction = along.divideScalar(length || 1);
    this.rope.position.copy(from).addScaledVector(direction, length / 2);
    this.rope.scale.y = length;
    this.rope.quaternion.setFromUnitVectors(UP, direction);
    this.hook.position.copy(to);
    this.hook.quaternion.copy(this.rope.quaternion);
    this.group.visible = true;
  }

  hide(): void {
    this.group.visible = false;
  }
}
