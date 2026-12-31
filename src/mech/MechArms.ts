import { Line3, MathUtils, Plane, Vector3 } from 'three';
import type { Battlefield, Hittable, Strike } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import type { Ground } from './Ground';
import { Missiles } from './Missiles';
import { ARM_SIDES, ARM_WEAPONS, MECH_WEAPON_IDS, type ArmSide, type ArmWeaponId, type CutTuning, type MechTuning, type MechWeaponId } from './tuning';

/** How the mech stands while it fights. */
export interface MechStance {
  position: Vector3;
  yaw: number;
  chest: Vector3;
  /** What the crosshair is on. */
  aimPoint: Vector3;
  /** True during a dash. */
  dashes?: boolean;
}

/** The sword in a combo and in a dash, and the dagger with its quick cuts and the one through reality. */
export type CutKind = 'sword' | 'rush' | 'dagger' | 'reality' | 'finish';

/** A blow with a blade. */
export interface Cut {
  kind: CutKind;
  /** Which one of the combo it is, from 0. */
  step: number;
  /** Seconds since it began, also after its end, and how long it takes. */
  age: number;
  time: number;
}

/** The cut through reality. It goes across the view through `point`, and `across` is its way to the right. */
export interface Rift {
  /** Where the mech stood. */
  from: Vector3;
  point: Vector3;
  across: Vector3;
  /** Seconds since it opened. */
  age: number;
}

/** True while the button of an arm is held. */
export type ArmButtons = Record<ArmSide, boolean>;

export interface ArmStatus {
  name: string;
  color: string;
  /** From 0 (just used) to 1 (ready). */
  ready: number;
  /** From 0 to 1 while a shot powers up. */
  charge: number;
  /** The other weapon of this arm. Null while both hands hold the dagger, and if you do not own it. */
  other: string | null;
}

const UP = new Vector3(0, 1, 0);

interface Arm {
  /** Which of its two weapons it uses. */
  index: 0 | 1;
  /** Seconds since it changed its weapon, and since it fought. */
  switchAge: number;
  idleFor: number;
  /** From 0 (its weapon is out) to 1 (it is folded away in the arm). */
  stowed: number;
  /** True while it folds away, or is. */
  away: boolean;
  /** You pressed the button while it was away, so it uses the weapon as soon as it is out. */
  called: boolean;
}

/** Where shots come out, seen from between its feet. It looks towards -Z. */
const MUZZLES: Record<ArmSide, Vector3> = { left: new Vector3(-5.4, 17.6, -9), right: new Vector3(5.4, 17.4, -14) };
/** An arm stays up for this long after a shot. */
const LOWERS_AFTER = 1.4;
/** In a sprint the weapon folds away this long after a shot, and takes this long to do it or to come back. */
const STOWS_AFTER = 0.7;
const STOW_SECONDS = 0.28;
/** The blades reach from the floor up to here. */
const BLADE_TOP = 32;
/** If you click after this share of a blow, the next one follows at once. */
const NEXT_FROM = 0.35;
/** So long after a dash a blow still belongs to it, because the sword may have to come out first. */
const RUSH_UNTIL = 0.15;
/** Whoever is between its feet is hit too, whichever way it looks. */
const UNDERFOOT = 6;

/** What the screen says about an arm without a weapon. */
const EMPTY_ARM = { name: 'Free hand', color: '#a99a84', other: null, ready: 1, charge: 0 };

/** The two arms of the mech with their weapons. */
export class MechArms {
  readonly missiles: Missiles;
  /** The end of the laser, while it burns. */
  beam: { from: Vector3; to: Vector3 } | null = null;
  /** The last shot of the rail gun. */
  shot: { from: Vector3; to: Vector3; age: number } | null = null;
  /** The last blow with a blade. It gets older until the next one. */
  cut: Cut | null = null;
  /** The last cut through reality. */
  rift: Rift | null = null;
  /** True while both hands hold the dagger, or are about to. No other weapon works then. */
  daggerOut = false;
  /** How many missiles of the salvo have left. */
  salvoLeft = 0;

