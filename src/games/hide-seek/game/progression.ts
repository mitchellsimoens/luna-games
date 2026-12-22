import type { Difficulty } from '../engine/types';
import { ANIMALS, type AnimalId } from '../../../platform/avatars/animals';
import type { HideSeekSave } from './save';

export const EXPERT_UNLOCK_HARD_WINS = 5;

export function xpForLevel(level: number): number {
  return Math.round(400 * (level - 1) ** 1.5);
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export function applyWin(
  save: HideSeekSave,
  d: Difficulty,
  score: number,
): { save: HideSeekSave; newlyUnlocked: AnimalId[] } {
  const xp = save.xp + score;
  const level = levelForXp(xp);
  const newlyUnlocked = ANIMALS.filter(
    (a) => a.unlockLevel <= level && !save.unlockedAnimals.includes(a.id),
  ).map((a) => a.id);
  const prev = save.stats[d];
  return {
    save: {
      ...save,
      xp,
      level,
      unlockedAnimals: [...save.unlockedAnimals, ...newlyUnlocked],
      stats: {
        ...save.stats,
        [d]: { played: prev.played + 1, won: prev.won + 1, bestScore: Math.max(prev.bestScore, score) },
      },
      inProgress: null,
    },
    newlyUnlocked,
  };
}

export function applyLoss(save: HideSeekSave, d: Difficulty): HideSeekSave {
  const prev = save.stats[d];
  return {
    ...save,
    stats: { ...save.stats, [d]: { ...prev, played: prev.played + 1 } },
    inProgress: null,
  };
}

export function isDifficultyUnlocked(save: HideSeekSave, d: Difficulty): boolean {
  return d !== 'expert' || save.stats.hard.won >= EXPERT_UNLOCK_HARD_WINS;
}
