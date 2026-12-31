import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { Arsenal, WeaponId } from '../combat/Arsenal';
import type { BombParts } from '../combat/BombParts';
import type { BowParts } from '../combat/BowParts';
import type { CannonParts } from '../combat/CannonParts';
import type { FistSide, FistsParts } from '../combat/FistsParts';
import type { GauntletParts } from '../combat/GauntletParts';
import type { GramophoneParts } from '../combat/GramophoneParts';
import type { HammerParts } from '../combat/HammerParts';
import type { LanceParts } from '../combat/LanceParts';
import type { MagnetParts } from '../combat/MagnetParts';
import type { RevolverParts } from '../combat/RevolverParts';
import type { RifleParts } from '../combat/RifleParts';
import type { SawParts } from '../combat/SawParts';
import { swingAt } from '../combat/swing';
import type { ThrowerParts } from '../combat/ThrowerParts';
import type { WrenchParts } from '../combat/WrenchParts';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { ArmorTuning } from './armor';
import { ArmorParts } from './ArmorParts';
import type { PlayerLook } from './outfitLook';
import type { DrinkPose } from './drinkPose';
import { bendLimb, PlayerRig, type Side } from './PlayerRig';
import { PotionBottle } from './PotionBottle';

/** Where a hand is, and how it is turned. */
interface Hold {
  /** The middle of what the hand is closed around. */
  point: Vector3;
  turn: Quaternion;
}

/** Shoulders and elbows are seen from the eyes. The elbows are directions. */
const SHOULDERS: Record<Side, Vector3> = { left: new Vector3(-0.34, -0.36, 0), right: new Vector3(0.36, -0.36, 0) };
const ELBOWS: Record<Side, Vector3> = { left: new Vector3(-0.7, -1.1, 0.1), right: new Vector3(0.6, -1, 0.1) };
/** A shoulder comes along when the hand is further away than this, so that the arm always reaches. */
const REACH = 0.47;
/** From the wrist to the hollow of the hand, in metres. */
const HOLLOW: Record<Side, Vector3> = { left: new Vector3(0.045, -0.08, 0), right: new Vector3(-0.045, -0.08, 0) };

