import { PerspectiveCamera, Scene, Vector3 } from 'three';
import type { ArsenalTuning, Carried } from '../combat/Arsenal';
import type { SettingsData } from '../core/Settings';
import type { ArmorTuning, Worn } from '../player/armor';
import { ArmorParts } from '../player/ArmorParts';
import { PlayerRig } from '../player/PlayerRig';
import type { ModelLibrary } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { RoomView, type RoomLook } from '../world/RoomView';
import { RestingPose } from './restingPose';

/** You stand to the right of the texts. On a narrow screen you stand above them. */
const WIDE = { place: new Vector3(0.35, 1.25, -4.1), target: new Vector3(0.85, 0.98, 0) };
const NARROW = { place: new Vector3(0.2, 1.2, -5.2), target: new Vector3(0, 0.62, 0) };
const NARROW_BELOW = 1.05;
const TURN = -0.16;
/** The camera floats a little, in metres. */
const DRIFT = 0.07;

const STEAM_VENT = new Vector3(2.85, 0.5, 1.5);
const STEAM_COLOR = '#e6e0d4';
const STEAM = { size: 0.07, lifetime: 1.6, gravity: -0.7 };
const SECONDS_BETWEEN_PUFFS = 2.6;

/** The room behind the title, with your character at rest. The level is not drawn meanwhile. */
export class TitleScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(36, 1, 0.1, 60);
  private readonly rig: PlayerRig;
  private readonly pose: RestingPose;
  private readonly armor: ArmorParts;
  private readonly room: RoomView;
  private readonly steam = new Sparks(STEAM, 60);
  private time = 0;

  constructor(room: RoomLook, materials: MaterialLibrary, models: ModelLibrary, arsenal: ArsenalTuning, armor: ArmorTuning) {
    this.room = new RoomView(room, materials, this.scene);
    this.rig = new PlayerRig(models);
    this.pose = new RestingPose(this.rig, models, arsenal);
    this.armor = new ArmorParts(this.rig, models, armor);
    this.rig.group.rotation.y = TURN;
    this.scene.add(this.rig.group, this.steam.mesh);
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.room.applySettings(settings);
    this.rig.applyLook(settings);
  }

  /** Your character shows the weapons that you carry. */
  equip(carried: Carried): void {
    this.pose.equip(carried);
    this.armor.gauntletOn = carried.includes('gauntlet');
  }

  /** It also shows the armor that you wear. */
  wear(worn: Worn): void {
    this.armor.wear(worn);
  }

  /** `aspect` is the width of the screen divided by its height. */
  update(seconds: number, aspect: number): void {
    const before = Math.floor(this.time / SECONDS_BETWEEN_PUFFS);
    this.time += seconds;
    if (Math.floor(this.time / SECONDS_BETWEEN_PUFFS) !== before) this.steam.burst(STEAM_VENT, STEAM_COLOR, 14, 0.5);
    this.steam.update(seconds);
    this.room.animate(seconds);
    this.pose.update(seconds);

    const { place, target } = aspect < NARROW_BELOW ? NARROW : WIDE;
    this.camera.position.copy(place);
    this.camera.position.x += DRIFT * Math.sin(this.time * 0.23);
    this.camera.position.y += DRIFT * 0.5 * Math.sin(this.time * 0.31);
    this.camera.lookAt(target);
  }
}