  private carried: ReadonlySet<MechWeaponId> = new Set(MECH_WEAPON_IDS);
  private readonly arms: Record<ArmSide, Arm> = { left: createArm(), right: createArm() };
  /** Whoever this blow has hit already, and whether it is done with hitting. */
  private readonly struck = new Set<Hittable>();
  private strikes = false;
  /** You clicked during a blow, so another one follows. */
  private wantsNext = false;
  private riftWait = 0;
  private sinceDash = Infinity;
  private riftHurts = false;
  /** Seconds since the dagger was taken or put away. */
  private daggerAge = Infinity;
  private targets: Hittable[] = [];
  private untilNextMissile = 0;
  private missileWait = 0;
  private laserHeat = 0;
  private untilTick = 0;
  private charged: number | null = null;
  private railWait = 0;

  constructor(
    private readonly tuning: MechTuning,
    private readonly battlefield: Battlefield,
    private readonly ground: Ground,
  ) {
    this.missiles = new Missiles(tuning.weapons.missiles, battlefield);
  }

  /** Gives it these weapons, and takes away all others. */
  carry(weapons: ReadonlySet<MechWeaponId>): void {
    this.carried = weapons;
    if (this.daggerOut && !weapons.has('dagger')) this.daggerOut = false;
    for (const side of ARM_SIDES) {
      if (this.weaponOf(side) === null && this.otherOf(side) !== null) this.arms[side].index = this.arms[side].index === 0 ? 1 : 0;
    }
  }

  /** Null if you own no weapon for this arm. */
  weaponOf(side: ArmSide): ArmWeaponId | null {
    const id = ARM_WEAPONS[side][this.arms[side].index];
    return this.carried.has(id) ? id : null;
  }

  /** The weapon that this arm could change to, or null. */
  otherOf(side: ArmSide): ArmWeaponId | null {
    const id = ARM_WEAPONS[side][this.arms[side].index === 0 ? 1 : 0];
    return this.carried.has(id) ? id : null;
  }

  get hasDagger(): boolean {
    return this.carried.has('dagger');
  }

  /** From 0 (the old weapon is still out) to 1 (the new one is ready). */
  switched(side: ArmSide): number {
    return Math.min(1, this.arms[side].switchAge / this.tuning.switchTime);
  }

  /** From 0 (it is away) to 1 (it is ready): the dagger. */
  get daggerShare(): number {
    const share = Math.min(1, this.daggerAge / this.tuning.switchTime);
    return this.daggerOut ? share : 1 - share;
  }

  /** The blade in its hands that is ready, or null. */
  get blade(): 'sword' | 'dagger' | null {
    if (this.arms.right.stowed >= 0.5) return null;
    if (this.daggerShare > 0) return this.daggerShare > 0.5 ? 'dagger' : null;
    return this.weaponOf('right') === 'sword' && this.switched('right') > 0.5 ? 'sword' : null;
  }

  /** True while an arm is up to fire a gun. */
  raised(side: ArmSide): boolean {
    return this.daggerShare === 0 && this.arms[side].stowed < 0.5 && this.arms[side].idleFor < LOWERS_AFTER;
  }

  /** From 0 (the weapon is out) to 1 (it is folded away, because the mech sprints). */
  stowed(side: ArmSide): number {
    return this.arms[side].stowed;
  }

  /** From 0 to 1 while the rail gun powers up. */
  get railCharge(): number {
    return this.charged === null ? 0 : Math.min(1, this.charged / this.tuning.weapons.rail.charge);
  }

  /** From 0 to 1 during a blow with a blade, or null. */
  get swing(): number | null {
    const { cut } = this;
    return cut && cut.age < cut.time ? cut.age / cut.time : null;
  }

  /** From 0 to 1 while it draws back for the cut through reality, and everything goes quiet. */
  get hush(): number {
    const { cut } = this;
    if (cut?.kind !== 'reality') return 0;
    const { charge } = this.tuning.weapons.dagger.reality;
    return cut.age < charge ? cut.age / charge : 0;
  }

  status(side: ArmSide): ArmStatus {
    const { weapons } = this.tuning;
    if (this.daggerOut) {
      const { name, color, reality } = weapons.dagger;
      const cuts = side === 'left' ? Math.min(1, this.swing ?? 1) : 1 - this.riftWait / reality.reload;
      return { name: side === 'left' ? name : reality.name, color, other: null, ready: Math.min(cuts, this.daggerShare), charge: side === 'right' ? this.hush : 0 };
    }
    const id = this.weaponOf(side);
    if (id === null) return EMPTY_ARM;
    const ready: Record<ArmWeaponId, number> = {
      missiles: this.salvoLeft > 0 ? 0 : 1 - this.missileWait / weapons.missiles.reload,
      laser: 1,
      sword: Math.min(1, this.swing ?? 1),
      rail: 1 - this.railWait / weapons.rail.reload,
    };
    const { name, color } = weapons[id];
    const otherId = this.otherOf(side);
    const other = otherId && weapons[otherId].name;
    return { name, color, other, ready: Math.min(ready[id], this.switched(side), 1 - this.daggerShare), charge: id === 'rail' ? this.railCharge : 0 };
  }

