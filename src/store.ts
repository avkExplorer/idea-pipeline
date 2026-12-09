import { create } from 'zustand';
import { db, replayJournal, saveJournal } from './db';
import { byOrder, newIdea, orderAt, sanitize, stamp, uid } from './model';
import { stageOf } from './stages';
import type { Idea, StageId } from './types';

export interface Toast { key: number; message: string; undo?: () => void }

interface State {
  /** Every record, tombstones included. Views use `live()`. */
  all: Record<string, Idea>;
  loaded: boolean;
  openId: string | null;
  query: string;
  tag: string;
  toast: Toast | null;
  saveError: boolean;
}

export const useStore = create<State>(() => ({ all: {}, loaded: false, openId: null, query: '', tag: '', toast: null, saveError: false }));

export const live = (all: Record<string, Idea>) => Object.values(all).filter((c) => !c.deleted);
export const column = (all: Record<string, Idea>, stage: StageId, without?: string) =>
  live(all).filter((c) => c.stage === stage && c.id !== without).sort(byOrder);

const changeListeners = new Set<() => void>();
/** Called after every local write; sync uses it to schedule a push. */
export const onLocalChange = (fn: () => void) => {
  changeListeners.add(fn);
  return () => void changeListeners.delete(fn);
};

const unsaved = new Map<string, Idea>();
globalThis.addEventListener?.('pagehide', () => {
  if (unsaved.size) saveJournal([...unsaved.values()]);
});

function write(...ideas: Idea[]) {
  ideas.forEach((c) => unsaved.set(c.id, c));
  useStore.setState((s) => ({ all: { ...s.all, ...Object.fromEntries(ideas.map((c) => [c.id, c])) } }));
  db.ideas.bulkPut(ideas).then(
    () => {
      ideas.forEach((c) => unsaved.get(c.id) === c && unsaved.delete(c.id));
      useStore.setState({ saveError: false });
      changeListeners.forEach((fn) => fn());
    },
    () => useStore.setState({ saveError: true }),
  );
}

export async function load() {
  await replayJournal();
  const rows = await db.ideas.toArray();
  useStore.setState({ all: Object.fromEntries(rows.map((c) => [c.id, c])), loaded: true });
}

/** Picks up synced rows without overwriting an edit made while they were being read. */
export async function refresh() {
  const rows = await db.ideas.toArray();
  useStore.setState((s) => ({ all: Object.fromEntries(rows.map((c) => [c.id, s.all[c.id]?.updated >= c.updated ? s.all[c.id] : c])) }));
}

export function toast(message: string, undo?: () => void) {
  useStore.setState({ toast: { key: Date.now(), message, undo } });
}

const get = (id: string) => useStore.getState().all[id];

export function update(id: string, patch: Partial<Idea>) {
  const c = get(id);
  if (c) write({ ...c, ...patch, updated: stamp(c.updated) });
}

export function add(title: string, stage: StageId, where: 'top' | 'bottom' = 'bottom'): Idea {
  const col = column(useStore.getState().all, stage);
  const idea = newIdea(title, stage, orderAt(col, where === 'top' ? 0 : col.length));
  write(idea);
  return idea;
}

/** Changing stage appends to history; reordering inside a column only changes `order`. */
export function move(id: string, stage: StageId, index?: number) {
  const c = get(id);
  if (!c) return;
  const col = column(useStore.getState().all, stage, id);
  const order = orderAt(col, index ?? col.length);
  if (c.stage === stage) update(id, { order });
  else {
    update(id, { stage, order, history: [...c.history, { stage, at: Date.now() }] });
    toast(`Moved to ${stageOf(stage).name}`);
  }
}

export function addNote(id: string, text: string) {
  const c = get(id);
  if (c) update(id, { notes: [...c.notes, { id: uid(), stage: c.stage, at: Date.now(), text }] });
}

export function remove(id: string, { quiet = false } = {}) {
  const c = get(id);
  if (!c) return;
  update(id, { deleted: true });
  if (!quiet) toast(`Deleted "${c.title || 'Untitled idea'}"`, () => update(id, { deleted: false }));
}

export const open = (id: string) => useStore.setState({ openId: id });

/** A new idea that was closed without any content is discarded. */
export function close() {
  const { openId, all } = useStore.getState();
  useStore.setState({ openId: null });
  const c = openId ? all[openId] : undefined;
  if (c && !c.deleted && !c.title.trim() && !c.summary.trim() && !c.notes.length && !c.checklist.length && !c.links.length && !c.tags.length) {
    remove(c.id, { quiet: true });
  }
}

export const exportBoard = () =>
  JSON.stringify({ app: 'idea-pipeline', version: 1, exported: new Date().toISOString(), ideas: live(useStore.getState().all) }, null, 2);

/** Merges a backup by id, keeping the newer copy. Restoring a deleted idea brings it back. */
export function importBoard(text: string): number {
  const json = JSON.parse(text);
  const list: unknown = Array.isArray(json) ? json : json?.ideas;
  if (!Array.isArray(list)) throw new Error('not a backup');
  const { all } = useStore.getState();
  const incoming = new Map<string, Idea>();
  for (const raw of list) {
    const idea = sanitize(raw);
    if (!idea || idea.deleted) continue;
    const mine = all[idea.id];
    if (!mine) incoming.set(idea.id, idea);
    else if (mine.deleted) incoming.set(idea.id, { ...idea, updated: stamp(mine.updated) });
    else if (idea.updated > mine.updated) incoming.set(idea.id, idea);
  }
  if (incoming.size) write(...incoming.values());
  return incoming.size;
}

export function loadExamples() {
  const day = 864e5;
  const now = Date.now();
  const make = (title: string, summary: string, path: StageId[], tags: string[], priority: Idea['priority'], notes: [StageId, string][], tasks: [string, boolean][]): Idea => {
    const stage = path[path.length - 1];
    const history = path.map((s, i) => ({ stage: s, at: now - (path.length - i) * 4 * day }));
    return {
      ...newIdea(title, stage, 0), summary, tags, priority, history, created: history[0].at,
      notes: notes.map(([s, text], i) => ({ id: uid(), stage: s, at: now - (notes.length - i) * 3 * day, text })),
      checklist: tasks.map(([text, done]) => ({ id: uid(), text, done })),
    };
  };
  write(
    make('Habit tracker with streak sharing', 'A tiny app to track daily habits and share streaks with a friend.', ['backlog'], ['mobile', 'personal'], 'low',
      [['backlog', 'Saw friends keep streaks in chat. Could make it a game.']], []),
    make('Expense splitter for trips', 'Split shared trip costs and settle up with one tap.', ['backlog', 'research', 'req'], ['finance', 'web'], 'high',
      [['research', 'Splitwise exists, but no offline mode. Gap: trips abroad with no signal.'], ['req', 'Must-haves: groups, multiple currencies, offline entry, settle-up summary.']],
      [['List core user flows', true], ['Pick currencies to support', false]]),
    make('Personal idea tracker', 'A Kanban board to grow ideas from backlog to production.', ['backlog', 'req', 'design', 'dev'], ['web', 'productivity'], 'med',
      [['design', 'Single page web app, synced across my devices.'], ['dev', 'Board, drag and drop and detail panel working.']],
      [['Drag and drop', true], ['Per-stage notes', true], ['Backup and restore', false]]),
  );
}
