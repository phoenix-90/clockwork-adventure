import type { Character, Outfit, Settings, SettingsData } from '../core/Settings';
import { hasBareFace, isRobot } from '../player/outfitLook';
import { element } from './dom';

type KeysOfType<T> = {
  [K in keyof SettingsData]: SettingsData[K] extends T ? K : never;
}[keyof SettingsData];

/** Whether a row makes sense now. Otherwise it is hidden. */
type When = (values: Readonly<SettingsData>) => boolean;

/** Describes one row in the settings menu. */
type Control =
  | {
      kind: 'choice';
      key: 'view' | 'thirdPersonCamera' | 'shapeDetail' | 'resolution' | 'crosshairShape' | 'gender' | 'hairStyle' | 'beard' | 'hat' | 'character' | 'outfit' | 'neck' | 'face';
      label: string;
      when?: When;
      options: [string | number, string][];
      /** Other settings that change along with it. You can still change them afterwards. */
      also?: Record<string, Partial<SettingsData>>;
    }
  | {
      kind: 'color';
      key: 'crosshairColor' | 'crosshairHitColor' | 'skinColor' | 'hairColor' | 'hatColor' | 'metalColor' | 'eyeColor' | 'outfitColor' | 'trousersColor' | 'neckColor';
      label: string;
      when?: When;
      /** Colours to pick quickly. */
      swatches?: string[];
    }
  | { kind: 'toggle'; key: KeysOfType<boolean>; label: string }
  | { kind: 'range'; key: KeysOfType<number>; label: string; min: number; max: number; step: number; unit: string };

/** To add a setting: add it to SettingsData, then add a row here. */
export const GENERAL_CONTROLS: Control[] = [
  { kind: 'toggle', key: 'fullScreen', label: 'Full screen (without it, Ctrl + W closes the tab)' },
  { kind: 'range', key: 'blockSlowdown', label: 'Slower while blocking', min: 0, max: 100, step: 5, unit: '%' },
  { kind: 'choice', key: 'view', label: 'View', options: [['first', 'First person'], ['third', 'Third person']] },
  {
    kind: 'choice',
    key: 'thirdPersonCamera',
    label: 'Third person camera',
    options: [['lockOn', 'Lock-on (behind you)'], ['free', 'Free (turns around you)']],
  },
  { kind: 'range', key: 'cameraDistance', label: 'Third person distance', min: 2, max: 8, step: 0.5, unit: ' m' },
  { kind: 'range', key: 'fieldOfView', label: 'Field of view', min: 60, max: 110, step: 5, unit: '°' },
  { kind: 'range', key: 'mouseSensitivity', label: 'Mouse speed', min: 0.2, max: 3, step: 0.1, unit: '×' },
  { kind: 'toggle', key: 'invertY', label: 'Invert up and down' },
  {
    kind: 'choice',
    key: 'resolution',
    label: 'Resolution',
    options: [[144, '144p (chunky)'], [240, '240p'], [360, '360p'], [480, '480p'], [720, '720p'], [0, 'Full (sharp)']],
  },
  { kind: 'choice', key: 'shapeDetail', label: 'Round shapes', options: [['low', 'Low-poly'], ['medium', 'Medium'], ['high', 'Smooth']] },
  { kind: 'toggle', key: 'crispTextures', label: 'Pixelated textures' },
  { kind: 'toggle', key: 'shadows', label: 'Shadows' },
  { kind: 'toggle', key: 'glow', label: 'Glowing lights' },
  { kind: 'range', key: 'viewDistance', label: 'View distance', min: 40, max: 200, step: 10, unit: ' m' },
  { kind: 'toggle', key: 'impactFrames', label: 'Impact flashes, shaking and recoil' },
  { kind: 'toggle', key: 'steampunkBorder', label: 'Steampunk border' },
  { kind: 'range', key: 'volume', label: 'Sound volume', min: 0, max: 100, step: 5, unit: '%' },
];

const isHuman: When = ({ character }) => !isRobot(character);

