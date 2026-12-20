import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countSolutions } from '../engine/uniqueness';
import { gradeMatches } from '../engine/grade';
import { solveLogically } from '../engine/logic/solver';
import { TIER_CAP } from '../engine/grade';
import type { Difficulty, Puzzle } from '../engine/types';
import easy from '../engine/fallback/easy.json';
import medium from '../engine/fallback/medium.json';
import hard from '../engine/fallback/hard.json';
import expert from '../engine/fallback/expert.json';
import { createPuzzleSource } from './puzzleSource';

const FALLBACK = { easy, medium, hard, expert } as Record<Difficulty, Puzzle[]>;

interface Request {
  id: number;
  difficulty: Difficulty;
  seed: number;
}

class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  requests: Request[] = [];
  terminated = false;
  postMessage(msg: Request): void {
    this.requests.push(msg);
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(id: number, puzzle: Puzzle | null): void {
    this.onmessage?.({ data: { id, puzzle } } as MessageEvent);
  }
  fail(): void {
    this.onerror?.({} as ErrorEvent);
  }
}

const puzzleOf = (difficulty: Difficulty, seed: number): Puzzle => ({ ...FALLBACK[difficulty][0], seed, difficulty });

const tiny: Record<Difficulty, Puzzle[]> = {
  easy: [easy[0], easy[1]] as Puzzle[],
  medium: [medium[0], medium[1]] as Puzzle[],
  hard: [hard[0], hard[1]] as Puzzle[],
  expert: [expert[0], expert[1]] as Puzzle[],
};

function setup(overrides: Parameters<typeof createPuzzleSource>[0] = {}) {
  const workers: FakeWorker[] = [];
  const spawn = vi.fn(() => {
    const w = new FakeWorker();
    workers.push(w);
    return w as unknown as Worker;
  });
  let counter = 0;
  const source = createPuzzleSource({ spawn, timeoutMs: 3000, fallback: tiny, randomSeed: () => ++counter, ...overrides });
  return { source, workers, spawn };
}

describe('puzzleSource', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('resolves the puzzle the worker answers with', async () => {
    const { source, workers } = setup();
    const p = source.next('easy', 42);
    const w = workers[0];
    expect(w.requests).toEqual([{ id: w.requests[0].id, difficulty: 'easy', seed: 42 }]);
    const answer = puzzleOf('easy', 42);
    w.reply(w.requests[0].id, answer);
    await expect(p).resolves.toBe(answer);
  });

  it('uses the injected randomSeed when no seed is given', async () => {
    const { source, workers } = setup({ randomSeed: () => 777 });
    void source.next('easy');
    expect(workers[0].requests[0].seed).toBe(777);
  });

  it('falls back when the worker answers null', async () => {
    const { source, workers } = setup();
    const p = source.next('medium', 1);
    workers[0].reply(workers[0].requests[0].id, null);
    const result = await p;
    expect(result.difficulty).toBe('medium');
    expect(tiny.medium).toContain(result);
  });

  it('falls back on timeout and ignores a late answer', async () => {
    const { source, workers } = setup();
    const p = source.next('hard', 1);
    await vi.advanceTimersByTimeAsync(3000);
    const result = await p;
    expect(tiny.hard).toContain(result);
    expect(() => workers[0].reply(workers[0].requests[0].id, puzzleOf('hard', 1))).not.toThrow();
  });

  it('never serves the same fallback twice in a row', async () => {
    const { source, workers } = setup({ randomSeed: () => 0 });
    let previous: Puzzle | null = null;
    for (let i = 0; i < 6; i++) {
      const p = source.next('expert', 1);
      const w = workers[0];
      w.reply(w.requests[w.requests.length - 1].id, null);
      const result = await p;
      expect(result).not.toBe(previous);
      previous = result;
    }
  });

  it('prefetch then next resolves without a new worker request', async () => {
    const { source, workers } = setup();
    source.prefetch('easy');
    const w = workers[0];
    expect(w.requests).toHaveLength(1);
    const answer = puzzleOf('easy', 5);
    w.reply(w.requests[0].id, answer);
    await expect(source.next('easy')).resolves.toBe(answer);
    expect(w.requests).toHaveLength(1);
  });

  it('consumes a prefetched puzzle only once', async () => {
    const { source, workers } = setup();
    source.prefetch('easy');
    const w = workers[0];
    w.reply(w.requests[0].id, puzzleOf('easy', 5));
    await source.next('easy');
    void source.next('easy');
    expect(w.requests).toHaveLength(2);
  });

  it('an explicit seed bypasses the prefetch cache', async () => {
    const { source, workers } = setup();
    source.prefetch('easy');
    const w = workers[0];
    void source.next('easy', 99);
    expect(w.requests).toHaveLength(2);
    expect(w.requests[1].seed).toBe(99);
  });

  it('matches replies to requests by id', async () => {
    const { source, workers } = setup();
    const a = source.next('easy', 1);
    const b = source.next('medium', 2);
    const w = workers[0];
    const [ra, rb] = w.requests;
    const pb = puzzleOf('medium', 2);
    const pa = puzzleOf('easy', 1);
    w.reply(rb.id, pb);
    w.reply(ra.id, pa);
    await expect(a).resolves.toBe(pa);
    await expect(b).resolves.toBe(pb);
  });

  it('reuses one worker across requests', () => {
    const { source, spawn } = setup();
    void source.next('easy', 1);
    void source.next('easy', 2);
    expect(spawn).toHaveBeenCalledTimes(1);
  });

  it('resolves pending requests from fallback on worker error and respawns next time', async () => {
    const { source, workers, spawn } = setup();
    const p = source.next('easy', 1);
    workers[0].fail();
    expect(tiny.easy).toContain(await p);
    expect(workers[0].terminated).toBe(true);
    void source.next('easy', 2);
    expect(spawn).toHaveBeenCalledTimes(2);
  });

  it('falls back when spawning the worker throws', async () => {
    const { source } = setup({
      spawn: () => {
        throw new Error('no worker');
      },
    });
    expect(tiny.easy).toContain(await source.next('easy', 1));
  });
});

describe('bundled fallback data', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
  it.each(difficulties)('%s: 30 unique-solution, correctly graded puzzles', (d) => {
    const puzzles = FALLBACK[d];
    expect(puzzles).toHaveLength(30);
    for (const p of puzzles) {
      expect(p.difficulty).toBe(d);
      expect(countSolutions(p.n, p.regions)).toBe(1);
      expect(gradeMatches(d, solveLogically(p.n, p.regions, TIER_CAP[d]))).toBe(true);
    }
  });
});
