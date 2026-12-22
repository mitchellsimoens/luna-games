import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../../../platform/storage/profileRepo';
import { InvalidDataError } from '../../../platform/storage/schemas';
import type { GameSaveRepo } from '../../../platform/storage/gameSaveRepo';
import { resetStorageStateForTests } from '../../../platform/storage/kv';
import { subscribeToWins } from '../../../platform/pwa/winSignal';
import { explainDeduction } from '../engine/logic/explain';
import { nextDeduction } from '../engine/logic/solver';
import { solveLogically } from '../engine/logic/solver';
import { UNIQUE_6 } from '../engine/testFixtures';
import type { Puzzle } from '../engine/types';
import { newGame, type GameState } from '../game/reducer';
import { emptySave, type HideSeekSave } from '../game/save';
import { THEMES } from '../../../platform/theme/themes';
import type { PuzzleSource } from '../worker/puzzleSource';
import GameScreen from './GameScreen';
import { toLogicBoard } from './hint';

const easyPuzzle: Puzzle = { ...UNIQUE_6, seed: 1, difficulty: 'easy' };
const mediumPuzzle: Puzzle = { ...UNIQUE_6, seed: 2, difficulty: 'medium' };
const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 };
const regionName = (id: number) => THEMES.cozy.regionNames[id];

const solutionCell = (row: number) => row * 6 + easyPuzzle.solution[row];
const SOLUTION_CELLS = easyPuzzle.solution.map((_, r) => solutionCell(r));
const WRONG_CELLS = Array.from({ length: 36 }, (_, i) => i).filter((i) => !SOLUTION_CELLS.includes(i));

function fakeRepo(initial: HideSeekSave | null = null) {
  let stored = initial;
  const order: string[] = [];
  const repo: GameSaveRepo<HideSeekSave> = {
    load: vi.fn(() => {
      order.push('load');
      return stored;
    }),
    save: vi.fn((_id: string, data: HideSeekSave) => {
      order.push('save');
      stored = data;
      return true;
    }),
    clear: vi.fn(),
  };
  return { repo, order, stored: () => stored };
}

function fakeSource(puzzle: Puzzle = easyPuzzle) {
  return {
    next: vi.fn(async () => puzzle),
    prefetch: vi.fn(),
  } satisfies PuzzleSource;
}

function saveWith(state: GameState | null, patch: Partial<HideSeekSave> = {}): HideSeekSave {
  return { ...emptySave(), ...patch, inProgress: state ? { state } : null };
}

interface Opts {
  repo?: GameSaveRepo<HideSeekSave>;
  source?: PuzzleSource;
  options?: unknown;
  onExit?: () => void;
  onScore?: (n: number) => void;
}

function renderScreen(o: Opts = {}) {
  const source = o.source ?? fakeSource();
  const repo = o.repo ?? fakeRepo().repo;
  const onExit = o.onExit ?? vi.fn();
  const onScore = o.onScore ?? vi.fn();
  render(
    <GameScreen
      profile={luna}
      options={o.options ?? { difficulty: 'easy' }}
      onExit={onExit}
      onScore={onScore}
      deps={{ source, repo, endDelayMs: 0, now: () => 1234 }}
    />,
  );
  return { source, repo, onExit, onScore };
}

const board = () => screen.findByRole('group', { name: 'Puzzle board' });
const cellEl = (i: number) => document.querySelector<HTMLElement>(`[data-cell="${i}"]`)!;
const mark = (i: number) => cellEl(i).dataset.mark;
const viewport = () => document.querySelector<HTMLElement>('.board-viewport')!;

let now = 1000;
const down = (x: number) => fireEvent.pointerDown(viewport(), { clientX: x, clientY: 0, pointerId: 1 });
const up = (x: number) => fireEvent.pointerUp(viewport(), { clientX: x, clientY: 0, pointerId: 1 });
/** A tap held just past the double-tap window, so its X commits on release (no timers needed). */
function tap(cell: number) {
  now += 1000;
  down(cell);
  now += 400;
  up(cell);
}
function doubleTap(cell: number) {
  now += 1000;
  down(cell);
  up(cell);
  now += 100;
  down(cell);
  up(cell);
}