  /** Takes the dagger in both hands, or puts it away. `point` is where you hear it. */
  toggleDagger(point: Vector3): void {
    if (!this.hasDagger) return;
    // Once a blow has hit, it does not have to end.
    const cuts = this.swing !== null && (this.strikes || this.cut?.kind === 'reality');
    const busy = this.salvoLeft > 0 || cuts || this.charged !== null;
    if (busy || this.daggerAge < this.tuning.switchTime || ARM_SIDES.some((side) => this.switched(side) < 1)) return;
    this.daggerOut = !this.daggerOut;
    this.daggerAge = 0;
    this.cut = null;
    this.wantsNext = false;
    for (const side of ARM_SIDES) if (!this.arms[side].away) this.arms[side].idleFor = LOWERS_AFTER;
    this.battlefield.events.emit({ type: 'mechSwitches', point: point.clone() });
  }

  /** With the dagger in its hands, it puts that away first. */
  switchWeapon(side: ArmSide, point: Vector3): void {
    if (this.daggerOut) {
      this.toggleDagger(point);
      return;
    }
    if (this.daggerShare > 0 || this.otherOf(side) === null) return;
    const arm = this.arms[side];
    const busy = side === 'left' ? this.salvoLeft > 0 : this.swing !== null || this.charged !== null;
    if (busy || this.switched(side) < 1) return;
    arm.index = arm.index === 0 ? 1 : 0;
    arm.switchAge = 0;
    // In a sprint the new one stays away too.
    if (!arm.away) arm.idleFor = 0;
    this.battlefield.events.emit({ type: 'mechSwitches', point: point.clone() });
  }

  /** Without a stance nobody drives it, but its missiles still fly. `stows` is true while it wants its hands free. */
  step(dt: number, buttons: ArmButtons, stance: MechStance | null, stows = false): void {
    this.missiles.step(dt);
    if (this.shot) this.shot.age += dt;
    this.missileWait = Math.max(0, this.missileWait - dt);
    this.railWait = Math.max(0, this.railWait - dt);
    this.riftWait = Math.max(0, this.riftWait - dt);
    this.daggerAge += dt;
    for (const side of ARM_SIDES) {
      this.arms[side].switchAge += dt;
      this.arms[side].idleFor += dt;
    }
    const were = ARM_SIDES.map((side) => this.arms[side].away);
    // Both hands are on the dagger, so they do everything together.
    const [left, right] = [buttons.left, buttons.right];
    const held = this.daggerOut
      ? { left: this.stow('left', dt, left, stows && !right), right: this.stow('right', dt, right, stows && !left) }
      : { left: this.stow('left', dt, left, stows), right: this.stow('right', dt, right, stows) };
    const moves = ARM_SIDES.some((side, i) => this.arms[side].away !== were[i]);
    if (moves && stance) this.battlefield.events.emit({ type: 'mechSwitches', point: stance.chest.clone() });
    if (!stance) {
      this.interrupt();
      return;
    }
    const uses = (side: ArmSide, id: ArmWeaponId) => this.daggerShare === 0 && this.weaponOf(side) === id && this.switched(side) >= 1 && this.arms[side].stowed === 0;
    this.stepMissiles(dt, uses('left', 'missiles') && held.left, stance);
    this.stepLaser(dt, uses('left', 'laser') && held.left, stance);
    const daggerReady = this.daggerOut && this.daggerShare === 1 && ARM_SIDES.every((side) => this.arms[side].stowed === 0);
    this.stepBlades(dt, uses('right', 'sword') && held.right, daggerReady && held.left, daggerReady && held.right, stance);
    this.stepRail(dt, uses('right', 'rail') && held.right, stance);
    if (this.salvoLeft > 0 || this.laserHeat > 0) this.arms.left.idleFor = 0;
    if (this.swing !== null || this.charged !== null) this.arms.right.idleFor = 0;
    if (this.swing !== null && this.daggerOut) this.arms.left.idleFor = 0;
  }

