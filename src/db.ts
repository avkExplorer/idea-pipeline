import Dexie, { type Table } from 'dexie';
import type { Idea } from './types';

class IdeaDb extends Dexie {
  ideas!: Table<Idea, string>;
  meta!: Table<{ key: string; value: string }, string>;
  constructor() {
    super('idea-pipeline');
    this.version(1).stores({ ideas: 'id', meta: 'key' });
  }
}

export const db = new IdeaDb();

/** Edits still being written when the page closed; localStorage is the only store that can be written synchronously then. */
const JOURNAL = 'ideaPipeline.pending';
export const saveJournal = (ideas: Idea[]) => localStorage.setItem(JOURNAL, JSON.stringify(ideas));
const clearJournal = () => globalThis.localStorage?.removeItem(JOURNAL);

export async function replayJournal() {
  const text = globalThis.localStorage?.getItem(JOURNAL);
  if (!text) return;
  for (const idea of JSON.parse(text) as Idea[]) {
    const stored = await db.ideas.get(idea.id);
    if (!stored || idea.updated > stored.updated) await db.ideas.put(idea);
  }
  clearJournal();
}

/** The account whose board is cached on this device. */
export const getOwner = async () => (await db.meta.get('owner'))?.value ?? null;
export const setOwner = (id: string) => db.meta.put({ key: 'owner', value: id });

export async function wipe() {
  clearJournal();
  await db.transaction('rw', db.ideas, db.meta, async () => {
    await db.ideas.clear();
    await db.meta.clear();
  });
}
