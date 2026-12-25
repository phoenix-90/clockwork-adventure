import type { ArmorId } from '../player/armor';
import type { Silhouette } from './silhouette';
import { svgIcon } from './svgIcon';

/** One boot from the side, with the spring at its heel and steam below the nozzle. */
const BOOTS_BODY = `
  <path d="M42 6h40v9H42Z"/>
  <path d="M44 18h36l-1 17H45Z"/>
  <path d="M45 38h34l1 25q0 5-5 5H12q-4-14 10-18 14-3 23-12Z"/>
  <path d="M8 71h74v8H11q-3 0-3-4Z"/>
  <path d="M85 20h16v5H85ZM85 60h16v5H85Z"/>
  <path fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" d="M87 30l12 4-12 5 12 5-12 5 12 6"/>`;
const BOOTS_LIGHT = `
  <path d="M22 84h8v12h-8ZM40 84h8v16h-8ZM58 84h8v12h-8Z"/>
  <circle cx="62" cy="52" r="5"/>`;

/** One leg from the side: the plates in front, the piston and the jet behind. */
const LEGS_BODY = `
  <path d="M34 4h32l-3 36H38Q30 22 34 4Z"/>
  <path d="M69 8h13v24H69ZM73 34h5v12h-5Z"/>
  <circle cx="45" cy="50" r="9"/>
  <path d="M35 62q10 5 27 0l-2 32H40Q32 78 35 62Z"/>
  <path d="M66 54h14v16l5 12H61l5-12Z"/>`;
const LEGS_LIGHT = `
  <path d="M90 60h26v5H90ZM88 72h20v5H88ZM90 84h26v5H90Z"/>
  <circle cx="45" cy="50" r="4"/>`;

/** Pictures of the armor for the shop and the inventory. */
export const ARMOR_ICONS: Record<ArmorId, Silhouette> = {
  boots: svgIcon(110, 102, BOOTS_BODY, BOOTS_LIGHT),
  legs: svgIcon(120, 98, LEGS_BODY, LEGS_LIGHT),
};
