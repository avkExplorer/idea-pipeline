import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { newIdea, orderAt, sanitize } from '../model';
import { add, close, column, exportBoard, importBoard, live, load, move, open, remove, update, useStore } from '../store';
import { syncOnce, type Remote } from '../sync';
import type { Idea } from '../types';

const all = () => useStore.getState().all;
const settle = () => new Promise((r) => setTimeout(r, 20));

beforeEach(async () => {
  await settle();
  await db.ideas.clear();
  useStore.setState({ all: {}, openId: null, toast: null });
});

describe('ordering', () => {
  it('places between, above and below neighbours', () => {
    const col = [newIdea('a', 'backlog', 1), newIdea('b', 'backlog', 2)];
    expect(orderAt(col, 1)).toBe(1.5);
    expect(orderAt(col, 0)).toBe(0);
    expect(orderAt(col, 2)).toBe(3);
    expect(orderAt([], 0)).toBe(0);
  });
});

describe('store', () => {
  it('appends history only when the stage changes', () => {
    const a = add('a', 'backlog');
    const b = add('b', 'backlog');
    move(b.id, 'backlog', 0);
    expect(column(all(), 'backlog').map((c) => c.title)).toEqual(['b', 'a']);
    expect(all()[b.id].history).toHaveLength(1);
    move(a.id, 'research');
    expect(all()[a.id].history.map((h) => h.stage)).toEqual(['backlog', 'research']);
    expect(all()[a.id].updated).toBeGreaterThan(a.updated);
  });

  it('persists across a reload', async () => {
    add('kept', 'dev');
    await settle();
    useStore.setState({ all: {} });
    await load();
    expect(live(all()).map((c) => c.title)).toEqual(['kept']);
  });

  it('deletes with undo', () => {
    const a = add('a', 'backlog');
    remove(a.id);
    expect(live(all())).toHaveLength(0);
    useStore.getState().toast!.undo!();
    expect(live(all())).toHaveLength(1);
  });

  it('discards a blank new idea but keeps one with content', () => {
    open(add('', 'backlog').id);
    close();
    expect(live(all())).toHaveLength(0);
    const b = add('', 'backlog');
    update(b.id, { summary: 'something' });
    open(b.id);
    close();
    expect(live(all())).toHaveLength(1);
  });

  it('imports by newest copy, restores deleted ideas, ignores junk', () => {
    const a = add('old title', 'backlog');
    const backup = exportBoard();
    update(a.id, { title: 'new title' });
    expect(importBoard(backup)).toBe(0);
    expect(all()[a.id].title).toBe('new title');
    remove(a.id);
    expect(importBoard(backup)).toBe(1);
    expect(all()[a.id].deleted).toBeFalsy();
    expect(importBoard('[{"id":"x","stage":"nope"},null,5]')).toBe(0);
    expect(() => importBoard('{"hello":1}')).toThrow();
  });

  it('fills in missing fields from a partial record', () => {
    const idea = sanitize({ id: '1', stage: 'dev', tags: ['AI', 'ai', 3] })!;
    expect(idea.tags).toEqual(['ai']);
    expect(idea.notes).toEqual([]);
    expect(idea.history).toHaveLength(1);
  });
});

/** Behaves like the Supabase table with its keep-newest trigger. */
function fakeServer() {
  const rows = new Map<string, Idea>();
  const remote: Remote = {
    pullAll: async () => [...rows.values()].map((r) => structuredClone(r)),
    push: async (ideas) => {
      for (const c of ideas) if (!rows.has(c.id) || c.updated >= rows.get(c.id)!.updated) rows.set(c.id, structuredClone(c));
    },
  };
  return { rows, remote };
}

describe('sync', () => {
  it('uploads local ideas and downloads ones from another device', async () => {
    const { rows, remote } = fakeServer();
    await db.ideas.put(newIdea('from here', 'backlog', 0));
    const other = newIdea('from phone', 'dev', 0);
    rows.set(other.id, other);
    expect(await syncOnce(remote)).toBe(true);
    expect(rows.size).toBe(2);
    expect(await db.ideas.count()).toBe(2);
    expect(await syncOnce(remote)).toBe(false);
  });

  it('keeps the newer copy in both directions, deletes included', async () => {
    const { rows, remote } = fakeServer();
    const a = newIdea('a', 'backlog', 0);
    const b = newIdea('b', 'backlog', 1);
    await db.ideas.bulkPut([a, { ...b, title: 'edited here', updated: b.updated + 10 }]);
    rows.set(a.id, { ...a, deleted: true, updated: a.updated + 10 });
    rows.set(b.id, b);
    await syncOnce(remote);
    expect((await db.ideas.get(a.id))!.deleted).toBe(true);
    expect(rows.get(b.id)!.title).toBe('edited here');
  });
});
