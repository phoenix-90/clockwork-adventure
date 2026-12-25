import type { Settings, SettingsData } from '../core/Settings';
import { element } from './dom';

type KeysOfType<T> = {
  [K in keyof SettingsData]: SettingsData[K] extends T ? K : never;
}[keyof SettingsData];

/** Describes one row in the settings menu. */
type Control =
  | {
      kind: 'choice';
      key: 'view' | 'thirdPersonCamera' | 'shapeDetail' | 'resolution' | 'crosshairShape' | 'gender' | 'hairStyle' | 'beard';
      label: string;
      options: [string | number, string][];
      /** Other settings that change along with it. You can still change them afterwards. */
      also?: Record<string, Partial<SettingsData>>;
    }
  | {
      kind: 'color';
      key: 'crosshairColor' | 'crosshairHitColor' | 'skinColor' | 'hairColor';
      label: string;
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
  { kind: 'range', key: 'volume', label: 'Sound volume', min: 0, max: 100, step: 5, unit: '%' },
];

export const CHARACTER_CONTROLS: Control[] = [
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
    label: 'Skin',
    swatches: ['#f3cfb3', '#d9a27e', '#b97a52', '#8a5535', '#5b3826'],
  },
  {
    kind: 'choice',
    key: 'hairStyle',
    label: 'Hair',
    options: [['swept', 'Swept back'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['curly', 'Curly'], ['bald', 'Bald']],
  },
  {
    kind: 'color',
    key: 'hairColor',
    label: 'Hair color',
    swatches: ['#2a211e', '#6a432b', '#a5472a', '#d9b266', '#8c8885'],
  },
  {
    kind: 'choice',
    key: 'beard',
    label: 'Beard',
    options: [['none', 'None'], ['moustache', 'Moustache'], ['goatee', 'Goatee'], ['full', 'Full beard']],
  },
];

export const CROSSHAIR_CONTROLS: Control[] = [
  {
    kind: 'choice',
    key: 'crosshairShape',
    label: 'Shape',
    options: [['weapon', 'Fits the weapon'], ['lines', 'Lines'], ['arcs', 'Arcs'], ['circle', 'Circle'], ['wedge', 'Wedge'], ['ring', 'Broken ring'], ['dot', 'Only a dot']],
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
    form.append(element(row, 'setting', '', element('span', '', control.label), createField(control, settings)));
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
