import { Mesh, MeshBasicMaterial, Shape, ShapeGeometry, type Quaternion, type Vector3 } from 'three';

const SPIKES = 9;
const INNER_RADIUS = 0.28;

/** The spiky flash that is drawn over everything where a rifle shot hits. */
export class ImpactStar {
  readonly mesh = new Mesh(
    new ShapeGeometry(createStar()),
    new MeshBasicMaterial({ fog: false, depthTest: false, transparent: true }),
  );

  constructor() {
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  place(point: Vector3, color: string, size: number): void {
    this.mesh.position.copy(point);
    this.mesh.scale.setScalar(size);
    this.mesh.material.color.set(color);
    this.mesh.userData.turn = Math.random() * Math.PI;
  }

  update(visible: boolean, cameraRotation: Quaternion): void {
    this.mesh.visible = visible;
    this.mesh.quaternion.copy(cameraRotation);
    this.mesh.rotateZ(this.mesh.userData.turn ?? 0);
  }
}

/** Spikes of uneven length look more like a hit than a neat star. */
function createStar(): Shape {
  const star = new Shape();
  for (let i = 0; i <= SPIKES * 2; i++) {
    const angle = (i / (SPIKES * 2)) * Math.PI * 2;
    const spike = 0.65 + 0.35 * Math.cos((i % (SPIKES * 2)) * 2.4);
    const radius = i % 2 === 0 ? spike : INNER_RADIUS;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  return star;
}
