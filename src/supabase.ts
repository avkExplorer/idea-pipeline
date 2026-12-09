import { createClient } from '@supabase/supabase-js';
import type { Remote } from './sync';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Null until both values are set in `.env`; the app then runs as a single-device board. */
export const supabase = url && key ? createClient(url, key) : null;

const PAGE = 1000;

export function supabaseRemote(userId: string): Remote {
  const client = supabase!;
  return {
    async pullAll() {
      const rows: unknown[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await client.from('ideas').select('data').eq('user_id', userId).order('id').range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...data.map((r) => r.data));
        if (data.length < PAGE) return rows;
      }
    },
    async push(ideas) {
      for (let i = 0; i < ideas.length; i += 200) {
        const batch = ideas.slice(i, i + 200).map((c) => ({ user_id: userId, id: c.id, updated: c.updated, data: c }));
        const { error } = await client.from('ideas').upsert(batch, { onConflict: 'user_id,id' });
        if (error) throw error;
      }
    },
  };
}
