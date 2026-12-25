import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PointLight, TorusGeometry } from 'three';
import { makeGlow } from '../render/glow';
import { centreOf, type ExitData } from './roomData';

const COLOR = '#ffe2a0';
const RINGS = 3;

/** Draws the way to the next level: a wall of warm light with rings that move through it. */
export class ExitGate {
  readonly group = new Group();
  private readonly rings: Mesh[] = [];
  private time = 0;

  constructor({ at, size }: ExitData) {
    const [width, height, depth] = size;
    const light = new Mesh(
      new BoxGeometry(...size),
      new MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.55, fog: false, depthWrite: false }),
    );
    const radius = Math.min(Math.max(width, depth), height) / 2;
    for (let i = 0; i < RINGS; i++) {
      const ring = new Mesh(new TorusGeometry(radius, 0.05, 4, 20), new MeshBasicMaterial({ color: '#ffffff', fog: false }));
      if (depth > width) ring.rotation.y = Math.PI / 2;
      this.rings.push(ring);
    }
    this.group.add(makeGlow(light), ...this.rings.map((ring) => makeGlow(ring)), new PointLight(COLOR, 120, 14));
    this.group.position.copy(centreOf(at, height));
  }

  update(seconds: number): void {
    this.time += seconds;
    this.rings.forEach((ring, i) => {
      const share = (this.time * 0.4 + i / RINGS) % 1;
      ring.scale.setScalar(1 - share * 0.95);
    });
  }
}
