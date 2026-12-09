import { create } from 'zustand';
import { getOwner, setOwner, wipe } from './db';
import { load, onLocalChange, refresh, useStore } from './store';
import { supabase, supabaseRemote } from './supabase';
import { syncOnce } from './sync';

export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'signin' | 'error';

interface Account {
  ready: boolean;
  /** Set once a user has signed in on this device; stays through offline restarts. */
  owner: string | null;
  sync: SyncState;
}

export const useAccount = create<Account>(() => ({ ready: false, owner: null, sync: 'local' }));

let running: Promise<void> | null = null;
let again = false;

async function pass() {
  const { owner } = useAccount.getState();
  if (!supabase || !owner) return;
  if (!navigator.onLine) return useAccount.setState({ sync: 'offline' });
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== owner) return useAccount.setState({ sync: 'signin' });
    useAccount.setState({ sync: 'syncing' });
    if (await syncOnce(supabaseRemote(owner))) await refresh();
    useAccount.setState({ sync: 'synced' });
  } catch (e) {
    console.error(e);
    useAccount.setState({ sync: navigator.onLine ? 'error' : 'offline' });
  }
}

/** Runs one pass at a time; a request made during a pass queues exactly one more. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await pass();
    } while (again);
  })().finally(() => (running = null));
  return running;
}

async function adopt(userId: string) {
  const current = await getOwner();
  // A different account on this device must not inherit the previous person's board.
  if (current && current !== userId) {
    await wipe();
    useStore.setState({ openId: null });
    await load();
  }
  await setOwner(userId);
  useAccount.setState({ owner: userId });
  await syncNow();
}

let started = false;
export async function start() {
  if (started) return;
  started = true;
  await load();
  if (!supabase) return useAccount.setState({ ready: true });

  useAccount.setState({ owner: await getOwner(), ready: true, sync: 'syncing' });
  supabase.auth.onAuthStateChange((_event, session) => {
    // Deferred: supabase-js must not be called again from inside this callback.
    if (session) setTimeout(() => void adopt(session.user.id), 0);
  });

  let timer: number | undefined;
  onLocalChange(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void syncNow(), 1200);
  });
  const wake = () => document.visibilityState === 'visible' && void syncNow();
  window.addEventListener('online', wake);
  window.addEventListener('offline', () => useAccount.setState({ sync: 'offline' }));
  window.addEventListener('focus', wake);
  document.addEventListener('visibilitychange', wake);
  window.setInterval(wake, 30_000);
  await syncNow();
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

/** Shows the sign-in screen without touching the cached board, so unsynced changes survive. */
export const reauth = () => useAccount.setState({ owner: null });

/** Signing out removes the board from this device; it stays in the account. */
export async function signOut() {
  await syncNow();
  if (useAccount.getState().sync !== 'synced' && !window.confirm('Some changes may not be synced yet and would be lost. Sign out anyway?')) return;
  await supabase!.auth.signOut({ scope: 'local' });
  await wipe();
  useAccount.setState({ owner: null, sync: 'local' });
  useStore.setState({ openId: null });
  await load();
}
