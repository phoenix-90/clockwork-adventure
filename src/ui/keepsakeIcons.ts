import { element } from './dom';
import type { Silhouette } from './silhouette';
import { createSilhouette } from './ShopScreen';
import { svgIcon } from './svgIcon';

const icon = (body: string, light: string) => svgIcon(100, 100, body, light);

/** A picture of every keepsake, by its name in assets/data/people.json. */
export const KEEPSAKE_ICONS: Record<string, Silhouette> = {
  'Lucky magnet': icon(
    '<path d="M14 42a36 36 0 0 1 72 0v32H64V42a14 14 0 0 0-28 0v32H14Z"/>',
    '<path d="M14 78h22v14H14ZM64 78h22v14H64Z"/>',
  ),
  "Mason's medal": icon(
    '<path d="M28 4h18l6 26H38ZM72 4H54l-6 26h14Z"/><path fill-rule="evenodd" d="M50 32a31 31 0 1 0 .01 0ZM34 52h32v24H34Z"/>',
    '<path d="M36 54h13v9H36ZM51 54h13v9H51ZM36 65h6v9h-6ZM44 65h12v9H44ZM58 65h6v9h-6Z"/>',
  ),
  'Warm flask': icon(
    '<path d="M38 4h24v12H38Z"/><path d="M40 19h20v9q22 8 22 34 0 34-32 34T18 62q0-26 22-34Z"/>',
    '<path d="M50 42q16 16 12 30-4 12-12 12t-12-12q-2-8 5-14 0 6 4 7 4-10 3-23Z"/>',
  ),
  'Ember stone': icon(
    '<path d="M50 4 84 34 74 86 46 96 16 72 20 28Z"/>',
    '<path d="M50 14 54 44 74 38 58 54 68 78 48 62 30 76 38 52 24 38 44 42Z"/>',
  ),
  'Feather charm': icon(
    '<path d="M88 6Q44 8 28 42 20 60 24 74L10 94l6 3 14-19q20 0 34-16l-12-2 20-8q8-12 10-24l-12 0 14-8Q88 12 88 6Z"/>',
    '<path d="M76 20Q46 38 28 74l4 2Q50 42 78 23Z"/>',
  ),
  "Giant's tooth": icon(
    '<path d="M16 26Q18 6 38 8q12 4 24 0 20-2 22 18 0 16-8 28-4 40-14 42-8 0-9-30 0-8-3-8t-3 8q-1 30-9 30-10-2-14-42-8-12-8-28Z"/>',
    '<path d="M28 24q2-8 12-8l0 7q-6 0-6 8 0 8 4 16l-5 2q-6-12-5-25Z"/>',
  ),
  "Sailor's knot": icon(
    '<path fill="none" stroke="#000" stroke-width="13" stroke-linecap="round" d="M8 34h26q30 0 30 16T34 66H8"/><path fill="none" stroke="#000" stroke-width="13" stroke-linecap="round" d="M92 34H66Q36 34 36 50t30 16h26"/>',
    '<path fill="none" stroke="#000" stroke-width="3" stroke-dasharray="6 6" d="M8 34h26q30 0 30 16T34 66H8M92 34H66Q36 34 36 50t30 16h26"/>',
  ),
  'Spore cap': icon(
    '<path d="M4 56Q8 12 50 12t46 44q-20 10-46 10T4 56Z"/><path d="M38 70q12 2 24 0 0 14 6 22H32q6-8 6-22Z"/>',
    '<circle cx="32" cy="38" r="8"/><circle cx="58" cy="28" r="6"/><circle cx="72" cy="46" r="7"/><circle cx="50" cy="52" r="5"/>',
  ),
  "Champion's laurel": icon(
    '<path fill="none" stroke="#000" stroke-width="5" d="M42 90Q8 74 16 18M58 90Q92 74 84 18"/><path d="M16 18q-12 6-10 22 12-4 12-16ZM15 42Q2 46 6 62q12-2 13-14ZM22 64Q10 70 16 84q12-4 12-14ZM18 30q14-2 18 12-14 4-19-6ZM20 54q13-4 19 9-12 6-19-3ZM84 18q12 6 10 22-12-4-12-16ZM85 42q13 4 9 20-12-2-13-14ZM78 64q12 6 6 20-12-4-12-14ZM82 30q-14-2-18 12 14 4 19-6ZM80 54q-13-4-19 9 12 6 19-3Z"/>',
    '<circle cx="50" cy="90" r="7"/>',
  ),
};

export function keepsakePicture(name: string): HTMLElement {
  const picture = KEEPSAKE_ICONS[name];
  return picture ? createSilhouette(picture) : element('div');
}
