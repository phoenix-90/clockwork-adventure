import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import { crosshairHit, type AimRay } from '../physics/aim';
import type { CharacterBody, MovingBox } from '../physics/PhysicsWorld';
import { Dash } from '../player/Dash';
import type { Triple } from '../world/roomData';
import { FINISH } from './finish';
import type { Ground } from './Ground';
import { MechArmor } from './MechArmor';
import { MechArms, type ArmButtons, type MechStance } from './MechArms';
import { LANDINGS, placeAt, STARTS, WayIn, WayOut, type PilotMoment, type Stunt } from './PilotPath';
import type { ArmSide, MechTuning } from './tuning';

/**
 * It is away until you call it. Then it falls from the sky, lands on one knee, and waits there. You hop on its knee
 * and into its chest, drive it, and leap out again.
 */
export type MechPhase = 'away' | 'falling' | 'landing' | 'waiting' | 'boarding' | 'piloted' | 'leaving';

/** What the pilot wants. */
export interface PilotIntent {
  forward: number;
  right: number;
  yaw: number;
  sprint: boolean;
  /** The key went down in this step. */
  jump: boolean;
  /** The key is held, to fly up. */
  rise?: boolean;
  /** Held to fly down. */
  crouch: boolean;
  /** The key went down in this step. */
  dash?: boolean;
  aim: AimRay;
}

/** Why it does not come: you are in it, or it is on its way already. */
export type CallAnswer = 'near' | 'field' | 'busy';

const UP = new Vector3(0, 1, 0);
/** Seconds to kneel down or to stand up. */
const KNEEL_SECONDS = 1;
/** Seconds that it stays bent after a jump. */
export const LANDING_SECONDS = 0.55;
/** It never lands nearer to you than this. */
const SAFE_DISTANCE = 25;
/** If there is no space in front of you, it tries these directions, and then other distances, as shares. */
const DISTANCES = [1, 0.8, 1.25, 0.62, 1.6];
const DIRECTIONS = [0, 40, -40, 80, -80, 130, -130, 180].map(MathUtils.degToRad);
/** Its height follows the ground at this speed, in m/s, so that it does not jump up on a step. */
const FOLLOW_SPEED = 17;
/** On a slope it needs more, the faster it is. This is a share of its speed. */
const FOLLOW_SHARE = 0.6;
/** In a dash it hits what is in its way once for so many metres. */
const RAM_DISTANCE = 9;
/** A dash ends at a wall that leaves it less than this share of its speed. */
const BLOCKED = 0.35;
/** How far it leans into a turn while it runs: this much of the speed of the turn, up to a limit, in radians. */
const BANK = { share: 0.13, most: 0.2 };
/** It sprints from this speed on while you hold the key, and without the key until it is slower than this share of its top speed. */
const SPRINT = { from: 2, until: 0.5 };
/** It pushes itself off hard until about this share of its top speed, and is upright at the other one. */
const PUSH = [0.4, 0.95];
/** Below this speed it does not lean all the way, in m/s. */
const LEANS_FROM = 6;
/** Where the ground is this much lower, it falls. */
const LEDGE = 2.5;
/** Its hips, which it leans around while it flies, and from there to its eyes. */
const HIPS = 12.4;
/** A foot never lands further ahead than this. */
const FOOT_AHEAD = 4.4;
/** Below this speed its feet stay on the ground. */
const STANDING_SPEED = 1.5;
/** Where a foot comes down, from the middle to the side. */
const FOOT_SIDE = 2.2;
/** What you bump into while it kneels: its feet, its knee and its body. The middle of each, and its size. */
const SOLID_PARTS: { at: Triple; size: Triple }[] = [
  { at: [2.2, 2.5, -4.4], size: [3, 5, 4] },
  { at: [-2.2, 2.5, 0], size: [3, 5, 3] },
  { at: [-2.2, 1.2, 5], size: [3, 2.4, 4] },
  { at: [0, 10.5, 0], size: [5.5, 9, 5] },
];
/** Somebody taller than this stops it, as long as they stand. */
const TALL = 6;

