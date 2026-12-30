import { foldName } from '../regionNames.js';

/** Rows and values for states that no longer exist carry this prefix. */
export const isPast = (key) => key.startsWith('past:');

/** A lookup from a former state's name to its key. `list` is former-states.json. */
export function formerStates(list) {
  const byName = new Map();
  for (const [key, ...names] of list) for (const name of names) {
    const folded = foldName(name);
    if (!byName.has(folded)) byName.set(folded, key);
  }
  return (name) => byName.get(foldName(name)) || null;
}
