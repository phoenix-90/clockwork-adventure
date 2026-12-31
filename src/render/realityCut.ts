import { MathUtils, type PerspectiveCamera, type Vector3 } from 'three';

/** What a cut through reality does to the picture. */
export interface RealityCut {
  /** From 0 to 1: how far everything has gone quiet and grey. */
  hush: number;
  /** The line of the cut, or null while there is none. */
  line: {
    /** A point on it, from 0 to 1 from the left and from below, and its way, with length 1 on the screen. */
    center: { x: number; y: number };
    way: { x: number; y: number };
    /** From 0 to 1: how far it has come across the screen, and how bright it is. */
    spread: number;
    light: number;
    /** How far both halves of the picture have moved along the line, and away from it, as shares of its height. */
    slide: number;
    gap: number;
    /** From 0 to 1: the light when they snap back. */
    burst: number;
  } | null;
}

/** The line itself, seen from the mech, and when it opened. */
export interface CutLine {
  point: Vector3;
  across: Vector3;
  age: number;
}

/** Seconds until the line is all the way across, and until both halves have moved. */
const SPREAD = 0.07;
const SLIDES = [0.09, 0.24];
/** How far they move, and how far they come apart. */
const SLIDE = 0.06;
const GAP = 0.008;
/** They snap back this quickly. */
const SNAP = 0.06;
/** Once this many seconds have passed since the snap, nothing is left. */
const FADED = 0.8;

/** `snap` is how many seconds after the cut the world snaps back. Null if there is nothing to show. */
export function realityCutAt(hush: number, line: CutLine | null, snap: number, camera: PerspectiveCamera): RealityCut | null {
  if (!line || line.age > snap + FADED) return hush > 0 ? { hush: hush ** 0.6, line: null } : null;
  const { age } = line;
  const after = age - snap;
  const { clamp, smoothstep } = MathUtils;
  const open = after < 0 ? smoothstep(age, SLIDES[0], SLIDES[1]) : Math.max(0, 1 - after / SNAP);
  return {
    hush: after < 0 ? 1 : Math.max(0, 1 - after / 0.18),
    line: {
      ...onScreen(line, camera),
      spread: clamp(age / SPREAD, 0, 1),
      light: after < 0 ? 1 : Math.exp(-after * 7),
      slide: SLIDE * open * (1 + 0.3 * Math.min(1, age / snap)),
      gap: GAP * open,
      burst: after < 0 ? 0.22 * Math.max(0, 1 - age / 0.1) : 0.6 * Math.exp(-after * 7),
    },
  };
}

/** Where the line is on the screen. If it is behind you, it goes through the middle. */
function onScreen({ point, across }: CutLine, camera: PerspectiveCamera): { center: { x: number; y: number }; way: { x: number; y: number } } {
  const seen = point.clone().applyMatrix4(camera.matrixWorldInverse);
  const step = across.clone().transformDirection(camera.matrixWorldInverse);
  const height = Math.tan(MathUtils.degToRad(camera.fov / 2));
  const flat = (x: number, y: number) => ({ x: x / Math.hypot(x, y), y: y / Math.hypot(x, y) });
  if (seen.z > -1) return { center: { x: 0.5, y: 0.5 }, way: flat(step.x || 1, step.y) };
  const depth = -seen.z;
  const [x, y] = [seen.x / depth, seen.y / depth];
  // How the place on the screen changes when you go along the line.
  const way = flat(step.x + x * step.z || 1e-6, step.y + y * step.z);
  return { center: { x: 0.5 + (0.5 * x) / height / camera.aspect, y: 0.5 + (0.5 * y) / height }, way };
}

/**
 * For the last step to the screen. `cutAt` moves both halves of the picture apart along the line. `cutLight` draws the
 * line, and `quiet` takes the colours away.
 */
export const REALITY_CUT_SHADER = `
  uniform float cutHush;
  uniform vec2 cutCenter;
  uniform vec2 cutWay;
  uniform vec4 cutShape; // spread, light, slide, gap
  uniform float cutBurst;

  /** How far a point is from the line, and how far along it, in heights of the screen. */
  vec2 fromCut(vec2 point) {
    vec2 away = (point - cutCenter) * vec2(aspect, 1.0);
    return vec2(dot(away, vec2(-cutWay.y, cutWay.x)), dot(away, cutWay));
  }

  vec2 cutAt(vec2 point) {
    float side = fromCut(point).x < 0.0 ? -1.0 : 1.0;
    vec2 move = cutWay * cutShape.z * side - vec2(-cutWay.y, cutWay.x) * cutShape.w * side;
    vec2 moved = point + move / vec2(aspect, 1.0);
    // Past the edge of the picture it goes back, so that there is always something to see.
    return 1.0 - abs(1.0 - abs(moved));
  }

  vec3 quiet(vec3 color) {
    float grey = dot(color, vec3(0.3, 0.55, 0.15));
    float edge = smoothstep(0.25, 0.8, length((place - 0.5) * vec2(1.1, 1.0)));
    return mix(color, vec3(0.5, 0.58, 0.78) * grey * (1.0 - 0.6 * edge), 0.8 * cutHush);
  }

  vec3 cutLight(vec3 color) {
    if (cutShape.y <= 0.0) return color;
    vec2 at = fromCut(place);
    // It comes from one end of the screen to the other, and is thin at its tip.
    float reached = mix(-1.6, 1.6, cutShape.x) - at.y;
    float there = smoothstep(0.0, 0.25, reached) + step(1.0, cutShape.x);
    float far = abs(at.x);
    // Between both halves there is nothing.
    color = mix(color, vec3(0.01, 0.0, 0.03), smoothstep(cutShape.w, cutShape.w * 0.6, far) * step(0.0001, cutShape.w));
    float rim = abs(far - cutShape.w * 0.75);
    float core = exp(-rim * rim / 0.0000050) + exp(-far * far / 0.0000060) * step(cutShape.w, 0.0015);
    vec3 light = vec3(1.0) * core * 1.5 + vec3(0.42, 0.78, 1.0) * exp(-far / 0.012) * 0.75 + vec3(0.25, 0.45, 1.0) * exp(-far / 0.07) * 0.22;
    return color + light * clamp(there, 0.0, 1.0) * cutShape.y;
  }
`;
