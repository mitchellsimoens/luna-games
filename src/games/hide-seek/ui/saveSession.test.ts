import { generatePuzzle } from '../engine/generate';
import { SAVED_UNDO_LIMIT } from '../game/config';
import { newGame, type CellMark } from '../game/reducer';
import { emptySave, trimForSave, type HideSeekSave } from '../game/save';
import { openSaveSession } from './saveSession';

const puzzle = generatePuzzle('easy', 1234, { maxAttempts: 1000, deadlineMs: 2500 })!;
const snapshot = (i: number): CellMark[] => Array.from({ length: 36 }, (_, c) => (c === i % 36 ? 'x' : 'empty'));

function saveWithUndo(steps: number): HideSeekSave {
  const state = { ...newGame(puzzle, 1), undo: Array.from({ length: steps }, (_, i) => snapshot(i)) };
  return { ...emptySave(), inProgress: { state } };
}

describe('saving a puzzle in progress', () => {
  it('writes at most the last 20 undo steps', () => {
    const repo = { load: vi.fn(() => null), save: vi.fn(), clear: vi.fn() };
    const session = openSaveSession(repo, 'p');
    session.commit(saveWithUndo(60));
    const written = repo.save.mock.calls[0][1] as HideSeekSave;
    expect(written.inProgress!.state.undo).toEqual(saveWithUndo(60).inProgress!.state.undo.slice(-SAVED_UNDO_LIMIT));
    expect(written.inProgress!.state.undo).toHaveLength(20);
  });

  it('keeps the full history in memory for this visit', () => {
    const repo = { load: vi.fn(() => null), save: vi.fn(), clear: vi.fn() };
    const session = openSaveSession(repo, 'p');
    session.commit(saveWithUndo(60));
    expect(session.current().inProgress!.state.undo).toHaveLength(60);
  });

  it('leaves short histories and finished puzzles untouched', () => {
    const short = saveWithUndo(5);
    expect(trimForSave(short)).toBe(short);
    const none = emptySave();
    expect(trimForSave(none)).toBe(none);
  });
});