/** What each character wears at first. You can change all of it afterwards. */
const CHARACTER_CLOTHES: Record<Character, Partial<SettingsData>> = {
  adventurer: { outfit: 'vest', outfitColor: '#4a3c3a', trousersColor: '#2c262a', neck: 'none', hat: 'none', face: 'none' },
  detective: {
    metalColor: '#a07a3c', eyeColor: '#ffc83c', outfit: 'trench', outfitColor: '#6e4a2c', trousersColor: '#2c262a', neck: 'tie', neckColor: '#96221e', hat: 'fedora', hatColor: '#5e3d28',
  },
  butler: { metalColor: '#b4b8c2', eyeColor: '#8fe0ff', outfit: 'tailcoat', outfitColor: '#26262e', trousersColor: '#3c3a42', neck: 'bowtie', neckColor: '#1e1c20', hat: 'none' },
  stranger: { eyeColor: '#6cff8a', outfit: 'hooded', outfitColor: '#33443c', trousersColor: '#2c262a', neck: 'none', hat: 'none' },
  knight: { metalColor: '#9a9eac', eyeColor: '#8fe0ff', outfit: 'plate', outfitColor: '#9a9eac', trousersColor: '#2c262a', neck: 'none', hat: 'plumed', hatColor: '#9a9eac' },
  stoker: {
    metalColor: '#6c5a52', eyeColor: '#ff7a2a', outfit: 'overalls', outfitColor: '#3a4c66', trousersColor: '#3a4c66', neck: 'bandana', neckColor: '#96221e', hat: 'flatcap', hatColor: '#4a4644',
  },
  doll: {
    metalColor: '#f2ebe4', eyeColor: '#7fc8ff', outfit: 'gown', outfitColor: '#7a2c48', trousersColor: '#d8d0c0', neck: 'lace', neckColor: '#efe8dc', hat: 'smalltophat', hatColor: '#2a2628',
  },
  doctor: { eyeColor: '#ff3a2a', outfit: 'robe', outfitColor: '#2a282e', trousersColor: '#2c262a', neck: 'none', hat: 'widehat', hatColor: '#2a2628' },
  pirate: {
    metalColor: '#a05c38', outfit: 'captain', outfitColor: '#2c3a5c', trousersColor: '#4a3626', neck: 'none', hat: 'tricorn', hatColor: '#3a2c28', face: 'eyepatch',
  },
  owl: { metalColor: '#a8804c', eyeColor: '#ffb43c', outfit: 'tweed', outfitColor: '#7a6440', trousersColor: '#54442e', neck: 'bowtie', neckColor: '#2f5a4a', hat: 'none' },
  lantern: { metalColor: '#5f8a78', eyeColor: '#ffae3c', outfit: 'raincoat', outfitColor: '#c4962e', trousersColor: '#2c3850', neck: 'none', hat: 'none' },
  jester: { metalColor: '#efe8dc', eyeColor: '#d68cff', outfit: 'jester', outfitColor: '#5c2c74', trousersColor: '#b88a2c', neck: 'none', hat: 'jestercap', hatColor: '#5c2c74' },
};
/** A color that suits each outfit. */
const OUTFIT_COLORS: Record<Outfit, string> = {
  vest: '#4a3c3a', trench: '#6e4a2c', tailcoat: '#26262e', jacket: '#5c3822', hooded: '#33443c', plate: '#9a9eac', overalls: '#3a4c66', gown: '#7a2c48',
  robe: '#2a282e', captain: '#2c3a5c', explorer: '#a08a5c', tweed: '#7a6440', raincoat: '#c4962e', jester: '#5c2c74',
};

