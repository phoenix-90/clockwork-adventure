import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { AssetError } from '../core/assets';
import { findPart } from '../render/ModelLibrary';
import { BATTERIES, type SteamRifle } from './SteamRifle';

/** Away from the rack, seen from the rifle. */
const OUTWARDS = new Vector3(-0.77, 0.64, 0);
/** Where a new battery comes from, and where it waits to be pushed in, in metres from its slot. */
const FROM_POCKET = new Vector3(-0.42, -0.34, 0.12);
const ABOVE_SLOT = OUTWARDS.clone().multiplyScalar(0.13);
/** The shares of its time at which a new battery is above its slot, and fully in. */
const ARRIVES = 0.5;
const SITS = 0.85;
/** The hand is this far outside of the battery that it holds, in metres. */
const HAND_OUTSIDE = 0.03;
/** An empty battery is thrown out at this speed, falls, and disappears. In metres and seconds. */
const THROW_SPEED = 1.1;
const GRAVITY = 5;
const FALL_SECONDS = 0.6;
/** The light of a folded rifle, as a share of its normal light. */
const DIM = 0.12;

interface Battery {
  part: Object3D;
  slot: Vector3;
  liquid: Mesh;
  /** The empty one that falls out. */
  spent: Object3D;
  /** False from when the empty one is thrown out until a new one is pushed in. */
  inSlot: boolean;
  falling: boolean;
}

/** The batteries on a rifle model. Their liquid shows the charge, and reloading swaps them. */
export class RifleBatteries {
  private readonly batteries: Battery[];
  private wasReloading = false;
  /** The charge when reloading began. Everything above it is replaced. */
  private keptCharge = 0;
  private secondsSinceThrow = Infinity;

  constructor(
    model: Object3D,
    private readonly rifle: SteamRifle,
  ) {
    this.batteries = Array.from({ length: BATTERIES }, (_, i) => {
      const part = findPart(model, `battery_${i + 1}`, rifle.tuning.model);
      const spent = part.clone(true);
      findLiquid(spent).visible = false;
      spent.visible = false;
      part.parent!.add(spent);
      return { part, slot: part.position.clone(), liquid: findLiquid(part), spent, inSlot: true, falling: false };
    });
  }

  /** How far the new battery is on its way, from 0 to 1, or null if there is none. */
  get arrival(): number | null {
    const { reloading, charge } = this.rifle;
    if (!reloading) return null;
    const filled = charge * BATTERIES;
    const start = Math.max(Math.floor(filled), this.keptCharge * BATTERIES);
    return MathUtils.inverseLerp(start, Math.floor(filled) + 1, filled);
  }

  /** From 0 to 1 and back, while a battery is pressed into its slot. */
  get press(): number {
    const progress = this.arrival ?? 0;
    return progress < ARRIVES ? 0 : Math.sin(((progress - ARRIVES) / (1 - ARRIVES)) * Math.PI);
  }

  /** Where the hand is that brings the new battery, seen from the rifle. Between two, it goes back for the next. */
  get handPlace(): Vector3 {
    const progress = this.arrival ?? 1;
    const index = Math.min(Math.floor(this.rifle.charge * BATTERIES), BATTERIES - 1);
    const back = MathUtils.smoothstep(progress, SITS, 1);
    const offset = batteryOffset(progress).lerp(FROM_POCKET, back).addScaledVector(OUTWARDS, HAND_OUTSIDE);
    return offset.add(this.batteries[index].slot);
  }

  /** While `awake` goes from 0 to 1, their light comes on, one after another. */
  update(seconds: number, awake = 1): void {
    const { reloading, charge, color } = this.rifle;
    if (reloading && !this.wasReloading) {
      this.keptCharge = charge;
      this.secondsSinceThrow = 0;
      this.batteries.forEach((battery, i) => {
        // One that is not completely full is replaced as well.
        battery.falling = battery.inSlot && i >= Math.floor(charge * BATTERIES);
        if (battery.falling) battery.inSlot = false;
      });
    }
    this.wasReloading = reloading;
    this.secondsSinceThrow += seconds;

    const filled = charge * BATTERIES;
    this.batteries.forEach((battery, i) => {
      const { part, slot, liquid } = battery;
      this.drop(battery, i);
      const coming = reloading && Math.floor(filled) === i;
      if (filled > i && !coming) battery.inSlot = true;
      part.visible = battery.inSlot || coming;
      part.position.copy(slot);
      part.rotation.set(0, 0, 0);
      if (coming) bringIn(part, this.arrival ?? 0);
      // A new battery is full from the start.
      const level = coming ? 1 : MathUtils.clamp(filled - i, 0, 1);
      liquid.visible = level > 0;
      liquid.scale.x = Math.max(level, 0.001);
      const brightness = MathUtils.lerp(DIM, 1, MathUtils.clamp(awake * BATTERIES - i, 0, 1));
      (liquid.material as MeshBasicMaterial).color.set(color).multiplyScalar(brightness);
    });
  }

  /** Moves the empty battery that was thrown out when reloading began. */
  private drop({ spent, slot, falling }: Battery, index: number): void {
    const age = this.secondsSinceThrow;
    spent.visible = falling && age < FALL_SECONDS;
    if (!spent.visible) return;
    // They do not all fly the same way.
    const speed = THROW_SPEED * (1 + 0.2 * index);
    spent.position.copy(slot).addScaledVector(OUTWARDS, speed * age);
    spent.position.y -= (GRAVITY * age ** 2) / 2;
    spent.rotation.set((3 + index) * age, 2 * age, (6 + 2 * index) * age);
  }
}

/** From below into view, over the slot, and then pressed in. */
function bringIn(part: Object3D, progress: number): void {
  const near = MathUtils.smoothstep(progress, 0, ARRIVES);
  part.position.add(batteryOffset(progress));
  part.rotation.set(0.5 * (1 - near), 0.9 * (1 - near), 1.2 * (1 - near));
}

/** How far a new battery is from its slot. */
function batteryOffset(progress: number): Vector3 {
  const near = MathUtils.smoothstep(progress, 0, ARRIVES);
  const inside = MathUtils.smoothstep(progress, ARRIVES, SITS);
  return FROM_POCKET.clone().lerp(ABOVE_SLOT, near).multiplyScalar(1 - inside);
}

/** The box of liquid. Without its texture, it can take on any colour. */
function findLiquid(battery: Object3D): Mesh {
  let liquid: Mesh | undefined;
  battery.traverse((child) => {
    if (child instanceof Mesh && child.material instanceof MeshBasicMaterial) liquid = child;
  });
  if (!liquid) throw new AssetError(`The model part "${battery.name}" needs a box called "glow_liquid"`);
  (liquid.material as MeshBasicMaterial).map = null;
  return liquid;
}
