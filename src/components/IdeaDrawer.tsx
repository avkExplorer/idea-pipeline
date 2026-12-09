import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { duration, parseTags, safeUrl, uid } from '../model';
import { STAGES, stageIndex, stageOf } from '../stages';
import { addNote, close, move, remove, update, useStore } from '../store';
import type { Idea, Priority } from '../types';
import { ArrowIcon, CloseIcon } from './icons';

const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const color = (c: string) => ({ '--c': c }) as CSSProperties;
const onEnter = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    fn();
  }
};

export default function IdeaDrawer() {
  const idea = useStore((s) => (s.openId ? s.all[s.openId] : undefined));
  const openId = idea && !idea.deleted ? idea.id : null;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current!;
    if (openId && !d.open) {
      d.showModal();
      // Start typing straight away in a brand-new idea; otherwise do not pop up the phone keyboard.
      if (!useStore.getState().all[openId].title) d.querySelector<HTMLElement>('.dh textarea')?.focus();
      else d.focus();
    } else if (!openId && d.open) d.close();
  }, [openId]);

  return (
    <dialog ref={ref} className="drawer" tabIndex={-1} aria-label="Idea details" onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => e.target === ref.current && close()}>
      {openId && idea && <Details key={openId} idea={idea} />}
    </dialog>
  );
}

function Details({ idea: c }: { idea: Idea }) {
  const stage = stageOf(c.stage);
  const index = stageIndex(c.stage);
  const after = STAGES[index + 1];
  const next = after && after.id !== 'parked' ? after : null;
  const set = (patch: Partial<Idea>) => update(c.id, patch);

  return (
    <div className="panel" style={color(stage.color)}>
      <div className="dh">
        <textarea rows={1} aria-label="Idea title" placeholder="Idea title" value={c.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} />
        <button className="x" aria-label="Close" title="Close (Esc)" onClick={close}><CloseIcon /></button>
      </div>
      <div className="db">
        <span className="lbl first">Stage</span>
        <div className="stepper">
          {STAGES.map((s, i) => (
            <button key={s.id} style={color(s.color)} aria-pressed={s.id === c.stage} onClick={() => s.id !== c.stage && move(c.id, s.id)}
              className={`st ${s.id === c.stage ? 'cur' : i < index && c.stage !== 'parked' ? 'done' : ''}`}><i />{s.name}</button>
          ))}
        </div>
        {next && <button className="btn pri next" onClick={() => move(c.id, next.id)}>Move to {next.name}<ArrowIcon /></button>}

        <label className="lbl" htmlFor="sum">Summary</label>
        <textarea id="sum" className="in" placeholder="One or two lines: what is this idea?" value={c.summary} onChange={(e) => set({ summary: e.target.value })} />
        <div className="row fields">
          <div>
            <span className="lbl first">Priority</span>
            <div className="seg3">
              {(['low', 'med', 'high'] as Priority[]).map((p) => (
                <button key={p} className={c.priority === p ? 'on' : ''} aria-pressed={c.priority === p} onClick={() => set({ priority: p })}>{{ low: 'Low', med: 'Medium', high: 'High' }[p]}</button>
              ))}
            </div>
          </div>
          <Tags idea={c} />
        </div>

        <Notes idea={c} />
        <Checklist idea={c} />
        <Links idea={c} />

        <section className="sec">
          <h3>Stage history</h3>
          <ul className="tl">
            {c.history.map((h, i) => {
              const s = stageOf(h.stage);
              const end = c.history[i + 1]?.at ?? Date.now();
              return (
                <li key={`${h.at}-${i}`} style={color(s.color)}>
                  <b>{s.name}</b>
                  <small>{dateTime(h.at)} · {i === c.history.length - 1 ? 'here for' : 'spent'} {duration(end - h.at)}</small>
                </li>
              );
            }).reverse()}
          </ul>
        </section>

        <div className="foot">
          <span>Created {date(c.created)} · Updated {dateTime(c.updated)}</span>
          <span className="row">
            {c.stage !== 'parked' && <button className="btn" onClick={() => move(c.id, 'parked')}>Park idea</button>}
            <button className="btn danger" onClick={() => { useStore.setState({ openId: null }); remove(c.id); }}>Delete idea</button>
          </span>
        </div>
      </div>
    </div>
  );
}