/** The rules of the Eva: unit zx. It has no graphics, so tests can run it directly. */
export class Mech {
  phase: MechPhase = 'away';
  /** Seconds since the phase began. */
  age = 0;
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  yaw = 0;
  grounded = true;
  /** From 0 (it stands) to 1 (it is on one knee). */
  kneel = 0;
  /** From 0 to 1 and again: one step with the left foot at 0, and one with the right foot at a half. */
  cycle = 0;
  /** Seconds since it came down from a jump, and what is left before it leaves the ground. */
  landedFor = Infinity;
  windup: number | null = null;
  /** True while its jets carry it. */
  flying = false;
  /** False while its jets cannot carry it, in the last fight. They still push it in a dash. */
  canFly = true;
  /** From 0 (off) to 1 (all the way up): how hard the jets work. */
  thrust = 0;
  /** A burst of its jets. In a jump there is only one, but while it flies there is always another. */
  readonly dash: Dash;
  /** How far it leans ahead and to the right while it runs, flies or dashes, in radians. */
  readonly lean = { ahead: 0, right: 0 };
  /** True from the start of a sprint until it slows down. Jumps and dashes do not end it, but its jets do. */
  sprints = false;
  /** From 0 to 1: how hard it pushes itself off at the start of a sprint, deep down like a sprinter. */
  push = 0;
  /** The height of whatever is below it. */
  floor = 0;
  readonly aimPoint = new Vector3();
  readonly arms: MechArms;
  /** Null where nothing can hurt it, which is everywhere but in the last arena. */
  armor: MechArmor | null = null;
  /** True from the moment it is destroyed until it gets up again. */
  down = false;

  private readonly previousPosition = new Vector3();
  private previousYaw = 0;
  private previousKneel = 0;
  private previousAge = 0;
  private readonly previousLean = { ahead: 0, right: 0 };
  /** Metres of this dash until it hits again. */
  private untilRam = 0;
  /** Seconds since it left the ground. */
  private airAge = 0;
  /** Seconds since the last cut scene began, or null while there is none. */
  private finishAge: number | null = null;
  private wayIn: WayIn | null = null;
  private wayOut: WayOut | null = null;
  private readonly parts: MovingBox[];
  private partsSolid = SOLID_PARTS.map(() => false);

  constructor(
    readonly tuning: MechTuning,
    private readonly battlefield: Battlefield,
    readonly ground: Ground,
  ) {
    this.arms = new MechArms(tuning, battlefield, ground);
    this.dash = new Dash(tuning.dash);
    this.parts = SOLID_PARTS.map(({ size }) => {
      const box = battlefield.physics.addMovingBox(new Vector3(0, -500, 0), new Vector3(...size));
      box.setSolid(false);
      return box;
    });
    this.reset();
  }

  /** True while the player is in it, or on the way in or out. */
  get occupied(): boolean {
    return this.phase === 'boarding' || this.phase === 'piloted' || this.phase === 'leaving';
  }

  /** True while the player is inside its chest, where nobody sees them. */
  get hidesPilot(): boolean {
    if (this.phase === 'boarding') return this.age > (this.wayIn?.hidden ?? 0);
    return this.phase === 'piloted' || (this.phase === 'leaving' && this.age < (this.wayOut?.shown ?? 0) - 0.4);
  }

  /** From 0 to 1: how far its chest is open. */
  get open(): number {
    if (this.phase === 'boarding') return this.wayIn?.open(this.age) ?? 0;
    if (this.phase === 'leaving') return this.wayOut?.open(this.age) ?? 0;
    return 0;
  }

  /** Where the pilot lands on the way out. */
  get landing(): Vector3 {
    return this.wayOut?.landing ?? this.position;
  }

  /** From 0 to 1: how far the light in its eye is on. */
  get awake(): number {
    if (this.down) return 0;
    if (this.finishAge !== null) return MathUtils.smoothstep(this.finishAge, FINISH.wakes, FINISH.wakes + 0.6);
    if (this.phase === 'landing') return MathUtils.smoothstep(this.age, this.tuning.arrival.riseTime - 0.9, this.tuning.arrival.riseTime);
    return this.phase === 'away' || this.phase === 'falling' ? 0 : 1;
  }

  /** From 0 to 1 and back: how much its eyes flare up in the last cut scene. */
  get flare(): number {
    const since = (this.finishAge ?? 0) - FINISH.wakes - 0.45;
    return since > 0 ? Math.min(1, since * 10) * Math.exp(-since * 1.6) : 0;
  }

  /** True while it dashes, also in the last cut scene. */
  get rushes(): boolean {
    const age = this.finishAge ?? 0;
    return this.dash.active || (age >= FINISH.dashes && age < FINISH.pierces);
  }

  /** The speed over the ground, in m/s. */
  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** From 0 (it walks) to 1 (it runs as fast as it can). */
  get sprinting(): number {
    const { walkSpeed, runSpeed } = this.tuning;
    return this.grounded ? MathUtils.clamp((this.speed - walkSpeed) / (runSpeed - walkSpeed), 0, 1) : 0;
  }