/** Around the handle of the hammer, with the arm behind the blow. */
const HAMMER_TURN = turnHand(new Vector3(0, 0, -1), new Vector3(0, -1, 0));
/** The right hand on each weapon, seen from the weapon. On the sword, the knuckles are behind its edge. */
const RIGHT_HOLDS: Record<Exclude<WeaponId, 'gauntlet'>, Hold> = {
  sword: { point: new Vector3(0, 0, -0.03), turn: turnHand(new Vector3(0, 0, -1), new Vector3(1, 0, 0)) },
  rifle: { point: new Vector3(0, 0, 0.11), turn: turnHand(new Vector3(0, 0.6, -0.8), new Vector3(-0.35, -0.6, -0.5)) },
  hammer: { point: new Vector3(0, 0, -0.03), turn: HAMMER_TURN },
  cannon: { point: new Vector3(0, 0.01, 0.1), turn: turnHand(new Vector3(0, 0.6, -0.8), new Vector3(-0.35, -0.6, -0.5)) },
  saws: { point: new Vector3(0, 0.01, 0.1), turn: turnHand(new Vector3(0, 0.6, -0.8), new Vector3(-0.35, -0.6, -0.5)) },
  chain: { point: new Vector3(0, 0, 0.02), turn: turnHand(new Vector3(0, 0, -1), new Vector3(0.2, -1, 0)) },
  thrower: { point: new Vector3(0, -0.06, 0.02), turn: turnHand(new Vector3(0, 0.88, -0.47), new Vector3(-0.35, -0.5, -0.7)) },
  bombs: { point: new Vector3(0, 0.01, 0.1), turn: turnHand(new Vector3(0, 0.6, -0.8), new Vector3(-0.35, -0.6, -0.5)) },
  wrench: { point: new Vector3(0, 0, -0.01), turn: HAMMER_TURN },
  // On the string. The game moves this along with it.
  bow: { point: new Vector3(0, 0.094, 0.131), turn: turnHand(new Vector3(0, 1, 0), new Vector3(-0.25, 0, -1)) },
  umbrella: { point: new Vector3(0, 0, 0.01), turn: turnHand(new Vector3(0, 0, -1), new Vector3(0.2, -1, 0)) },
  lance: { point: new Vector3(0, -0.06, 0.02), turn: turnHand(new Vector3(0, 0.88, -0.47), new Vector3(-0.35, -0.5, -0.7)) },
  magnet: { point: new Vector3(0, 0.01, 0.1), turn: turnHand(new Vector3(0, 0.6, -0.8), new Vector3(-0.35, -0.6, -0.5)) },
  // Around the bar of the right fist. The left hand does the same with the other one.
  fists: { point: new Vector3(), turn: turnHand(new Vector3(0, 1, 0), new Vector3(0, 0, -1)) },
  gramophone: { point: new Vector3(0, -0.06, 0.02), turn: turnHand(new Vector3(0, 0.88, -0.47), new Vector3(-0.35, -0.5, -0.7)) },
  revolver: { point: new Vector3(0, -0.005, 0.005), turn: turnHand(new Vector3(0, 0.88, -0.47), new Vector3(-0.25, -0.45, -0.85)) },
};
/** The right hand with the gauntlet, seen from the eyes: ready, stretched out to attack, and while it is put on. */
const GAUNTLET_READY = gauntletHold(new Vector3(0.25, -0.24, -0.74), new Vector3(-0.1, 0.5, -1));
const GAUNTLET_STRIKE = gauntletHold(new Vector3(0.17, -0.18, -0.86), new Vector3(-0.12, 0.2, -1));
const GAUNTLET_SHOWN = gauntletHold(new Vector3(0.18, -0.22, -0.7), new Vector3(-0.5, 0.95, -0.35));
/** How quickly the arm goes out, and how long it stays there after a strike, in seconds. */
const STRIKE_SPEED = 22;
const STRIKE_SECONDS = 0.3;
/** Each strike throws the hand back, in metres. */
const STRIKE_KICK = 0.07;
/** The left hand carries the rifle from below. */
const FOREGRIP: Hold = {
  point: new Vector3(-0.01, -0.03, -0.52),
  turn: turnHand(new Vector3(0, 0, -1), new Vector3(0.8, 0.35, 0)),
};
/** The left hand at the end of the hammer's handle, and of the wrench. */
const HAMMER_END: Hold = { point: new Vector3(0, 0, 0.26), turn: turnHand(new Vector3(0, 0, -1), new Vector3(0.5, -1, 0)) };
/** The left hand around the grip of the bow. */
const BOW_GRIP: Hold = { point: new Vector3(0, -0.02, -0.02), turn: turnHand(new Vector3(0, 1, 0), new Vector3(0.35, 0, -1)) };
/** The left hand around the front grip of the gramophone, which stands upright. */
const GRAMOPHONE_GRIP_TURN = turnHand(new Vector3(0, 1, 0), new Vector3(0.5, 0, -0.9));
/** The left hand on the plunger of the bomb launcher. */
const PLUNGER: Hold = { point: new Vector3(0, 0.36, -0.1), turn: turnHand(new Vector3(1, 0, 0), new Vector3(0.2, 0.3, -1)) };
/** The left hand around two new shells. */
const SHELLS_TURN = turnHand(new Vector3(0.7, 0.7, 0), new Vector3(0.2, 0.3, -1));
/** The left hand around a new battery. */
const BATTERY_TURN = turnHand(new Vector3(0.64, 0.77, 0), new Vector3(0, 0, -1));
/** The left hand around six new rounds, seen from the revolver. */
const ROUNDS_TURN = turnHand(new Vector3(0.75, 0.65, 0.1), new Vector3(0.3, 0.1, -1));
/** The left hand right after it flicked a coin up, seen from the eyes. */
const TOSSED: Hold = {
  point: new Vector3(-0.2, -0.17, -0.78),
  turn: turnHand(new Vector3(0.35, 0.9, 0.35), new Vector3(0.35, 0.75, -0.6)),
};
/** The left hand when it has nothing to do, seen from the eyes. */
const FREE: Hold = {
  point: new Vector3(-0.42, -0.4, -0.8),
  turn: turnHand(new Vector3(0.5, 0.75, -0.2), new Vector3(0.35, 0, -1)),
};
/** A swing goes past there, so the hand makes room for it. */
const OUT_OF_THE_WAY = new Vector3(-0.12, -0.3, 0.1);
/** The left hand on the rope: from here it reaches towards the hook. */
const ROPE_PLACE = new Vector3(-0.3, -0.3, -0.6);
const ROPE_REACH = 0.18;
/** How much further it reaches at the moment of the shot, in metres, and how fast it comes back. */
const SHOT_REACH = 0.16;
const SHOT_FADING = 7;
/** The left hand with a potion, seen from the eyes: at the belt, held up, and at the mouth. The thumb is at its neck. */
const POTION_BELT: Hold = {
  point: new Vector3(-0.34, -0.78, -0.55),
  turn: turnHand(new Vector3(0.1, 1, -0.2), new Vector3(0.5, 0.3, -1)),
};
const POTION_SHOWN: Hold = {
  point: new Vector3(-0.14, -0.22, -0.62),
  turn: turnHand(new Vector3(0.12, 1, 0.05), new Vector3(0.8, 0.2, -0.7)),
};
const POTION_MOUTH: Hold = {
  point: new Vector3(-0.14, -0.08, -0.5),
  turn: turnHand(new Vector3(0.62, -0.5, 0.6), new Vector3(0.5, 0.8, 0.1)),
};
/** Each gulp lifts the bottle this much, in metres. */
const GULP_LIFT = 0.012;
/** The weapon goes down this far while you drink, in metres. */
export const DRINK_LOWERING = 0.24;
const GRAB_SPEED = 26;

