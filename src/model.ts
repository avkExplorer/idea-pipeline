import { stageIndex } from './stages';
import type { Idea, Priority, StageId } from './types';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** `updated` always moves forward, even if this device's clock is behind the one that last wrote the card. */
export const stamp = (prev = 0) => Math.max(Date.now(), prev + 1);

export const byOrder = (a: Idea, b: Idea) => a.order - b.order || a.created - b.created;

/** Order key for inserting at `index` of a sorted column (which must not contain the moving card). */
export function orderAt(column: Idea[], index: number): number {
  const prev = column[index - 1];
  const next = column[index];
  if (prev && next) return (prev.order + next.order) / 2;
  if (next) return next.order - 1;
  if (prev) return prev.order + 1;
  return 0;
}

export function newIdea(title: string, stage: StageId, order: number): Idea {
  const t = Date.now();
  return { id: uid(), title, summary: '', stage, order, priority: 'med', tags: [], links: [], checklist: [], notes: [], history: [{ stage, at: t }], created: t, updated: t };
}

export const since = (c: Idea) => c.history[c.history.length - 1]?.at ?? c.created;

export function duration(ms: number): string {
  const days = Math.floor(ms / 864e5);
  if (days >= 1) return `${days}d`;
  const hours = Math.floor(ms / 36e5);
  return hours >= 1 ? `${hours}h` : `${Math.max(1, Math.floor(ms / 6e4))}m`;
}

export const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : '');

export const parseTags = (text: string) => [...new Set(text.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];

export function matches(c: Idea, query: string, tag: string): boolean {
  if (tag && !c.tags.includes(tag)) return false;
  if (!query) return true;
  const text = [c.title, c.summary, ...c.tags, ...c.notes.map((n) => n.text), ...c.links.map((l) => `${l.label} ${l.url}`)];
  return text.join(' ').toLowerCase().includes(query.toLowerCase());
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const stageOr = (v: unknown, fallback: StageId): StageId => (stageIndex(v as StageId) >= 0 ? (v as StageId) : fallback);

/** Turns untrusted data (a backup file, a server row) into a well-formed idea, or null if it is not one. */
export function sanitize(raw: unknown): Idea | null {
  if (!raw || typeof raw !== 'object') return null;
  const x = raw as Record<string, unknown>;
  if (!str(x.id) || stageIndex(x.stage as StageId) < 0) return null;
  const stage = x.stage as StageId;
  const created = num(x.created, Date.now());
  const history = list(x.history).map((h) => ({ stage: stageOr(h.stage, stage), at: num(h.at, created) }));
  return {
    id: str(x.id),
    title: str(x.title),
    summary: str(x.summary),
    stage,
    order: num(x.order, 0),
    priority: (['low', 'med', 'high'] as Priority[]).includes(x.priority as Priority) ? (x.priority as Priority) : 'med',
    tags: Array.isArray(x.tags) ? parseTags(x.tags.filter((t) => typeof t === 'string').join(',')) : [],
    links: list(x.links).map((l) => ({ id: str(l.id) || uid(), label: str(l.label), url: str(l.url) })),
    checklist: list(x.checklist).map((t) => ({ id: str(t.id) || uid(), text: str(t.text), done: t.done === true })),
    notes: list(x.notes).map((n) => ({ id: str(n.id) || uid(), stage: stageOr(n.stage, stage), at: num(n.at, created), text: str(n.text) })),
    history: history.length ? history : [{ stage, at: created }],
    created,
    updated: num(x.updated, created),
    ...(x.deleted === true ? { deleted: true } : {}),
  };
}
