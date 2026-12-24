import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Quaternion } from 'three';
import type { Health } from './Health';

const WIDTH = 1;
const HEIGHT = 0.1;
const FRAME = 0.03;

/** A bar floating above something. It only shows once there is damage. */
export class HealthBar {
  readonly group = new Group();
  private readonly fill: Mesh;

  constructor(
    private readonly health: Health,
    color: string,
  ) {
    this.fill = plane(color, WIDTH, HEIGHT);
    this.fill.position.z = 0.01;
    this.group.add(plane('#1a110c', WIDTH + FRAME * 2, HEIGHT + FRAME * 2), this.fill);
  }

  update(cameraRotation: Quaternion): void {
    const { share } = this.health;
    this.group.visible = share < 1 && share > 0;
    this.group.quaternion.copy(cameraRotation);
    this.fill.scale.x = Math.max(share, 0.001);
    this.fill.position.x = (-WIDTH * (1 - share)) / 2;
  }
}

function plane(color: string, width: number, height: number): Mesh {
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color, fog: false }));
}
