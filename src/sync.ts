import { db } from './db';
import { sanitize } from './model';
import type { Idea } from './types';

export interface Remote {
  pullAll(): Promise<unknown[]>;
  push(ideas: Idea[]): Promise<void>;
}

/**
 * One full two-way pass. Per idea, the copy with the larger `updated` wins; deletes are tombstones, so they
 * travel the same way as edits. Safe to run at any time and to repeat.
 * Returns true when anything on this device changed.
 */
export async function syncOnce(remote: Remote): Promise<boolean> {
  const theirs = new Map<string, Idea>();
  for (const row of await remote.pullAll()) {
    const idea = sanitize(row);
    if (idea) theirs.set(idea.id, idea);
  }

  let changed = false;
  const outgoing: Idea[] = [];
  await db.transaction('rw', db.ideas, async () => {
    const mine = new Map((await db.ideas.toArray()).map((c) => [c.id, c]));
    for (const [id, r] of theirs) {
      const l = mine.get(id);
      if (!l || r.updated > l.updated) {
        await db.ideas.put(r);
        changed = true;
      }
    }
    for (const [id, l] of mine) {
      const r = theirs.get(id);
      if (!r || l.updated > r.updated) outgoing.push(l);
    }
  });

  if (outgoing.length) await remote.push(outgoing);
  return changed;
}