const lastSaved = (repo: GameSaveRepo<HideSeekSave>): HideSeekSave => {
  const calls = vi.mocked(repo.save).mock.calls;
  return calls[calls.length - 1][1];
};

beforeEach(() => {
  now = 1000;
  localStorage.clear();
  resetStorageStateForTests();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  // jsdom has no layout: the "finger" x coordinate names the cell under it.
  document.elementFromPoint = (x: number) => document.querySelector(`[data-cell="${x}"]`);
  window.history.replaceState({}, '', '/');
});
afterEach(() => {
  vi.restoreAllMocks();
  // @ts-expect-error remove the stub
  delete document.elementFromPoint;
});

describe('HUD', () => {
  it('shows back, difficulty, score, hearts, a region strip and the toolbar', async () => {
    const { onExit } = renderScreen();
    await board();
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(onExit).toHaveBeenCalled();
    expect(screen.getByText('Easy')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Score 0' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '5 of 5 hearts left' })).toBeInTheDocument();
    const dots = within(screen.getByRole('list', { name: 'Colors found' })).getAllByRole('listitem');
    expect(dots).toHaveLength(6);
    expect(dots.every((d) => !d.hasAttribute('data-done'))).toBe(true);
    const hint = screen.getByRole('button', { name: /hint/i });
    expect(hint).toHaveTextContent('3');
    expect(hint).toBeEnabled();
    expect(screen.getByRole('button', { name: /undo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /erase/i })).toBeInTheDocument();
  });

  it('disables Hint when none are left', async () => {
    const state = { ...newGame(easyPuzzle, 1), hintsLeft: 0 };
    renderScreen({ repo: fakeRepo(saveWith(state)).repo });
    await board();
    const hint = screen.getByRole('button', { name: /hint/i });
    expect(hint).toBeDisabled();
    expect(hint).toHaveTextContent('0');
  });

  it('lights a region dot, grows the score and costs a heart on a wrong guess', async () => {
    renderScreen();
    await board();
    doubleTap(solutionCell(0));
    expect(mark(solutionCell(0))).toBe('found');
    const region = easyPuzzle.regions[solutionCell(0)];
    const dots = within(screen.getByRole('list', { name: 'Colors found' })).getAllByRole('listitem');
    expect(dots[region]).toHaveAttribute('data-done');
    expect(screen.getByRole('img', { name: 'Score 50' })).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
    doubleTap(WRONG_CELLS[0]);
    expect(mark(WRONG_CELLS[0])).toBe('red');
    expect(screen.getByRole('img', { name: '4 of 5 hearts left' })).toBeInTheDocument();
    doubleTap(solutionCell(2));
    expect(mark(solutionCell(2))).toBe('found');
  });

  it('a single tap on an animal\'s tile is just an X; double-tapping that X finds the animal', async () => {
    renderScreen();
    await board();
    tap(solutionCell(2));
    expect(mark(solutionCell(2))).toBe('x');
    expect(screen.getByRole('img', { name: '5 of 5 hearts left' })).toBeInTheDocument();
    doubleTap(solutionCell(2));
    expect(mark(solutionCell(2))).toBe('found');
  });

  it('undo and eraser act on X marks', async () => {
    renderScreen();
    await board();
    tap(WRONG_CELLS[0]);
    tap(WRONG_CELLS[1]);
    expect(mark(WRONG_CELLS[1])).toBe('x');
    fireEvent.click(screen.getByRole('button', { name: /undo/i }));
    expect(mark(WRONG_CELLS[1])).toBe('empty');
    expect(mark(WRONG_CELLS[0])).toBe('x');
    fireEvent.click(screen.getByRole('button', { name: /erase/i }));
    expect(mark(WRONG_CELLS[0])).toBe('empty');
  });

  it('uses the active animal for found pieces and the hint line', async () => {
    const repo = fakeRepo(saveWith(null, { activeAnimal: 'dog', unlockedAnimals: ['cat', 'dog'] })).repo;
    renderScreen({ repo });
    await board();
    expect(screen.getByText(/double-tap to find a dog/i)).toBeInTheDocument();
    doubleTap(solutionCell(0));
    expect(screen.getAllByText('🐶').length).toBeGreaterThan(0);
  });
});

describe('starting and prefetching', () => {
  it('asks the source for a new puzzle at the chosen difficulty, then prefetches', async () => {
    const { source } = renderScreen();
    await board();
    expect(source.next).toHaveBeenCalledWith('easy');
    expect(source.prefetch).toHaveBeenCalledWith('easy');
  });

  it('passes ?seed= to the first puzzle only', async () => {
    window.history.replaceState({}, '', '/?seed=42');
    const source = fakeSource();
    renderScreen({ source });
    await board();
    expect(source.next).toHaveBeenCalledWith('easy', 42);
  });

  it('ignores a malformed seed', async () => {
    window.history.replaceState({}, '', '/?seed=abc');
    const source = fakeSource();
    renderScreen({ source });
    await board();
    expect(source.next).toHaveBeenCalledWith('easy');
  });

  it('shows a friendly retry when a puzzle cannot be made', async () => {
    const source = { next: vi.fn(async () => Promise.reject(new Error('boom'))), prefetch: vi.fn() };
    const { onExit } = renderScreen({ source });
    expect(await screen.findByText(/couldn.t hide the cats/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back to games/i }));
    expect(onExit).toHaveBeenCalled();
  });

  it('retries the same seed after an error', async () => {
    window.history.replaceState({}, '', '/?seed=9');
    const next = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(easyPuzzle);
    renderScreen({ source: { next, prefetch: vi.fn() } });
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await board();
    expect(next.mock.calls[1]).toEqual(['easy', 9]);
  });

  it('lets you leave while a puzzle is loading', () => {
    const onExit = vi.fn();
    renderScreen({ source: { next: () => new Promise<Puzzle>(() => {}), prefetch: vi.fn() }, onExit });
    fireEvent.click(screen.getByRole('button', { name: /back to games/i }));
    expect(onExit).toHaveBeenCalled();
  });
});

