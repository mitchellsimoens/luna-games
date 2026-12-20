import type { Difficulty, Puzzle } from '../engine/types';
import easy from '../engine/fallback/easy.json';
import medium from '../engine/fallback/medium.json';
import hard from '../engine/fallback/hard.json';
import expert from '../engine/fallback/expert.json';
import type { GeneratorRequest, GeneratorResponse } from './generator.worker';

export interface PuzzleSource {
  /** Uses a prefetched puzzle if available (and no explicit seed is given). */
  next(difficulty: Difficulty, seed?: number): Promise<Puzzle>;
  prefetch(difficulty: Difficulty): void;
}

export interface PuzzleSourceDeps {
  spawn?: () => Worker;
  timeoutMs?: number;
  fallback?: Record<Difficulty, Puzzle[]>;
  randomSeed?: () => number;
}

const DEFAULT_TIMEOUT_MS = 3000;

const BUNDLED_FALLBACK = { easy, medium, hard, expert } as Record<Difficulty, Puzzle[]>;

const defaultSpawn = (): Worker =>
  new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });

const defaultRandomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];

interface Pending {
  difficulty: Difficulty;
  resolve: (puzzle: Puzzle) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function createPuzzleSource(deps: PuzzleSourceDeps = {}): PuzzleSource {
  const {
    spawn = defaultSpawn,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fallback = BUNDLED_FALLBACK,
    randomSeed = defaultRandomSeed,
  } = deps;

  let worker: Worker | null = null;
  let nextId = 0;
  const pending = new Map<number, Pending>();
  const prefetched = new Map<Difficulty, Promise<Puzzle>>();
  const lastFallbackIndex = new Map<Difficulty, number>();

  function pickFallback(difficulty: Difficulty): Puzzle {
    const pool = fallback[difficulty];
    const last = lastFallbackIndex.get(difficulty);
    let index = randomSeed() % pool.length;
    if (pool.length > 1 && index === last) index = (index + 1) % pool.length;
    lastFallbackIndex.set(difficulty, index);
    return pool[index];
  }

  function settle(id: number, puzzle: Puzzle | null): void {
    const entry = pending.get(id);
    if (!entry) return; // timed out already, or unknown id
    pending.delete(id);
    clearTimeout(entry.timer);
    entry.resolve(puzzle ?? pickFallback(entry.difficulty));
  }

  function handleWorkerFailure(): void {
    const failed = worker;
    worker = null;
    failed?.terminate();
    for (const id of [...pending.keys()]) settle(id, null);
  }

  function getWorker(): Worker {
    if (worker) return worker;
    const created = spawn();
    created.onmessage = (event: MessageEvent<GeneratorResponse>) => settle(event.data.id, event.data.puzzle);
    created.onerror = handleWorkerFailure;
    worker = created;
    return created;
  }

  function request(difficulty: Difficulty, seed: number): Promise<Puzzle> {
    return new Promise<Puzzle>((resolve) => {
      const id = nextId++;
      const timer = setTimeout(() => settle(id, null), timeoutMs);
      pending.set(id, { difficulty, resolve, timer });
      try {
        const message: GeneratorRequest = { id, difficulty, seed };
        getWorker().postMessage(message);
      } catch {
        handleWorkerFailure();
        settle(id, null);
      }
    });
  }

  return {
    next(difficulty, seed) {
      if (seed === undefined) {
        const cached = prefetched.get(difficulty);
        if (cached) {
          prefetched.delete(difficulty);
          return cached;
        }
        return request(difficulty, randomSeed());
      }
      return request(difficulty, seed);
    },
    prefetch(difficulty) {
      if (prefetched.has(difficulty)) return;
      prefetched.set(difficulty, request(difficulty, randomSeed()));
    },
  };
}
