import type { CSSProperties } from 'react';
import { STAGES } from '../stages';
import { live, useStore } from '../store';

export function PipelineStrip({ showParked, onShowParked }: { showParked: boolean; onShowParked: () => void }) {
  const all = useStore((s) => s.all);
  const ideas = live(all);

  const jump = (id: string) => {
    if (id === 'parked' && !showParked) onShowParked();
    requestAnimationFrame(() => document.getElementById(`col-${id}`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }));
  };

  return (
    <nav className="strip" aria-label="Ideas per stage">
      {STAGES.map((s) => {
        const n = ideas.filter((c) => c.stage === s.id).length;
        return (
          <button key={s.id} className={`seg ${n ? 'has' : ''}`} style={{ '--c': s.color } as CSSProperties} onClick={() => jump(s.id)} title={`Go to ${s.name}`}>
            <b /><span><em>{n}</em>{s.name}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function TagFilter() {
  const all = useStore((s) => s.all);
  const tag = useStore((s) => s.tag);
  const tags = [...new Set(live(all).flatMap((c) => c.tags))].sort();
  if (!tags.length && !tag) return null;
  const pick = (t: string) => useStore.setState({ tag: t === tag ? '' : t });

  return (
    <div className="filters">
      <span>Tags</span>
      {tags.map((t) => <button key={t} className={`chip ${t === tag ? 'on' : ''}`} aria-pressed={t === tag} onClick={() => pick(t)}>{t}</button>)}
      {tag && <button className="chip" onClick={() => pick('')}>Clear</button>}
    </div>
  );
}