describe('autosave and resume', () => {
  it('loads the save before the first save', async () => {
    const f = fakeRepo();
    renderScreen({ repo: f.repo });
    await board();
    expect(f.order[0]).toBe('load');
    expect(f.order).toContain('save');
  });

  it('saves the current state after every change', async () => {
    const f = fakeRepo();
    renderScreen({ repo: f.repo });
    await board();
    tap(WRONG_CELLS[0]);
    expect(lastSaved(f.repo).inProgress?.state.marks[WRONG_CELLS[0]]).toBe('x');
    doubleTap(solutionCell(1));
    const saved = lastSaved(f.repo).inProgress!.state;
    expect(saved.marks[solutionCell(1)]).toBe('found');
    expect(saved.score).toBe(50);
    fireEvent.click(screen.getByRole('button', { name: /hint/i }));
    expect(lastSaved(f.repo).inProgress?.state.hintsLeft).toBe(2);
    expect(saved.puzzle).toEqual(easyPuzzle);
  });

  it('resumes an existing puzzle for the same difficulty exactly', async () => {
    let state = newGame(easyPuzzle, 99);
    state = {
      ...state,
      marks: state.marks.map((m, i) => (i === 0 ? 'x' : i === solutionCell(2) ? 'found' : i === WRONG_CELLS[5] ? 'red' : m)),
      lives: 3,
      hintsLeft: 1,
      score: 150,
    };
    const f = fakeRepo(saveWith(state));
    const { source } = renderScreen({ repo: f.repo });
    await board();
    expect(source.next).not.toHaveBeenCalled();
    expect(mark(0)).toBe('x');
    expect(mark(solutionCell(2))).toBe('found');
    expect(mark(WRONG_CELLS[5])).toBe('red');
    expect(screen.getByRole('img', { name: '3 of 5 hearts left' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Score 150' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /hint/i })).toHaveTextContent('1');
    expect(source.prefetch).toHaveBeenCalledWith('easy');
  });

  it.each([
    ['marks of the wrong length', (s: GameState) => ({ ...s, marks: s.marks.slice(0, 10) })],
    ['a solution of the wrong length', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, solution: [1, 2] } })],
    ['a finished game', (s: GameState) => ({ ...s, status: 'won' as const })],
  ])('discards an inconsistent save (%s) and starts fresh without crashing', async (_n, mutate) => {
    const f = fakeRepo(saveWith(mutate(newGame(easyPuzzle, 1))));
    const { source } = renderScreen({ repo: f.repo });
    await board();
    expect(source.next).toHaveBeenCalledWith('easy');
    expect(lastSaved(f.repo).inProgress?.state.marks).toHaveLength(36);
  });

  it('keeps playing in memory with a gentle notice when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const source = fakeSource();
    render(
      <GameScreen profile={luna} options={{ difficulty: 'easy' }} onExit={vi.fn()} onScore={vi.fn()} deps={{ source, endDelayMs: 0 }} />,
    );
    await board();
    tap(WRONG_CELLS[0]);
    expect(mark(WRONG_CELLS[0])).toBe('x');
    expect(await screen.findByText(/can.t save right now/i)).toBeInTheDocument();
  });
});

