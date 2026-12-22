import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GameScreenProps } from '../../../platform/games/types';
import { createGameSaveRepo, type GameSaveRepo } from '../../../platform/storage/gameSaveRepo';
import { storageStatus } from '../../../platform/storage/kv';
import { THEMES } from '../../../platform/theme/themes';
import { StorageNotice } from '../../../platform/ui/StorageNotice';
import type { Difficulty, Puzzle } from '../engine/types';
import { plural } from '../engine/logic/explain';
import { ANIMALS, type AnimalId } from '../../../platform/avatars/animals';
import { newGame, type GameState } from '../game/reducer';
import { hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION, type HideSeekSave } from '../game/save';
import { createPuzzleSource, type PuzzleSource } from '../worker/puzzleSource';
import { LeaveDialog } from './LeaveDialog';
import { Play } from './Play';
import { DIFFICULTY_LABEL, readRequest } from './request';
import { usableInProgress } from './resume';
import { openSaveSession } from './saveSession';
import './game-screen.css';

/** Test seams. The real app passes none of these. */
export interface GameScreenDeps {
  source?: PuzzleSource;
  repo?: GameSaveRepo<HideSeekSave>;
  now?(): number;
  endDelayMs?: number;
}

const END_DELAY_MS = 700;

const defaultRepo = createGameSaveRepo('hide-seek', hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION);
let sharedSource: PuzzleSource | null = null;
// One worker for the whole visit, so a prefetched puzzle survives leaving and re-entering the game.
const getSharedSource = (): PuzzleSource => (sharedSource ??= createPuzzleSource());

type Phase =
  | { kind: 'loading'; run: number; difficulty: Difficulty; seed?: number }
  | { kind: 'confirm'; previous: GameState }
  | { kind: 'playing'; run: number; game: GameState }
  | { kind: 'error'; difficulty: Difficulty; seed?: number };

export default function GameScreen({
  profile,
  options,
  onExit,
  onScore,
  deps = {},
}: GameScreenProps & { deps?: GameScreenDeps }) {
  const { now = Date.now, endDelayMs = END_DELAY_MS } = deps;
  const [source] = useState(() => deps.source ?? getSharedSource());
  const [session] = useState(() => openSaveSession(deps.repo ?? defaultRepo, profile.id));
  const [saveFailed, setSaveFailed] = useState(false);
  const storageHealthy = useSyncExternalStore(storageStatus.subscribe, storageStatus.isHealthy);

  const [request] = useState(() => readRequest(options, window.location.search));
  const [phase, setPhase] = useState<Phase>(() => {
    const saved = usableInProgress(session.current().inProgress);
    if (saved && saved.puzzle.difficulty === request.difficulty) return { kind: 'playing', run: 0, game: saved };
    if (saved) return { kind: 'confirm', previous: saved };
    return { kind: 'loading', run: 0, difficulty: request.difficulty, seed: request.seed };
  });
  const runs = useRef(0);

  // Fetching is keyed by `run`, and the promise is kept so a StrictMode re-run reuses it.
  const inflight = useRef<{ run: number; promise: Promise<Puzzle> } | null>(null);
  useEffect(() => {
    if (phase.kind !== 'loading') return;
    const { run, difficulty, seed: wanted } = phase;
    if (inflight.current?.run !== run) {
      inflight.current = {
        run,
        promise: wanted === undefined ? source.next(difficulty) : source.next(difficulty, wanted),
      };
    }
    let cancelled = false;
    inflight.current.promise.then(
      (puzzle) => {
        if (cancelled) return;
        source.prefetch(difficulty);
        setPhase({ kind: 'playing', run, game: newGame(puzzle, now()) });
      },
      () => {
        if (!cancelled) setPhase({ kind: 'error', difficulty, seed: wanted });
      },
    );
    return () => {
      cancelled = true;
    };
    // `now` is only read when the puzzle arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, source]);

  useEffect(() => {
    if (phase.kind !== 'loading') source.prefetch(request.difficulty);
    // Once on arrival; later fetches prefetch for themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startPuzzle = (difficulty: Difficulty, wanted?: number) =>
    setPhase({ kind: 'loading', run: ++runs.current, difficulty, seed: wanted });

  const [activeId, setActiveId] = useState(() => session.current().activeAnimal);
  const animal = ANIMALS.find((a) => a.id === activeId) ?? ANIMALS[0];
  const useAnimal = (id: AnimalId) => {
    if (!session.current().unlockedAnimals.includes(id)) return;
    if (!session.commit({ ...session.current(), activeAnimal: id })) setSaveFailed(true);
    setActiveId(id);
  };
  const regionNames = THEMES[profile.theme].regionNames;
  const regionName = (id: number) => regionNames[id] ?? `Color ${id + 1}`;

  return (
    <main className="shell game-shell">
      <StorageNotice />
      {saveFailed && storageHealthy && (
        <p className="storage-notice" role="status">
          🌧️ Couldn’t save this puzzle just now — you can keep playing.
        </p>
      )}

      {phase.kind === 'playing' && (
        <Play
          key={phase.run}
          initial={phase.game}
          animal={animal}
          regionName={regionName}
          session={session}
          onSaveFailed={() => setSaveFailed(true)}
          onScore={onScore}
          onNext={() => startPuzzle(phase.game.puzzle.difficulty)}
          onExit={onExit}
          onUseAnimal={useAnimal}
          endDelayMs={endDelayMs}
        />
      )}

      {phase.kind === 'loading' && (
        <div className="game-message" role="status">
          <span className="game-message-emoji" aria-hidden="true">{animal.emoji}</span>
          <p>Hiding the {plural(animal.name.toLowerCase())}…</p>
          <button type="button" className="btn" onClick={onExit}>
            Back to games
          </button>
        </div>
      )}

      {phase.kind === 'error' && (
        <div className="game-message card">
          <h2>Couldn’t hide the {plural(animal.name.toLowerCase())}</h2>
          <p>Something went wrong making that puzzle.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={() => startPuzzle(phase.difficulty, phase.seed)}>
              Try again
            </button>
            <button type="button" className="btn" onClick={onExit}>
              Back to games
            </button>
          </div>
        </div>
      )}

      {phase.kind === 'confirm' && (
        <LeaveDialog
          current={DIFFICULTY_LABEL[phase.previous.puzzle.difficulty]}
          requested={DIFFICULTY_LABEL[request.difficulty]}
          onKeep={() => {
            source.prefetch(phase.previous.puzzle.difficulty);
            setPhase({ kind: 'playing', run: ++runs.current, game: phase.previous });
          }}
          onLeave={() => startPuzzle(request.difficulty, request.seed)}
        />
      )}
    </main>
  );
}
