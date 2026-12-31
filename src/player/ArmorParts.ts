import { MathUtils, Vector3, type Object3D } from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { ARMOR_IDS, type ArmorId, type ArmorTuning } from './armor';
import type { ArmorFit } from './outfitLook';
import { SIDES, type Limb, type PlayerRig, type Side } from './PlayerRig';
import { EngineParts, OwlParts, SkateParts, WatchParts } from './MachineParts';
import { WingParts } from './WingParts';

/** The groups of an armor model for each side, and the part of the body that each goes on. */
const JOINTS: Record<string, (rig: PlayerRig, side: Side) => Object3D> = {
  leg: ({ legs }, side) => legs[side].upper,
  shin: ({ legs }, side) => legs[side].lower,
  foot: ({ legs }, side) => legs[side].end,
  forearm: ({ arms }, side) => arms[side].lower,
  hand: ({ arms }, side) => arms[side].end,
  shoulder: ({ arms }, side) => arms[side].upper,
};
/** The one on the body. That of the chest plate has a group for each gender, which are chosen like the rest of the look. */
const BODY = 'armor_body';
/** The coil of the belt has the same shape twice: one glows, and one is dark. */
const COIL = { charged: 'coil_charged', empty: 'coil_empty' };
/** The same for the spare heart. */
const HEART = { charged: 'heart_full', empty: 'heart_empty' };
/** The rim of the slow watch and the lines of the mirror plates, too. */
const WATCH = { charged: 'watch_lit', empty: 'watch_dark' };
const MIRRORS = { charged: 'mirrors_lit', empty: 'mirrors_dark' };
/** The cloth of the cloak hangs from the neck. It flies up when you run: radians for each m/s, and at most. */
const CLOTH = 'cloak_cloth';
const CLOTH_LIFT = { perSpeed: 0.055, most: 0.95, softness: 6, flutter: 0.05 };
/** The claw in the mouth of the launcher. Its origin is the middle of the mouth. */
const CLAW = 'launcher_claw';

type SteamyArmor = 'boots' | 'legs';

/** Where steam comes out: on which part, and where on it, in metres. `x` is outwards. */
const VENTS: Record<SteamyArmor, { joint: keyof Limb; at: Vector3 }> = {
  boots: { joint: 'end', at: new Vector3(0.1, -0.09, 0.05) },
  legs: { joint: 'lower', at: new Vector3(0, -0.18, 0.18) },
};

/** The armor on the body of the player. It moves along with it. */
export class ArmorParts {
  private readonly models: Record<ArmorId, Object3D[]> = { grapple: [], boots: [], legs: [], gloves: [], chest: [], wings: [], belt: [], ram: [], heart: [], cloak: [], watch: [], mirrors: [], engine: [], owl: [], skates: [], anvil: [] };
  private wings: WingParts | null = null;
  private watch: WatchParts | null = null;
  private engine: EngineParts | null = null;
  private owl: { parts: OwlParts; bird: Object3D } | null = null;
  private readonly skates = new SkateParts();
  private cloth: Object3D | null = null;
  private lift = 0;
  private time = 0;
  private readonly claws: Object3D[] = [];
  /** The parts of the right glove. */
  private readonly rightGlove: Object3D[] = [];
  private worn: readonly (ArmorId | null)[] = [];
  private hasGauntlet = false;

  constructor(
    private readonly rig: PlayerRig,
    library: ModelLibrary,
    tuning: ArmorTuning,
    /** The armor that can be seen at all. In first person you only have arms. */
    ids: readonly ArmorId[] = ARMOR_IDS,
  ) {
    for (const id of ids) {
      const model = library.create(tuning[id].model);
      const hang = (name: string, joint: () => Object3D) => {
        const part = model.getObjectByName(name);
        if (!part) return null;
        // Its origin is the joint, so it only has to hang on it.
        part.position.set(0, 0, 0);
        joint().add(part);
        this.models[id].push(part);
        const claw = part.getObjectByName(CLAW);
        if (claw) this.claws.push(claw);
        return part;
      };
      const onBody = hang(BODY, () => rig.body);
      if (id === 'wings' && onBody) this.wings = new WingParts(onBody);
      if (id === 'watch' && onBody) this.watch = new WatchParts(onBody);
      if (id === 'engine' && onBody) this.engine = new EngineParts(onBody);
      const bird = onBody?.getObjectByName('owl_bird');
      if (bird) this.owl = { parts: new OwlParts(bird), bird };
      if (id === 'cloak') this.cloth = onBody?.getObjectByName(CLOTH) ?? null;
      for (const side of SIDES) {
        for (const [name, jointOf] of Object.entries(JOINTS)) {
          const part = hang(`armor_${side}_${name}`, () => jointOf(rig, side));
          if (part && id === 'skates') this.skates.add(part);
          if (part && id === 'gloves' && side === 'right') this.rightGlove.push(part);
        }
      }
    }
    this.beltCharged = true;
    this.heartReady = true;
    this.mirrorsReady = true;
    this.runWatch(0, 'rest');
    this.show();
    rig.watchFit((fit) => this.fitOver(fit));
  }