describe('save failures', () => {
  it('shows a gentle notice when the save is rejected, without crashing or doubling the storage notice', async () => {
    const f = fakeRepo();
    vi.mocked(f.repo.save).mockImplementation(() => {
      throw new InvalidDataError('game save');
    });
    renderScreen({ repo: f.repo });
    await board();
    tap(WRONG_CELLS[0]);
    expect(mark(WRONG_CELLS[0])).toBe('x');
    expect(await screen.findByText(/couldn.t save this puzzle just now/i)).toBeInTheDocument();
    expect(screen.queryByText(/can.t save right now/i)).not.toBeInTheDocument();
  });

  it('shows only the platform storage notice when storage itself is failing', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const f = fakeRepo();
    vi.mocked(f.repo.save).mockImplementation(() => {
      throw new InvalidDataError('game save');
    });
    renderScreen({ repo: f.repo });
    await board();
    // Make storage unhealthy via the real kv layer.
    const { writeVersioned } = await import('../../../platform/storage/kv');
    act(() => {
      writeVersioned('x', 1, {});
    });
    expect(await screen.findByText(/can.t save right now/i)).toBeInTheDocument();
    expect(screen.queryByText(/couldn.t save this puzzle just now/i)).not.toBeInTheDocument();
  });
});

describe('leaving a puzzle in progress', () => {
  const inProgress = () => {
    const s = newGame(easyPuzzle, 1);
    return { ...s, marks: s.marks.map((m, i) => (i === 0 ? ('x' as const) : m)) };
  };
  const mediumOptions = { difficulty: 'medium' };

  it('asks before replacing a puzzle of another difficulty', async () => {
    const f = fakeRepo(saveWith(inProgress()));
    const { source } = renderScreen({ repo: f.repo, options: mediumOptions, source: fakeSource(mediumPuzzle) });
    expect(await screen.findByRole('alertdialog', { name: 'Leave this puzzle?' })).toBeInTheDocument();
    expect(source.next).not.toHaveBeenCalled();
    expect(f.repo.save).not.toHaveBeenCalled();
  });

  it('confirming starts the new difficulty and leaves the stats alone', async () => {
    const before = saveWith(inProgress());
    const f = fakeRepo(before);
    const { source } = renderScreen({ repo: f.repo, options: mediumOptions, source: fakeSource(mediumPuzzle) });
    fireEvent.click(await screen.findByRole('button', { name: /start medium/i }));
    await board();
    expect(source.next).toHaveBeenCalledWith('medium');
    const saved = lastSaved(f.repo);
    expect(saved.inProgress?.state.puzzle.difficulty).toBe('medium');
    expect(saved.stats).toEqual(before.stats);
    expect(saved.xp).toBe(before.xp);
  });

  it('keeping the puzzle resumes it', async () => {
    const f = fakeRepo(saveWith(inProgress()));
    const { source } = renderScreen({ repo: f.repo, options: mediumOptions, source: fakeSource(mediumPuzzle) });
    fireEvent.click(await screen.findByRole('button', { name: /keep my puzzle/i }));
    await board();
    expect(source.next).not.toHaveBeenCalled();
    expect(mark(0)).toBe('x');
    expect(screen.getByText('Easy')).toBeInTheDocument();
  });
});

