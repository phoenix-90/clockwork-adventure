export type ShapeDetail = 'low' | 'medium' | 'high';

export type Gender = 'male' | 'female';
export type HairStyle = 'swept' | 'long' | 'ponytail' | 'curly' | 'bald';
export type Beard = 'none' | 'moustache' | 'goatee' | 'full';
export type Hat =
  | 'none' | 'tophat' | 'bowler' | 'flatcap' | 'aviator' | 'goggles' | 'fedora' | 'tricorn' | 'widehat' | 'plumed' | 'smalltophat' | 'jestercap'
  | 'explorer' | 'miner' | 'rainhat' | 'captain' | 'furhat';
export type Character =
  | 'adventurer' | 'detective' | 'butler' | 'stranger' | 'knight' | 'stoker' | 'doll' | 'doctor' | 'pirate' | 'owl' | 'lantern' | 'jester';
export type Outfit =
  | 'vest' | 'trench' | 'tailcoat' | 'jacket' | 'hooded' | 'plate' | 'overalls' | 'gown' | 'robe' | 'captain' | 'explorer' | 'tweed' | 'raincoat' | 'jester';
export type Neck = 'none' | 'tie' | 'bowtie' | 'scarf' | 'bandana' | 'lace' | 'watch' | 'medal';
export type FacePiece = 'none' | 'monocle' | 'glasses' | 'eyepatch' | 'halfmask' | 'breather';
export type CrosshairShape = 'lines' | 'arcs' | 'circle' | 'wedge' | 'ring' | 'teeth' | 'sweep' | 'chambers' | 'flame' | 'ladder' | 'jaws' | 'arrow' | 'ribs' | 'spiral' | 'horseshoe' | 'knuckles' | 'waves' | 'dot';

export interface SettingsData {
  /** Playing fills the screen. In a window, browsers keep Ctrl + W for closing the tab. */
  fullScreen: boolean;
  /** How much slower you are while blocking with the sword, in percent. */
  blockSlowdown: number;
  view: 'first' | 'third';
  /** 'lockOn' stays behind you and can hold on to an enemy. 'free' turns around you. */
  thirdPersonCamera: 'lockOn' | 'free';
  cameraDistance: number;
  fieldOfView: number;
  mouseSensitivity: number;
  invertY: boolean;
  /** Height of the 3D picture in pixels. 0 means full screen resolution. */
  resolution: number;
  shapeDetail: ShapeDetail;
  crispTextures: boolean;
  shadows: boolean;
  /** Soft halos around everything that is made of light. */
  glow: boolean;
  viewDistance: number;
  /** The flashes and the shaking when a rifle shot hits, and the kick of a shot at full power. */
  impactFrames: boolean;
  /** Pipes and cogs around the screen while you play. */
  steampunkBorder: boolean;
  /** Sound volume in percent. */
  volume: number;
  /** 'weapon' is a different shape for each weapon. */
  crosshairShape: 'weapon' | CrosshairShape;
  /** These three in percent. */
  crosshairSize: number;
  crosshairThickness: number;
  crosshairOpacity: number;
  /** Colours like #ffffff. The second one is for when an attack would hit someone. */
  crosshairColor: string;
  crosshairHitColor: string;
  /** Corners that show what the hook can do. */
  crosshairHook: boolean;
  /** How your character looks. */
  character: Character;
  /** Of robots, and of the jaw of the pirate. The adventurer and the pirate have no eyes of light. */
  metalColor: string;
  eyeColor: string;
  gender: Gender;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  beard: Beard;
  hat: Hat;
  /** Of the cloth, the leather or the strap. Brass stays brass. */
  hatColor: string;
  /** Only shown on a face without a mask. */
  face: FacePiece;
  outfit: Outfit;
  outfitColor: string;
  trousersColor: string;
  neck: Neck;
  neckColor: string;
}

export const DEFAULT_SETTINGS: Readonly<SettingsData> = {
  fullScreen: true,
  blockSlowdown: 50,
  view: 'first',
  thirdPersonCamera: 'lockOn',
  cameraDistance: 4,
  fieldOfView: 80,
  mouseSensitivity: 1,
  invertY: false,
  resolution: 360,
  shapeDetail: 'low',
  crispTextures: true,
  shadows: true,
  glow: true,
  viewDistance: 120,
  impactFrames: true,
  steampunkBorder: true,
  volume: 70,
  crosshairShape: 'weapon',
  crosshairSize: 100,
  crosshairThickness: 100,
  crosshairOpacity: 100,
  crosshairColor: '#ffffff',
  crosshairHitColor: '#e8130c',
  crosshairHook: true,
  character: 'adventurer',
  metalColor: '#a07a3c',
  eyeColor: '#ffc83c',
  gender: 'male',
  skinColor: '#d9a27e',
  hairStyle: 'swept',
  hairColor: '#8c8885',
  beard: 'goatee',
  hat: 'none',
  hatColor: '#5e3d28',
  face: 'none',
  outfit: 'vest',
  outfitColor: '#4a3c3a',
  trousersColor: '#2c262a',
  neck: 'none',
  neckColor: '#96221e',
};

type Listener = (settings: Readonly<SettingsData>) => void;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'settings';

/** Player preferences. They are remembered between visits. */
export class Settings {
  private data: SettingsData;
  private readonly listeners: Listener[] = [];

  constructor(private readonly store: Store) {
    this.data = { ...DEFAULT_SETTINGS, ...readSaved(store) };
  }

  get values(): Readonly<SettingsData> {
    return this.data;
  }

  set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    this.change({ [key]: value } as Partial<SettingsData>);
  }

  /** Sets several at once. */
  change(values: Partial<SettingsData>): void {
    this.replace({ ...this.data, ...values });
  }

  reset(): void {
    this.replace({ ...DEFAULT_SETTINGS });
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this.data);
  }

  private replace(data: SettingsData): void {
    this.data = data;
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage can be full or blocked. The setting still applies for this visit.
    }
    for (const listener of this.listeners) listener(data);
  }
}

/** Keeps only saved values that still exist and have the right type. */
function readSaved(store: Store): Partial<SettingsData> {
  try {
    const saved = JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    const valid = Object.entries(DEFAULT_SETTINGS)
      .filter(([key, fallback]) => typeof saved[key] === typeof fallback)
      .map(([key]) => [key, saved[key]]);
    return Object.fromEntries(valid) as Partial<SettingsData>;
  } catch {
    return {};
  }
}
