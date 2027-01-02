import { z } from 'zod';

/**
 * Typed tribute names of the saved matches, by match id and character id. They live apart from the
 * matches because older versions of the page reject a match with fields they do not know, and then
 * replace the whole history.
 */
export const LOCAL_ROSTER_NAMES_STORAGE_KEY = 'hunger-games.local-roster-names.v1';

export type RosterNames = Record<string, string>;

const rosterNamesByMatchSchema = z.record(z.string(), z.record(z.string(), z.string()));

function readAll(storage: Pick<Storage, 'getItem'>): Record<string, RosterNames> {
  try {
    const raw = storage.getItem(LOCAL_ROSTER_NAMES_STORAGE_KEY);
    const parsed = rosterNamesByMatchSchema.safeParse(raw === null ? {} : JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function loadRosterNames(
  storage: Pick<Storage, 'getItem'>,
  matchId: string
): RosterNames | undefined {
  return readAll(storage)[matchId];
}

/** Adds the names of a match, if given, and drops those of matches no longer saved. */
export function syncRosterNames(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  savedMatchIds: string[],
  added?: { matchId: string; names: RosterNames | undefined }
): void {
  const current = readAll(storage);
  const merged = added?.names ? { ...current, [added.matchId]: added.names } : current;
  const next = Object.fromEntries(
    Object.entries(merged).filter(([matchId]) => savedMatchIds.includes(matchId))
  );
  if (JSON.stringify(next) === JSON.stringify(current)) {
    return;
  }
  try {
    storage.setItem(LOCAL_ROSTER_NAMES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without space the match is still saved; its duplicate shows default names.
  }
}