  /** The thrust that ends the last fight. It hurts nobody: that is up to the cut scene. */
  finish(time: number): void {
    this.interrupt();
    this.daggerOut = false;
    this.daggerAge = Infinity;
    Object.assign(this.arms.right, createArm());
    this.cut = { kind: 'finish', step: 0, age: 0, time };
  }

  /** Stops what it is doing. */
  interrupt(): void {
    this.salvoLeft = 0;
    this.beam = null;
    this.laserHeat = 0;
    this.charged = null;
    this.cut = null;
    this.rift = null;
    this.riftHurts = false;
    this.strikes = false;
    this.wantsNext = false;
    for (const side of ARM_SIDES) this.arms[side].called = false;
  }

  reset(): void {
    this.interrupt();
    this.missiles.clear();
    this.shot = null;
    this.missileWait = 0;
    this.railWait = 0;
    this.riftWait = 0;
    this.daggerOut = false;
    this.daggerAge = Infinity;
    Object.assign(this.arms, { left: createArm(), right: createArm() });
    this.carry(this.carried);
  }

  /** Folds a weapon away or brings it back. Returns true if the arm shall use it, which can be later than you pressed. */
  private stow(side: ArmSide, dt: number, held: boolean, stows: boolean): boolean {
    const arm = this.arms[side];
    if (held && arm.stowed > 0) arm.called = true;
    if (arm.called) arm.idleFor = 0;
    const away = stows && !held && arm.idleFor >= STOWS_AFTER;
    arm.away = away;
    arm.stowed = MathUtils.clamp(arm.stowed + (away ? dt : -dt) / STOW_SECONDS, 0, 1);
    if (!arm.called || arm.stowed > 0 || this.switched(side) < 1) return held;
    arm.called = false;
    return true;
  }

  private stepMissiles(dt: number, held: boolean, stance: MechStance): void {
    const { count, interval, reload } = this.tuning.weapons.missiles;
    if (held && this.salvoLeft === 0 && this.missileWait === 0) {
      this.salvoLeft = count;
      // The arm needs a moment to come up.
      this.untilNextMissile = 0.22;
      this.targets = this.findTargets(stance);
    }
    if (this.salvoLeft === 0) return;
    this.untilNextMissile -= dt;
    while (this.salvoLeft > 0 && this.untilNextMissile <= 0) {
      this.launchMissile(count - this.salvoLeft, stance);
      this.salvoLeft--;
      this.untilNextMissile += interval;
    }
    if (this.salvoLeft === 0) this.missileWait = reload;
  }

  private launchMissile(number: number, stance: MechStance): void {
    const { targets } = this;
    const from = this.muzzle('left', stance);
    const target = targets.length > 0 ? targets[number % targets.length] : null;
    // They spread out, first up and to the side, and then come together again.
    const way = stance.aimPoint.clone().sub(from).normalize();
    const across = new Vector3(0, 1, 0).cross(way).normalize();
    way.addScaledVector(across, ((number % 4) - 1.5) * -0.24 + 0.1);
    way.y = Math.max(way.y, -0.1) + 0.34 + 0.12 * (number % 3);
    const goal = stance.aimPoint.clone();
    if (!target) goal.add(new Vector3(((number % 3) - 1) * 3.2, 0, ((number % 4) - 1.5) * 2.4));
    from.addScaledVector(across, ((number % 4) - 1.5) * -0.8).setY(from.y + (number < 4 ? 0 : 0.9));
    this.missiles.launch(from, way.normalize(), target, goal);
  }

  /** Everyone around the crosshair, the nearest to it first. */
  private findTargets({ chest, aimPoint }: MechStance): Hittable[] {
    const { range, weapons } = this.tuning;
    const ahead = aimPoint.clone().sub(chest).normalize();
    const angleTo = (point: Vector3) => point.clone().sub(chest).angleTo(ahead);
    return this.battlefield
      .findInArc(chest, ahead, range, weapons.missiles.aimDegrees)
      .filter(({ victim }) => this.ground.contains(victim.hitBox.center))
      .sort((a, b) => angleTo(a.point) - angleTo(b.point))
      .slice(0, weapons.missiles.count)
      .map(({ victim }) => victim);
  }

