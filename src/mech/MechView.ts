import { Color, Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { CombatEvent } from '../combat/events';
import { bend, type Limb } from '../render/limb';
import { findMetal } from '../render/metal';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { BladeHold } from './BladeHold';
import { LANDING_SECONDS, type Mech } from './Mech';
import { MechEffects } from './MechEffects';
import { sprintArm, sprintLeg } from './sprintPose';
import { ARM_SIDES, ARM_WEAPONS, type ArmSide, type ArmWeaponId, type MechWeaponId } from './tuning';

export interface MechPicture {
  events: readonly CombatEvent[];
  blend: number;
  seconds: number;
  /** The eyes of the player on the ground. It looks at them while it waits. */
  player: Vector3;
  /** True if the camera is in its head. */
  inside: boolean;
}

interface Arm {
  /** 1 for right, -1 for left. */
  way: number;
  upper: Object3D;
  lower: Object3D;
  flaps: { part: Object3D; rest: Vector3; out: Vector3 }[];
  /** How the arm would be turned if it did not hold a blade. */
  free: { upper: Quaternion; lower: Quaternion };
}

/** Where an arm points. Directions are seen from the mech, which looks towards -Z. */
interface ArmPose {
  upper: Vector3;
  lower: Vector3;
  /** Turns the forearm around itself, in radians. */
  roll?: number;
  /** How quickly the arm gets there. */
  speed: number;
}

/** A light on the model, with its full colour. */
interface Light {
  material: MeshBasicMaterial;
}

/** Its armor shines less than other metal. */
const DULL = { roughness: 0.55, metalness: 0.5, envMapIntensity: 0.9 };
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const DOWN = new Vector3(0, -1, 0);
const AHEAD = new Vector3(0, 0, -1);
const HIP_HEIGHT = 12.375;
/** Where its ankles are, for the right side, while it stands and while it kneels. */
const ANKLE = new Vector3(2.125, 1.8125, 0.1875);
const KNEELING_RIGHT = new Vector3(2.3, 1.8125, -4.4);
const KNEELING_LEFT = new Vector3(-2.3, 2.7, 5);
/** The foot behind it stands on its toes. */
const TOES = -1.05;
/**
 * The share of a step that a foot is on the ground, while it walks and while it runs. Below a half, it leaps. This is
 * for running back or to the side. Ahead it sprints like a human, see sprintPose.ts.
 */
const ON_GROUND = [0.62, 0.18];
const FOOT_LIFT = [2.1, 5.2];
/** Its hips go down with every step by this much. While it runs, they are lowest when a foot carries it. */
const BOB = [1.15, 1.5];
const RUN_LOWEST = 0.09;
/** How much lower its hips are when it pushes itself off at the start of a sprint. */
const START_DROP = 1.3;
/** In a sprint its feet come down nearer to the middle. */
const SPRINT_SIDE = 1.45;
/** When the left knee is highest and the right arm furthest ahead, as a share of two steps. */
const KNEE_UP = 0.67;
/** How far its toes point down when they push it off, and after that while the heel comes up behind it. */
const PUSH_OFF = -0.6;
const HEEL_UP = -0.6;
/** Its arms swing this far while it runs, in radians, with bent elbows. */
const PUMP = 0.95;
const ELBOW = 1.5;
/** In a dash it slides in a deep lunge: how far the feet are ahead and behind, and how much lower its hips are. */
const LUNGE = { ahead: 4.6, behind: -5.8, drop: 2.5 };
/** The engines turn back this far in a dash, in radians. */
const ENGINE_TURN = 1.15;
/** With a blade in its hands it stands low and wide: how far the feet are ahead, behind and to the side, and how much lower its hips are. */
const STANCE = { ahead: -1.9, behind: 2.3, wide: 0.75, drop: 1.25 };
/** Its ankles while it flies, seen from its hips. The legs trail behind it. */
const FLYING_ANKLE: Record<ArmSide, Vector3> = { left: new Vector3(-2, -9.6, 2.1), right: new Vector3(2.1, -8.9, 0.4) };
const FLYING_TOES = -0.85;
/** How far the wings of the jet pack turn down to fold, in radians. */
const FOLDED = 1.05;
/** The flames come out here, seen from the engines and from the feet. */
const NOZZLE = new Vector3(0, -2.5, 0.06);
const SOLE = new Vector3(0, -1.5, 0.3);
/** Ends of the weapons, seen from their pivots. */
const TIPS: Record<MechWeaponId, Vector3> = {
  missiles: new Vector3(0, -3.3, -0.56),
  laser: new Vector3(0, -6.55, -0.45),
  sword: new Vector3(0, -17.9, 1.9),
  rail: new Vector3(0, -10.1, -0.53),
  dagger: new Vector3(0, -8.6, 0.35),
};
const BLADE_START = new Vector3(0, -3, 0);
/** The pieces around the dagger float around it this quickly, in radians per second. */
const SHARD_SPEED = 0.9;

/** Draws the Eva: unit zx and moves it. */
export class MechView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly effects: MechEffects;
  private readonly hips: Object3D;
  private readonly torso: Object3D;
  private readonly head: Object3D;
  private readonly backSpikes: Object3D;
  private readonly hatches: Record<ArmSide, Object3D>;
  private readonly arms: Record<ArmSide, Arm>;
  private readonly legs: Record<ArmSide, Limb>;
  private readonly weapons: Record<MechWeaponId, Object3D>;
  private readonly tips: Record<MechWeaponId, Object3D>;
  private readonly bladeStarts: Record<'sword' | 'dagger', Object3D>;
  private readonly hold: BladeHold;
  private readonly shards: Object3D;
  /** The left hand has two shapes. */
  private readonly leftHand: { open: Object3D; fist: Object3D };
  /** Everything that you do not see from inside its head: all but the forearms, the hands and what they hold. */
  private readonly body: Mesh[] = [];
  private bodyIsHidden = false;
  private readonly spikes: Object3D[];
  private readonly missiles: Object3D[];
  private readonly wings: Record<ArmSide, Object3D>;
  private readonly engines: Object3D[];
  private readonly nozzles: Object3D[];
  private readonly soles: Object3D[];
  private readonly jetLights: Light[];
  private readonly coils: Light[][];
  private readonly laserLights: Light[];
  private readonly bodyLights: Light[];
  private time = 0;
  /** Smoothed: how fast it goes (0 stands, 1 walks, 2 runs), which way, and how fast it turns. */
  private pace = 0;
  private readonly heading = new Vector3(0, 0, -1);
  private turning = 0;
  /** From 0 to 1: how far it is in its sprint, and how much of that goes ahead. */
  private sprint = 0;
  private human = 0;
  /** From 0 (on the ground) to 1 (its jets carry it). */
  private flight = 0;
  /** From 0 to 1: how far it is in the pose of a dash. */
  private dashing = 0;
  private shuffle = 0;
  private lastYaw = 0;
  /** Since it threw its head back, when it wakes up or cuts something. */
  private roarAge = Infinity;

  constructor(
    private readonly mech: Mech,
    models: ModelLibrary,
  ) {
    const { model: name, missileModel } = mech.tuning;
    this.model = models.create(name);
    // Old rust, and not polished brass.
    for (const metal of findMetal(this.model)) Object.assign(metal, DULL);
    const part = (id: string) => findPart(this.model, id, name);
    this.hips = part('hips');
    this.torso = part('torso');
    this.head = part('head');
    this.backSpikes = part('back_spikes');
    this.hatches = { left: part('hatch_left'), right: part('hatch_right') };
    const armOf = (side: ArmSide): Arm => {
      const elbow = new Vector3();
      const flaps = [1, 2, 3].map((number) => {
        const flap = part(`${side}_flap_${number}`);
        const out = flap.position.clone().setY(0).sub(elbow).normalize();
        return { part: flap, rest: flap.position.clone(), out };
      });
      return { way: side === 'right' ? 1 : -1, upper: part(`${side}_arm`), lower: part(`${side}_forearm`), flaps, free: { upper: new Quaternion(), lower: new Quaternion() } };
    };
    this.arms = { left: armOf('left'), right: armOf('right') };
    const legOf = (side: ArmSide): Limb => {
      const [upper, lower, end] = [`${side}_leg`, `${side}_shin`, `${side}_foot`].map(part);
      return { upper, lower, end, upperRest: lower.position.clone(), lowerRest: end.position.clone(), bend: new Vector3(0, 0, -1) };
    };
    this.legs = { left: legOf('left'), right: legOf('right') };
    this.weapons = { missiles: part('left_missiles'), laser: part('left_laser'), sword: part('right_sword'), rail: part('right_rail'), dagger: part('right_dagger') };
    this.shards = part('dagger_shards');
    this.leftHand = { open: part('left_open'), fist: part('left_fist') };
    const tipOf = (id: MechWeaponId) => anchor(this.weapons[id], TIPS[id]);
    this.tips = { missiles: tipOf('missiles'), laser: tipOf('laser'), sword: tipOf('sword'), rail: tipOf('rail'), dagger: tipOf('dagger') };
    this.bladeStarts = { sword: anchor(this.weapons.sword, BLADE_START), dagger: anchor(this.weapons.dagger, BLADE_START) };
    const limbOf = (side: ArmSide): Limb => {
      const { upper, lower, way } = this.arms[side];
      const end = part(`${side}_hand`);
      return { upper, lower, end, upperRest: lower.position.clone(), lowerRest: end.position.clone(), bend: new Vector3(way, -0.75, 0.15) };
    };
    const { sword, dagger } = this.weapons;
    this.hold = new BladeHold(mech, { left: limbOf('left'), right: limbOf('right') }, { sword, dagger });
    // Both hands move them, so they do not belong to one arm.
    this.torso.add(sword, dagger);
    const seenInside = new Set<Object3D>();
    for (const each of [this.arms.left.lower, this.arms.right.lower, sword, dagger]) each.traverse((child) => seenInside.add(child));
    this.model.traverse((child) => {
      if (child instanceof Mesh && !seenInside.has(child)) this.body.push(child);
    });
    this.spikes = [-1, 1].map((way) => anchor(this.torso, new Vector3((way * 53) / 16, (410 - 218) / 16, 2)));
    this.missiles = Array.from({ length: mech.tuning.weapons.missiles.count }, (_, i) => part(`missile_${i + 1}`));

    const engines = [part('jet_left'), part('jet_right')];
    this.wings = { left: part('wing_left'), right: part('wing_right') };
    this.engines = engines;
    this.nozzles = engines.map((engine) => anchor(engine, NOZZLE));
    this.soles = ARM_SIDES.map((side) => anchor(part(`${side}_foot`), SOLE));

    const taken = new Set<Object3D>();
    const lightsOf = (root: Object3D) => lightsIn(root, taken);
    this.coils = [1, 2, 3, 4, 5].map((number) => lightsOf(part(`coil_${number}`)));
    this.jetLights = engines.flatMap(lightsOf);
    this.laserLights = lightsOf(this.weapons.laser);
    // The other lights of the weapons are always on.
    for (const id of ['missiles', 'sword', 'rail', 'dagger'] as const) lightsOf(this.weapons[id]);
    this.bodyLights = lightsOf(this.model);

    this.effects = new MechEffects(mech, () => models.create(missileModel));
    this.model.visible = false;
    this.group.add(this.model, this.effects.group);
  }

  update({ events, blend, seconds, player, inside }: MechPicture): void {
    const { mech, model, effects } = this;
    this.time += seconds;
    this.roarAge += seconds;
    if (events.some(({ type }) => type === 'mechWakes' || type === 'mechCuts')) this.roarAge = 0;
    model.visible = mech.phase !== 'away';
    if (model.visible) {
      const position = mech.drawPosition(blend);
      const yaw = mech.drawYaw(blend);
      model.position.copy(position);
      model.rotation.y = yaw;
      this.measure(yaw, seconds);
      this.hold.update(seconds, blend, this.running, inside);
      this.poseBody();
      this.poseWings();
      this.poseArms(seconds, inside);
      this.hold.apply();
      this.poseHead(position, yaw, player, seconds);
      this.poseWeapons();
      this.lightUp();
      model.updateMatrixWorld();
    }
    this.head.visible = this.backSpikes.visible = !inside;
    this.hideBody(inside);
    const blade = mech.arms.blade ?? 'sword';
    effects.update({
      events,
      seconds,
      blend,
      time: this.time,
      // From inside, the smoke would be right in front of the window.
      spikes: inside ? [] : this.spikes.map(placeOf),
      elbows: { left: placeOf(this.arms.left.lower), right: placeOf(this.arms.right.lower) },
      tips: { missiles: placeOf(this.tips.missiles), laser: placeOf(this.tips.laser), sword: placeOf(this.tips.sword), rail: placeOf(this.tips.rail), dagger: placeOf(this.tips.dagger) },
      blade: { kind: blade, start: placeOf(this.bladeStarts[blade]), cutting: this.hold.cutting },
      nozzles: this.nozzles.map(placeOf),
      soles: this.soles.map(placeOf),
      blow: this.blow,
      dashing: this.dashing,
    });
  }

  /** From inside, its chest and shoulders would be in the way. They still cast a shadow. */
  private hideBody(hidden: boolean): void {
    if (hidden === this.bodyIsHidden) return;
    this.bodyIsHidden = hidden;
    for (const { material } of this.body) {
      for (const each of [material].flat()) each.colorWrite = each.depthWrite = !hidden;
    }
  }

  /** Which way the flames go. In a dash that is away from where it goes. */
  private get blow(): Vector3 {
    const down = new Vector3(0, -1, 0.12).applyQuaternion(this.torso.getWorldQuaternion(new Quaternion()));
    const back = this.heading.clone().negate().applyAxisAngle(UP, this.model.rotation.y);
    return down.lerp(back, 0.85 * this.dashing).normalize();
  }

  private measure(yaw: number, seconds: number): void {
    const { mech } = this;
    const { walkSpeed, runSpeed } = mech.tuning;
    const { speed } = mech;
    const wanted = speed < walkSpeed ? speed / walkSpeed : Math.min(2, 1 + (speed - walkSpeed) / (runSpeed - walkSpeed));
    const dashes = mech.rushes;
    this.dashing = MathUtils.damp(this.dashing, Number(dashes), dashes ? 20 : 7, seconds);
    this.pace = MathUtils.damp(this.pace, mech.grounded ? wanted : 0, 7, seconds);
    this.sprint = MathUtils.damp(this.sprint, Number(mech.sprints && mech.grounded), 10, seconds);
    this.human = MathUtils.smoothstep(this.running, 0.15, 0.85) * Math.min(1, this.pace) * MathUtils.smoothstep(-this.heading.z, 0.2, 0.7);
    this.flight = MathUtils.damp(this.flight, Number(mech.flying), mech.flying ? 5 : 9, seconds);
    if (dashes && speed < 0.5) this.heading.lerp(AHEAD, 1 - Math.exp(-30 * seconds));
    if (speed > 0.5) {
      const way = new Vector3(mech.velocity.x, 0, mech.velocity.z).applyAxisAngle(UP, -yaw).normalize();
      this.heading.lerp(way, 1 - Math.exp(-(dashes ? 30 : 8) * seconds));
    }
    if (seconds > 0) {
      const turned = Math.abs(Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw)));
      this.turning = MathUtils.damp(this.turning, Math.min(1, turned / seconds), 8, seconds);
      this.shuffle += turned * 2.4;
    }
    this.lastYaw = yaw;
  }

  /** From 0 (it walks) to 1 (it runs). */
  private get running(): number {
    return Math.max(MathUtils.clamp(this.pace - 1, 0, 1), this.sprint);
  }

  /** The hips, the legs and the torso. */
  private poseBody(): void {
    const { mech, hips, torso, legs, time, heading } = this;
    const { lerp, clamp, smoothstep } = MathUtils;
    const moving = clamp(this.pace, 0, 1);
    const { running, human } = this;
    const kneel = mech.phase === 'falling' ? 0 : smoothstep(mech.kneel, 0, 1);
    const airborne = mech.phase === 'falling' || !mech.grounded;
    const breath = Math.sin(time * 1.7);
    const beat = mech.cycle * Math.PI * 2;

    // Before a jump and after a landing it goes down.
    const windup = mech.windup === null ? 0 : 1 - mech.windup / mech.tuning.jump.windup;
    const landed = clamp(mech.landedFor / LANDING_SECONDS, 0, 1);
    const crouch = 2.4 * smoothstep(windup, 0, 1) + 3.1 * Math.sin(Math.PI * Math.sqrt(landed));
    const lowest = running * RUN_LOWEST * Math.PI * 2;
    const { flight } = this;
    const { pose, grips } = this.hold;
    // Walking, it only bends its knees a little.
    const guard = this.hold.stance * (1 - 0.7 * moving) * (1 - kneel) * (airborne ? 0 : 1);
    const lunge = this.dashing * (1 - flight) * (mech.grounded ? 1 : 0);
    const bob = moving * lerp(BOB[0], BOB[1], running) * (0.5 + 0.5 * Math.cos((beat - lowest) * 2)) * (1 - lunge) + LUNGE.drop * lunge;
    const drop = 0.25 + (0.06 + 0.3 * flight) * breath + kneel * mech.tuning.kneelDrop + (1 - kneel) * (crouch + bob + 0.35 * running + START_DROP * mech.push * human + guard * (STANCE.drop + pose.drop));
    // While it runs, its hips turn with the leg that is ahead, and its shoulders against them.
    const step = moving * (1 - lunge);
    const twist = (walks: number, runs: number) => step * lerp(Math.sin(beat) * walks, Math.cos(beat - KNEE_UP * Math.PI * 2) * runs, running);
    hips.position.set(Math.sin(beat) * -0.28 * step, HIP_HEIGHT - drop, -0.5 * pose.lunge * guard);
    hips.rotation.set(-mech.lean.ahead, twist(0.09, -0.17), Math.sin(beat) * -0.035 * step - mech.lean.right);

    const lean = -0.05 - 0.05 * moving - 0.02 * running - 0.24 * kneel - crouch * 0.07 - pose.bow * grips.right + (airborne ? 0.08 : 0);
    const shot = mech.arms.shot;
    const kick = shot ? Math.exp(-shot.age * 5) : 0;
    torso.rotation.set(
      lean + 0.012 * breath + 0.16 * kick,
      twist(-0.17, 0.36) * (1 - 0.6 * grips.right) + pose.twist * grips.right - 0.2 * kick,
      heading.x * -0.05 * this.pace,
      'YXZ',
    );

    const toHips = hips.quaternion.clone().invert();
    for (const side of ARM_SIDES) {
      const { target, pitch: stepPitch } = this.footOf(side, { moving, running, kneel, airborne, guard });
      legs[side].bend.copy(AHEAD);
      const sprints = airborne ? 0 : human * (1 - kneel);
      const pitch = this.slide(side, target, sprints > 0 ? this.sprintWith(side, target, stepPitch, sprints * (1 - lunge)) : stepPitch, lunge);
      target.sub(hips.position).applyQuaternion(toHips);
      const level = toHips.clone().multiply(new Quaternion().setFromAxisAngle(RIGHT, pitch));
      if (flight > 0.001) {
        const trailing = FLYING_ANKLE[side].clone();
        trailing.z += 0.35 * Math.sin(time * 2.3 + (side === 'left' ? 0 : 1.9)) + 2.4 * Math.max(0, mech.lean.ahead);
        target.lerp(trailing, flight);
        level.slerp(new Quaternion().setFromAxisAngle(RIGHT, FLYING_TOES), flight);
      }
      bend(legs[side], target, level);
    }
  }

  /** Moves the foot to where it is in a sprint, and turns the knee there. Call when the hips are in place. Returns its pitch. */
  private sprintWith(side: ArmSide, target: Vector3, pitch: number, share: number): number {
    const { mech, hips, legs, heading } = this;
    const hip = legs[side].upper.position.clone().applyQuaternion(hips.quaternion).add(hips.position);
    const phase = (mech.cycle + (side === 'right' ? 0.5 : 0)) % 1;
    const leg = sprintLeg(phase, mech.stride, hip.y, mech.push);
    const place = new Vector3(side === 'right' ? SPRINT_SIDE : -SPRINT_SIDE, hip.y - leg.below, hip.z).addScaledVector(heading, leg.ahead);
    target.lerp(place, share);
    const knee = heading.clone().multiplyScalar(leg.knee.ahead).setY(leg.knee.up).applyQuaternion(hips.quaternion.clone().invert());
    legs[side].bend.lerp(knee, share);
    return MathUtils.lerp(pitch, leg.pitch, share);
  }

  /** In a dash over the ground one foot slides ahead, and the other one drags its toes behind. Returns its pitch. */
  private slide(side: ArmSide, target: Vector3, pitch: number, lunge: number): number {
    const { heading } = this;
    // To the left, the left foot goes first, or its legs would cross.
    const first = side === (heading.x < -0.3 ? 'left' : 'right');
    const place = ANKLE.clone().addScaledVector(heading, first ? LUNGE.ahead : LUNGE.behind);
    place.x += side === 'right' ? 0 : -2 * ANKLE.x;
    if (!first) place.y += 1;
    target.lerp(place, lunge);
    return MathUtils.lerp(pitch, first ? 0.1 : TOES, lunge);
  }

  private footOf(
    side: ArmSide,
    { moving, running, kneel, airborne, guard }: { moving: number; running: number; kneel: number; airborne: boolean; guard: number },
  ): { target: Vector3; pitch: number } {
    const { mech, heading } = this;
    const { stride } = mech;
    const { lerp } = MathUtils;
    const way = side === 'right' ? 1 : -1;
    const standing = ANKLE.clone();
    standing.x = (standing.x + STANCE.wide * guard) * way;
    // The right foot steps into each blow, and is off the ground on the way.
    const { lunge } = this.hold.pose;
    standing.z += guard * (side === 'right' ? STANCE.ahead - lunge : STANCE.behind);
    if (side === 'right') standing.y += guard * this.stepLift;
    if (airborne) {
      // One knee goes up in a jump. When it falls from the sky, both feet hang down.
      const tucked = mech.phase === 'falling' ? 0 : 1;
      standing.y += side === 'right' ? 3.4 * tucked : 0.9 * tucked;
      standing.z += side === 'right' ? -2.6 * tucked : 2.6 * tucked + 0.6;
      return { target: standing, pitch: side === 'right' ? -0.25 : -0.75 };
    }
    const down = lerp(ON_GROUND[0], ON_GROUND[1], running);
    const phase = (mech.cycle + (side === 'right' ? 0.5 : 0)) % 1;
    const reach = stride * down;
    let along: number;
    let pitch = 0;
    if (phase < down) {
      const share = phase / down;
      along = reach * (1 - 2 * share);
      // Running, it lands on its heel and pushes off with its toes.
      const push = MathUtils.smoothstep(share, 0.5, 1);
      pitch = running * (0.3 * Math.max(0, 1 - share * 5) + PUSH_OFF * push);
      standing.y += running * 0.8 * push;
    } else {
      const share = (phase - down) / (1 - down);
      along = -reach * Math.cos(Math.PI * share);
      // Running, the heel comes up behind it at once, and then the knee goes far ahead.
      const lift = Math.sin(Math.PI * share ** lerp(1, 0.8, running));
      standing.y += lerp(FOOT_LIFT[0], FOOT_LIFT[1], running) * lift * moving + running * 0.8 * (1 - share) ** 2;
      const walks = -0.75 * Math.sin(Math.PI * share) * (1 - share) + 0.25 * share;
      const runs = lerp(PUSH_OFF, 0.3, MathUtils.smoothstep(share, 0.25, 0.95)) + HEEL_UP * Math.sin(Math.PI * Math.min(1, share * 1.6));
      pitch = lerp(walks, runs, running) * moving;
    }
    standing.addScaledVector(heading, along * moving);
    // It also has to lift its feet to turn on the spot.
    const step = Math.max(0, Math.sin(this.shuffle + (side === 'right' ? Math.PI : 0)));
    standing.y += step * 1.1 * this.turning * (1 - moving) * (1 - kneel);
    const kneeling = side === 'right' ? KNEELING_RIGHT : KNEELING_LEFT;
    // In between, the foot has to leave the ground.
    const target = standing.lerp(kneeling, kneel);
    target.y += Math.sin(Math.PI * kneel) * (side === 'left' ? 0.9 : 0.5);
    return { target, pitch: lerp(pitch, side === 'left' ? TOES : 0, kneel) };
  }

  /** They fold down along its back when it does not fly or dash. The engines turn to where the flames go. */
  private poseWings(): void {
    for (const engine of this.engines) engine.rotation.x = ENGINE_TURN * this.dashing * MathUtils.clamp(this.heading.z, -1, 0.3);
    const out = Math.max(this.flight, this.dashing) + 0.04 * this.flight * Math.sin(this.time * 7);
    const { right } = this.mech.lean;
    this.wings.right.rotation.set(0, 0, -FOLDED * (1 - out) - right * 0.5);
    this.wings.left.rotation.set(0, 0, FOLDED * (1 - out) - right * 0.5);
  }

  /** The foot that steps into a blow is only off the ground while it moves. */
  private get stepLift(): number {
    const { cut } = this.mech.arms;
    if (!cut || !this.hold.cutting) return 0;
    return 0.7 * Math.max(0, Math.sin(Math.PI * MathUtils.clamp((cut.age / cut.time - 0.27) / 0.16, 0, 1)));
  }

  private poseArms(seconds: number, inside: boolean): void {
    const { hips, torso } = this;
    const toTorso = hips.quaternion.clone().multiply(torso.quaternion).invert();
    for (const side of ARM_SIDES) {
      const { upper, lower, free } = this.arms[side];
      const pose = this.armPose(side, inside);
      const upperWay = pose.upper.normalize().applyQuaternion(toTorso);
      const lowerWay = pose.lower.normalize().applyQuaternion(toTorso);
      const upperTurn = new Quaternion().setFromUnitVectors(lower.position.clone().normalize(), upperWay);
      const lowerTurn = new Quaternion().setFromUnitVectors(DOWN, lowerWay);
      if (pose.roll) lowerTurn.premultiply(new Quaternion().setFromAxisAngle(lowerWay, pose.roll));
      const share = 1 - Math.exp(-pose.speed * seconds);
      upper.quaternion.copy(free.upper.slerp(upperTurn, share));
      lower.quaternion.copy(free.lower.slerp(upperTurn.invert().multiply(lowerTurn), share));
    }
  }

  /** How it holds an arm that has no blade in its hand. */
  private armPose(side: ArmSide, inside: boolean): ArmPose {
    const { mech, arms, time } = this;
    const { way } = arms[side];
    const weapon = mech.arms.weaponOf(side);
    const beat = Math.sin(mech.cycle * Math.PI * 2) * way * Math.min(1, this.pace) * (0.32 + 0.2 * Math.max(0, this.pace - 1));
    const sway = 0.03 * Math.sin(time * 1.7 + way);
    const v = (x: number, y: number, z: number) => new Vector3(x * way, y, z);
    const { running } = this;
    const stowed = mech.arms.stowed(side);
    /** Each arm is ahead when the leg on the other side is. */
    const pump = Math.cos((mech.cycle - KNEE_UP + 0.03) * Math.PI * 2) * way * PUMP * (1 - this.dashing);

    if (mech.phase === 'falling') return { upper: v(0.9, 0.25, 0.2), lower: v(0.7, 0.75, 0.1), speed: 30 };
    const { daggerShare } = mech.arms;
    const changes = daggerShare > 0 && daggerShare < 1 ? daggerShare : mech.arms.switched(side);
    if (changes < 1 && stowed < 0.5) {
      // It holds the arm in front of itself while it changes.
      const spin = changes * Math.PI * 2;
      return { upper: v(0.55, -0.7, -0.5), lower: v(0.25, 0.25, -1), roll: spin * way, speed: 12 };
    }
    if (mech.dash.active && !mech.arms.raised(side)) return { upper: v(0.6, -0.55, 0.6), lower: v(0.42, -0.55, 0.65), speed: 16 };
    if (mech.flying && !mech.arms.raised(side)) {
      // Held back a little, by the wind.
      const back = Math.max(0, mech.lean.ahead);
      return { upper: v(0.6, -0.8, 0.1 + back * 0.5), lower: v(0.38, -0.7, -0.5 + back * 1.1 + sway), speed: 6 };
    }
    if (mech.phase !== 'piloted') {
      const resting = mech.kneel > 0.5;
      if (side === 'left' && resting) return { upper: v(0.35, -0.85, -0.4), lower: v(0.05, -1, -0.12), speed: 8 };
      return { upper: v(0.35, -0.9, -0.15), lower: v(0.12, -0.35, -0.9), speed: 6 };
    }
    if (mech.arms.raised(side)) {
      const elbow = arms[side].lower.getWorldPosition(new Vector3());
      const aim = mech.aimPoint.clone().sub(elbow).applyAxisAngle(UP, -mech.yaw).normalize();
      // It never points through its own body.
      aim.z = Math.min(aim.z, -0.25);
      const { shot } = mech.arms;
      if (side === 'right' && shot) aim.y += 0.5 * Math.exp(-shot.age * 6) * Math.min(1, shot.age * 30);
      if (weapon === 'laser' && mech.arms.beam) aim.y += 0.006 * Math.sin(time * 70);
      return { upper: v(0.3, -0.5, -0.85), lower: aim, speed: 15 };
    }
    // From inside, you see both hands.
    if (inside && stowed < 0.5) {
      const bob = 0.1 * beat + sway;
      return { upper: v(0.34, -0.62, -0.7), lower: v(0.02, 0.16 + bob, -1), speed: 8 };
    }
    const upper = v(0.36, -0.9, -0.12 + beat).normalize();
    const lower = v(0.14, -0.62, -0.72 + beat * 0.7 + sway).normalize();
    upper.lerp(v(0.3, -Math.cos(pump), -Math.sin(pump)).normalize(), running);
    lower.lerp(v(-0.1, -Math.cos(pump + ELBOW), -Math.sin(pump + ELBOW)).normalize(), running);
    const { human } = this;
    if (human > 0) {
      const swing = Math.cos((mech.cycle - KNEE_UP + 0.03) * Math.PI * 2) * way;
      const angles = sprintArm(swing, mech.push);
      // It swings along its body, which leans ahead. The hand goes to the middle in front of the face.
      const along = (angle: number, out: number) =>
        v(out, -Math.cos(angle), -Math.sin(angle)).normalize().applyAxisAngle(RIGHT, -mech.lean.ahead * 0.85);
      upper.lerp(along(angles.upper, 0.3 - 0.08 * swing), human);
      lower.lerp(along(angles.lower, -0.04 - 0.24 * Math.max(0, swing)), human);
    }
    return { upper, lower, speed: MathUtils.lerp(MathUtils.lerp(8, 17, running), 30, human) };
  }

  private poseHead(position: Vector3, yaw: number, player: Vector3, seconds: number): void {
    const { mech, head, hatches } = this;
    const watched = mech.phase === 'piloted' ? mech.aimPoint : player;
    const eyes = position.clone().setY(position.y + mech.tuning.eyeHeight - mech.kneel * mech.tuning.kneelDrop);
    const way = watched.clone().sub(eyes).applyAxisAngle(UP, -yaw);
    const looks = mech.phase === 'falling' ? 0 : mech.awake;
    const turn = MathUtils.clamp(Math.atan2(-way.x, -way.z), -1, 1) * looks;
    const pitch = MathUtils.lerp(-0.55, MathUtils.clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.75, 0.6) * 0.8 - this.torso.rotation.x + mech.lean.ahead, looks);
    const roar = Math.sin(Math.PI * MathUtils.clamp(this.roarAge / 1.3, 0, 1));
    head.rotation.set(
      MathUtils.damp(head.rotation.x, pitch + 0.4 * roar, 5, seconds),
      MathUtils.damp(head.rotation.y, turn - this.torso.rotation.y * 0.7, 5, seconds),
      0,
      'YXZ',
    );
    hatches.right.rotation.y = -1.95 * mech.open;
    hatches.left.rotation.y = 1.95 * mech.open;
  }

  /** The old weapon folds up into the arm, and then the new one unfolds. */
  private poseWeapons(): void {
    const { mech, weapons, arms, leftHand } = this;
    const { daggerShare } = mech.arms;
    const show = (id: MechWeaponId, size: number) => {
      const weapon = weapons[id];
      weapon.visible = size > 0.01;
      // Its length comes last.
      weapon.scale.set(Math.min(1.06, size * 1.6), Math.max(0.001, size), Math.min(1.06, size * 1.6));
    };
    show('dagger', unfold(daggerShare * 2 - 1) * (1 - MathUtils.smoothstep(mech.arms.stowed('right'), 0, 1)));
    this.shards.rotation.y = this.time * SHARD_SPEED * (1 + 5 * mech.arms.hush);
    leftHand.fist.visible = this.hold.grips.left > 0.35;
    leftHand.open.visible = !leftHand.fist.visible;
    for (const side of ARM_SIDES) {
      const share = mech.arms.switched(side);
      const stowed = mech.arms.stowed(side);
      const out = 1 - MathUtils.smoothstep(stowed, 0, 1);
      const current = mech.arms.weaponOf(side);
      for (const id of ARM_WEAPONS[side]) {
        const own = id === current ? unfold(share * 2 - 1) : 1 - MathUtils.smoothstep(share, 0, 0.45);
        show(id, out * own * (1 - MathUtils.smoothstep(daggerShare, 0, 0.45)));
      }
      const open = Math.max(Math.sin(Math.PI * share) * out, Math.sin(Math.PI * daggerShare) * out, Math.sin(Math.PI * stowed));
      for (const flap of arms[side].flaps) flap.part.position.copy(flap.rest).addScaledVector(flap.out, 0.75 * open);
    }
    // Those that flew away come back one after the other while the arm reloads.
    const { ready } = mech.arms.status('left');
    const { salvoLeft } = mech.arms;
    this.missiles.forEach((missile, i) => {
      const back = salvoLeft > 0 ? 0 : MathUtils.clamp(ready * 1.25 * this.missiles.length - i, 0, 1);
      const left = salvoLeft > this.missiles.length - 1 - i ? 1 : back;
      missile.visible = weaponIs(mech, 'missiles') ? left > 0.02 : true;
      missile.scale.setScalar(Math.max(0.02, left));
    });
  }

  private lightUp(): void {
    const { mech, time } = this;
    const flicker = 0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3);
    // It blinks twice before it is awake.
    const awake = mech.awake > 0 && mech.awake < 1 ? mech.awake * (Math.sin(mech.awake * 22) > -0.2 ? 1 : 0.15) : mech.awake;
    shine(this.bodyLights, 0.05 + 0.95 * awake * flicker + 2.5 * mech.flare);
    shine(this.laserLights, mech.arms.beam ? 1 : 0.4 + 0.1 * Math.sin(time * 3));
    shine(this.jetLights, mech.thrust > 0.01 ? 0.5 + 0.5 * mech.thrust : 0.04);
    const charge = mech.arms.railCharge;
    const shot = mech.arms.shot ? Math.exp(-mech.arms.shot.age * 3) : 0;
    this.coils.forEach((lights, i) => shine(lights, 0.12 + 0.88 * Math.max(shot, MathUtils.clamp(charge * this.coils.length - i, 0, 1))));
  }
}

function weaponIs(mech: Mech, id: ArmWeaponId): boolean {
  return mech.arms.weaponOf('left') === id;
}

/** Goes a little too far, and then back. */
function unfold(share: number): number {
  if (share <= 0) return 0;
  if (share >= 1) return 1;
  return 1 + 2.2 * (share - 1) ** 3 + 1.2 * (share - 1) ** 2;
}

function anchor(parent: Object3D, at: Vector3): Object3D {
  const point = new Object3D();
  point.position.copy(at);
  parent.add(point);
  return point;
}

function placeOf(object: Object3D): Vector3 {
  return new Vector3().setFromMatrixPosition(object.matrixWorld);
}

/** All parts made of light that are not in `taken` yet. */
function lightsIn(root: Object3D, taken: Set<Object3D>): Light[] {
  const lights: Light[] = [];
  root.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.material instanceof MeshBasicMaterial) || taken.has(part)) return;
    taken.add(part);
    lights.push({ material: part.material });
  });
  return lights;
}

function shine(lights: readonly Light[], strength: number): void {
  for (const { material } of lights) material.color.copy(new Color(strength, strength, strength));
}
