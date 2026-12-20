import { generatePuzzle } from '../engine/generate';
import type { Difficulty, Puzzle } from '../engine/types';

export interface GeneratorRequest {
  id: number;
  difficulty: Difficulty;
  seed: number;
}

export interface GeneratorResponse {
  id: number;
  puzzle: Puzzle | null;
}

const MAX_ATTEMPTS = 1000;
const DEADLINE_MS = 2500;

self.onmessage = (event: MessageEvent<GeneratorRequest>) => {
  const { id, difficulty, seed } = event.data;
  const puzzle = generatePuzzle(difficulty, seed, { maxAttempts: MAX_ATTEMPTS, deadlineMs: DEADLINE_MS });
  const response: GeneratorResponse = { id, puzzle };
  self.postMessage(response);
};