  private stepLaser(dt: number, held: boolean, stance: MechStance): void {
    const { warmup, damagePerSecond, tick, radius, color, push } = this.tuning.weapons.laser;
    this.laserHeat = held ? this.laserHeat + dt : 0;
    if (this.laserHeat < warmup) {
      this.beam = null;
      this.untilTick = 0;
      return;
    }
    const from = this.muzzle('left', stance);
    const way = stance.aimPoint.clone().sub(from).normalize();
    const to = this.battlefield.trace(from, way, this.tuning.range).point;
    this.beam = { from, to };
    this.untilTick -= dt;
    if (this.untilTick > 0) return;
    this.untilTick += tick;
    this.strikeWithin(radius, { damage: damagePerSecond * tick, color, knockback: push }, (point) => point.distanceTo(to), way);
  }

  private stepBlades(dt: number, sword: boolean, slices: boolean, cutsReality: boolean, stance: MechStance): void {
    const { cut } = this;
    if (cut) cut.age += dt;
    this.stepRift(dt);
    this.sinceDash = stance.dashes ? 0 : this.sinceDash + dt;
    const wanted = sword || slices || cutsReality;
    const { swing } = this;
    if (cut?.kind === 'finish' && swing !== null) return;
    if (swing !== null) {
      // The cut through reality is too slow to click ahead.
      if (wanted && swing > NEXT_FROM && this.cut?.kind !== 'reality') this.wantsNext = true;
    } else if (cutsReality && this.riftWait === 0) {
      this.beginReality(stance);
    } else if (sword || slices || this.wantsNext) {
      this.beginCut(stance);
    }
    this.strikeWithBlade(stance);
  }

  private beginCut({ chest }: MechStance): void {
    this.wantsNext = false;
    const { weapons } = this.tuning;
    const dagger = this.daggerOut;
    const { cuts, comboTime } = dagger ? weapons.dagger : weapons.sword;
    const kind = dagger ? 'dagger' : this.sinceDash < RUSH_UNTIL ? 'rush' : 'sword';
    const last = this.cut;
    // Soon after the last one it goes on with the combo.
    const goesOn = last?.kind === kind && last.age < last.time + comboTime;
    const step = kind !== 'rush' && goesOn ? (last.step + 1) % cuts.length : 0;
    const { time } = kind === 'rush' ? weapons.sword.rush : cuts[step];
    this.cut = { kind, step, age: 0, time };
    this.struck.clear();
    this.strikes = true;
    this.battlefield.events.emit({ type: dagger ? 'mechSlices' : 'mechSwings', point: chest.clone() });
  }

  private beginReality({ chest }: MechStance): void {
    const { charge, snap, after, reload } = this.tuning.weapons.dagger.reality;
    this.cut = { kind: 'reality', step: 0, age: 0, time: charge + snap + after };
    this.wantsNext = false;
    this.strikes = true;
    this.riftWait = reload;
    this.battlefield.events.emit({ type: 'realityHushes', point: chest.clone() });
  }

  private strikeWithBlade(stance: MechStance): void {
    const { cut } = this;
    if (!cut || !this.strikes) return;
    const { sword, dagger } = this.tuning.weapons;
    if (cut.kind === 'reality') {
      if (cut.age >= dagger.reality.charge) this.openRift(stance);
      return;
    }
    const share = cut.age / cut.time;
    const tuning: CutTuning = cut.kind === 'rush' ? sword.rush : (cut.kind === 'dagger' ? dagger : sword).cuts[cut.step];
    if (share < tuning.hitMoment) return;
    // In a dash it cuts everyone that it passes.
    this.strikes = cut.kind === 'rush' && share < sword.rush.hitUntil;
    const { color, push, reach } = cut.kind === 'dagger' ? dagger : sword;
    const { position, yaw } = stance;
    const half = MathUtils.degToRad(tuning.arcDegrees / 2);
    const hits = this.battlefield.strikeWhere(this.strike({ damage: tuning.damage, color, knockback: push }), (victim) => {
      const { hitBox } = victim;
      if (this.struck.has(victim) || !this.ground.contains(hitBox.center)) return null;
      const point = hitBox.nearestPointTo(position.clone().setY(hitBox.center.y));
      const way = point.clone().sub(position).setY(0);
      const distance = way.length();
      if (distance > reach || point.y > position.y + BLADE_TOP) return null;
      if (distance > UNDERFOOT && Math.abs(turnBetween(yaw, Math.atan2(-way.x, -way.z))) > half) return null;
      this.struck.add(victim);
      return { point, share: 1, away: way.normalize() };
    });
    if (hits > 0) this.battlefield.events.emit({ type: 'mechCuts', point: position.clone().add(new Vector3(0, 3, -14).applyAxisAngle(UP, yaw)) });
  }

