-- Idea Pipeline: run once in the Supabase SQL editor.

create table if not exists public.ideas (
  user_id uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  id      text   not null check (char_length(id) between 1 and 64),
  updated bigint not null,
  data    jsonb  not null check (pg_column_size(data) < 1000000),
  primary key (user_id, id)
);

-- Each signed-in user sees and writes only their own rows. Signed-out visitors get nothing.
alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;
grant select, insert, update on public.ideas to authenticated;

drop policy if exists "own ideas" on public.ideas;
create policy "own ideas" on public.ideas for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- A device that was offline must not overwrite a newer copy with an older one.
create or replace function public.keep_newest_idea() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated < old.updated then
    return null;
  end if;
  return new;
end $$;

drop trigger if exists keep_newest on public.ideas;
create trigger keep_newest before update on public.ideas
  for each row execute function public.keep_newest_idea();
