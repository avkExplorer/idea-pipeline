-- Checks schema.sql on a plain Postgres with a minimal stand-in for Supabase's auth schema.
\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
\i /tmp/schema.sql
\i /tmp/schema.sql

set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into public.ideas (id, updated, data) values ('1', 10, '{"v":"ten"}');
insert into public.ideas (id, updated, data) values ('1', 5, '{"v":"stale"}') on conflict (user_id, id) do update set updated = excluded.updated, data = excluded.data;
do $$ begin assert (select data->>'v' from public.ideas) = 'ten', 'stale write replaced a newer one'; end $$;
insert into public.ideas (id, updated, data) values ('1', 20, '{"v":"twenty"}') on conflict (user_id, id) do update set updated = excluded.updated, data = excluded.data;
do $$ begin assert (select data->>'v' from public.ideas) = 'twenty', 'newer write was rejected'; end $$;

set request.uid = '00000000-0000-0000-0000-00000000000b';
do $$ begin assert (select count(*) from public.ideas) = 0, 'another user can read'; end $$;
do $$ begin
  insert into public.ideas (user_id, id, updated, data) values ('00000000-0000-0000-0000-00000000000a', '2', 1, '{}');
  raise exception 'another user can write';
exception when insufficient_privilege then null; end $$;

set role anon;
do $$ begin
  perform * from public.ideas;
  raise exception 'signed-out visitor can read';
exception when insufficient_privilege then null; end $$;
select 'schema checks passed';
