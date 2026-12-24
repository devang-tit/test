import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { database, uid, rpc } from '../scripts/db.mjs'
import { randomUUID } from 'node:crypto'
test('provider SQL contract with local storage and realtime tables', async () => {
  const db = await database()
  try {
    await db.exec(`
 create schema realtime;
 create schema storage;
 create schema cron;
 create table realtime.messages(extension text, payload jsonb, event text, channel text);
 create function realtime.topic() returns text language sql as $$ select current_setting('test.channel',true) $$;
 create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$ insert into realtime.messages values ('broadcast',$1,$2,$3) $$;
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
 create function cron.schedule(text,text,text) returns int language sql as $$ select 1 $$;
 alter table storage.objects enable row level security;
 alter table realtime.messages enable row level security;
 grant usage on schema realtime,storage to authenticated;
 grant select,insert on realtime.messages,storage.objects to authenticated;
 `)
    await db.exec(
      readFileSync('supabase/migrations/003_supabase.sql', 'utf8').replace(
        'create extension if not exists pg_cron;',
        '',
      ),
    )
    const data = await rpc(db, uid)
    const f = data.family.id
    const channel = 'family:' + f
    await rpc(db, uid, { op: 'list', name: 'Private test', key: randomUUID(), family_id: f })
    const { rows } = await db.query("select * from realtime.messages where event='changed'")
    assert.equal(rows[0].channel, channel)
    assert.deepEqual(Object.keys(rows[0].payload), ['id'])
    const path = f + '/' + uid + '/' + randomUUID()
    async function as(user, topic, fn) {
      return db.transaction(async (tx) => {
        await tx.exec('set local role authenticated')
        await tx.query(
          "select set_config('request.jwt.claim.sub',$1,true),set_config('test.channel',$2,true)",
          [user, topic],
        )
        return fn(tx)
      })
    }
    const put = (tx) => tx.query("insert into storage.objects values('household',$1)", [path])
    const read = async (tx) => (await tx.query('select * from storage.objects')).rows.length
    const listen = async (tx) => (await tx.query('select * from realtime.messages')).rows.length
    await as(uid, channel, put)
    assert.equal(await as(uid, channel, read), 1)
    assert.equal(await as(uid, channel, listen), 1)
    assert.equal(await as(uid, 'family:' + randomUUID(), listen), 0)
    assert.equal(await as(randomUUID(), channel, listen), 0)
    assert.equal(await as(randomUUID(), channel, read), 0)
    await assert.rejects(as(randomUUID(), channel, put))
    await assert.rejects(
      as(uid, channel, (tx) =>
        tx.query("insert into realtime.messages(extension) values ('broadcast')"),
      ),
    )
  } finally {
    await db.close()
  }
})
