-- Turns on live updates for the Mirai tables (Supabase Realtime). Safe to run more than once.
-- Run it once in the Supabase SQL Editor. Row-level security still applies: each person only receives changes to rows they may read.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['sessions','session_topics','topics','subjects','slots','holidays','notifications'] loop
      if exists (select 1 from pg_tables where schemaname = 'public' and tablename = t)
         and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- Check: this should list the seven tables.
select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by 1;
