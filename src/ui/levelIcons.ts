import type { Silhouette } from './silhouette';
import { svgIcon } from './svgIcon';

/** All of these are 120 wide and 84 high. */
const icon = (body: string, light: string) => svgIcon(120, 84, body, light);

/** Pictures of the levels for the portal, by the names of their files. */
const LEVEL_ICONS: Record<string, Silhouette> = {
  // A steam hammer above an anvil, with a glowing piece between them.
  factory: icon(
    '<path d="M54 0h12v22H54Z"/><path d="M36 22h48v20H36Z"/><path d="M22 56h72q-3 10-19 11v7h14v8H31v-8h14v-7Q26 66 22 56Z"/><path d="M8 0h8v82H8ZM104 0h8v82h-8Z"/>',
    '<path d="M42 47h36v6H42Z"/><path d="M28 34l-6 6 6 4ZM92 34l6 6-6 4Z"/>',
  ),
  airships: icon(
    '<path d="M4 30Q22 4 60 4t52 26Q98 54 60 54T4 30Z"/><path d="M96 10l20-8v18ZM96 48l20 10V40Z"/><path d="M36 54h3l3 10h-3ZM77 54h3l-3 10h-3Z"/><path d="M30 63h58l-8 17H40Z"/>',
    '<circle cx="46" cy="71" r="3.4"/><circle cx="59" cy="71" r="3.4"/><circle cx="72" cy="71" r="3.4"/>',
  ),
  temple: icon(
    '<path d="M58 0h4v10h-4Z"/><path d="M60 7q10 10 28 12l-4 6H36l-4-6Q50 17 60 7Z"/><path d="M42 27h36v8H42Z"/><path d="M42 36h36q8 7 24 9l-4 6H22l-4-6q16-2 24-9Z"/><path fill-rule="evenodd" d="M30 53h60v27H30ZM51 58v22h18V58Z"/><path d="M20 80h80v4H20Z"/>',
    '<path d="M53 60h14v20H53Z"/><path d="M36 59h8v9h-8ZM76 59h8v9h-8Z"/>',
  ),
  bridge: icon(
    '<path d="M26 4h12v78H26ZM82 4h12v78H82Z"/><path d="M0 52h120v9H0Z"/><path fill="none" stroke="#000" stroke-width="3.5" d="M0 44Q22 36 32 8q10 36 28 36T88 8q10 28 32 36"/><path d="M46 40h3v13h-3ZM58.500 43h3v10h-3ZM71 40h3v13h-3Z"/>',
    '<circle cx="32" cy="22" r="3.5"/><circle cx="88" cy="22" r="3.5"/><path d="M27 66h10v5H27ZM83 66h10v5H83Z"/>',
  ),
  village: icon(
    '<path fill-rule="evenodd" d="M42 8a31 31 0 1 0 .01 0ZM42 16a23 23 0 1 1-.01 0Z"/><path d="M40 16h4v46h-4ZM19 37h46v4H19Z"/><path d="M25 25l3-3 32 31-3 3ZM57 22l3 3-32 31-3-3Z"/><path d="M72 34l20-18 24 18v5H72Z"/><path fill-rule="evenodd" d="M77 41h34v30H77ZM88 48v11h11V48Z"/>',
    '<circle cx="42" cy="39" r="6"/><path d="M89 49h9v9h-9Z"/><path d="M4 74q10-6 20 0t20 0 20 0 20 0 20 0 14 0v6q-6 3-14 0-10-6-20 0t-20 0-20 0-20 0-20 0Z"/>',
  ),
  skyclock: icon(
    '<path d="M60 0l22 20H38Z"/><path fill-rule="evenodd" d="M40 22h40v60H40ZM60 27a14 14 0 1 0 .01 0Z"/><path d="M58.500 32h3v11h-3ZM60 40h9v3h-9Z"/><path d="M8 84V50l10-12 10 12v34ZM92 84V50l10-12 10 12v34Z"/>',
    '<path fill-rule="evenodd" d="M60 28.500a12.500 12.500 0 1 0 .01 0ZM57.500 31h5v8h8v5h-13Z"/><path d="M52 62h16v14H52Z"/>',
  ),
  dial: icon(
    '<path fill-rule="evenodd" d="M60 1a41 41 0 1 0 .01 0ZM60 9a33 33 0 1 1-.01 0Z"/><path d="M58 11h4v9h-4ZM58 64h4v9h-4ZM29 40h9v4h-9ZM82 40h9v4h-9Z"/>',
    '<path d="M57 22l3-5 3 5v23h-6Z"/><path d="M60 39l20 11-2 5-20-10Z"/><circle cx="60" cy="42" r="5"/>',
  ),
  express: icon(
    '<path d="M10 14h34v8H10ZM14 24h26v36H14Z"/><path d="M42 32h54q10 0 10 10v18H42Z"/><path d="M82 12h14l-3 20h-8ZM60 22h10v10H60Z"/><path d="M104 58l14 14h-18Z"/><circle cx="26" cy="70" r="12"/><circle cx="56" cy="72" r="10"/><circle cx="82" cy="72" r="10"/>',
    '<path d="M20 30h14v13H20Z"/><circle cx="106" cy="38" r="5"/><circle cx="26" cy="70" r="4"/><circle cx="56" cy="72" r="3.500"/><circle cx="82" cy="72" r="3.500"/>',
  ),
  // The crown of the Baron above the arches of his arena.
  colosseum: icon(
    '<path d="M42 26 36 4l13 9L60 0l11 13 13-9-6 22Z"/><path fill-rule="evenodd" d="M4 38q56-12 112 0v42H4ZM16 78h12V58q-6-8-12 0ZM38 78h12V56q-6-8-12 0ZM70 78h12V56q-6-8-12 0ZM92 78h12V58q-6-8-12 0Z"/>',
    '<circle cx="60" cy="19" r="3.500"/><path d="M18 78h8V59q-4-5-8 0ZM40 78h8V57q-4-5-8 0ZM72 78h8V57q-4-5-8 0ZM94 78h8V59q-4-5-8 0Z"/><path d="M56 50h8v28h-8Z"/>',
  ),
};

/** For a level without a picture. */
const RING = icon('<path fill-rule="evenodd" d="M60 1a41 41 0 1 0 .01 0ZM60 11a31 31 0 1 1-.01 0Z"/>', '<circle cx="60" cy="42" r="16"/>');

export const levelIcon = (level: string): Silhouette => LEVEL_ICONS[level] ?? RING;