export const CHARACTER_CONTROLS: Control[] = [
  {
    kind: 'choice',
    key: 'character',
    label: 'Character',
    options: [
      ['adventurer', 'Adventurer'], ['detective', 'Clockwork Detective'], ['butler', 'Clockwork Butler'], ['stranger', 'Masked Stranger'],
      ['knight', 'Clockwork Knight'], ['stoker', 'Boiler Stoker'], ['doll', 'Porcelain Doll'], ['doctor', 'Plague Doctor'],
      ['pirate', 'Sky Pirate'], ['owl', 'Owl Professor'], ['lantern', 'Lantern Keeper'], ['jester', 'Clockwork Jester'],
    ],
    also: CHARACTER_CLOTHES,
  },
  { kind: 'color', key: 'metalColor', label: 'Metal color', swatches: ['#a07a3c', '#a05c38', '#b4b8c2', '#5c606c', '#5f8a78', '#f2ebe4'], when: ({ character }) => isRobot(character) || character === 'pirate' },
  { kind: 'color', key: 'eyeColor', label: 'Eye color', swatches: ['#ffc83c', '#ff5a32', '#8fe0ff', '#6cff8a', '#d68cff'], when: ({ character }) => !hasBareFace(character) },
  {
    kind: 'choice',
    key: 'gender',
    label: 'Gender',
    options: [['male', 'Male'], ['female', 'Female']],
    also: { male: { hairStyle: 'swept', beard: 'goatee' }, female: { hairStyle: 'ponytail', beard: 'none' } },
  },
  {
    kind: 'color',
    key: 'skinColor',
    when: isHuman,
    label: 'Skin',
    swatches: ['#f3cfb3', '#d9a27e', '#b97a52', '#8a5535', '#5b3826'],
  },
  {
    kind: 'choice',
    key: 'hairStyle',
    when: isHuman,
    label: 'Hair',
    options: [['swept', 'Swept back'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['curly', 'Curly'], ['bald', 'Bald']],
  },
  {
    kind: 'color',
    key: 'hairColor',
    // The curls of the doll have it, too.
    when: ({ character }) => !isRobot(character) || character === 'doll',
    label: 'Hair color',
    swatches: ['#2a211e', '#6a432b', '#a5472a', '#d9b266', '#8c8885'],
  },
  {
    kind: 'choice',
    key: 'beard',
    when: ({ character }) => character === 'adventurer',
    label: 'Beard',
    options: [['none', 'None'], ['moustache', 'Moustache'], ['goatee', 'Goatee'], ['full', 'Full beard']],
  },
  {
    kind: 'choice',
    key: 'hat',
    label: 'Hat',
    options: [
      ['none', 'None'], ['tophat', 'Top hat'], ['smalltophat', 'Small top hat'], ['bowler', 'Bowler'], ['fedora', 'Fedora'], ['widehat', 'Wide hat'], ['tricorn', 'Tricorn'],
      ['flatcap', 'Flat cap'], ['captain', 'Captain\'s cap'], ['aviator', 'Aviator cap'], ['furhat', 'Fur hat'], ['rainhat', 'Rain hat'], ['jestercap', 'Jester cap'],
      ['explorer', 'Explorer helmet'], ['miner', 'Miner\'s helmet'], ['plumed', 'Plumed helmet'], ['goggles', 'Goggles'],
    ],
  },
  {
    kind: 'color',
    key: 'hatColor',
    when: ({ hat }) => hat !== 'none',
    label: 'Hat color',
    swatches: ['#2a2628', '#5e3d28', '#6e2a26', '#2f4a38', '#77736f'],
  },
  {
    kind: 'choice',
    key: 'face',
    when: ({ character }) => hasBareFace(character),
    label: 'Face',
    options: [['none', 'None'], ['monocle', 'Monocle'], ['glasses', 'Round glasses'], ['eyepatch', 'Eye patch'], ['halfmask', 'Half mask'], ['breather', 'Breathing mask']],
  },
  {
    kind: 'choice',
    key: 'outfit',
    label: 'Outfit',
    options: [
      ['vest', 'Vest'], ['trench', 'Trench coat'], ['tailcoat', 'Tailcoat'], ['jacket', 'Pilot jacket'], ['hooded', 'Hooded coat'], ['captain', 'Sky captain\'s coat'],
      ['tweed', 'Tweed suit'], ['raincoat', 'Raincoat'], ['robe', 'Doctor\'s robe'], ['gown', 'Ball gown'], ['explorer', 'Explorer outfit'], ['overalls', 'Work overalls'],
      ['plate', 'Plate suit'], ['jester', 'Jester suit'],
    ],
    also: Object.fromEntries(Object.entries(OUTFIT_COLORS).map(([outfit, outfitColor]) => [outfit, { outfitColor }])),
  },
  { kind: 'color', key: 'outfitColor', label: 'Outfit color', swatches: ['#26262e', '#6e4a2c', '#6e2a26', '#33443c', '#33425e', '#9a9eac', '#c4962e'] },
  { kind: 'color', key: 'trousersColor', label: 'Trousers color', swatches: ['#2c262a', '#4a3626', '#4c4c54', '#2c3850', '#7a6a52'] },
  { kind: 'choice', key: 'neck', label: 'Neck', options: [
    ['none', 'None'], ['tie', 'Tie'], ['bowtie', 'Bow tie'], ['scarf', 'Scarf'], ['bandana', 'Bandana'], ['lace', 'Lace collar'], ['watch', 'Pocket watch'], ['medal', 'Medal'],
  ] },
  { kind: 'color', key: 'neckColor', label: 'Neck color', swatches: ['#96221e', '#1e1c20', '#c08a32', '#2f5a4a', '#d8d0c0'], when: ({ neck }) => neck !== 'none' },
];

export const CROSSHAIR_CONTROLS: Control[] = [
  {
    kind: 'choice',
    key: 'crosshairShape',
    label: 'Shape',
    options: [['weapon', 'Fits the weapon'], ['lines', 'Lines'], ['arcs', 'Arcs'], ['circle', 'Circle'], ['wedge', 'Wedge'], ['ring', 'Broken ring'], ['teeth', 'Saw teeth'], ['sweep', 'Wide arc'], ['chambers', 'Six dots'], ['flame', 'Flame'], ['ladder', 'Ladder'], ['jaws', 'Jaws'], ['arrow', 'Arrow'], ['ribs', 'Umbrella'], ['spiral', 'Spiral'], ['horseshoe', 'Horseshoe'], ['knuckles', 'Knuckles'], ['waves', 'Sound waves'], ['dot', 'Only a dot']],
  },
  { kind: 'color', key: 'crosshairColor', label: 'Color' },
  { kind: 'color', key: 'crosshairHitColor', label: 'Color when you would hit' },
  { kind: 'range', key: 'crosshairSize', label: 'Size', min: 50, max: 200, step: 10, unit: '%' },
  { kind: 'range', key: 'crosshairThickness', label: 'Thickness', min: 50, max: 200, step: 10, unit: '%' },
  { kind: 'range', key: 'crosshairOpacity', label: 'Visibility', min: 20, max: 100, step: 5, unit: '%' },
  { kind: 'toggle', key: 'crosshairHook', label: 'Corners for the grappling hook' },
];

/** Builds the settings form and keeps it in sync with the settings. */
export function createSettingControls(settings: Settings, controls: Control[]): HTMLElement {
  const form = element('div', 'settings');
  for (const control of controls) {
    // Inside a label, a click next to the swatches would press the first one.
    const row = control.kind === 'color' && control.swatches ? 'div' : 'label';
    const line = element(row, 'setting', '', element('span', '', control.label), createField(control, settings));
    if ('when' in control && control.when) {
      const { when } = control;
      settings.watch((values) => {
        line.hidden = !when(values);
      });
    }
    form.append(line);
  }
  return form;
}

function createField(control: Control, settings: Settings): HTMLElement {
  switch (control.kind) {
    case 'choice':
      return createChoice(control, settings);
    case 'color':
      return createColor(control, settings);
    case 'toggle':
      return createToggle(control, settings);
    case 'range':
      return createRange(control, settings);
  }
}

function createChoice(control: Control & { kind: 'choice' }, settings: Settings): HTMLElement {
  const select = element('select');
  control.options.forEach(([, label], index) => select.add(new Option(label, String(index))));
  select.addEventListener('change', () => {
    const [value] = control.options[Number(select.value)];
    settings.change({ ...control.also?.[value], [control.key]: value });
  });
  settings.watch((values) => {
    const index = control.options.findIndex(([value]) => value === values[control.key]);
    select.value = String(index);
  });
  return select;
}

function createColor(control: Control & { kind: 'color' }, settings: Settings): HTMLElement {
  const picker = element('input');
  picker.type = 'color';
  picker.addEventListener('input', () => settings.set(control.key, picker.value));
  settings.watch((values) => {
    picker.value = values[control.key];
  });
  if (!control.swatches) return picker;
  const swatches = control.swatches.map((color) => {
    const button = element('button', 'swatch');
    button.type = 'button';
    button.title = color;
    button.style.background = color;
    button.addEventListener('click', () => settings.set(control.key, color));
    settings.watch((values) => button.classList.toggle('chosen', values[control.key] === color));
    return button;
  });
  return element('div', 'swatches', '', ...swatches, picker);
}

function createToggle(control: Control & { kind: 'toggle' }, settings: Settings): HTMLElement {
  const checkbox = element('input');
  checkbox.type = 'checkbox';
  checkbox.addEventListener('change', () => settings.set(control.key, checkbox.checked));
  settings.watch((values) => {
    checkbox.checked = values[control.key];
  });
  return checkbox;
}

function createRange(control: Control & { kind: 'range' }, settings: Settings): HTMLElement {
  const slider = element('input');
  slider.type = 'range';
  slider.min = String(control.min);
  slider.max = String(control.max);
  slider.step = String(control.step);
  const shown = element('output');
  slider.addEventListener('input', () => settings.set(control.key, Number(slider.value)));
  settings.watch((values) => {
    slider.value = String(values[control.key]);
    shown.textContent = `${values[control.key]}${control.unit}`;
  });
  return element('div', 'range', '', slider, shown);
}
