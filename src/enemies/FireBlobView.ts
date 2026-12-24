import {
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type BufferGeometry,
  type Vector3,
} from 'three';
import type { FireColors } from './FireBlob';

/** Flames reach this far from the middle, compared to the radius of the ball. */
const FLAME_REACH = 2.6;

/** The ball wobbles a little, so that it looks like fire and not like a solid. */
const BALL_VERTEX_SHADER = `
  uniform float time;
  varying vec3 facing;
  varying vec3 toEye;
  void main() {
    float wave = sin(position.x * 5.0 + time * 7.0) * sin(position.y * 6.0 - time * 9.0)
      + sin(position.z * 5.0 + time * 6.0) * 0.5;
    vec4 seen = modelViewMatrix * vec4(position * (1.0 + 0.05 * wave), 1.0);
    facing = normalMatrix * normalize(position);
    toEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;
/** Bright where the ball faces you, red around the edge, from wherever you look. */
const BALL_FRAGMENT_SHADER = `
  uniform float time;
  uniform vec3 center;
  uniform vec3 rim;
  varying vec3 facing;
  varying vec3 toEye;
  void main() {
    float middle = dot(normalize(facing), normalize(toEye));
    middle += 0.04 * sin(time * 11.0 + facing.y * 9.0);
    gl_FragColor = vec4(mix(rim, center, smoothstep(0.45, 0.85, middle)), 1.0);
    #include <colorspace_fragment>
  }
`;

/** A flat square behind the ball that always faces you. `place` is measured in radii. */
const LICKS_VERTEX_SHADER = `
  varying vec2 place;
  varying vec2 up;
  void main() {
    place = position.xy;
    up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy;
    vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    middle.xy += position.xy * length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * middle;
  }
`;
/**
 * Each lick grows out of the edge, sweeps upwards, comes loose and fades. Then it starts
 * again at another place. `life` goes from 0 to 1, and `height` from its root to its tip.
 */
const LICKS_FRAGMENT_SHADER = `
  const int LICKS = 18;
  uniform float time;
  uniform vec3 lickBase;
  uniform vec3 lickTip;
  varying vec2 place;
  varying vec2 up;

  float random(float seed) {
    return fract(sin(seed * 12.9898) * 43758.5453);
  }

  void main() {
    vec4 fire = vec4(0.0);
    for (int i = 0; i < LICKS; i++) {
      float lick = float(i);
      float age = time * (1.6 + 1.6 * random(lick)) + 10.0 * random(lick + 50.0);
      float life = fract(age);
      float seed = lick * 7.3 + floor(age) * 3.7;

      float angle = 6.2832 * (lick + random(seed)) / float(LICKS);
      vec2 outwards = vec2(cos(angle), sin(angle));
      vec2 along = normalize(outwards + up * 1.1 + vec2(0.001));
      float size = (0.55 + 0.75 * random(seed + 1.0)) * sqrt(life);
      vec2 offset = place - outwards * (0.85 + 0.35 * life * life);

      float height = dot(offset, along) / size;
      if (height < 0.0 || height > 1.0) continue;
      float side = along.x * offset.y - along.y * offset.x;
      side += 0.13 * height * sin(height * 5.0 - time * 13.0 + lick * 2.0);
      float width = 0.27 * (1.0 - life * 0.6) * sin(3.1416 * pow(1.0 - height, 1.6) * 0.8 + 0.05);
      float strength = smoothstep(0.0, 0.4, 1.0 - abs(side) / max(width, 0.001));
      strength *= 1.0 - smoothstep(0.55, 1.0, life);
      if (strength > fire.a) {
        fire = vec4(mix(lickBase, lickTip, smoothstep(0.15, 0.8, height)), strength);
      }
    }
    if (fire.a < 0.02) discard;
    gl_FragColor = fire;
    #include <colorspace_fragment>
  }
`;

/** What it draws: a fire blob, or a dummy of one. */
export interface FireBall {
  readonly alive: boolean;
  readonly radius: number;
  drawPosition(blend: number): Vector3;
}

/** Draws a fire blob. The flame licks come and go by themselves, however the blob moves. */
export class FireBlobView {
  readonly group = new Group();
  /** Starts anywhere, so that the blobs do not all flicker alike. */
  private readonly time = { value: Math.random() * 50 };

  constructor(
    private readonly blob: FireBall,
    colors: FireColors,
  ) {
    const licks = this.addMesh(
      new PlaneGeometry(FLAME_REACH * 2, FLAME_REACH * 2),
      new ShaderMaterial({
        vertexShader: LICKS_VERTEX_SHADER,
        fragmentShader: LICKS_FRAGMENT_SHADER,
        uniforms: {
          time: this.time,
          lickBase: { value: new Color(colors.lickBase) },
          lickTip: { value: new Color(colors.lickTip) },
        },
        transparent: true,
        depthWrite: false,
      }),
    );
    // It turns towards you on the graphics card, where three.js cannot see it.
    licks.frustumCulled = false;
    this.addMesh(
      new IcosahedronGeometry(1, 3),
      new ShaderMaterial({
        vertexShader: BALL_VERTEX_SHADER,
        fragmentShader: BALL_FRAGMENT_SHADER,
        uniforms: {
          time: this.time,
          center: { value: new Color(colors.center) },
          rim: { value: new Color(colors.rim) },
        },
      }),
    );
  }

  update(blend: number, seconds: number): void {
    const { blob, group } = this;
    this.time.value += seconds;
    group.visible = blob.alive;
    group.position.copy(blob.drawPosition(blend));
    group.scale.setScalar(blob.radius);
  }

  private addMesh(shape: BufferGeometry, material: ShaderMaterial): Mesh {
    const mesh = new Mesh(shape, material);
    this.group.add(mesh);
    return mesh;
  }
}
