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

/** The launcher from the side: the reel, the barrel on its two clamps, and the claw. */
const GRAPPLE_BODY = `
  <circle cx="24" cy="38" r="21"/>
  <path d="M42 24h44v26H42Z"/>
  <path d="M88 20h9v34h-9Z"/>
  <path d="M48 53h10v18H48ZM72 53h10v18H72Z"/>
  <path d="M38 74h54v10H38Z"/>
  <path d="M99 32h10v10H99Z"/>
  <path fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M109 33q8-17 21-15 9 3 12 13M109 41q8 17 21 15 9-3 12-13M110 37h20"/>`;
const GRAPPLE_LIGHT = `
  <circle cx="24" cy="38" r="8"/>
  <path d="M52 32h26v5H52Z"/>`;

/** A fist from the side: the cuff on the left, two pistons on the back of the hand, and the knuckles on the right. */
const GLOVES_BODY = `
  <path d="M4 30h10v50H4Z"/>
  <path d="M17 34h16v42H17Z"/>
  <path d="M36 36h40v38q-8 8-20 8H36Z"/>
  <path d="M38 20h20v11H38ZM61 23h14v5H61Z"/>
  <path d="M79 17h11q5 0 5 5v11H79Z"/>
  <path d="M79 36h18q9 0 9 6t-9 6H79ZM79 50h20q9 0 9 6t-9 6H79ZM79 64h16q8 0 8 5.5t-8 5.5H79Z"/>
  <path d="M50 86q14 0 22-7h14q5 0 5 5 0 8-10 8H56Z"/>`;
const GLOVES_LIGHT = `
  <circle cx="55" cy="56" r="7"/>
  <path d="M42 23h4v5h-4ZM50 23h4v5h-4Z"/>`;

/** The plate from the front: straps, the breast with its gauge, and two bands over the belly. */
const CHEST_BODY = `
  <path d="M20 4h14l4 14H22ZM70 4h14l-2 14H66Z"/>
  <path d="M20 21h20q12 9 24 0h20l10 14q-6 14-6 30H16q0-16-6-30Z"/>
  <path d="M17 69h70l-3 12H20Z"/>
  <path d="M21 85h62l-4 12H25Z"/>`;
const CHEST_LIGHT = `
  <path fill-rule="evenodd" d="M52 32a14 14 0 1 0 .01 0ZM50 36h4v11h-4Z"/>
  <circle cx="24" cy="36" r="2.5"/><circle cx="80" cy="36" r="2.5"/>
  <circle cx="27" cy="75" r="2.5"/><circle cx="77" cy="75" r="2.5"/>`;

/** Both wings open, from the front: the ribs are gaps in the cloth, and the clasp is in the middle. */
const WINGS_BODY = `
  <path d="M64 22Q36 2 2 10q4 8 5 17l54 3Z"/><path d="M61 33 8 31q5 8 8 17l46-10Z"/><path d="M62 41 18 52q7 6 12 14l33-20Z"/><path d="M63 49 33 69q8 4 14 11l18-28Z"/>
  <path d="M76 22Q104 2 138 10q-4 8-5 17l-54 3Z"/><path d="M79 33l53-2q-5 8-8 17l-46-10Z"/><path d="M78 41l44 11q-7 6-12 14L77 46Z"/><path d="M77 49l30 20q-8 4-14 11L75 52Z"/>
  <path d="M66 16h8v44h-8Z"/>`;
const WINGS_LIGHT = `
  <circle cx="70" cy="28" r="7"/>
  <circle cx="4" cy="10" r="3.5"/><circle cx="136" cy="10" r="3.5"/>`;

/** The belt from the front: the coil in its big buckle, a small coil at each side, and sparks above it. */
const BELT_BODY = `
  <path d="M2 40h34v26H2ZM94 40h34v26H94Z"/>
  <path fill-rule="evenodd" d="M65 25a28 28 0 1 0 .01 0ZM65 34a19 19 0 1 1-.01 0Z"/>
  <path d="M12 34h5v38h-5ZM21 34h5v38h-5ZM104 34h5v38h-5ZM113 34h5v38h-5Z"/>`;
const BELT_LIGHT = `
  <path d="M69 37 54 56h8l-3 14 16-20h-8Z"/>
  <path d="M40 4l-6 10h5l-3 9 10-12h-5l4-7ZM90 4l-6 10h5l-3 9 10-12h-5l4-7Z"/>`;

/** The head of the ram from the front, between its curled horns. */
const RAM_BODY = `
  <path d="M54 30q11-8 22 0l9 14-5 14-5 26q-3 9-10 9t-10-9l-5-26-5-14Z"/>
  <path fill="none" stroke="#000" stroke-width="12" stroke-linecap="round" d="M49 26Q38 6 20 14 4 23 7 44q4 20 21 20"/>
  <path fill="none" stroke="#000" stroke-width="8" stroke-linecap="round" d="M28 64q14-1 14-14 0-10-9-12-8 0-9 7"/>
  <path fill="none" stroke="#000" stroke-width="12" stroke-linecap="round" d="M81 26q11-20 29-12 16 9 13 30-4 20-21 20"/>
  <path fill="none" stroke="#000" stroke-width="8" stroke-linecap="round" d="M102 64q-14-1-14-14 0-10 9-12 8 0 9 7"/>`;
