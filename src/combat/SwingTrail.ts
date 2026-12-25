import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, type Vector3 } from 'three';
import { makeGlow } from '../render/glow';

/** More pieces make a rounder trail. */
const PIECES = 14;

export interface TrailLook {
  color: string;
  /** The ends of the part that leaves light, seen from the weapon. */
  inner: Vector3;
  outer: Vector3;
  /** Brightness right behind the weapon, at both ends. */
  innerLight: number;
  outerLight: number;
  /** How long the light stays, in seconds. */
  seconds: number;
}

/** The light that a weapon leaves in the air. */
export class SwingTrail {
  readonly mesh: Mesh;
  private readonly points = new Float32Array((PIECES + 1) * 2 * 3);
  private readonly geometry = new BufferGeometry();

  constructor(private readonly look: TrailLook) {
    const light = new Color(look.color);
    const colors: number[] = [];
    const corners: number[] = [];
    for (let i = 0; i <= PIECES; i++) {
      const fade = (1 - i / PIECES) ** 1.5;
      for (const strength of [look.innerLight, look.outerLight]) {
        colors.push(...light.clone().multiplyScalar(strength * fade).toArray());
      }
      const next = i * 2;
      if (i < PIECES) corners.push(next, next + 1, next + 2, next + 1, next + 3, next + 2);
    }
    this.geometry.setAttribute('position', new BufferAttribute(this.points, 3));
    this.geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    this.geometry.setIndex(corners);
    this.mesh = new Mesh(
      this.geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    makeGlow(this.mesh);
  }

  /**
   * `longest` is how many seconds ago the trail began, or null to hide it. `place` gets a time in
   * seconds ago and points on the weapon, and moves them to where they were at that time, as seen
   * from the parent of the trail.
   */
  draw(longest: number | null, place: (ago: number, points: Vector3[]) => void): void {
    this.mesh.visible = longest !== null;
    if (longest === null) return;
    const { inner, outer, seconds } = this.look;
    for (let i = 0; i <= PIECES; i++) {
      const ends = [inner.clone(), outer.clone()];
      place(Math.min(longest, (i / PIECES) * seconds), ends);
      ends.forEach((end, side) => end.toArray(this.points, (i * 2 + side) * 3));
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}
