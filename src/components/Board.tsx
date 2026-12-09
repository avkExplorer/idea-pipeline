import {
  closestCorners, DndContext, DragOverlay, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { matches } from '../model';
import { STAGES, stageIndex, type Stage } from '../stages';
import { add, column, move, open, useStore } from '../store';
import type { Idea, StageId } from '../types';
import IdeaCard from './IdeaCard';
import { PlusIcon } from './icons';

/** Follow the pointer when there is one; fall back to nearest corners for keyboard dragging. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (!hits.length) return closestCorners(args);
  const cards = hits.filter((h) => !String(h.id).startsWith('col:'));
  return cards.length ? cards : hits;
};

export default function Board({ showParked }: { showParked: boolean }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const dragged = useStore((s) => (dragId ? s.all[dragId] : undefined));
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press and hold to drag, so a swipe still scrolls the board on a phone.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );

  const drop = ({ active, over }: DragEndEvent) => {
    setDragId(null);
    if (!over || active.id === over.id) return;
    const id = String(active.id);
    const overId = String(over.id);
    const { all } = useStore.getState();
    if (overId.startsWith('col:')) return move(id, overId.slice(4) as StageId);
    const target = all[overId];
    const source = all[id];
    if (!target || !source) return;
    const full = column(all, target.stage);
    let index = column(all, target.stage, id).findIndex((c) => c.id === overId);
    if (source.stage === target.stage) {
      // Dragging downwards lands after the card under the pointer, upwards lands before it.
      if (full.findIndex((c) => c.id === id) < full.findIndex((c) => c.id === overId)) index += 1;
    } else {
      const a = active.rect.current.translated;
      if (a && a.top + a.height / 2 > over.rect.top + over.rect.height / 2) index += 1;
    }
    move(id, target.stage, index);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={({ active }) => setDragId(String(active.id))} onDragEnd={drop} onDragCancel={() => setDragId(null)}>
      <main className={dragId ? 'dragging' : ''} aria-label="Idea board">
        {STAGES.filter((s) => showParked || s.id !== 'parked').map((s) => <Column key={s.id} stage={s} />)}
      </main>
      <DragOverlay>{dragged ? <IdeaCard idea={dragged} className="lifted" /> : null}</DragOverlay>
    </DndContext>
  );
}

function Column({ stage }: { stage: Stage }) {
  const all = useStore((s) => s.all);
  const query = useStore((s) => s.query.trim());
  const tag = useStore((s) => s.tag);
  const { setNodeRef, isOver } = useDroppable({ id: `col:${stage.id}` });
  const ideas = column(all, stage.id).filter((c) => matches(c, query, tag));

  return (
    <section className={`col ${stage.id === 'parked' ? 'parked' : ''}`} id={`col-${stage.id}`} aria-label={stage.name} style={{ '--c': stage.color } as CSSProperties}>
      <div className="colh"><h2>{stage.name} <small>{ideas.length}</small></h2><p>{stage.description}</p></div>
      <div ref={setNodeRef} className={`list ${isOver ? 'over' : ''}`}>
        <SortableContext items={ideas.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {ideas.map((c) => <SortableCard key={c.id} idea={c} />)}
        </SortableContext>
        {!ideas.length && <div className="empty">{query || tag ? 'No matches' : 'Drop ideas here'}</div>}
      </div>
      <QuickAdd stage={stage.id} />
    </section>
  );
}

function SortableCard({ idea }: { idea: Idea }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: idea.id });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const next = STAGES[stageIndex(idea.stage) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (!next) return;
      move(idea.id, next.id);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-id="${window.CSS.escape(idea.id)}"]`)?.focus());
    } else if (e.key === 'Enter' && !isDragging) {
      e.preventDefault();
      open(idea.id);
    } else listeners?.onKeyDown?.(e);
  };

  return (
    <div ref={setNodeRef} data-id={idea.id} className={`sortable ${isDragging ? 'ghosted' : ''}`} style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes} {...listeners} onKeyDown={onKeyDown} onClick={() => open(idea.id)}
      aria-label={`${idea.title || 'Untitled idea'}. Enter opens, Space drags, Alt plus arrow keys moves it a stage.`}>
      <IdeaCard idea={idea} />
    </div>
  );
}

function QuickAdd({ stage }: { stage: StageId }) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const stop = () => {
    setAdding(false);
    setTitle('');
  };
  const go = () => {
    if (!title.trim()) return stop();
    add(title.trim(), stage);
    setTitle('');
  };

  if (!adding) return <button className="add" onClick={() => setAdding(true)}><PlusIcon />Add idea</button>;
  return (
    <div className="qa">
      <textarea className="in" rows={2} autoFocus placeholder="Idea title, then Enter" aria-label="New idea title" value={title} onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            go();
          }
          if (e.key === 'Escape') stop();
        }} />
      <div className="row"><button className="btn pri" onClick={go}>Add</button><button className="btn ghost" onClick={stop}>Cancel</button></div>
    </div>
  );
}