/** The hand never points behind you, or the arm would go through your eyes. */
const LEAST_AHEAD = 0.45;
const CHANGE_SPEED = 13;

/** Everything that knows where a hand has to be. */
export interface HeldParts {
  rifle: RifleParts;
  gauntlet: GauntletParts;
  hammer: HammerParts;
  cannon: CannonParts;
  saws: SawParts;
  revolver: RevolverParts;
  thrower: ThrowerParts;
  bombs: BombParts;
  wrench: WrenchParts;
  bow: BowParts;
  lance: LanceParts;
  magnet: MagnetParts;
  fists: FistsParts;
  gramophone: GramophoneParts;
}

/** The weapons that you hold with one hand. */
type OneHanded = 'sword' | 'gauntlet' | 'chain' | 'revolver' | 'umbrella';
const isOneHanded = (weapon: WeaponId): weapon is OneHanded => weapon === 'sword' || weapon === 'gauntlet' || weapon === 'chain' || weapon === 'revolver' || weapon === 'umbrella';

/** Your own arms in first person. They hold on to the weapon, wherever that moves. */
export class FirstPersonArms {
  readonly group: Object3D;
  /** Only the grapple and the gloves are in view. */
  readonly armor: ArmorParts;
  private readonly rig: PlayerRig;
  /** Shares from 0 to 1: how much the left hand is on a weapon for two hands, and on the rope. */
  private onWeapon = 0;
  private onRope = 0;
  /** The latest weapon that needs both hands. */
  private twoHanded: Exclude<WeaponId, OneHanded> = 'rifle';
  /** The same for a potion. */
  private onPotion = 0;
  private readonly bottle: PotionBottle;
  /** 1 when the hook is shot, and then fading to 0. */
  private shot = 0;
  private hookIsOut = false;
  /** How far the gauntlet is stretched out, from 0 to 1. */
  private striking = 0;
  private readonly hookDirection = new Vector3(0, 0, -1);

  constructor(
    library: ModelLibrary,
    private readonly arsenal: Arsenal,
    private readonly weapons: Record<WeaponId, Object3D>,
    private readonly parts: HeldParts,
    potionModel: string,
    armorTuning: ArmorTuning,
  ) {
    this.rig = new PlayerRig(library);
    this.armor = new ArmorParts(this.rig, library, armorTuning, ['grapple', 'gloves']);
    const { group, hips, body, arms } = this.rig;
    this.group = group;
    hips.removeFromParent();
    for (const part of [...body.children]) {
      if (part !== arms.left.upper && part !== arms.right.upper) part.removeFromParent();
    }
    // The shoulders are placed from the eyes.
    body.position.set(0, 0, 0);
    arms.right.lower.add(parts.gauntlet.group);
    this.bottle = new PotionBottle(library, potionModel);
    this.bottle.model.position.copy(HOLLOW.left);
    // Its neck is on the side of the thumb.
    this.bottle.model.rotation.x = -Math.PI / 2;
    arms.left.end.add(this.bottle.model);
  }

