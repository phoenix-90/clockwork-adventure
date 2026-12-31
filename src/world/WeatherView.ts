import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, MathUtils, Points, PointsMaterial, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import type { PlaceData } from './roomData';

export type WeatherKind = NonNullable<PlaceData['weather']>;

interface Weather {
  color: string;
  size: number;
  count: number;
  /** In m/s. Embers rise. */
  speed: Vector3;
  /** How far it sways to the sides, in metres. */
  sway: number;
  glows: boolean;
  /** Seconds. It is drawn as a line that is as long as the way it goes in this time, instead of a dot. */
  streak?: number;
}

const KINDS: Record<WeatherKind, Weather> = {
  snow: { color: '#ffffff', size: 0.2, count: 1500, speed: new Vector3(1.6, -4.2, 0.8), sway: 0.9, glows: false },
  embers: { color: '#ff8a3a', size: 0.17, count: 420, speed: new Vector3(1.2, 3.4, 0.6), sway: 1.4, glows: true },
  sand: { color: '#ffdca8', size: 0.2, count: 1300, speed: new Vector3(17, -0.8, 6), sway: 1.2, glows: false },
  rain: { color: '#b9cbd8', size: 0.1, count: 1500, speed: new Vector3(9, -44, 3), sway: 0, glows: false, streak: 0.045 },
  fireflies: { color: '#a8ffd8', size: 0.42, count: 260, speed: new Vector3(0.4, 0.35, 0.25), sway: 3.2, glows: true },
};
/** It fills a box of this size around the camera, in metres. */
const BOX = 70;

/** What falls, rises or blows around you in one of the places. */
export class WeatherView {
  readonly points: Points<BufferGeometry, PointsMaterial> | LineSegments<BufferGeometry, LineBasicMaterial>;
  /** From 0 (you are somewhere else) to 1. */
  strength = 0;
  private readonly seeds: Vector3[];
  private readonly look: Weather;
  private time = 0;

  constructor(
    private readonly place: PlaceData,
    readonly kind: WeatherKind,
  ) {
    this.look = KINDS[kind];
    const { count, color, size, glows, streak } = this.look;
    this.seeds = Array.from({ length: count }, () => new Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(BOX));
    const corners = streak ? 2 : 1;
    const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(count * corners * 3), 3));
    const material = { color, transparent: true, depthWrite: false, fog: false };
    this.points = streak ? new LineSegments(shape, new LineBasicMaterial(material)) : new Points(shape, new PointsMaterial({ ...material, size }));
    if (glows) makeGlow(this.points);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  update(seconds: number, camera: Vector3): void {
    this.time += seconds;
    const { place, points, look, seeds, time } = this;
    const [x, y, z] = place.at;
    const near = 1 - MathUtils.smoothstep(Math.hypot(camera.x - x, camera.z - z), place.radius * 0.8, place.radius * 1.15);
    // Fireflies stay near the ground.
    this.strength = this.kind === 'fireflies' ? near * (1 - MathUtils.smoothstep(camera.y - y, 70, 130)) : near;
    points.visible = this.strength > 0.01;
    if (!points.visible) return;
    points.material.opacity = this.strength * (look.streak ? 0.55 : 0.9);
    const { position } = points.geometry.attributes;
    // Whatever leaves the box on one side comes back on the other.
    const wrap = (value: number, middle: number) => MathUtils.euclideanModulo(value - middle, BOX) - BOX / 2 + middle;
    const at = new Vector3();
    seeds.forEach((seed, i) => {
      const sway = look.sway * Math.sin(time * 0.9 + i);
      at.copy(seed).addScaledVector(look.speed, time * (0.8 + (i % 5) * 0.1));
      at.set(wrap(at.x + sway, camera.x), wrap(at.y, camera.y), wrap(at.z + sway, camera.z));
      if (!look.streak) {
        position.setXYZ(i, at.x, at.y, at.z);
        return;
      }
      position.setXYZ(i * 2, at.x, at.y, at.z);
      at.addScaledVector(look.speed, -look.streak);
      position.setXYZ(i * 2 + 1, at.x, at.y, at.z);
    });
    position.needsUpdate = true;
  }
}
