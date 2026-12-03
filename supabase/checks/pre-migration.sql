-- Metadata-only preflight. Does not apply a migration or read fleet contents.
-- Run in the intended project's SQL Editor; confirm its project ref separately.
begin read only;

select current_database() as database_name, current_user as executor,
       current_setting('transaction_read_only') as read_only;

-- Any result is a name collision: stop and review, do not DROP or overwrite.
select n.nspname as schema_name, c.relname as object_name, c.relkind,
       c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in
  ('fleets', 'fleet_labels', 'fleets_owner_updated', 'fleet_labels_owner_key')
order by c.relname;

select n.nspname as schema_name, t.typname as type_name
from pg_type t join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public' and t.typname in ('fleets', 'fleet_labels');

select p.oid::regprocedure::text as function_signature,
       p.prosecdef as security_definer, p.proconfig as function_config
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in
  ('fleet_read_snapshot', 'fleet_write_batch', 'fleet_delete');

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public'
and tablename in ('fleets', 'fleet_labels');

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('fleets', 'fleet_labels');

select to_regrole('anon') is not null as has_anon,
       to_regrole('authenticated') is not null as has_authenticated;

rollback;
