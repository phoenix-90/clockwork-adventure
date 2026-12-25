import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import type { LaserSword } from './LaserSword';
import { leavesTrail, slashStart, TRAIL_SECONDS } from './swing';

/** More pieces make a rounder trail. */
const PIECES = 14;
/** The part of the blade that leaves light, in metres from the grip. */
const INNER = new Vector3(0, 0, -0.6);
const OUTER = new Vector3(0, 0, -1.36);
/** Brightness right behind the blade, at its inner and outer end. */
const INNER_LIGHT = 0.08;
const OUTER_LIGHT = 0.6;

/** The light that a swing leaves in the air. */
export class SwordTrail {
  readonly mesh: Mesh;
  private readonly points = new Float32Array((PIECES + 1) * 2 * 3);
  private readonly geometry = new BufferGeometry();

  constructor(private readonly sword: LaserSword) {
    const light = new Color(sword.tuning.color);
    const colors: number[] = [];
    const corners: number[] = [];
    for (let i = 0; i <= PIECES; i++) {
      const fade = (1 - i / PIECES) ** 1.5;
      for (const strength of [INNER_LIGHT, OUTER_LIGHT]) {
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
    makeGlow(this.mesh);
  }

  /**
   * `place` gets the age of a swing and a point on the sword, and moves the point to where it
   * was at that time, as seen from the parent of the trail.
   */
  update(place: (age: number, points: Vector3[]) => void): void {
    const { swingAge, tuning } = this.sword;
    this.mesh.visible = leavesTrail(swingAge, tuning.swing);
    if (!this.mesh.visible) return;
    const start = slashStart(tuning.swing);
    for (let i = 0; i <= PIECES; i++) {
      const ends = [INNER.clone(), OUTER.clone()];
      place(Math.max(start, swingAge - (i / PIECES) * TRAIL_SECONDS), ends);
      ends.forEach((end, side) => end.toArray(this.points, (i * 2 + side) * 3));
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}
