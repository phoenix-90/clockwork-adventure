import { Group, MathUtils, Mesh, MeshBasicMaterial, OctahedronGeometry, PointLight, Vector3, type Object3D, type Scene } from 'three';
import { makeGlow } from '../render/glow';
import type { LampData } from './roomData';

/** Lets room files use small, easy numbers for lamp brightness. */
const LAMP_POWER = 100;
/** Every light makes every picture slower, even if it is far away, so only this many of them shine. */
export const MOST_LIGHTS = 16;
/** A lamp comes on slowly over this many metres, while you get closer to it than to others. */
const FADE = 10;

/** How bright each lamp is from 0 to 1, when only the nearest `most` of them shine. */
export function shares(distances: readonly number[], most: number): number[] {
  if (distances.length <= most) return distances.map(() => 1);
  // Where the first one that stays dark is. Whoever is as far away is dark too, so none of them ever flickers.
  const edge = [...distances].sort((a, b) => a - b)[most];
  return distances.map((distance) => MathUtils.clamp((edge - distance) / FADE, 0, 1));
}

/** The lamps of a room. All of them glow, and the ones near you light up what is around them. */
export class LampLights {
  private readonly lamps: { bulb: Object3D; data: LampData }[];
  /** Their number always stays the same, because another one would mean to prepare all materials again. */
  private readonly lights: PointLight[];

  /** `homeOf` is what a lamp moves along with. */
  constructor(data: readonly LampData[], homeOf: (lamp: LampData) => Group, scene: Scene) {
    this.lamps = data.map((lamp) => {
      const bulb = new Group();
      bulb.add(makeGlow(new Mesh(new OctahedronGeometry(0.22), new MeshBasicMaterial({ color: lamp.color }))));
      bulb.position.set(...lamp.at);
      homeOf(lamp).add(bulb);
      return { bulb, data: lamp };
    });
    this.lights = data.slice(0, MOST_LIGHTS).map(() => new PointLight());
    if (this.lights.length > 0) scene.add(...this.lights);
    this.update(new Vector3());
  }

  /** Call for every picture. `eyes` is where you look from. */
  update(eyes: Vector3): void {
    const places = this.lamps.map(({ bulb }) => bulb.position.clone().add(bulb.parent!.position));
    const bright = shares(places.map((place, i) => place.distanceTo(eyes) - this.lamps[i].data.range), this.lights.length);
    const lit = bright.flatMap((share, i) => (share > 0 ? [i] : []));
    this.lights.forEach((light, slot) => {
      const i = lit[slot];
      if (i === undefined) {
        light.intensity = 0;
        return;
      }
      const { color, brightness, range } = this.lamps[i].data;
      light.position.copy(places[i]);
      light.color.set(color);
      light.distance = range;
      light.intensity = brightness * LAMP_POWER * bright[i];
    });
  }
}
