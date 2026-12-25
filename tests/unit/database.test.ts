import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { memoDeck } from '../../src/library';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const db = new PGlite();
async function user(id: string | null, role = 'authenticated') { await db.exec(`reset role; set role ${role}`); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']); }
const record = (id = ID, labels = [{ kind: 'map', key: '11', name: '1-1' }]) => ({ id, name: '編成', deck: { version: 4, f1: { s1: { id: '327', future: true } } }, memo: '', referenceUrls: ['https://example.com'], labels, user_id: B, revision: 999 });
const write = (r = record(), expectedRevision: number | null = null) => ({ record: r, expectedRevision });
const save = (writes: unknown[]) => db.query<{ fleet_write_batch: any }>('select public.fleet_write_batch($1::jsonb)', [JSON.stringify(writes)]);
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');`);
  await db.exec(readFileSync('supabase/migrations/202612030001_fleet_library.sql', 'utf8'));
}, 20000);
afterAll(async () => db.close());
describe.sequential('real PostgreSQL migration, privileges, RLS and atomic RPC (embedded; not HTTP)', () => {
  it('denies anonymous direct reads and RPC calls', async () => {
    await user(null, 'anon');
    await expect(db.query('select * from public.fleets')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('select * from public.fleet_labels')).rejects.toMatchObject({ code: '42501' });
    await expect(save([write()])).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('select public.fleet_read_snapshot()')).rejects.toMatchObject({ code: '42501' });
    for (const table of ['fleets', 'fleet_labels']) {
      await expect(db.query(`insert into public.${table} default values`)).rejects.toMatchObject({ code: '42501' });
      await expect(db.query(`update public.${table} set user_id=$1`, [A])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query(`delete from public.${table}`)).rejects.toMatchObject({ code: '42501' });
    }
  });
  it('derives owner/revision on server and atomically saves labels', async () => {
    await user(A); const result = await save([write()]); const r = result.rows[0].fleet_write_batch[0];
    expect(r.user_id).toBe(A); expect(r.revision).toBe(1); expect(r.fleet_labels[0].user_id).toBe(A);
    expect(r.deck).toEqual(record().deck);
    expect((await db.query<any>('select public.fleet_read_snapshot() as rows')).rows[0].rows).toHaveLength(1);
    const labels = await db.query('select * from public.fleet_labels'); expect(labels.rows).toHaveLength(1);
    await expect(db.query("update public.fleets set revision=999 where id=$1", [ID])).rejects.toMatchObject({ code: '42501' });
  });
  it('hides A data from B; cross-user update/delete RPC cannot modify A', async () => {
    await user(B);
    expect((await db.query('select * from public.fleets')).rows).toEqual([]);
    expect((await db.query('select * from public.fleet_labels')).rows).toEqual([]);
    await expect(save([write(record(), 1)])).rejects.toMatchObject({ code: '40001' });
    await expect(db.query('select public.fleet_delete($1,1)', [ID])).rejects.toMatchObject({ code: '40001' });
    await user(A); expect((await db.query('select * from public.fleets')).rows).toHaveLength(1);
  });
  it('rolls back a whole restore batch if a late label violates constraints', async () => {
    await user(A);
    const first = record('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    const bad = record('cccccccc-cccc-4ccc-8ccc-cccccccccccc', [{ kind: 'invalid', key: 'x', name: 'x' }]);
    await expect(save([write(first), write(bad)])).rejects.toMatchObject({ code: '23514' });
    expect((await db.query('select * from public.fleets')).rows).toHaveLength(1);
    expect((await db.query('select * from public.fleet_labels')).rows).toHaveLength(1);
  });
  it('can restore the same backup ID into another owner without overwriting the source owner', async () => {
    await user(B); await save([write({ ...record(), name: 'Bの復元' })]);
    expect((await db.query<any>('select public.fleet_read_snapshot() as data')).rows[0].data[0].name).toBe('Bの復元');
    await user(A); expect((await db.query<any>('select * from public.fleets')).rows[0].name).toBe('編成');
    await user(B); await db.query('select public.fleet_delete($1,1)', [ID]);
  });
  it('requires expected revisions; stale save/delete leave deck and labels intact', async () => {
    await user(A);
    await save([write({ ...record(), name: '更新', labels: [{ kind: 'quest', key: '214', name: 'あ号' }] }, 1)]);
    await expect(save([write(record(), 1)])).rejects.toMatchObject({ code: '40001' });
    await expect(db.query('select public.fleet_delete($1,1)', [ID])).rejects.toMatchObject({ code: '40001' });
    const r = (await db.query<any>('select * from public.fleets')).rows[0]; expect(r.name).toBe('更新'); expect(r.revision).toBe(2);
    expect((await db.query<any>('select * from public.fleet_labels')).rows[0].kind).toBe('quest');
  });
  it('enforces WITH CHECK and composite ownership FK even if DML is temporarily granted in test only', async () => {
    await db.exec('reset role; grant insert, update, delete on public.fleets, public.fleet_labels to authenticated;');
    try {
      await user(B);
      expect((await db.query('update public.fleets set name=$1 where id=$2 returning id', ['attack', ID])).rows).toEqual([]);
      expect((await db.query('delete from public.fleets where id=$1 returning id', [ID])).rows).toEqual([]);
      await expect(db.query("insert into public.fleet_labels values ($1,$2,'map','x','x')", [A, ID])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query("insert into public.fleet_labels values ($1,$2,'map','x','x')", [B, ID])).rejects.toMatchObject({ code: '23503' });
      await user(A);
      await expect(db.query('update public.fleets set user_id=$1 where id=$2', [B, ID])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query("insert into public.fleets(id,user_id,name,deck) values ($1,$2,'bad','{\"version\":4}')", [crypto.randomUUID(), B])).rejects.toMatchObject({ code: '42501' });
    } finally { await db.exec('reset role; revoke insert, update, delete on public.fleets, public.fleet_labels from authenticated;'); }
  });
  it('rolls back replacement of an existing deck and its labels when a later restore item fails', async () => {
    await user(A);
    const bad = record('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', [{ kind: 'invalid', key: 'x', name: 'x' }]);
    await expect(save([write({ ...record(), name: 'must roll back' }, 2), write(bad)])).rejects.toMatchObject({ code: '23514' });
    expect((await db.query<any>('select * from public.fleets')).rows[0].name).toBe('更新');
    expect((await db.query<any>('select * from public.fleet_labels')).rows[0].kind).toBe('quest');
  });
  it('deletion cascades only the authenticated owner labels', async () => {
    await user(B); const b = record('dddddddd-dddd-4ddd-8ddd-dddddddddddd'); await save([write(b)]);
    await user(A); await db.query('select public.fleet_delete($1,2)', [ID]);
    expect((await db.query('select * from public.fleet_labels')).rows).toEqual([]);
    await user(B); expect((await db.query('select * from public.fleet_labels')).rows).toHaveLength(1);
  });
  it('stores memo-only data through the unchanged schema and confines it to its owner', async () => {
    const id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    await user(A);
    const memo = { ...record(id), deck: memoDeck(), memo: 'https://example.com/article' };
    const result = await save([{ record: memo, expectedRevision: null }]);
    expect(result.rows[0].fleet_write_batch[0].deck).toEqual(memoDeck());
    await user(B);
    expect((await db.query('select * from public.fleets where id=$1', [id])).rows).toEqual([]);
    await expect(save([{ record: { ...memo, name: 'forbidden' }, expectedRevision: 1 }])).rejects.toBeDefined();
    await user(A);
    expect((await db.query<any>('select memo from public.fleets where id=$1', [id])).rows[0].memo).toBe(memo.memo);
  });
});
