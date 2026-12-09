import { useEffect, useState } from 'react';
import { start, useAccount } from './account';
import BackupDialog from './components/BackupDialog';
import Board from './components/Board';
import { PipelineStrip, TagFilter } from './components/Filters';
import Header from './components/Header';
import IdeaDrawer from './components/IdeaDrawer';
import Login from './components/Login';
import Toast from './components/Toast';
import { live, loadExamples, useStore } from './store';
import { supabase } from './supabase';

const PARK_KEY = 'ideaPipeline.showParked';

export default function App() {
  const { ready, owner } = useAccount();
  const empty = useStore((s) => live(s.all).length === 0);
  const [showParked, setShowParked] = useState(() => localStorage.getItem(PARK_KEY) !== '0');
  const [backup, setBackup] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => void start(), []);
  // Keeps the "time in stage" labels current.
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const park = (value: boolean) => {
    localStorage.setItem(PARK_KEY, value ? '1' : '0');
    setShowParked(value);
  };

  if (!ready) return null;
  if (supabase && !owner) return <Login />;

  return (
    <>
      <Header showParked={showParked} onTogglePark={() => park(!showParked)} onBackup={() => setBackup(true)} />
      <PipelineStrip showParked={showParked} onShowParked={() => park(true)} />
      <TagFilter />
      {empty && (
        <div className="welcome">
          <p>Your board is empty. Add your first idea with <b>New idea</b>, or load three examples to see how cards grow from stage to stage.</p>
          <button className="btn" onClick={loadExamples}>Load examples</button>
        </div>
      )}
      <Board showParked={showParked} />
      <IdeaDrawer />
      {backup && <BackupDialog onClose={() => setBackup(false)} />}
      <Toast />
    </>
  );
}
