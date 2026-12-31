import { MathUtils, Vector3, type PerspectiveCamera } from 'three';

/** What great speed does to the picture. */
export interface Warp {
  /** From 0 (nothing) to 1. */
  strength: number;
  /** The point on the screen that everything flies away from. From 0 to 1, from the left and from below. */
  center: { x: number; y: number };
  /** How far the streaks have flown. */
  way: number;
}

/** Below this strength you would not see it. */
const LEAST = 0.004;
/** The streaks fly this much per second, at the least and at the most. */
const STREAK_SPEED = [1.3, 3.4];
/** Seen from the side, the point would be endlessly far away. */
const FURTHEST = 1.6;

/** Works out the warp of each picture. Without graphics, so tests can run it. */
export class SpeedWarp {
  private strength = 0;
  private way = 0;

  /** `wanted` is from 0 to 1. It comes and goes softly, but quicker if `suddenly`. */
  update(wanted: number, suddenly: boolean, seconds: number): void {
    this.strength = MathUtils.damp(this.strength, wanted, suddenly ? 14 : 5, seconds);
    if (wanted === 0 && this.strength < LEAST) this.strength = 0;
    this.way = (this.way + MathUtils.lerp(STREAK_SPEED[0], STREAK_SPEED[1], this.strength) * seconds) % 1000;
  }

  clear(): void {
    this.strength = 0;
  }

  get amount(): number {
    return this.strength;
  }

  /** Null if there is none. Call when the camera is in place. */
  seenFrom(camera: PerspectiveCamera, velocity: Vector3): Warp | null {
    if (this.strength < LEAST) return null;
    const way = velocity.clone().applyQuaternion(camera.quaternion.clone().invert());
    // If you fly backwards, everything flies together instead of apart.
    const back = way.z > 0;
    if (back) way.negate();
    const height = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const depth = Math.max(1e-3, -way.z);
    const across = (side: number, size: number) => 0.5 + 0.5 * MathUtils.clamp(side / depth / size, -FURTHEST, FURTHEST);
    const center = velocity.lengthSq() < 1 ? { x: 0.5, y: 0.5 } : { x: across(way.x, height * camera.aspect), y: across(way.y, height) };
    return { strength: this.strength, center, way: back ? -this.way : this.way };
  }
}

/**
 * For the last step to the screen. `warped` is the picture, stretched and blurred towards its edges. `streaks` are lines
 * of light that fly past. Both leave the middle of the screen alone, where you aim. `spot` is the place in the picture that this pixel shows.
 */
export const WARP_SHADER = `
  uniform float warp;
  uniform vec2 warpCenter;
  uniform float warpWay;
  uniform float aspect;

  float random(vec2 seed) {
    return fract(sin(dot(seed, vec2(127.1, 311.7))) * 43758.5453);
  }

  /** From 0 in the middle of the screen to 1 in its corners. */
  float outside() {
    vec2 away = (spot - 0.5) * vec2(aspect, 1.0);
    return smoothstep(0.2, 0.95, length(away) / (0.5 * length(vec2(aspect, 1.0))));
  }

  vec3 warped() {
    vec2 away = spot - warpCenter;
    float edge = outside() * warp;
    vec2 step = clamp(away, -0.8, 0.8) * edge * 0.026;
    // Every pixel starts somewhere else, so you see a blur and not copies.
    float start = random(gl_FragCoord.xy);
    vec2 from = spot - away * edge * 0.09;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 10; i++) {
      vec2 at = from - step * (float(i) + start);
      // The colours come apart a little.
      vec2 apart = step * 0.7;
      sum += vec3(texture2D(picture, at + apart).r, texture2D(picture, at).g, texture2D(picture, at - apart).b);
    }
    return sum / 10.0;
  }

  vec3 streaks() {
    vec2 away = (spot - warpCenter) * vec2(aspect, 1.0);
    float distance = max(length(away), 0.001);
    float turn = atan(away.y, away.x) / 6.2831853 + 0.5;
    float light = 0.0;
    for (int layer = 0; layer < 2; layer++) {
      float lanes = layer == 0 ? 90.0 : 150.0;
      float lane = floor(turn * lanes);
      vec2 seed = vec2(lane, float(layer) * 17.0);
      // In a logarithm of the distance they fly at an even speed, as they would in space.
      float flight = log(distance) * 0.75 - warpWay * (0.7 + 0.6 * random(seed)) + random(seed + 3.0) * 20.0;
      float along = fract(flight);
      float wanted = step(random(vec2(lane, floor(flight)) + seed), 0.1 + 0.3 * warp);
      float across = abs(fract(turn * lanes) - 0.5) * 2.0;
      // Bright at the front, and thin at the end.
      float size = 0.16 + 0.34 * along;
      light += wanted * smoothstep(size, 0.0, across) * smoothstep(0.35, 0.95, along) * smoothstep(1.0, 0.97, along);
    }
    float seen = outside();
    return vec3(0.82, 0.93, 1.0) * light * seen * (0.3 + 0.55 * warp) * smoothstep(0.0, 0.25, warp);
  }
`;
