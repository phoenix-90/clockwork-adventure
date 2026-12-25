import { svgIcon } from './svgIcon';

const FINGERS = [
  // x, top, turn in degrees around the knuckle
  [39, 12, -9],
  [51, 5, -3],
  [63, 6, 3],
  [75, 14, 9],
].map(([x, top, turn]) => `<rect x="${x}" y="${top}" width="9.5" height="${48 - top}" rx="4.7" transform="rotate(${turn} ${x + 4.7} 48)"/>`);

const BODY = `
  ${FINGERS.join('')}
  <rect x="86" y="34" width="10" height="32" rx="5" transform="rotate(42 91 62)"/>
  <path d="M38 41 Q61 35 84 41 L82 66 Q61 72 40 66Z"/>
  <path d="M36 70 Q61 77 86 70 L88 76 Q61 83 34 76Z"/>
  <path d="M35 80 Q61 87 87 80 L92 97 Q61 103 30 97Z"/>
  <rect x="15" y="84" width="16" height="6" rx="2"/><circle cx="14" cy="87" r="6.5"/>
  <rect x="91" y="84" width="16" height="6" rx="2"/><circle cx="108" cy="87" r="6.5"/>`;

const LIGHT = `
  <path d="M65 40 51 55h8l-4 13 16-17h-8l5-11Z"/>
  <circle cx="14" cy="87" r="3.8"/><circle cx="108" cy="87" r="3.8"/>
  <rect x="44" y="88" width="9" height="5" rx="2"/><rect x="56.5" y="89" width="9" height="5" rx="2"/><rect x="69" y="88" width="9" height="5" rx="2"/>`;

/** Stands in for the picture of the model. */
export const GLOVE_ICON = svgIcon(120, 100, BODY, LIGHT);