  /** Cuts through everything from one end of the view to the other. It hurts a moment later, when the world snaps back. */
  private openRift({ chest, aimPoint }: MechStance): void {
    this.strikes = false;
    const { tiltDegrees } = this.tuning.weapons.dagger.reality;
    const ahead = aimPoint.clone().sub(chest).normalize();
    const right = ahead.clone().cross(UP).normalize();
    const down = ahead.clone().cross(right);
    const tilt = MathUtils.degToRad(tiltDegrees);
    const across = right.multiplyScalar(Math.cos(tilt)).addScaledVector(down, Math.sin(tilt));
    this.rift = { from: chest.clone(), point: aimPoint.clone(), across, age: 0 };
    this.riftHurts = true;
    this.battlefield.events.emit({ type: 'realityCuts', point: chest.clone() });
  }

  private stepRift(dt: number): void {
    const { rift } = this;
    if (!rift) return;
    rift.age += dt;
    const { damage, push, snap, range, radius } = this.tuning.weapons.dagger.reality;
    if (!this.riftHurts || rift.age < snap) return;
    this.riftHurts = false;
    const { from } = rift;
    const ahead = rift.point.clone().sub(from).normalize();
    // Everything that you see behind the line lies in this plane.
    const plane = new Plane().setFromNormalAndCoplanarPoint(ahead.clone().cross(rift.across).normalize(), from);
    const { color } = this.tuning.weapons.dagger;
    this.battlefield.strikeWhere(this.strike({ damage, color, knockback: push }), ({ hitBox }) => {
      if (!this.ground.contains(hitBox.center)) return null;
      const point = hitBox.nearestPointTo(plane.projectPoint(hitBox.center, new Vector3()));
      const way = point.clone().sub(from);
      if (way.length() > range || way.dot(ahead) <= 0 || Math.abs(plane.distanceToPoint(point)) > radius) return null;
      return { point, share: 1, away: way.setY(0).normalize() };
    });
    this.battlefield.events.emit({ type: 'realitySnaps', point: from.clone().addScaledVector(ahead, Math.min(range, rift.point.distanceTo(from)) * 0.5) });
  }

  private stepRail(dt: number, held: boolean, stance: MechStance): void {
    const { charge, reload, damage, radius, color, push } = this.tuning.weapons.rail;
    if (held && this.charged === null && this.railWait === 0) {
      this.charged = 0;
      this.battlefield.events.emit({ type: 'railCharges', point: stance.chest.clone() });
    }
    if (this.charged === null) return;
    // One click is enough: it fires by itself when it is full.
    this.charged += dt;
    if (this.charged < charge) return;
    this.charged = null;
    this.railWait = reload;
    const from = this.muzzle('right', stance);
    const way = stance.aimPoint.clone().sub(from).normalize();
    const to = this.battlefield.endOf(from, way, this.tuning.range).point;
    this.shot = { from, to, age: 0 };
    this.battlefield.events.emit({ type: 'railFires', point: from.clone() });
    const line = new Line3(from, to);
    const distanceToLine = (point: Vector3) => line.closestPointToPoint(point, true, new Vector3()).distanceTo(point);
    this.strikeWithin(radius, { damage, color, knockback: push }, distanceToLine, way, (center) => line.closestPointToPoint(center, true, new Vector3()));
  }

  /** Hits everyone who is this near to something. `near` finds the part of it that is nearest to them. */
  private strikeWithin(
    radius: number,
    strike: Strike,
    distanceOf: (point: Vector3) => number,
    way: Vector3,
    near?: (center: Vector3) => Vector3,
  ): void {
    const flat = way.clone().setY(0).normalize();
    const end = this.beam?.to;
    this.battlefield.strikeWhere(this.strike(strike), ({ hitBox }) => {
      if (!this.ground.contains(hitBox.center)) return null;
      const point = hitBox.nearestPointTo(near ? near(hitBox.center) : (end ?? hitBox.center));
      return distanceOf(point) <= radius ? { point, share: 1, away: flat } : null;
    });
  }

  private strike(strike: Strike): Strike {
    return { ...strike, kind: 'mech', byMech: true };
  }

  private muzzle(side: ArmSide, { position, yaw }: MechStance): Vector3 {
    return MUZZLES[side].clone().applyAxisAngle(UP, yaw).add(position);
  }
}

function createArm(): Arm {
  return { index: 0, switchAge: Infinity, idleFor: Infinity, stowed: 0, away: false, called: false };
}
