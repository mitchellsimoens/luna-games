export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type CellIndex = number; // r * n + c

export interface Puzzle {
  n: number;
  /** length n*n, region id 0..n-1 */
  regions: number[];
  /** length n, solution[row] = col */
  solution: number[];
  seed: number;
  difficulty: Difficulty;
}
