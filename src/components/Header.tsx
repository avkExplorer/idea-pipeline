import { reauth, signOut, syncNow, useAccount, type SyncState } from '../account';
import { add, open, useStore } from '../store';
import { supabase } from '../supabase';
import { Logo, PlusIcon } from './icons';

const STATUS: Record<SyncState, string> = {
  local: 'Saved on this device',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline, saved on this device',
  signin: 'Sign in again to sync',
  error: 'Sync failed, tap to retry',
};

export default function Header({ showParked, onTogglePark, onBackup }: { showParked: boolean; onTogglePark: () => void; onBackup: () => void }) {
  const query = useStore((s) => s.query);
  const saveError = useStore((s) => s.saveError);
  const sync = useAccount((s) => s.sync);

  return (
    <header>
      <h1><Logo />Idea Pipeline</h1>
      <button className={`status ${saveError ? 'error' : sync}`} onClick={() => (sync === 'signin' ? reauth() : void syncNow())}>
        <i />{saveError ? 'Could not save on this device' : STATUS[sync]}
      </button>
      <div className="tools">
        <input className="in" type="search" placeholder="Search ideas, notes, tags" aria-label="Search" value={query}
          onChange={(e) => useStore.setState({ query: e.target.value })} />
        <button className="btn pri" onClick={() => open(add('', 'backlog', 'top').id)}><PlusIcon />New idea</button>
        <button className="btn" onClick={onTogglePark}>{showParked ? 'Hide parked' : 'Show parked'}</button>
        <button className="btn" onClick={onBackup}>Backup</button>
        {supabase && <button className="btn ghost" onClick={() => void signOut()}>Sign out</button>}
      </div>
    </header>
  );
}
