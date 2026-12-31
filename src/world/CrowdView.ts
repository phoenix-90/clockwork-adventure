import { BoxGeometry, BufferAttribute, Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshLambertMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CombatEvent } from '../combat/events';
import { toVector, type CrowdData } from './roomData';

/** Metres between two spectators in a row. */
const SPACING = 1.55;
/** This share of the seats is empty. */
const EMPTY = 0.08;
/** A bit bigger than people are, because you see them from far away. */
const SIZE = 1.35;
const COATS = ['#6d3b34', '#7d5a34', '#4b4a3c', '#36434f', '#8a6d49', '#5a3348', '#a07c4e', '#3d3230', '#74462c', '#59604a'];
const UP = new Vector3(0, 1, 0);
/** How wild they are when nothing happens, and how quickly they calm down again. */
const CALM = 0.16;
const CALMS_DOWN = 0.32;
/** How much they cheer about something. */
const CHEERS: Partial<Record<CombatEvent['type'], number>> = {
  crowdCheers: 1,
  crownCrashes: 0.8,
  mechHurt: 0.45,
  mechBreaks: 0.9,
  mechLands: 1,
  crownExplodes: 1,
};

/** The thousands who watch the fight. All of them are one shape, and hop up and down by themselves. */
export class CrowdView {
  readonly mesh: InstancedMesh;
  private readonly uniforms = { crowdTime: { value: 0 }, cheer: { value: CALM } };

  constructor({ at, rows }: CrowdData) {
    const middle = toVector(at);
    const seats: Matrix4[] = [];
    for (const [radius, height] of rows) {
      const count = Math.floor((2 * Math.PI * radius) / SPACING);
      for (let i = 0; i < count; i++) {
        if (Math.random() < EMPTY) continue;
        const angle = ((i + (Math.random() - 0.5) * 0.4) / count) * 2 * Math.PI;
        const place = new Vector3(Math.sin(angle) * radius, height, Math.cos(angle) * radius).add(middle);
        const size = SIZE * (0.88 + 0.24 * Math.random());
        seats.push(new Matrix4().compose(place, new Quaternion().setFromAxisAngle(UP, angle), new Vector3(size, size, size)));
      }
    }
    const shape = createSpectator();
    shape.setAttribute('mood', new InstancedBufferAttribute(new Float32Array(seats.map(() => Math.random())), 1));
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float crowdTime;\nuniform float cheer;\nattribute float mood;\nattribute float arms;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wild = clamp(cheer * 1.5 - mood * 0.5, 0.0, 1.0);
          float hop = abs(sin(crowdTime * (5.0 + mood * 3.0) + mood * 40.0));
          transformed.y += hop * 0.55 * wild + 0.03 * sin(crowdTime * 1.5 + mood * 30.0);
          // Their arms hang down until they cheer.
          transformed.y += arms * mix(-0.62, 0.12 * sin(crowdTime * 9.0 + mood * 50.0), wild);`,
        );
    };
    this.mesh = new InstancedMesh(shape, material, seats.length);
    const color = new Color();
    seats.forEach((seat, i) => {
      this.mesh.setMatrixAt(i, seat);
      this.mesh.setColorAt(i, color.set(COATS[Math.floor(Math.random() * COATS.length)]).multiplyScalar(0.8 + 0.5 * Math.random()));
    });
    this.mesh.frustumCulled = false;
  }

  update(events: readonly CombatEvent[], seconds: number): void {
    const { crowdTime, cheer } = this.uniforms;
    crowdTime.value += seconds;
    cheer.value = MathUtils.damp(cheer.value, CALM, CALMS_DOWN, seconds);
    for (const { type } of events) cheer.value = Math.max(cheer.value, CHEERS[type] ?? 0);
  }
}

/** Looks towards -Z. The coat takes the colour of each of them, and the rest has its own. */
function createSpectator(): BufferGeometry {
  const pieces: [shape: BufferGeometry, color: string, arms: number][] = [
    [new BoxGeometry(0.5, 0.85, 0.34).translate(0, 0.42, 0), '#ffffff', 0],
    [new BoxGeometry(0.13, 0.62, 0.14).translate(-0.3, 1.15, -0.04), '#ffffff', 1],
    [new BoxGeometry(0.13, 0.62, 0.14).translate(0.3, 1.15, -0.04), '#ffffff', 1],
    [new IcosahedronGeometry(0.19, 1).translate(0, 1.05, 0).toNonIndexed(), '#e8c6a4', 0],
    [new BoxGeometry(0.34, 0.2, 0.34).translate(0, 1.26, 0), '#3a2c28', 0],
  ];
  const ready = pieces.map(([shape, color, arms]) => {
    const flat = shape.index ? shape.toNonIndexed() : shape;
    const { count } = flat.attributes.position;
    const tint = new Color(color);
    flat.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => tint.toArray()).flat()), 3));
    flat.setAttribute('arms', new BufferAttribute(new Float32Array(count).fill(arms), 1));
    return flat;
  });
  return mergeGeometries(ready);
}