describe('hints', () => {
  it("says when an X from an older save hides an animal and highlights it", async () => {
    const blank = newGame(easyPuzzle, 1);
    const legacy = { ...blank, marks: blank.marks.map((m, i) => (i === solutionCell(4) ? ('x' as const) : m)) };
    renderScreen({ repo: fakeRepo(saveWith(legacy)).repo });
    await board();
    fireEvent.click(screen.getByRole('button', { name: /hint/i }));
    expect(screen.getByText("One of your X's is hiding a cat!")).toBeInTheDocument();
    expect(cellEl(solutionCell(4))).toHaveAttribute('data-highlight', 'true');
    expect(screen.getByRole('button', { name: /hint/i })).toHaveTextContent('2');
    expect(screen.queryByRole('button', { name: /^apply$/i })).not.toBeInTheDocument();
  });

  /** A resumable state with the first `k` solver steps already played onto the board. */
  function stateAfterSteps(k: number): GameState {
    const blank = newGame(easyPuzzle, 1);
    const marks = blank.marks.slice();
    for (const s of solveLogically(6, easyPuzzle.regions).steps.slice(0, k)) {
      for (const c of s.eliminate) if (marks[c] === 'empty') marks[c] = 'x';
      for (const c of s.place) marks[c] = 'found';
    }
    return { ...blank, marks };
  }

  it('explains the next deduction, highlights its units, and Apply paints the X', async () => {
    const state = stateAfterSteps(2);
    const d = nextDeduction(toLogicBoard(state))!;
    expect(d.place).toHaveLength(0);
    expect(d.eliminate.length).toBeGreaterThan(0);
    renderScreen({ repo: fakeRepo(saveWith(state)).repo });
    await board();
    fireEvent.click(screen.getByRole('button', { name: /hint/i }));
    expect(screen.getByText(explainDeduction(d, regionName, 'cat'))).toBeInTheDocument();
    expect(document.querySelectorAll('[data-highlight="true"]').length).toBeGreaterThan(0);
    for (const c of d.eliminate) expect(mark(c)).toBe('empty');
    fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));
    for (const c of d.eliminate) expect(mark(c)).toBe('x');
    expect(screen.queryByRole('button', { name: /^apply$/i })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-highlight="true"]')).toHaveLength(0);
  });

  it('pulses a forced animal but never places it', async () => {
    const d = nextDeduction(toLogicBoard(newGame(easyPuzzle, 1)))!;
    expect(d.place.length).toBeGreaterThan(0);
    renderScreen();
    await board();
    fireEvent.click(screen.getByRole('button', { name: /hint/i }));
    expect(screen.getByText(explainDeduction(d, regionName, 'cat'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^apply$/i })).not.toBeInTheDocument();
    for (const c of d.place) {
      expect(cellEl(c)).toHaveAttribute('data-highlight', 'true');
      expect(mark(c)).toBe('empty');
    }
  });

  it('"Got it" keeps the hint available: asking again re-shows it without spending another', async () => {
    renderScreen();
    await board();
    const hintBtn = () => screen.getByRole('button', { name: /hint/i });
    fireEvent.click(hintBtn());
    const text = document.querySelector('.hint-text')!.textContent;
    expect(hintBtn()).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(document.querySelector('.hint-text')).toBeNull();
    expect(document.querySelectorAll('[data-highlight="true"]')).toHaveLength(0);
    fireEvent.click(hintBtn());
    expect(document.querySelector('.hint-text')!.textContent).toBe(text);
    expect(hintBtn()).toHaveTextContent('2');
    // Once the marks change, a fresh hint costs one again.
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    tap(WRONG_CELLS[0]);
    fireEvent.click(hintBtn());
    expect(hintBtn()).toHaveTextContent('1');
  });

  it('dismisses the hint when the board changes', async () => {
    renderScreen();
    await board();
    fireEvent.click(screen.getByRole('button', { name: /hint/i }));
    expect(document.querySelectorAll('[data-highlight="true"]').length).toBeGreaterThan(0);
    tap(WRONG_CELLS[0]);
    expect(document.querySelectorAll('[data-highlight="true"]')).toHaveLength(0);
  });
});

