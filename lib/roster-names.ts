export const MAX_TRIBUTE_NAME_LENGTH = 40;

/** "1. Ana", "2) Beto", "- Caro" and "• Dani", as lists copied from chats and notes look. */
const LIST_MARKER = /^\s*(?:[-*•]|\d+[.)])\s+/;

/** Splits typed or pasted text into tribute names, one per line, comma or semicolon. */
export function parseRosterNames(text: string): string[] {
  return text
    .split(/[\r\n,;]+/)
    .map((name) => name.replace(LIST_MARKER, '').trim().slice(0, MAX_TRIBUTE_NAME_LENGTH).trim())
    .filter((name) => name !== '');
}

/** Picks up to `count` random names from the pool that the roster does not use yet. */
export function pickUnusedNames(
  pool: readonly string[],
  usedNames: readonly string[],
  count: number,
  random: () => number = Math.random
): string[] {
  const used = new Set(usedNames.map((name) => name.trim().toLowerCase()));
  const available = pool.filter((name) => !used.has(name.toLowerCase()));
  const picked: string[] = [];
  while (picked.length < count && available.length > 0) {
    picked.push(...available.splice(Math.floor(random() * available.length), 1));
  }
  return picked;
}
