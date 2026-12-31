import {
  BoxGeometry,
  CircleGeometry,
  Group,
  MathUtils,
  Mesh,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import type { PortalData, Triple } from '../world/roomData';
import { boxShape, cogShape } from '../world/shapes';

/** The middle of the ring, and its size, in metres. */
const MIDDLE = 2.78;
const RADIUS = 2.15;
const LIGHT = '#6fdcff';
/** From the wall to the light. */
const FRONT = 0.1;
/** The cogs on the ring: where, how large, how many teeth, and how many degrees they turn in a second. */
const COGS: readonly { at: Triple; radius: number; teeth: number; spin: number; material: string }[] = [
  { at: [0, MIDDLE + RADIUS + 0.12, 0.22], radius: 0.62, teeth: 12, spin: 34, material: 'copper' },
  { at: [-1.98, 1.12, 0.22], radius: 0.78, teeth: 14, spin: -26, material: 'copper' },
  { at: [1.98, 1.12, 0.22], radius: 0.78, teeth: 14, spin: 26, material: 'copper' },
  { at: [-2.52, 1.98, 0.16], radius: 0.42, teeth: 9, spin: 44, material: 'dark bronze' },
  { at: [2.52, 1.98, 0.16], radius: 0.42, teeth: 9, spin: -44, material: 'dark bronze' },
];

/** Draws the portals: a brass ring with cogs, and light that is drawn into its middle. */
export class PortalView {
  readonly group = new Group();
  private readonly cogs: { mesh: Mesh; spin: number }[] = [];
  private readonly swirl: ShaderMaterial;

  constructor(
    portals: readonly PortalData[],
    private readonly materials: MaterialLibrary,
  ) {
    this.swirl = createSwirl();
    for (const { at, turn = 0 } of portals) {
      const portal = this.createPortal();
      portal.position.set(...at);
      // It is built looking towards +Z.
      portal.rotation.y = MathUtils.degToRad(turn + 180);
      this.group.add(portal);
    }
  }

  update(seconds: number): void {
    this.swirl.uniforms.time.value += seconds;
    for (const { mesh, spin } of this.cogs) mesh.rotateZ(MathUtils.degToRad(spin) * seconds);
  }

  private createPortal(): Group {
    const portal = new Group();
    const ring = (radius: number, thickness: number, z: number) => new TorusGeometry(radius, thickness, 12, 56).translate(0, MIDDLE, z);
    const block = (size: Triple, at: Triple) => boxShape(size).translate(...at);
    const rivets: BufferGeometry[] = [];
    const clamps: BufferGeometry[] = [];
    for (let hour = 0; hour < 12; hour++) {
      const angle = (hour / 12) * Math.PI * 2;
      // Like the hours on a clock.
      clamps.push(new BoxGeometry(0.2, 0.62, 0.5).translate(0, RADIUS + 0.06, FRONT).rotateZ(angle).translate(0, MIDDLE, 0));
      const between = angle + Math.PI / 12;
      rivets.push(new SphereGeometry(0.07, 8, 6).translate(Math.sin(between) * RADIUS, MIDDLE + Math.cos(between) * RADIUS, FRONT + 0.24));
    }
    const brass = [ring(RADIUS, 0.23, FRONT), block([3.1, 0.2, 0.86], [0, 0.42, 0.12])];
    const bronze = [ring(RADIUS + 0.27, 0.1, FRONT - 0.04), block([3.9, 0.32, 1], [0, 0.16, 0.12]), ...clamps];
    portal.add(this.mesh(brass, 'brass'), this.mesh(bronze, 'dark bronze'), this.mesh([ring(RADIUS - 0.24, 0.06, FRONT + 0.1), ...rivets], 'copper'));

    for (const { at, radius, teeth, spin, material } of COGS) {
      const cog = this.mesh([cogShape({ radius, teeth, thickness: 0.14 }, 'high')], material);
      cog.position.set(...at);
      this.cogs.push({ mesh: cog, spin });
      portal.add(cog);
      const hub = this.mesh([new SphereGeometry(radius * 0.32, 12, 8).scale(1, 1, 0.7)], 'brass');
      hub.position.set(at[0], at[1], at[2] + 0.06);
      portal.add(hub);
    }

    const light = makeGlow(new Mesh(new CircleGeometry(RADIUS - 0.2, 56), this.swirl));
    light.position.set(0, MIDDLE, FRONT);
    const glare = new PointLight(LIGHT, 34, 13);
    glare.position.set(0, MIDDLE, 2);
    portal.add(light, glare);
    return portal;
  }

  private mesh(shapes: BufferGeometry[], material: string): Mesh {
    const mesh = new Mesh(shapes.length > 1 ? mergeGeometries(shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape))) : shapes[0], this.materials.get(material));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Arms of light that turn faster near the middle, with golden sparks between them. */
function createSwirl(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 spot;
      void main() {
        spot = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 spot;
      void main() {
        float out_ = length(spot);
        float angle = atan(spot.y, spot.x);
        float drawn = log(out_ + 0.06) * 3.2;
        float arms = 0.5 + 0.5 * sin(angle * 3.0 + drawn * 2.0 + time * 1.7);
        float threads = 0.5 + 0.5 * sin(angle * 7.0 + drawn * 5.0 + time * 2.9);
        float ripples = 0.5 + 0.5 * sin(out_ * 26.0 + time * 3.4 + angle * 2.0);
        vec3 color = mix(vec3(0.01, 0.06, 0.14), vec3(0.05, 0.42, 0.66), arms);
        color += vec3(0.16, 0.5, 0.6) * pow(threads, 5.0) * (0.35 + 0.65 * arms);
        color += vec3(0.85, 0.5, 0.14) * pow(arms * ripples, 9.0) * smoothstep(0.2, 0.7, out_);
        color += vec3(0.6, 0.9, 1.0) * exp(-out_ * out_ * 16.0);
        color *= 0.75 + 0.25 * smoothstep(1.0, 0.8, out_);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