describe('winning', () => {
  async function win() {
    for (const c of SOLUTION_CELLS) doubleTap(c);
  }

  it('banks the score, tells the platform, and shows the celebration overlay', async () => {
    const wins = vi.fn();
    const unsubscribe = subscribeToWins(wins);
    const f = fakeRepo();
    const { onScore, onExit } = renderScreen({ repo: f.repo });
    await board();
    await act(async () => win());
    const dialog = await screen.findByRole('dialog', { name: 'You found them all!' });
    const saved = lastSaved(f.repo);
    expect(saved.inProgress).toBeNull();
    expect(saved.stats.easy).toMatchObject({ played: 1, won: 1 });
    expect(saved.xp).toBeGreaterThan(0);
    expect(onScore).toHaveBeenCalledTimes(1);
    expect(onScore).toHaveBeenCalledWith(saved.xp);
    expect(wins).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByText(String(saved.xp))).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /back to games/i }));
    expect(onExit).toHaveBeenCalled();
    unsubscribe();
  });

  it('"Next puzzle" starts a new puzzle', async () => {
    const source = fakeSource();
    renderScreen({ source });
    await board();
    await act(async () => win());
    fireEvent.click(await screen.findByRole('button', { name: /next puzzle/i }));
    await waitFor(() => expect(source.next).toHaveBeenCalledTimes(2));
    await board();
    expect(mark(solutionCell(0))).toBe('empty');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the unlock line for a newly unlocked animal', async () => {
    const f = fakeRepo(saveWith(null, { xp: 1000 }));
    renderScreen({ repo: f.repo });
    await board();
    await act(async () => win());
    expect(await screen.findByText(/new animal unlocked: 🐶 dog!/i)).toBeInTheDocument();
    expect(lastSaved(f.repo).unlockedAnimals).toContain('dog');
  });

  it('does not show an unlock line when nothing unlocked', async () => {
    renderScreen();
    await board();
    await act(async () => win());
    await screen.findByRole('dialog');
    expect(screen.queryByText(/new animal unlocked/i)).not.toBeInTheDocument();
  });
});

describe('losing', () => {
  it('records the loss and offers a brand-new puzzle', async () => {
    const f = fakeRepo();
    const source = fakeSource();
    const { onScore } = renderScreen({ repo: f.repo, source });
    await board();
    for (const c of WRONG_CELLS.slice(0, 5)) doubleTap(c);
    const dialog = await screen.findByRole('dialog', { name: 'Out of hearts!' });
    const saved = lastSaved(f.repo);
    expect(saved.inProgress).toBeNull();
    expect(saved.stats.easy).toMatchObject({ played: 1, won: 0 });
    expect(saved.xp).toBe(0);
    expect(onScore).not.toHaveBeenCalled();
    expect(source.next).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole('button', { name: /new puzzle/i }));
    await waitFor(() => expect(source.next).toHaveBeenCalledTimes(2));
    expect(vi.mocked(source.next).mock.calls[1]).toEqual(['easy']);
    await board();
    expect(screen.getByRole('img', { name: '5 of 5 hearts left' })).toBeInTheDocument();
  });

  it('does not reuse a ?seed= for the replacement puzzle', async () => {
    window.history.replaceState({}, '', '/?seed=7');
    const source = fakeSource();
    renderScreen({ source });
    await board();
    for (const c of WRONG_CELLS.slice(0, 5)) doubleTap(c);
    fireEvent.click(await screen.findByRole('button', { name: /new puzzle/i }));
    await waitFor(() => expect(source.next).toHaveBeenCalledTimes(2));
    expect(vi.mocked(source.next).mock.calls[0]).toEqual(['easy', 7]);
    expect(vi.mocked(source.next).mock.calls[1]).toEqual(['easy']);
  });
});