  /** Metres from one step to the next at this speed. */
  get stride(): number {
    const [slow, fast] = this.tuning.strideLength;
    return MathUtils.lerp(slow, fast, this.sprinting);
  }

  get chest(): Vector3 {
    return this.position.clone().setY(this.position.y + this.tuning.chestHeight - this.kneel * this.tuning.kneelDrop);
  }

  /** What the pilot does on the way in or out, or null while they are not on the way. */
  stunt(blend: number): Stunt | null {
    const age = MathUtils.lerp(this.previousAge, this.age, blend);
    if (this.phase === 'boarding') return this.wayIn?.at(age) ?? null;
    if (this.phase === 'leaving') return this.wayOut?.at(age) ?? null;
    return null;
  }

  /**
   * How far the picture has left the eyes of the player for the camera that films the way in or out, from 0 to 1.
   * Null while nobody is on the way.
   */
  filmShare(blend: number): number | null {
    const age = MathUtils.lerp(this.previousAge, this.age, blend);
    const { smootherstep } = MathUtils;
    if (this.phase === 'boarding' && this.wayIn) return smootherstep(age, 0, 0.5) * (1 - smootherstep(age, this.wayIn.closes + 0.2, this.wayIn.done));
    if (this.phase === 'leaving' && this.wayOut) return smootherstep(age, 0, 0.9) * (1 - smootherstep(age, this.wayOut.rises, this.wayOut.done));
    return null;
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  drawYaw(blend: number): number {
    return this.previousYaw + turnBetween(this.previousYaw, this.yaw) * blend;
  }

  /** Where the pilot looks from while the view is the one of the mech, or null. */
  ride(blend: number): Vector3 | null {
    if (!this.hasView) return null;
    const { eyeHeight, kneelDrop } = this.tuning;
    const kneel = MathUtils.lerp(this.previousKneel, this.kneel, blend);
    const ahead = MathUtils.lerp(this.previousLean.ahead, this.lean.ahead, blend);
    const right = MathUtils.lerp(this.previousLean.right, this.lean.right, blend);
    const eyes = new Vector3(Math.sin(right), Math.cos(right) * Math.cos(ahead), -Math.cos(right) * Math.sin(ahead));
    eyes.multiplyScalar(eyeHeight - HIPS).setY(eyes.y + HIPS);
    eyes.applyAxisAngle(UP, this.drawYaw(blend)).add(this.drawPosition(blend));
    eyes.y -= MathUtils.smoothstep(kneel, 0, 1) * kneelDrop;
    return eyes;
  }

  /** Calls it. If you are not in the field, it comes to the landing place there. */
  call(player: Vector3, yaw: number): CallAnswer {
    const { phase, ground, tuning } = this;
    if (phase === 'falling' || phase === 'landing' || this.occupied) return 'busy';
    const near = ground.contains(player);
    const place = near ? this.placeNear(player, yaw) : new Vector3(...ground.field.landing);
    this.stopFlying();
    this.floor = place.y;
    this.position.copy(place);
    this.yaw = Math.atan2(place.x - player.x, place.z - player.z);
    this.position.y = place.y + tuning.arrival.from;
    this.velocity.set(0, 0, 0);
    this.kneel = 0;
    this.grounded = false;
    this.enter('falling');
    this.remember();
    this.battlefield.events.emit({ type: 'mechFalls', point: place });
    return near ? 'near' : 'field';
  }

  /** True if the player could get in from here. */
  canBoard(player: Vector3): boolean {
    const { position, tuning } = this;
    return this.phase === 'waiting' && Math.abs(player.y - position.y) < 4 && Math.hypot(player.x - position.x, player.z - position.z) < tuning.reach;
  }

  board(player: Vector3): void {
    if (!this.canBoard(player)) return;
    this.wayIn = new WayIn(this.tuning.boarding, this.kneeling, player, this.firstWithFloor(STARTS));
    this.enter('boarding');
    this.emit('mechOpens', this.chest);
  }

  /** Lets the pilot out. In the air and in deep water that has to wait. */
  leave(): boolean {
    if (this.phase !== 'piloted' || !this.grounded || this.windup !== null || this.dash.active) return false;
    const landing = this.firstWithFloor(LANDINGS);
    if (this.ground.waterAbove(landing) !== null && this.ground.isDeadly(landing)) return false;
    this.velocity.set(0, 0, 0);
    this.position.y = this.floor;
    this.wayOut = new WayOut(this.tuning.leaving, this.kneeling, landing);
    this.enter('leaving');
    this.arms.interrupt();
    this.emit('mechOpens', this.chest);
    return true;
  }

  /** Where the feet of the pilot are. */
  get seat(): Vector3 {
    return this.stunt(1)?.position ?? this.position.clone();
  }

  switchWeapon(side: ArmSide): void {
    if (this.phase === 'piloted') this.arms.switchWeapon(side, this.chest);
  }

  /** Takes the dagger in both hands, or puts it away. */
  toggleDagger(): void {
    if (this.phase === 'piloted') this.arms.toggleDagger(this.chest);
  }

  step(dt: number, intent: PilotIntent, buttons: ArmButtons, player: CharacterBody): void {
    this.remember();
    this.age += dt;
    this.landedFor += dt;
    this.armor?.step(dt);
    const { arrival } = this.tuning;
    if (this.phase === 'falling') this.fall();
    if (this.phase === 'landing' && this.age >= arrival.riseTime) this.enter('waiting');
    if (this.phase === 'landing' && this.age - dt < arrival.riseTime - 0.9 && this.age >= arrival.riseTime - 0.9) this.emit('mechWakes', this.chest);
    this.guidePilot();
    this.bendKnee(dt);
    this.setSolid();

    const driven = this.phase === 'piloted';
    if (driven) this.aim(intent.aim, player);
    // While you get in or out, it kneels on its spot.
    if (driven) this.drive(dt, intent);
    else {
      this.sprints = false;
      this.pushOff(dt, false);
      this.leanInto(dt);
    }
    const stance: MechStance | null = driven && !this.down ? { position: this.position, yaw: this.yaw, chest: this.chest, aimPoint: this.aimPoint, dashes: this.dash.active } : null;
    this.arms.step(dt, buttons, stance, this.sprints);
  }

  /** From here on it can be hurt. */
  makeVulnerable(): void {
    this.armor = new MechArmor(this.tuning.armor);
  }

  /** Somebody as big as the mech hits it. Returns false if that does nothing now. */
  takeHit(damage: number, push: Vector3): boolean {
    if (this.phase !== 'piloted' || !this.armor?.takeHit(damage)) return false;
    this.velocity.add(push);
    if (push.y > 0) this.grounded = false;
    this.windup = null;
    this.battlefield.events.emit({ type: this.armor.empty ? 'mechBreaks' : 'mechHurt', point: this.chest });
    if (this.armor.empty) this.breakDown();
    return true;
  }

  /** Puts it on the ground at a place, also while somebody drives it. */
  placeAt(place: Vector3, yaw: number): void {
    this.stopFlying();
    this.floor = this.ground.below(place.clone().setY(place.y + 1));
    this.position.copy(place).setY(this.floor);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.grounded = true;
    this.windup = null;
    this.landedFor = Infinity;
    this.arms.interrupt();
    this.remember();
  }

  /** It stands there as if nothing had happened. */
  getUp(place: Vector3, yaw: number): void {
    this.down = false;
    this.kneel = 0;
    this.armor?.refill();
    this.placeAt(place, yaw);
    this.arms.missiles.clear();
  }

  /**
   * Its part in the last cut scene, which is `age` seconds old: a dash into the core of the boss with its sword, a leap
   * back, its back to the explosion, and its sword up in the air. It begins at `start`. See finish.ts.
   */
  finishOff(age: number, boss: Vector3, start: Vector3): void {
    const before = this.finishAge ?? 0;
    this.finishAge = age;
    const happens = (moment: number) => before < moment && age >= moment;
    if (age >= FINISH.draws && age < FINISH.ends && this.arms.cut?.kind !== 'finish') this.arms.finish(FINISH.ends - FINISH.draws);
    if (happens(FINISH.wakes) || happens(FINISH.raises)) this.emit('mechWakes', this.chest);
    if (happens(FINISH.dashes)) this.emit('mechDashes', this.position);
    const out = start.clone().sub(boss).setY(0);
    const { smoothstep } = MathUtils;
    const there = MathUtils.clamp((age - FINISH.dashes) / (FINISH.pierces - FINISH.dashes), 0, 1) ** 1.5;
    const back = smoothstep(age, FINISH.pulls + 0.1, FINISH.pulls + 0.8);
    const distance = MathUtils.lerp(MathUtils.lerp(out.length(), FINISH.gap, there), FINISH.away, back);
    this.position.copy(boss).addScaledVector(out.normalize(), distance).setY(this.floor + 5 * Math.sin(Math.PI * back));
    const turned = age < FINISH.returns ? smoothstep(age, FINISH.turns, FINISH.turned) : 0;
    this.yaw = Math.atan2(out.x, out.z) + Math.PI * turned;
    this.velocity.set(0, 0, 0);
    if (this.rushes) this.thrust = 1;
    if (back > 0 && back < 1) this.landedFor = 0;
    // It does not look back.
    const ahead = new Vector3(0, 0, -80).applyAxisAngle(UP, this.yaw);
    this.aimPoint.copy(this.position).add(ahead).setY(this.position.y + this.tuning.eyeHeight);
  }

  /** The last cut scene is over, or was skipped. It stands in front of the wreck. */
  endFinish(boss: Vector3, start: Vector3): void {
    this.finishAge = null;
    const out = start.clone().sub(boss).setY(0).normalize();
    this.placeAt(boss.clone().addScaledVector(out, FINISH.away), Math.atan2(out.x, out.z));
  }

  private breakDown(): void {
    this.down = true;
    this.stopFlying();
    this.arms.interrupt();
  }

  reset(): void {
    this.enter('away');
    this.finishAge = null;
    this.down = false;
    this.armor?.refill();
    this.stopFlying();
    this.floor = 0;
    this.position.set(0, -500, 0);
    this.velocity.set(0, 0, 0);
    this.kneel = 0;
    this.grounded = true;
    this.windup = null;
    this.landedFor = Infinity;
    this.cycle = 0;
    this.arms.reset();
    this.setSolid();
    this.remember();
  }

  /** It changes while you see the film, so that nobody notices. */
  private get hasView(): boolean {
    if (this.phase === 'boarding') return this.age >= (this.wayIn?.closes ?? 0);
    return this.phase === 'piloted' || (this.phase === 'leaving' && this.age < 1);
  }

  /** Where it kneels, for the way in and out. */
  private get kneeling(): { position: Vector3; yaw: number } {
    return { position: this.position.clone(), yaw: this.yaw };
  }

  private firstWithFloor(places: Triple[]): Vector3 {
    const { ground, kneeling, position } = this;
    for (const seen of places) {
      const place = placeAt(kneeling, seen);
      const floor = ground.floorNear(place);
      const from = position.clone().setY(position.y + 9);
      if (floor !== null && ground.sees(from, place.clone().setY(floor + 1))) return place.setY(floor);
    }
    return placeAt(kneeling, places[0]);
  }

  private guidePilot(): void {
    const { phase, wayIn, wayOut, age, previousAge } = this;
    const way = phase === 'boarding' ? wayIn : phase === 'leaving' ? wayOut : null;
    if (!way) return;
    for (const moment of way.moments(previousAge, age)) this.show(moment, way.at(age).position);
    if (age >= way.done) this.enter(phase === 'boarding' ? 'piloted' : 'waiting');
  }

  private show(moment: PilotMoment, point: Vector3): void {
    const { events } = this.battlefield;
    if (moment === 'jumps') events.emit({ type: 'doubleJumps', point });
    if (moment === 'clanks') events.emit({ type: 'pilotClanks', point });
    if (moment === 'lands') events.emit({ type: 'groundSlam', point, radius: 3 });
  }

  private enter(phase: MechPhase): void {
    this.phase = phase;
    this.age = 0;
    this.previousAge = 0;
  }

  private emit(type: 'mechLands' | 'mechSteps' | 'mechWakes' | 'mechOpens' | 'mechJumps' | 'mechIgnites' | 'mechDashes' | 'mechBounces', point: Vector3): void {
    this.battlefield.events.emit({ type, point: point.clone() });
  }

  /** Water flies up where it steps into it. `size` is 1 for a step. */
  private splash(point: Vector3, size: number): void {
    const surface = this.ground.waterAbove(point);
    if (surface !== null) this.battlefield.events.emit({ type: 'mechSplashes', point: point.clone().setY(surface), size });
  }

  private remember(): void {
    this.previousPosition.copy(this.position);
    this.previousYaw = this.yaw;
    this.previousKneel = this.kneel;
    this.previousAge = this.age;
    Object.assign(this.previousLean, this.lean);
  }

  private placeNear(player: Vector3, yaw: number): Vector3 {
    const { ground, tuning } = this;
    for (const share of DISTANCES) {
      for (const turn of DIRECTIONS) {
        const way = new Vector3(0, 0, -tuning.arrival.ahead * share).applyAxisAngle(UP, yaw + turn);
        const place = ground.landingAt(player.clone().add(way), player.y);
        if (place) return place;
      }
    }
    // Nothing is even around here, so it takes the nearest of the places that are made for it.
    const { landing, places } = ground.field;
    const distance = (place: Vector3) => Math.hypot(place.x - player.x, place.z - player.z);
    const known = [landing, ...places.map((place) => place.landing)].map((at) => new Vector3(...at)).filter((place) => distance(place) >= SAFE_DISTANCE);
    return known.reduce((nearest, place) => (place.distanceTo(player) < nearest.distanceTo(player) ? place : nearest));
  }

  private fall(): void {
    const { arrival, landing } = this.tuning;
    const { floor } = this;
    const share = Math.min(1, this.age / arrival.fallTime);
    this.position.y = floor + arrival.from * (1 - share);
    if (share < 1) return;
    this.grounded = true;
    this.kneel = 1;
    this.enter('landing');
    this.emit('mechLands', this.position);
    this.slam(this.position, landing);
  }

  private slam(point: Vector3, { damage, radius, push }: MechTuning['landing']): void {
    const center = point.clone().setY(point.y + 0.5);
    this.battlefield.strikeAround(center, radius, { damage, color: '#ffc987', knockback: push, kind: 'mech', byMech: true });
  }

  private bendKnee(dt: number): void {
    const stands = this.phase === 'piloted' || (this.phase === 'boarding' && this.hidesPilot);
    const wanted = this.down ? 1 : stands || this.phase === 'falling' || this.phase === 'away' ? 0 : 1;
    const step = dt / KNEEL_SECONDS;
    this.kneel += MathUtils.clamp(wanted - this.kneel, -step, step);
  }

  /** You bump into it only while it kneels, and never while you are in the way. */
  private setSolid(): void {
    const { physics } = this.battlefield;
    const rests = this.phase === 'waiting' || this.phase === 'landing';
    this.parts.forEach((box, i) => {
      if (rests === this.partsSolid[i]) return;
      const { at, size } = SOLID_PARTS[i];
      const center = new Vector3(...at).applyQuaternion(new Quaternion().setFromAxisAngle(UP, this.yaw)).add(this.position);
      if (rests && physics.isOccupied(center, new Vector3(...size))) return;
      if (rests) box.moveTo(center);
      box.setSolid(rests);
      this.partsSolid[i] = rests;
    });
  }

  private aim(aim: AimRay, player: CharacterBody): void {
    const { physics } = this.battlefield;
    const { range } = this.tuning;
    const seen = crosshairHit(physics, aim, this.chest, range, player, 'enemies', (hitBox) => this.battlefield.isAlive(hitBox));
    const far = aim.origin.clone().addScaledVector(aim.direction, range);
    this.aimPoint.copy(seen?.point ?? far);
  }

  private drive(dt: number, intent: PilotIntent): void {
    const { tuning, velocity, position, ground } = this;
    const turn = turnBetween(this.yaw, intent.yaw);
    const most = MathUtils.degToRad(tuning.turnSpeed) * dt;
    this.yaw += MathUtils.clamp(turn * Math.min(1, dt * 9), -most, most);

    const wish = new Vector3(intent.right, 0, -intent.forward);
    if (wish.length() > 1) wish.normalize();
    const { fly } = tuning;
    const [slow, fast] = this.flying ? [fly.speed, fly.boost] : [tuning.walkSpeed, tuning.runSpeed];
    const fastest = intent.sprint ? fast : slow;
    const hurries = intent.sprint && wish.lengthSq() > 0.01;
    wish.applyAxisAngle(UP, intent.yaw);
    this.burst(dt, intent.dash ?? false, wish, fastest);
    if (!this.dash.active) {
      const change = wish.multiplyScalar(fastest).sub(new Vector3(velocity.x, 0, velocity.z));
      const steering = this.flying ? fly.acceleration : this.grounded ? tuning.acceleration : tuning.jump.airAcceleration;
      velocity.add(change.clampLength(0, steering * dt));
      this.jump(dt, intent);
    }
    if (this.flying) this.sprints = false;
    else if (this.grounded && !this.dash.active) {
      this.sprints = hurries ? this.speed > SPRINT.from : this.sprints && this.speed > tuning.runSpeed * SPRINT.until;
    }
    this.pushOff(dt, hurries);
    this.leanInto(dt);
    if (velocity.y > 0 && ground.roomAbove(position, velocity.y * dt) < velocity.y * dt) velocity.y = 0;
    const wanted = position.clone().addScaledVector(velocity, dt);
    const free = this.awayFromGiants(ground.free(wanted));
    if (dt > 0) {
      // Walls take speed away, and never add any.
      const { speed } = this;
      const real = new Vector3(free.x - position.x, 0, free.z - position.z).divideScalar(dt).clampLength(0, speed);
      velocity.x = real.x;
      velocity.z = real.z;
      if (this.dash.active && real.length() < speed * BLOCKED) this.dash.stop(velocity);
    }
    position.copy(free).setY(wanted.y);
    this.floor = ground.below(position);
    this.followGround(dt, intent.crouch);
    if (this.dash.active) this.ram(dt);
    else this.walk(dt);
  }

  /** The dash goes where the pilot steers, or ahead. */
  private burst(dt: number, wanted: boolean, wish: Vector3, fastest: number): void {
    const { dash, velocity } = this;
    // The jets carry it in the air, so it does not have to land before the next one.
    const carried = this.grounded || this.flying;
    dash.update(dt, carried, velocity);
    if (!wanted || !dash.ready || this.windup !== null) return;
    const way = wish.lengthSq() > 0.01 ? wish.clone().normalize() : new Vector3(0, 0, -1).applyAxisAngle(UP, this.yaw);
    dash.start(velocity, way, carried, fastest);
    this.untilRam = 0;
    this.emit('mechDashes', this.position);
  }

  /** Whoever is in the way of a dash is thrown aside. */
  private ram(dt: number): void {
    this.untilRam -= this.speed * dt;
    if (this.untilRam > 0) return;
    this.untilRam = RAM_DISTANCE;
    this.splash(this.position, 1.4);
    this.slam(this.position, this.tuning.ram);
  }

  private followGround(dt: number, sinks: boolean): void {
    const { position, floor, velocity, tuning } = this;
    const above = position.y - floor;
    if (this.grounded) {
      if (above > LEDGE) {
        this.grounded = false;
        this.airAge = 0;
        this.windup = null;
      } else {
        const most = Math.max(FOLLOW_SPEED, this.speed * FOLLOW_SHARE) * dt;
        position.y -= MathUtils.clamp(above, -most, most);
      }
    } else if (this.flying && !sinks) {
      // It rises over what comes towards it, instead of landing on everything.
      const missing = tuning.fly.clearance - above;
      if (missing > 0) {
        position.y += Math.min(missing, tuning.fly.climb * dt);
        velocity.y = Math.max(0, velocity.y);
      }
    } else if (above <= 0 && velocity.y <= 0) {
      const cap = this.flying || sinks ? null : this.ground.capBelow(position.clone().setY(floor));
      if (cap) this.bounce(cap.speed);
      else this.touchDown();
    }
  }

  /** In the air the jets start if you hold on to the key, or press it again. */
  private flies(dt: number, { jump, rise = false, crouch }: PilotIntent): boolean {
    if (!this.canFly) {
      this.flying = false;
      return false;
    }
    const { fly } = this.tuning;
    const before = this.airAge;
    this.airAge += dt;
    const holds = rise && before < fly.holdFor && this.airAge >= fly.holdFor;
    if (!this.flying && (jump || holds)) {
      this.flying = true;
      this.emit('mechIgnites', this.position);
    }
    if (!this.flying) return false;
    const { velocity, position, ground } = this;
    const left = ground.ceiling - position.y;
    const up = rise && left > 0;
    const wanted = up ? Math.min(fly.climb, left) : crouch ? -fly.sink : 0;
    velocity.y += MathUtils.clamp(wanted - velocity.y, -fly.lift * dt, fly.lift * dt);
    const work = 0.45 + (up ? 0.4 : crouch ? -0.2 : 0) + 0.3 * Math.min(1, this.speed / fly.boost);
    this.thrust = MathUtils.damp(this.thrust, Math.min(1, work), 6, dt);
    return true;
  }

  private pushOff(dt: number, hurries: boolean): void {
    const { velocity, speed, tuning } = this;
    const pushes = hurries && this.sprints && this.grounded && !this.dash.active;
    // Only ahead. Nobody starts like that to the side.
    const ahead = speed > 0.01 ? new Vector3(velocity.x, 0, velocity.z).applyAxisAngle(UP, -this.yaw).z / -speed : 0;
    const [from, to] = PUSH.map((share) => share * tuning.runSpeed);
    const wanted = pushes ? Math.max(0, ahead) * (1 - MathUtils.smoothstep(speed, from, to)) : 0;
    this.push = MathUtils.damp(this.push, wanted, wanted > this.push ? 11 : 7, dt);
  }

  /** It leans to where it goes, and into turns. */
  private leanInto(dt: number): void {
    const { lean, velocity, tuning, dash, flying, sprinting } = this;
    const { start, run, dash: most } = tuning.leanDegrees;
    // How far at which speed.
    const [degrees, speed] = dash.active
      ? [most, tuning.dash.speed]
      : flying
        ? [tuning.fly.leanDegrees, tuning.fly.boost]
        : [MathUtils.lerp(run * sprinting, start, this.push), Math.max(LEANS_FROM, this.speed)];
    const way = new Vector3(velocity.x, 0, velocity.z).applyAxisAngle(UP, -this.yaw).multiplyScalar(MathUtils.degToRad(degrees) / speed);
    const turning = dt > 0 ? turnBetween(this.previousYaw, this.yaw) / dt : 0;
    const bank = MathUtils.clamp(-turning * BANK.share, -BANK.most, BANK.most) * sprinting;
    const quickly = dash.active ? 13 : this.push > 0.05 ? 9 : 4;
    lean.ahead = MathUtils.damp(lean.ahead, -way.z, quickly, dt);
    lean.right = MathUtils.damp(lean.right, way.x + bank, quickly, dt);
    if (dash.active) this.thrust = MathUtils.damp(this.thrust, 1, 30, dt);
    else if (!flying) this.thrust = MathUtils.damp(this.thrust, 0, 6, dt);
  }

  private stopFlying(): void {
    this.flying = false;
    this.thrust = 0;
    this.lean.ahead = 0;
    this.lean.right = 0;
    this.sprints = false;
    this.push = 0;
    this.dash.reset();
  }

  private jump(dt: number, intent: PilotIntent): void {
    const { jump } = this.tuning;
    if (!this.grounded) {
      if (!this.flies(dt, intent)) this.velocity.y -= jump.gravity * dt;
      return;
    }
    this.velocity.y = 0;
    if (intent.jump && this.windup === null) this.windup = jump.windup;
    if (this.windup === null) return;
    this.windup -= dt;
    if (this.windup > 0) return;
    this.windup = null;
    this.grounded = false;
    this.airAge = 0;
    this.velocity.y = jump.speed;
    this.emit('mechJumps', this.position);
  }

  /** The cap of a giant mushroom throws it up again. */
  private bounce(speed: number): void {
    this.position.y = this.floor;
    this.velocity.y = speed;
    this.airAge = 0;
    this.landedFor = 0;
    this.emit('mechBounces', this.position);
    this.slam(this.position, this.tuning.landing);
  }

  private touchDown(): void {
    this.position.y = this.floor;
    this.velocity.y = 0;
    this.grounded = true;
    this.flying = false;
    this.landedFor = 0;
    this.emit('mechLands', this.position);
    this.splash(this.position, 2.6);
    this.slam(this.position, this.tuning.landing);
  }

  /** Every step shakes the ground, and hurts whoever is below the foot. */
  private walk(dt: number): void {
    const { tuning, speed } = this;
    if (!this.grounded || speed < STANDING_SPEED) return;
    const { stride } = this;
    const before = this.cycle;
    this.cycle = (before + (speed * dt) / (2 * stride)) % 1;
    const left = this.cycle < before;
    const right = before < 0.5 && this.cycle >= 0.5;
    if (!left && !right) return;
    const way = new Vector3(this.velocity.x, 0, this.velocity.z).setLength(Math.min(stride * 0.4, FOOT_AHEAD));
    const foot = new Vector3(left ? -FOOT_SIDE : FOOT_SIDE, 0, 0).applyAxisAngle(UP, this.yaw).add(this.position).add(way);
    this.emit('mechSteps', foot);
    this.splash(foot.clone().setY(this.position.y), 1 + 0.8 * this.sprinting);
    this.slam(foot, tuning.stomp);
  }

  /** Whoever is nearly as big as the mech stops it. */
  private awayFromGiants(place: Vector3): Vector3 {
    for (const hitBox of this.battlefield.livingHitBoxes()) {
      const top = hitBox.nearestPointTo(hitBox.center.clone().setY(1000)).y;
      // Those in the air fly out of its way, and it walks over small ones.
      const feet = this.position.y;
      if (top < feet + TALL || hitBox.center.y > feet + TALL * 2) continue;
      const nearest = hitBox.nearestPointTo(place.clone().setY(hitBox.center.y));
      const away = place.clone().sub(nearest).setY(0);
      const distance = away.length();
      const space = this.tuning.bodyRadius * 0.7;
      if (distance >= space) continue;
      if (distance < 0.01) away.copy(place).sub(hitBox.center).setY(0);
      place.addScaledVector(away.normalize(), space - distance);
    }
    return place;
  }
}