  applyLook(look: Readonly<PlayerLook>): void {
    this.rig.applyLook(look);
  }

  /**
   * Call after the weapons moved. `hook` is where the hook is, seen from the eyes, or null if it
   * is put away. `drink` is null while you are not drinking.
   */
  update(seconds: number, hook: Vector3 | null, drink: DrinkPose | null): void {
    const { currentId: weapon, sword } = this.arsenal;
    const needsBoth = !isOneHanded(weapon);
    if (needsBoth) this.twoHanded = weapon;
    this.onWeapon = MathUtils.damp(this.onWeapon, Number(needsBoth), CHANGE_SPEED, seconds);
    this.onRope = MathUtils.damp(this.onRope, Number(hook !== null), CHANGE_SPEED, seconds);
    this.shot = hook && !this.hookIsOut ? 1 : this.shot * Math.exp(-SHOT_FADING * seconds);
    this.hookIsOut = hook !== null;
    this.armor.hookIsOut = this.hookIsOut;
    this.armor.gauntletOn = weapon === 'gauntlet';
    if (hook) {
      this.hookDirection.copy(hook).normalize();
      this.hookDirection.z = Math.min(this.hookDirection.z, -LEAST_AHEAD);
      this.hookDirection.normalize();
    }
    this.onPotion = MathUtils.damp(this.onPotion, Number(drink !== null), GRAB_SPEED, seconds);
    this.bottle.update(drink);
    this.place('right', weapon === 'gauntlet' ? this.holdGauntlet(seconds, drink?.lowered ?? 0) : this.holdWeapon(weapon));
    this.parts.gauntlet.followHand(this.rig.arms.right.end.quaternion);
    const free = { point: FREE.point.clone(), turn: FREE.turn };
    const { windUp, recovery } = swingAt(sword.swingAge, sword.tuning.swing);
    free.point.addScaledVector(OUT_OF_THE_WAY, windUp * (1 - recovery));
    const helping = mix(free, this.helpHold(), this.onWeapon);
    const working = mix(this.serveRevolver(helping), this.holdRope(), this.onRope);
    this.place('left', mix(working, holdPotion(drink), this.onPotion));
    this.group.updateMatrixWorld(true);
  }

  private holdWeapon(weapon: Exclude<WeaponId, 'gauntlet'>): Hold {
    const { point, turn } = RIGHT_HOLDS[weapon];
    if (weapon === 'fists') return this.holdFist('right');
    if (weapon === 'bow') return onObject(this.weapons.bow, { point: this.parts.bow.nock.clone(), turn });
    const up = weapon === 'hammer' || weapon === 'wrench' ? this.parts[weapon].motion.slide : 0;
    return onObject(this.weapons[weapon], { point: point.clone().setZ(point.z - up), turn });
  }

  private holdFist(side: FistSide): Hold {
    return onObject(this.weapons.fists, onObject(this.parts.fists.part(side), RIGHT_HOLDS.fists));
  }

  /** It is worn, so the hand goes by itself. */
  private holdGauntlet(seconds: number, lowered: number): Hold {
    const { gauntlet, drawn } = this.arsenal;
    const strikes = gauntlet.zapping || gauntlet.strikeAge < STRIKE_SECONDS;
    this.striking = MathUtils.damp(this.striking, Number(strikes), STRIKE_SPEED, seconds);
    const shown = 1 - this.parts.gauntlet.unfolding.share([0.55, 1]);
    const hold = mix(mix(GAUNTLET_READY, GAUNTLET_SHOWN, shown), GAUNTLET_STRIKE, this.striking);
    hold.point.z += STRIKE_KICK * (gauntlet.lastWasShock ? 2 : 1) * Math.max(0, 1 - gauntlet.strikeAge / 0.14);
    hold.point.y -= (1 - drawn) * 0.6 + lowered * DRINK_LOWERING;
    return hold;
  }