function Tags({ idea }: { idea: Idea }) {
  // A draft keeps the commas and spaces the person is still typing.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="tagfield">
      <span className="lbl first">Tags (comma separated)</span>
      <input className="in" placeholder="ai, mobile, side-project" value={draft ?? idea.tags.join(', ')} onBlur={() => setDraft(null)}
        onChange={(e) => { setDraft(e.target.value); update(idea.id, { tags: parseTags(e.target.value) }); }} />
    </label>
  );
}

function Notes({ idea }: { idea: Idea }) {
  const [text, setText] = useState('');
  const stage = stageOf(idea.stage);
  const save = () => {
    if (!text.trim()) return;
    addNote(idea.id, text.trim());
    setText('');
  };

  return (
    <section className="sec">
      <h3>Notes <span className="pill">{stage.name}</span></h3>
      <p className="prompt">{stage.prompt}</p>
      <textarea className="in" aria-label="New note" placeholder="Add a note for this stage" value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } }} />
      <button className="btn pri" onClick={save}>Add note</button>
      {[...idea.notes].sort((a, b) => b.at - a.at).map((n) => (
        <div key={n.id} className="note" style={color(stageOf(n.stage).color)}>
          <div className="nh">
            <span className="pill">{stageOf(n.stage).name}</span>{dateTime(n.at)}
            <button className="x" aria-label="Delete note" onClick={() => update(idea.id, { notes: idea.notes.filter((x) => x.id !== n.id) })}><CloseIcon /></button>
          </div>
          <p>{n.text}</p>
        </div>
      ))}
      {!idea.notes.length && <p className="hint">No notes yet. Add what you learn as the idea moves along.</p>}
    </section>
  );
}

function Checklist({ idea }: { idea: Idea }) {
  const [text, setText] = useState('');
  const set = (checklist: Idea['checklist']) => update(idea.id, { checklist });
  const save = () => {
    if (!text.trim()) return;
    set([...idea.checklist, { id: uid(), text: text.trim(), done: false }]);
    setText('');
  };

  return (
    <section className="sec">
      <h3>Checklist</h3>
      {idea.checklist.map((t) => (
        <div key={t.id} className={`cl ${t.done ? 'dn' : ''}`}>
          <label>
            <input type="checkbox" checked={t.done} onChange={(e) => set(idea.checklist.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)))} />
            <span>{t.text}</span>
          </label>
          <button className="x" aria-label={`Remove ${t.text}`} onClick={() => set(idea.checklist.filter((x) => x.id !== t.id))}><CloseIcon /></button>
        </div>
      ))}
      <div className="row nowrap">
        <input className="in" aria-label="New task" placeholder="Add a task" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onEnter(save)} />
        <button className="btn" onClick={save}>Add</button>
      </div>
    </section>
  );
}

function Links({ idea }: { idea: Idea }) {
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const save = () => {
    let u = url.trim();
    if (!u) return;
    if (!/^[a-z]+:/i.test(u)) u = `https://${u}`;
    update(idea.id, { links: [...idea.links, { id: uid(), label: label.trim(), url: u }] });
    setLabel('');
    setUrl('');
  };

  return (
    <section className="sec">
      <h3>Links</h3>
      {idea.links.map((l) => (
        <div key={l.id} className="lk">
          {safeUrl(l.url) ? <a href={safeUrl(l.url)} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a> : <span>{l.label || l.url}</span>}
          <button className="x" aria-label="Remove link" onClick={() => update(idea.id, { links: idea.links.filter((x) => x.id !== l.id) })}><CloseIcon /></button>
        </div>
      ))}
      <div className="row linkadd">
        <input className="in" aria-label="Link label" placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={onEnter(save)} />
        <input className="in" aria-label="Link address" placeholder="https://…" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={onEnter(save)} />
        <button className="btn" onClick={save}>Add</button>
      </div>
    </section>
  );
}
