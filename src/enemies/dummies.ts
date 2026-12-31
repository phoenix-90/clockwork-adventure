import type { TargetsTuning } from '../combat/Combat';
import type { TargetTuning } from '../combat/PracticeTarget';
import { AssetError } from '../core/assets';
import type { EnemiesTuning } from './Enemies';

/** A practice target that takes its model, size and health from an enemy. */
interface DummyData {
  name: string;
  looksLike: keyof EnemiesTuning;
  respawnTime: number;
}

/** The format of assets/data/targets.json. */
export type TargetsData = Record<string, TargetTuning | DummyData>;

/** Looks up the numbers of all targets that look like an enemy. */
export function resolveTargets(
  data: TargetsData,
  enemies: EnemiesTuning,
  playerWidth: number,
): TargetsTuning {
  const resolved = Object.entries(data).map(([kind, target]) => [
    kind,
    'size' in target ? target : imitate(target, enemies, playerWidth),
  ]);
  return Object.fromEntries(resolved);
}

function imitate(
  { name, looksLike, respawnTime }: DummyData,
  enemies: EnemiesTuning,
  playerWidth: number,
): TargetTuning {
  switch (looksLike) {
    case 'spider':
    case 'drone':
    case 'balloonMine':
    case 'harpooner':
    case 'samurai':
    case 'ninja': {
      const { model, hitBox, health } = enemies[looksLike];
      const centered = looksLike === 'drone' || looksLike === 'balloonMine';
      return { name, model, looksLike, size: hitBox, health, respawnTime, centered };
    }
    case 'fireBlob': {
      const { size, colors } = enemies.fireBlob;
      const width = ((size[0] + size[1]) / 2) * playerWidth;
      // Any hit bursts a fire blob.
      return { name, fire: colors, size: [width, width, width], health: 1, respawnTime };
    }
    default:
      throw new AssetError(`Unknown enemy "${looksLike}" in assets/data/targets.json`);
  }
}
