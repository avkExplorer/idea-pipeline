import type { CSSProperties } from 'react';
import { duration, since } from '../model';
import type { Idea } from '../types';
import { ClockIcon } from './icons';

const PRIORITY = { high: '#e11d48', med: '#d97706', low: '#94a3b8' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function IdeaCard({ idea, className = '' }: { idea: Idea; className?: string }) {
  const done = idea.checklist.filter((t) => t.done).length;
  const total = idea.checklist.length;

  return (
    <article className={`card ${className}`} style={{ '--p': PRIORITY[idea.priority] } as CSSProperties}>
      <h3>{idea.title || 'Untitled idea'}</h3>
      {idea.summary && <p className="sum">{idea.summary}</p>}
      {idea.tags.length > 0 && <div className="tags">{idea.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>}
      <div className="meta">
        <span title="Time in this stage"><ClockIcon />{duration(Date.now() - since(idea))} here</span>
        {idea.notes.length > 0 && <span>{plural(idea.notes.length, 'note')}</span>}
        {idea.links.length > 0 && <span>{plural(idea.links.length, 'link')}</span>}
        {total > 0 && <span>{done}/{total} done</span>}
      </div>
      {total > 0 && <div className="bar"><i style={{ width: `${Math.round((done / total) * 100)}%` }} /></div>}
    </article>
  );
}
