-- Apply only after review. No hosted database is changed by building/running the app.
begin;
create table public.fleets (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  deck jsonb not null check (jsonb_typeof(deck) = 'object' and deck ? 'version' and deck->'version' = '4'::jsonb
    and deck ?| array['f1','f2','f3','f4'] and octet_length(deck::text) <= 1048576),
  memo text not null default '' check (length(memo) <= 20000),
  reference_urls jsonb not null default '[]' check (jsonb_typeof(reference_urls) = 'array' and jsonb_array_length(reference_urls) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision between 1 and 9007199254740991),
  primary key (id, user_id)
);
create index fleets_owner_updated on public.fleets(user_id, updated_at desc);
create table public.fleet_labels (
  user_id uuid not null references auth.users(id) on delete cascade,
  fleet_id uuid not null,
  kind text not null check (kind in ('map', 'quest', 'expedition', 'custom')),
  label_key text not null check (length(label_key) between 1 and 200),
  name text not null check (length(name) between 1 and 200),
  primary key (fleet_id, user_id, kind, label_key),
  foreign key (fleet_id, user_id) references public.fleets(id, user_id) on delete cascade
);
create index fleet_labels_owner_key on public.fleet_labels(user_id, kind, label_key);
alter table public.fleets enable row level security;
alter table public.fleets force row level security;
alter table public.fleet_labels enable row level security;
alter table public.fleet_labels force row level security;
create policy fleets_owner on public.fleets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy labels_owner on public.fleet_labels for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.fleets, public.fleet_labels from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.fleets, public.fleet_labels to authenticated;
-- One statement/snapshot for a whole library, unaffected by PostgREST's row limit.
create function public.fleet_read_snapshot() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(f) || jsonb_build_object('fleet_labels',
    coalesce((select jsonb_agg(to_jsonb(l)) from public.fleet_labels l where l.fleet_id = f.id and l.user_id = auth.uid()), '[]'::jsonb)) order by f.id), '[]'::jsonb)
  from public.fleets f where f.user_id = auth.uid();
$$;
revoke all on function public.fleet_read_snapshot() from public, anon, authenticated;
grant execute on function public.fleet_read_snapshot() to authenticated;
-- Direct DML is deliberately not granted: atomic label changes and revision checks must use RPC.
create function public.fleet_write_batch(p_writes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  w jsonb; r jsonb; lbl jsonb; u jsonb; current_row public.fleets;
  target uuid; expected bigint; saved public.fleets; result jsonb := '[]'::jsonb;
begin
  if caller is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_writes) is distinct from 'array' or jsonb_array_length(p_writes) > 500 or octet_length(p_writes::text) > 33554432 then
    raise exception 'invalid batch' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_writes)) <> (select count(distinct x->'record'->>'id') from jsonb_array_elements(p_writes) x) then
    raise exception 'duplicate identifiers' using errcode = '22023';
  end if;
  for w in select value from jsonb_array_elements(p_writes) order by value->'record'->>'id' loop
    r := w->'record'; target := (r->>'id')::uuid;
    expected := (w->>'expectedRevision')::bigint;
    if target is null or not (w ? 'expectedRevision') or jsonb_typeof(r->'labels') is distinct from 'array' or jsonb_array_length(r->'labels') > 100
      or jsonb_typeof(r->'referenceUrls') is distinct from 'array' or jsonb_array_length(r->'referenceUrls') > 20 then
      raise exception 'invalid record' using errcode = '22023';
    end if;
    for u in select value from jsonb_array_elements(r->'referenceUrls') loop
      if jsonb_typeof(u) <> 'string' or (u #>> '{}') !~* '^https?://[^[:space:]]+$' then
        raise exception 'invalid URL' using errcode = '22023';
      end if;
    end loop;
    select * into current_row from public.fleets where id = target and user_id = caller for update;
    if found then
      if expected is null or expected <> current_row.revision then raise exception 'revision conflict' using errcode = '40001'; end if;
      update public.fleets set name = r->>'name', deck = r->'deck', memo = r->>'memo', reference_urls = r->'referenceUrls',
        revision = current_row.revision + 1, updated_at = now()
        where id = target and user_id = caller returning * into saved;
    else
      if expected is not null then raise exception 'revision conflict' using errcode = '40001'; end if;
      insert into public.fleets(id, user_id, name, deck, memo, reference_urls)
        values (target, caller, r->>'name', r->'deck', r->>'memo', r->'referenceUrls') returning * into saved;
    end if;
    delete from public.fleet_labels where fleet_id = target and user_id = caller;
    for lbl in select value from jsonb_array_elements(r->'labels') loop
      insert into public.fleet_labels(user_id, fleet_id, kind, label_key, name)
        values(caller, target, lbl->>'kind', lbl->>'key', lbl->>'name');
    end loop;
    result := result || jsonb_build_array(to_jsonb(saved) || jsonb_build_object('fleet_labels',
      coalesce((select jsonb_agg(to_jsonb(l)) from public.fleet_labels l where fleet_id = target and user_id = caller), '[]'::jsonb)));
  end loop;
  return result;
end;
$$;
create function public.fleet_delete(p_id uuid, p_revision bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); actual bigint;
begin
  if caller is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select revision into actual from public.fleets where id = p_id and user_id = caller for update;
  if actual is null or p_revision is null or actual <> p_revision then raise exception 'revision conflict' using errcode = '40001'; end if;
  delete from public.fleets where id = p_id and user_id = caller;
end;
$$;
revoke all on function public.fleet_write_batch(jsonb), public.fleet_delete(uuid, bigint) from public, anon, authenticated;
grant execute on function public.fleet_write_batch(jsonb), public.fleet_delete(uuid, bigint) to authenticated;
commit;
