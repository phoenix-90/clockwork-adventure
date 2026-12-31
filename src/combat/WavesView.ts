import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import type { Gramophone, Wave } from './Gramophone';

/** Each wave is made of some rings behind each other. */
const RINGS = [{ behind: 0, size: 1 }, { behind: 0.35, size: 0.82 }, { behind: 0.7, size: 0.62 }];
const THICKNESS = 0.035;
const JOIN_SECONDS = 0.18;
const LIGHT = 0.9;
const AHEAD = new Vector3(0, 0, -1);

interface DrawnWave {
  group: Group;
  material: MeshBasicMaterial;
  fromMuzzle: Vector3;
}

/** Draws the rings of sound of the gramophone. */
export class WavesView {
  readonly group = new Group();
  private readonly shape = new TorusGeometry(1, THICKNESS, 6, 36);
  private readonly color: Color;
  private readonly drawn = new Map<Wave, DrawnWave>();

  constructor(private readonly gramophone: Gramophone) {
    this.color = new Color(gramophone.tuning.color);
  }

  update(blend: number, muzzle: (() => Vector3) | null): void {
    const { gramophone, drawn } = this;
    const out = new Set(gramophone.waves);
    for (const [wave, { group, material }] of drawn) {
      if (out.has(wave)) continue;
      this.group.remove(group);
      material.dispose();
      drawn.delete(wave);
    }
    const { range } = gramophone.tuning.wave;
    for (const wave of out) {
      const { group, material, fromMuzzle } = drawn.get(wave) ?? this.add(wave, muzzle);
      group.position.lerpVectors(wave.previousPosition, wave.position, blend).addScaledVector(fromMuzzle, Math.max(0, 1 - wave.age / JOIN_SECONDS));
      const radius = gramophone.radiusOf(wave);
      group.scale.set(radius, radius, 1);
      material.color.copy(this.color).multiplyScalar(LIGHT * (1 - (wave.travelled / range) ** 2));
    }
  }

  private add(wave: Wave, muzzle: (() => Vector3) | null): DrawnWave {
    const material = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
    const group = new Group();
    for (const { behind, size } of RINGS) {
      const ring = makeGlow(new Mesh(this.shape, material));
      ring.position.z = behind;
      ring.scale.setScalar(size);
      group.add(ring);
    }
    group.quaternion.copy(new Quaternion().setFromUnitVectors(AHEAD, wave.direction));
    this.group.add(group);
    const each = { group, material, fromMuzzle: muzzle ? muzzle().sub(wave.start) : new Vector3() };
    this.drawn.set(wave, each);
    return each;
  }
}
