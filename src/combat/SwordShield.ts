import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { makeGlow } from '../render/glow';
import type { SwordParts } from './SwordParts';

const TEETH = 12;
const SPOKES = 6;
/** The outside bends back towards you by this share of the size. */
const BEND = 0.25;
/** Brightness of each part. The middle is nearly clear, so that you can see who attacks. */
const RIM_LIGHT = 0.28;
const SPOKE_LIGHT = 0.12;
const GLASS_LIGHT = 0.035;
/** While it opens, it turns by this much and clicks into place, in radians. */
const OPENING_TURN = -0.8;
/** How much brighter and larger it gets when it stops an attack. */
const FLASH = 2.2;
const BULGE = 0.06;

/** A shield of light in the shape of a cog, which the sword makes while you block. */
export class SwordShield {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;

  /** `size` is the radius in metres. */
  constructor(
    private readonly color: string,
    private readonly size: number,
  ) {
    this.mesh = new Mesh(
      createCog(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    makeGlow(this.mesh);
  }

  update({ guarding, jolt }: SwordParts): void {
    const { mesh } = this;
    mesh.visible = guarding > 0;
    mesh.scale.setScalar(this.size * (0.35 + 0.65 * guarding + BULGE * jolt));
    mesh.rotation.z = OPENING_TURN * (1 - guarding);
    mesh.material.color.copy(new Color(this.color)).multiplyScalar(guarding * (1 + FLASH * jolt));
  }
}

/** A cog with a radius of 1 that looks along Z. */
function createCog(): BufferGeometry {
  const places: number[] = [];
  const lights: number[] = [];
  const corner = (radius: number, angle: number, light: number) => {
    places.push(Math.cos(angle) * radius, Math.sin(angle) * radius, BEND * radius ** 2);
    lights.push(light, light, light);
  };
  /** A piece of a ring, between two distances from the middle and two angles. */
  const piece = (inner: number, outer: number, from: number, to: number, light: number, outerLight = light) => {
    corner(inner, from, light);
    corner(outer, from, outerLight);
    corner(outer, to, outerLight);
    corner(inner, from, light);
    corner(outer, to, outerLight);
    corner(inner, to, light);
  };
  const step = (Math.PI * 2) / TEETH;
  for (let i = 0; i < TEETH; i++) {
    const angle = i * step;
    piece(0.8, 0.88, angle, angle + step, RIM_LIGHT);
    piece(0.88, 1, angle + step * 0.25, angle + step * 0.75, RIM_LIGHT);
    piece(0.27, 0.31, angle, angle + step, SPOKE_LIGHT * 1.5);
    piece(0.31, 0.8, angle, angle + step, 0, GLASS_LIGHT * 3);
    piece(0, 0.8, angle, angle + step, GLASS_LIGHT);
  }
  for (let i = 0; i < SPOKES; i++) {
    const angle = (i / SPOKES) * Math.PI * 2;
    piece(0.31, 0.8, angle - 0.035, angle + 0.035, SPOKE_LIGHT);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(lights, 3));
  return geometry;
}