const RAM_LIGHT = `
  <circle cx="65" cy="37" r="6"/>
  <path d="M51 48l10 5-2 5-7-3ZM79 48l-10 5 2 5 7-3Z"/>
  <path d="M59 82l4 2v4l-4-2ZM71 82l-4 2v4l4-2Z"/>`;

/** The heart in its cage, with two pipes at the top. The heart and its cog are the light part. */
const HEART_BODY = `
  <path d="M34 20h32v8H34ZM34 88h32v8H34ZM44 98h12l-6 8Z"/>
  <path fill="none" stroke="#000" stroke-width="5" d="M36 27Q8 34 8 58t28 31M64 27q28 7 28 31T64 89"/>
  <path fill="none" stroke="#000" stroke-width="4" d="M42 27Q30 40 30 58t12 31M58 27q12 13 12 31T58 89"/>
  <path fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M43 20V9q0-5-5-5H18M57 20v-6q0-5 5-5h22"/>`;
const HEART_LIGHT = `
  <path fill-rule="evenodd" d="M50 82Q22 62 24 48q2-11 13-11 9 0 13 9 4-9 13-9 11 0 13 11 2 14-26 34ZM50 50a8 8 0 1 0 .01 0Z"/>
  <circle cx="50" cy="58" r="3"/>`;

/** The cloak from the front: the high collar, the clasp, and the torn cloth open below it. */
const CLOAK_BODY = `
  <path d="M26 2q4 16 21 25l-7 7Q24 28 20 12ZM78 2q-4 16-21 25l7 7Q80 28 84 12Z"/>
  <path d="M21 27q8 8 20 11-7 26-9 62l-7-7-6 8-6-9-9 6Q4 56 21 27ZM83 27q-8 8-20 11 7 26 9 62l7-7 6 8 6-9 9 6Q100 56 83 27Z"/>
  <path d="M46 48h12q5 20 8 42l-5-5-4 8-5-7-5 7-4-8-5 5Q41 68 46 48Z"/>`;
const CLOAK_LIGHT = `
  <circle cx="52" cy="36" r="8"/>
  <path d="M18 50q-5 18-6 36l3 1q1-20 6-36ZM86 50q5 18 6 36l-3 1q-1-20-6-36Z"/>`;

/** The watch from the front, with its crown, its ring and a piece of its chain. */
const WATCH_BODY = `
  <path fill="none" stroke="#000" stroke-width="6" d="M50 5a9 9 0 1 0 .01 0Z"/>
  <path d="M42 24h16v8H42Z"/>
  <path fill-rule="evenodd" d="M50 32a37 37 0 1 0 .01 0ZM50 41a28 28 0 1 1-.01 0Z"/>
  <path d="M48 44h4v7h-4ZM48 87h4v7h-4ZM25 67h7v4h-7ZM68 67h7v4h-7Z"/>
  <path fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 10" d="M60 12q22-8 34 8"/>`;
const WATCH_LIGHT = `
  <path d="M48 50h5v17l13 8-3 4-15-9Z"/>
  <circle cx="50" cy="69" r="4.5"/>`;

/** The breastplate from the front: a big mirror with six sides, small ones around it, and light between them. */
const MIRRORS_BODY = `
  <path fill-rule="evenodd" d="M52 26 74 38v26L52 76 30 64V38ZM52 33 36 42v18l16 9 16-9V42Z"/>
  <path d="M42 57 60 38h5L46 60ZM54 61l12-14v5L58 62Z"/>
  <path d="M14 14 26 8l12 6v14l-12 6-12-6ZM66 14l12-6 12 6v14l-12 6-12-6ZM8 62l11-6 11 6v13l-11 6-11-6ZM74 62l11-6 11 6v13l-11 6-11-6ZM41 86l11-6 11 6v12l-11 5-11-5Z"/>`;
const MIRRORS_LIGHT = `
  <path d="M50 6h4v14h-4ZM4 44h16v4H4ZM84 44h16v4H84ZM30 80l7-5 3 4-7 5ZM74 80l-7-5-3 4 7 5Z"/>`;

/** The engine from behind: the boiler between its two pistons, with chimneys, the gauge and the fire door. */
const ENGINE_BODY = `
  <path d="M32 2h10v18H32ZM60 2h10v18H60ZM30 0h14v6H30ZM58 0h14v6H58Z"/>
  <path fill-rule="evenodd" d="M30 22h42q5 0 5 6v62q0 8-8 8H33q-8 0-8-8V28q0-6 5-6ZM51 28a14 14 0 1 0 .01 0ZM51 66a12 12 0 1 0 .01 0Z"/>
  <path d="M8 50h12v42H8ZM82 50h12v42H82ZM11 28h6v20h-6ZM85 36h6v12h-6ZM8 22h12v7H8ZM82 30h12v7H82Z"/>`;
