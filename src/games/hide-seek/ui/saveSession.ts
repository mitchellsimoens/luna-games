import type { GameSaveRepo } from '../../../platform/storage/gameSaveRepo';
import { InvalidDataError } from '../../../platform/storage/schemas';
import { emptySave, trimForSave, type HideSeekSave } from '../game/save';

export interface SaveSession {
  current(): HideSeekSave;
  /** Remember `next` and write it. Returns false when it could not be written. */
  commit(next: HideSeekSave): boolean;
}

/**
 * The profile's save for this visit. It loads before anything is written (storage only marks
 * newer-version data read-only once it has been read), then keeps the latest copy in memory.
 */
export function openSaveSession(repo: GameSaveRepo<HideSeekSave>, profileId: string): SaveSession {
  let save = repo.load(profileId) ?? emptySave();
  return {
    current: () => save,
    commit(next) {
      save = next;
      try {
        repo.save(profileId, trimForSave(next));
        return true;
      } catch (err) {
        // Storage trouble is reported through storageStatus and does not throw; only bad data does.
        if (err instanceof InvalidDataError) return false;
        throw err;
      }
    },
  };
}