  /** Everything goes over the clothes, and a coat is thicker than a vest. The legs are the same in all of them. */
  private fitOver({ body: [wide, deep], arms }: ArmorFit): void {
    for (const part of ARMOR_IDS.flatMap((id) => this.models[id])) {
      if (part.name === BODY) part.scale.set(wide, 1, deep);
      else if (/_(shoulder|forearm)$/.test(part.name)) part.scale.set(arms, 1, arms);
    }
  }

  /** The wings snap open to glide, and fold up again. */
  moveWings(seconds: number, gliding: boolean): void {
    this.wings?.update(seconds, gliding);
  }

  /** The cloth of the cloak trails behind you. */
  swingCloak(seconds: number, speed: number): void {
    if (!this.cloth) return;
    this.time += seconds;
    this.lift = MathUtils.damp(this.lift, Math.min(CLOTH_LIFT.most, speed * CLOTH_LIFT.perSpeed), CLOTH_LIFT.softness, seconds);
    this.cloth.rotation.x = -this.lift - CLOTH_LIFT.flutter * (0.3 + this.lift * 2) * Math.sin(this.time * (3 + speed));
  }

  set beltCharged(charged: boolean) {
    showOneOf(this.models.belt, COIL, charged);
  }

  set heartReady(ready: boolean) {
    showOneOf(this.models.heart, HEART, ready);
  }

  set mirrorsReady(ready: boolean) {
    showOneOf(this.models.mirrors, MIRRORS, ready);
  }

  runWatch(seconds: number, state: 'rest' | 'running' | 'winding'): void {
    showOneOf(this.models.watch, WATCH, state !== 'winding');
    this.watch?.update(seconds, state);
  }

  /** `pressure` goes from 0 to 1. */
  runEngine(seconds: number, pressure: number): void {
    this.engine?.update(seconds, pressure);
  }

  /** The owl looks around on your shoulder, unless it is `away`. */
  seatOwl(seconds: number, away: boolean): void {
    if (!this.owl) return;
    this.owl.bird.visible = !away;
    this.owl.parts.sit(seconds);
  }

  /** `speed` is that of your slide, in m/s. */
  rollSkates(seconds: number, speed: number): void {
    this.skates.update(seconds, speed);
  }

  /** Shows these, and hides the rest. */
  wear(worn: readonly (ArmorId | null)[]): void {
    this.worn = worn;
    this.show();
  }

  /** The tesla gauntlet goes on the same hand as the right glove, so you only see one of them. */
  set gauntletOn(on: boolean) {
    if (on === this.hasGauntlet) return;
    this.hasGauntlet = on;
    this.show();
  }

  private show(): void {
    for (const id of ARMOR_IDS) for (const part of this.models[id]) part.visible = this.worn.includes(id);
    if (this.hasGauntlet) for (const part of this.rightGlove) part.visible = false;
  }

  /** While the hook is out, its claw is at the end of the rope and not in the launcher. */
  set hookIsOut(out: boolean) {
    for (const claw of this.claws) claw.visible = !out;
  }

  /** The mouth of the launcher, where the rope comes out, in world space. */
  get ropeStart(): Vector3 {
    return this.claws[0].getWorldPosition(new Vector3());
  }

  /** Where the steam of both legs comes out, in world space. */
  vents(id: SteamyArmor): Vector3[] {
    const { joint, at } = VENTS[id];
    return SIDES.map((side) => this.rig.legs[side][joint].localToWorld(new Vector3(side === 'left' ? -at.x : at.x, at.y, at.z)));
  }
}

/** Some parts have the same shape twice: one glows, and one is dark. */
function showOneOf(parts: readonly Object3D[], names: { charged: string; empty: string }, charged: boolean): void {
  for (const part of parts) {
    for (const [name, visible] of [[names.charged, charged], [names.empty, !charged]] as const) {
      const lit = part.getObjectByName(name);
      if (lit) lit.visible = visible;
    }
  }
}