  /** The left hand on the weapon, or bringing a battery or shells while you reload. */
  private helpHold(): Hold {
    if (this.twoHanded === 'fists') return this.holdFist('left');
    const { rifle, cannon, saws, thrower, bombs, lance, magnet, gramophone } = this.parts;
    const holds = {
      rifle: () => mix(FOREGRIP, { point: rifle.batteryPlace, turn: BATTERY_TURN }, rifle.raised),
      hammer: () => HAMMER_END,
      cannon: () => mix({ point: cannon.foregrip, turn: FOREGRIP.turn }, { point: cannon.shellPlace, turn: SHELLS_TURN }, cannon.reach),
      saws: () => ({ point: saws.foregrip, turn: FOREGRIP.turn }),
      thrower: () => ({ point: thrower.foregrip, turn: FOREGRIP.turn }),
      // It lets go for a moment to push the plunger.
      bombs: () => mix({ point: bombs.foregrip, turn: FOREGRIP.turn }, PLUNGER, bombs.push),
      wrench: () => HAMMER_END,
      bow: () => BOW_GRIP,
      lance: () => ({ point: lance.foregrip, turn: FOREGRIP.turn }),
      magnet: () => ({ point: magnet.foregrip, turn: FOREGRIP.turn }),
      gramophone: () => ({ point: gramophone.foregrip, turn: GRAMOPHONE_GRIP_TURN }),
    };
    return onObject(this.weapons[this.twoHanded], holds[this.twoHanded]());
  }

  /** The left hand brings new rounds, and throws the coins. */
  private serveRevolver(hold: Hold): Hold {
    const { reach, roundsPlace, toss } = this.parts.revolver;
    const loading = reach > 0 ? mix(hold, onObject(this.weapons.revolver, { point: roundsPlace, turn: ROUNDS_TURN }), reach) : hold;
    return toss > 0 ? mix(loading, TOSSED, toss) : loading;
  }

  /** The middle of the left hand, in the scene of the weapons. */
  get coinHand(): Vector3 {
    return this.rig.arms.left.end.localToWorld(HOLLOW.left.clone());
  }

  private holdRope(): Hold {
    const reach = ROPE_REACH + SHOT_REACH * this.shot;
    const point = ROPE_PLACE.clone().addScaledVector(this.hookDirection, reach);
    return { point, turn: turnHand(new Vector3(1, 0.4, 0), this.hookDirection) };
  }

  private place(side: Side, { point, turn }: Hold): void {
    const arm = this.rig.arms[side];
    const wrist = point.clone().sub(HOLLOW[side].clone().applyQuaternion(turn));
    const toShoulder = SHOULDERS[side].clone().sub(wrist).clampLength(0, REACH);
    arm.upper.position.copy(wrist).add(toShoulder);
    bendLimb(arm, arm.end.position, wrist, ELBOWS[side], 1);
    arm.end.quaternion.copy(arm.upper.quaternion).multiply(arm.lower.quaternion).invert().multiply(turn);
  }
}

/**
 * Turns a hand that is closed around a handle. `thumb` is the way along the handle to the side of
 * the thumb, and `fingers` is where the arm would go on, straight through the hand.
 */
export function turnHand(thumb: Vector3, fingers: Vector3): Quaternion {
  const z = thumb.clone().normalize().negate();
  const y = fingers.clone().addScaledVector(z, -fingers.dot(z)).normalize().negate();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
}

/** The hand flat ahead, with the thumb up. `fingers` is where they point. */
function gauntletHold(point: Vector3, fingers: Vector3): Hold {
  return { point, turn: turnHand(new Vector3(0.25, 1, 0), fingers) };
}

/** After the last drop the hand is at the belt, out of view. */
function holdPotion(drink: DrinkPose | null): Hold {
  if (!drink) return POTION_BELT;
  const hold = mix(mix(POTION_BELT, POTION_SHOWN, drink.raised), POTION_MOUTH, drink.tipped * drink.raised);
  hold.point.y += GULP_LIFT * drink.gulp;
  return hold;
}

/** From the space of an object to the space it is in. */
function onObject(object: Object3D, { point, turn }: Hold): Hold {
  object.updateMatrix();
  return { point: point.clone().applyMatrix4(object.matrix), turn: object.quaternion.clone().multiply(turn) };
}

function mix(from: Hold, to: Hold, share: number): Hold {
  return { point: from.point.clone().lerp(to.point, share), turn: from.turn.clone().slerp(to.turn, share) };
}
