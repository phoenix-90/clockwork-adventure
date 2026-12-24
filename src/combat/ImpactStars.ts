import {
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  type Quaternion,
  type Vector3,
} from 'three';

const SPIKES = 9;
const INNER_RADIUS = 0.28;

/** The spiky flashes that are drawn over everything where rifle shots hit. */
export class ImpactStars {
  readonly group = new Group();
  private readonly geometry = new ShapeGeometry(createStar());
  private readonly stars: ImpactStar[] = [];

  /** Shows a star for some seconds. */
  place(point: Vector3, color: string, size: number, seconds: number): void {
    const star = this.stars.find(({ mesh }) => !mesh.visible) ?? this.add();
    star.place(point, color, size, seconds);
  }

  /** `seconds` must also pass while the game is frozen, which is when a star matters most. */
  update(seconds: number, cameraRotation: Quaternion): void {
    for (const star of this.stars) star.update(seconds, cameraRotation);
  }

  private add(): ImpactStar {
    const star = new ImpactStar(this.geometry);
    this.stars.push(star);
    this.group.add(star.mesh);
    return star;
  }
}

class ImpactStar {
  readonly mesh: Mesh<ShapeGeometry, MeshBasicMaterial>;
  private secondsLeft = 0;
  private turn = 0;

  constructor(geometry: ShapeGeometry) {
    const material = new MeshBasicMaterial({ fog: false, depthTest: false, transparent: true });
    this.mesh = new Mesh(geometry, material);
    this.mesh.renderOrder = 10;
  }

  place(point: Vector3, color: string, size: number, seconds: number): void {
    this.mesh.position.copy(point);
    this.mesh.scale.setScalar(size);
    this.mesh.material.color.set(color);
    this.mesh.visible = true;
    this.secondsLeft = seconds;
    this.turn = Math.random() * Math.PI;
  }

  update(seconds: number, cameraRotation: Quaternion): void {
    this.secondsLeft -= seconds;
    this.mesh.visible = this.secondsLeft > 0;
    this.mesh.quaternion.copy(cameraRotation);
    this.mesh.rotateZ(this.turn);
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
