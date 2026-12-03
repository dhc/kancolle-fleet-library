-- Read-only verification after the approved migration. No fleet data is read.
with target_tables as (
  select c.oid, c.relrowsecurity, c.relforcerowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname in ('fleets', 'fleet_labels') and c.relkind = 'r'
), target_functions as (
  select p.oid, p.proname, p.prosecdef, p.proconfig
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('fleet_read_snapshot', 'fleet_write_batch', 'fleet_delete')
)
select
  (select count(*) = 2 and bool_and(relrowsecurity and relforcerowsecurity) from target_tables) as tables_rls_ok,
  (select count(*) = 2 and bool_and(has_table_privilege('authenticated', oid, 'SELECT')
    and not has_table_privilege('authenticated', oid, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) from target_tables) as authenticated_tables_ok,
  (select count(*) = 2 and bool_and(not has_table_privilege('anon', oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) from target_tables) as anon_tables_ok,
  (select count(*) = 2 from pg_policies where schemaname = 'public' and tablename in ('fleets','fleet_labels')
    and roles = array['authenticated']::name[] and cmd = 'ALL'
    and qual like '%auth.uid()%' and qual like '%user_id%'
    and with_check like '%auth.uid()%' and with_check like '%user_id%') as owner_policies_ok,
  (select count(*) = 3 from pg_constraint where contype = 'f' and conrelid in (select oid from target_tables)) as foreign_keys_ok,
  (select count(*) = 3 and bool_and(has_function_privilege('authenticated', oid, 'EXECUTE')
    and not has_function_privilege('anon', oid, 'EXECUTE')) from target_functions) as rpc_permissions_ok,
  (select count(*) = 3 and bool_and(prosecdef = (proname <> 'fleet_read_snapshot')
    and proconfig @> array['search_path=""']) from target_functions) as rpc_security_ok;