const ENGINE_LIGHT = `
  <path d="M49 44l7-12 3 2-6 12Z"/>
  <path d="M43 71h4v14h-4ZM49 69h4v18h-4ZM55 71h4v14h-4Z"/>`;

/** The owl from the front, with its big eyes, on its perch. */
const OWL_BODY = `
  <path d="M22 2 40 16h20L78 2l-2 30H24Z"/>
  <path fill-rule="evenodd" d="M50 14c18 0 28 8 28 20s-10 18-28 18-28-6-28-18 10-20 28-20ZM37 22a11 11 0 1 0 .01 0ZM63 22a11 11 0 1 0 .01 0Z"/>
  <path d="M50 38l6 8-6 9-6-9Z"/>
  <path fill-rule="evenodd" d="M28 52h44q8 40-22 44Q20 92 28 52ZM39 60h6v6h-6ZM55 60h6v6h-6ZM47 71h6v6h-6ZM39 80h6v5h-6ZM55 80h6v5h-6Z"/>
  <path d="M24 50Q8 62 14 92q10-10 10-24ZM76 50q16 12 10 42-10-10-10-24Z"/>
  <path d="M10 98h80v6H10Z"/>`;
const OWL_LIGHT = `
  <circle cx="37" cy="33" r="6"/>
  <circle cx="63" cy="33" r="6"/>`;

/** The skate from the side, with its wheels, its boiler and a cloud of steam. */
const SKATES_BODY = `
  <path fill-rule="evenodd" d="M34 6h28v30q22 4 30 14 4 5 3 12H26V40q8-4 8-12ZM38 12v6h20v-6Z"/>
  <path d="M22 64h76v7H22Z"/>
  <path fill-rule="evenodd" d="M40 72a13 13 0 1 0 .01 0ZM40 80a5 5 0 1 1-.01 0ZM80 72a13 13 0 1 0 .01 0ZM80 80a5 5 0 1 1-.01 0Z"/>
  <path d="M12 34h20v20H12ZM6 56h14v9H6Z"/>`;
const SKATES_LIGHT = `
  <circle cx="4" cy="70" r="4"/>
  <circle cx="12" cy="78" r="6"/>
  <circle cx="4" cy="90" r="7"/>
  <circle cx="18" cy="93" r="5"/>`;

/** The boot from the side. Its sole is an anvil with the horn at the toes, and the floor cracks below it. */
const ANVIL_BODY = `
  <path fill-rule="evenodd" d="M24 2h32v30q20 4 24 16H22ZM28 10v5h24v-5Z"/>
  <path d="M8 50h74q16 0 26-6-4 18-26 20H62q0 8 12 14v8H16v-8q12-6 12-14H8Z"/>`;
const ANVIL_LIGHT = `
  <path d="M43 90h6l-3 9 6 6h-7l-6-6ZM22 90h7l-9 12h-7ZM64 90h7l10 12h-7Z"/>`;

/** Pictures of the armor for the shop and the inventory. */
export const ARMOR_ICONS: Record<ArmorId, Silhouette> = {
  grapple: svgIcon(146, 90, GRAPPLE_BODY, GRAPPLE_LIGHT),
  boots: svgIcon(110, 102, BOOTS_BODY, BOOTS_LIGHT),
  legs: svgIcon(120, 98, LEGS_BODY, LEGS_LIGHT),
  gloves: svgIcon(110, 98, GLOVES_BODY, GLOVES_LIGHT),
  chest: svgIcon(104, 101, CHEST_BODY, CHEST_LIGHT),
  wings: svgIcon(140, 84, WINGS_BODY, WINGS_LIGHT),
  belt: svgIcon(130, 84, BELT_BODY, BELT_LIGHT),
  ram: svgIcon(130, 96, RAM_BODY, RAM_LIGHT),
  heart: svgIcon(100, 108, HEART_BODY, HEART_LIGHT),
  cloak: svgIcon(104, 102, CLOAK_BODY, CLOAK_LIGHT),
  watch: svgIcon(100, 108, WATCH_BODY, WATCH_LIGHT),
  mirrors: svgIcon(104, 105, MIRRORS_BODY, MIRRORS_LIGHT),
  engine: svgIcon(102, 100, ENGINE_BODY, ENGINE_LIGHT),
  owl: svgIcon(100, 106, OWL_BODY, OWL_LIGHT),
  skates: svgIcon(100, 100, SKATES_BODY, SKATES_LIGHT),
  anvil: svgIcon(110, 106, ANVIL_BODY, ANVIL_LIGHT),
};