describe('under React StrictMode', () => {
  it('fetches one puzzle and banks a win exactly once', async () => {
    const source = fakeSource();
    const f = fakeRepo();
    const onScore = vi.fn();
    render(
      <StrictMode>
        <GameScreen
          profile={luna}
          options={{ difficulty: 'easy' }}
          onExit={vi.fn()}
          onScore={onScore}
          deps={{ source, repo: f.repo, endDelayMs: 0 }}
        />
      </StrictMode>,
    );
    await board();
    expect(source.next).toHaveBeenCalledTimes(1);
    await act(async () => {
      for (const c of SOLUTION_CELLS) doubleTap(c);
    });
    await screen.findByRole('dialog');
    expect(onScore).toHaveBeenCalledTimes(1);
    expect(lastSaved(f.repo).stats.easy.won).toBe(1);
  });
});

describe('choosing the hiding animal', () => {
  async function win() {
    for (const c of SOLUTION_CELLS) doubleTap(c);
  }

  it('"Use it now" on a new unlock makes that animal hide next', async () => {
    const f = fakeRepo(saveWith(null, { xp: 1000 }));
    renderScreen({ repo: f.repo });
    await board();
    await act(async () => win());
    fireEvent.click(await screen.findByRole('button', { name: /use it now/i }));
    expect(lastSaved(f.repo).activeAnimal).toBe('dog');
    expect(lastSaved(f.repo).unlockedAnimals).toContain('dog');
    fireEvent.click(screen.getByRole('button', { name: /next puzzle/i }));
    await board();
    expect(screen.getByText(/double-tap to find a dog/i)).toBeInTheDocument();
  });

  it('offers no "Use it now" when nothing unlocked', async () => {
    renderScreen();
    await board();
    await act(async () => win());
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: /use it now/i })).not.toBeInTheDocument();
  });

  it('says "foxes", not "foxs", while loading and on error', async () => {
    const fox = fakeRepo(saveWith(null, { activeAnimal: 'fox', unlockedAnimals: ['cat', 'fox'] })).repo;
    const pending = { next: vi.fn(() => new Promise<Puzzle>(() => {})), prefetch: vi.fn() } satisfies PuzzleSource;
    const { unmount } = render(
      <GameScreen profile={luna} options={{ difficulty: 'easy' }} onExit={vi.fn()} onScore={vi.fn()} deps={{ source: pending, repo: fox, endDelayMs: 0 }} />,
    );
    expect(screen.getByText('Hiding the foxes…')).toBeInTheDocument();
    unmount();
    const failing = { next: vi.fn(() => Promise.reject(new Error('x'))), prefetch: vi.fn() } satisfies PuzzleSource;
    render(
      <GameScreen profile={luna} options={{ difficulty: 'easy' }} onExit={vi.fn()} onScore={vi.fn()} deps={{ source: failing, repo: fox, endDelayMs: 0 }} />,
    );
    expect(await screen.findByText('Couldn’t hide the foxes')).toBeInTheDocument();
  });
});

describe('help', () => {
  it('the ? button opens How to play, and the rules strip is always on screen', async () => {
    renderScreen();
    await board();
    expect(screen.getByRole('list', { name: 'Rules' })).toHaveTextContent('Cats never touch');
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Got it!' }));
    expect(screen.queryByRole('dialog', { name: 'How to play' })).not.toBeInTheDocument();
  });
});
