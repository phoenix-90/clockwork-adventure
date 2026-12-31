import type { Beard, Gender, HairStyle, Hat } from '../core/Settings';
import type { NumberChange } from '../rewards/TunedNumbers';

/** The clothes of the model `person`. Each is a group `wear_…` in it. */
export const CLOTHES = ['apron', 'coat', 'robe', 'skirt', 'scarf', 'fur', 'plates', 'backpack', 'cape', 'sash', 'ironarm', 'monocle'] as const;
export type Clothes = (typeof CLOTHES)[number];

/** What somebody has in the right hand. Each is a group `hold_…`. */
export const HELD = [
  'wrench', 'lantern', 'broom', 'book', 'rod', 'staff', 'ladle', 'hammer', 'umbrella', 'letter', 'brush', 'net', 'fork', 'spyglass', 'shovel', 'flag', 'trowel', 'cup', 'horn', 'flower', 'sword', 'kite',
] as const;
export type Held = (typeof HELD)[number];

/** The hats that only these people have. The player's hats fit them too. */
export type PersonHat = Hat | 'straw' | 'hood' | 'witch' | 'helmet' | 'nightcap' | 'turban';

/** What somebody does with their arms. */
export const POSES = ['rest', 'hold', 'raise', 'fold', 'hips', 'wave', 'work', 'shiver'] as const;
export type PersonPose = (typeof POSES)[number];

/** All colors like #ffffff. */
export interface PersonLook {
  gender: Gender;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  beard?: Beard;
  hat?: PersonHat;
  hatColor?: string;
  top: string;
  legs: string;
  boots?: string;
  wear?: Clothes[];
  /** Of what is in `wear`. */
  cloth?: string;
  hold?: Held;
  pose?: PersonPose;
  /** 1 is as tall as you. */
  size?: number;
}

export interface PersonData {
  name: string;
  job: string;
  /** How high the voice is. 1 is normal. */
  voice?: number;
  look: PersonLook;
  /**
   * What they talk about. Each time you talk to them comes the next of these, page by page. Those who give a
   * quest only talk about that.
   */
  says?: string[][];
  /** Comes first once the quest of their place is done. */
  after?: string[];
  /** What they say when you bring them something of a quest. */
  receives?: string[];
}

/** A small thing that you get for a quest and keep forever. */
export interface Keepsake {
  name: string;
  /** What it does, in one short sentence. */
  text: string;
  changes: NumberChange[];
}

export interface QuestData {
  name: string;
  /** The place, as you read it in the inventory: "in the ruined city". */
  where: string;
  /** Who gives it, by their id. */
  giver: string;
  /** What you have to do, for the counter on the screen. */
  task: string;
  /** One of the things, for the message when you have it: "Book page". */
  thing: string;
  /** What the giver says before you say yes, while you are at it, when all is done, and later. */
  offer: string[];
  waiting: string[];
  thanks: string[];
  later: string[];
  keepsake: Keepsake;
}

/** The format of assets/data/people.json. */
export interface PeopleData {
  /** How near you have to be to talk to somebody, in metres. */
  reach: number;
  /** By their id, which is what a room file calls them. */
  people: Record<string, PersonData>;
  /** By their id, which is also what they are saved as. */
  quests: Record<string, QuestData>;
}
