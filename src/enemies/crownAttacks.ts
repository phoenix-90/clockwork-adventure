import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { ShockWave } from './ShockWave';

/** What the Crown Engine sends out. All of it hits only the mech. */

/** Something that flies in an arc and explodes where it lands: a shell of its cannons, or fire. */
export interface Shell {
  kind: 'cannon' | 'fire';
  from: Vector3;
  to: Vector3;
  /** In seconds. Below 0 it has not been fired yet. */
  age: number;
  flightTime: number;
  height: number;
}

/** A piston that shoots out of the sand after a warning. */
export interface Piston {
  at: Vector3;
  /** In seconds. Below 0 you do not see its circle yet. */
  age: number;
  /** Only for show, in a cut scene. */
  harmless: boolean;
}

/** One of its saws. It flies past you in a curve, and comes back. */
export interface Saw {
  side: -1 | 1;
  from: Vector3;
  to: Vector3;
  /** Where you were when it was thrown, and when it turned. It flies in a curve through this place. */
  through: Vector3;
  /** It goes out up to 1, and back up to 2. Below 0 it has not been thrown yet. */
  way: number;
  position: Vector3;
  previous: Vector3;
  /** On the way out and on the way back, each saw hurts only once. */
  hasHurt: boolean;
}

/** How far a saw swings out to the side, as a share of its way. */
const SAW_CURVE = 0.16;

/** The hook on its chain. */
export interface Hook {
  from: Vector3;
  ahead: Vector3;
  /** How far it is out, in metres. */
  out: number;
  previousOut: number;
  phase: 'flies' | 'returns';
  caught: boolean;
}

/** Share of the arc in which a shell is, and where. `later` is in seconds. */
export function shellAt({ from, to, age, flightTime, height }: Shell, later = 0): Vector3 {
  const share = MathUtils.clamp((age + later) / flightTime, 0, 1);
  const place = from.clone().lerp(to, share);
  place.y += height * 4 * share * (1 - share);
  return place;
}

/** Where a saw is on its way: a wide curve out, and another one back to the hand that threw it. */
export function sawAt({ side, from, to, through, way }: Pick<Saw, 'side' | 'from' | 'to' | 'through' | 'way'>, home: Vector3): Vector3 {
  const out = way < 1;
  // It hangs in the air for a moment where it turns.
  const share = out ? Math.sin((way * Math.PI) / 2) : 1 - Math.cos((Math.min(1, way - 1) * Math.PI) / 2);
  const [start, end] = out ? [from, to] : [to, home];
  const line = end.clone().sub(start);
  // On the way back it comes from the other side.
  const across = new Vector3(-line.z, 0, line.x).normalize();
  const target = through.clone().sub(start);
  const meets = MathUtils.clamp(target.dot(line) / line.lengthSq(), 0.15, 0.85);
  const before = share < meets;
  const part = before ? share / meets : (share - meets) / (1 - meets);
  const aside = target.dot(across) * (before ? Math.sin((part * Math.PI) / 2) : Math.cos((part * Math.PI) / 2));
  const curve = side * SAW_CURVE * line.length() * Math.sin(part * Math.PI) * (before ? 1 : -0.4);
  return start.clone().addScaledVector(line, share).addScaledVector(across, aside + curve);
}

/** Where the hook is. A different `out` is for a moment between two steps. */
export const hookTip = ({ from, ahead, out }: Pick<Hook, 'from' | 'ahead' | 'out'>): Vector3 => from.clone().addScaledVector(ahead, Math.max(0, out));

/**
 * Hits the mech if it is this near to a point on the floor, and its feet are lower than `height`. The push goes away from
 * the point. Returns false if it missed.
 */
export function hitGiant({ giant }: Battlefield, point: Vector3, { radius, height, damage, push }: { radius: number; height: number; damage: number; push: number }): boolean {
  if (!giant) return false;
  const away = giant.position.clone().sub(point);
  if (away.y > height) return false;
  away.y = 0;
  if (away.length() > radius) return false;
  if (away.lengthSq() < 0.01) away.set(0, 0, 1);
  return giant.takeHit(damage, away.setLength(push).setY(push * 0.3));
}

/** A ring over the floor that hits the mech. Jump over it. */
export class GiantWave extends ShockWave {
  protected override hurt(): void {
    const { battlefield, center, radius, tuning } = this;
    const feet = battlefield.giant?.position;
    if (this.hasHurt || !feet) return;
    const distance = Math.hypot(feet.x - center.x, feet.z - center.z);
    if (Math.abs(distance - radius) > tuning.thickness || feet.y - center.y > tuning.height) return;
    this.hasHurt = hitGiant(battlefield, center, { ...tuning, radius: Infinity });
  }
}
