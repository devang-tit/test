import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { database, rpc } from '../scripts/db.mjs'
import { sum, spend, balance } from '../src/lib/money.ts'
import { randomUUID as uuid } from 'node:crypto'
const db = await database(false)
after(async () => await db.close())
const [owner, member, other, viewer] = [uuid(), uuid(), uuid(), uuid()]
for (const u of [owner, member, other, viewer])
  await db.query('insert into auth.users(id,email) values($1,$2)', [u, u + '@example.test'])
const act = (u, op, p = {}) => rpc(db, u, { key: uuid(), op, ...p })
const create = (u) => act(u, 'create', { name: 'Household', amount: 6000000 })
await create(owner)
await create(other)
const d = await rpc(db, owner)
const family_id = d.family.id
const run = (u, op, values = {}) => act(u, op, { family_id, ...values })
const total = async (u) => sum((await rpc(db, u)).transactions, spend)
const base = {
  name: 'Groceries',
  category_id: d.categories.find((x) => x.name === 'Groceries').id,
  account_id: d.accounts[0].id,
  amount: 50000,
  kind: 'expense',
  date: '2026-12-02',
  time: '10:00',
}
test('invitation preview, joining, single use, private shared ledger', async () => {
  const { token } = await run(owner, 'invite')
  assert.equal((await act(member, 'preview', { token })).name, 'Household')
  await act(member, 'join', { token })
  await assert.rejects(act(viewer, 'join', { token }))
  assert.equal((await rpc(db, member)).family.id, family_id)
  assert.notEqual((await rpc(db, other)).family.id, family_id)
  const key = uuid()
  await run(member, 'transaction', { ...base, key })
  await run(member, 'transaction', { ...base, key })
  assert.equal(d.family.budget - (await total(owner)), 5950000)
  assert.equal(await total(other), 0)
  const x = (await rpc(db, owner)).transactions[0]
  await run(member, 'transaction', {
    ...base,
    id: key,
    version: x.updated_at,
    member_id: x.member_id,
    amount: 55000,
  })
  assert.equal(await total(owner), 55000)
  await assert.rejects(run(member, 'delete', { id: key, version: x.updated_at }))
  const edited = (await rpc(db, member)).transactions[0]
  await run(member, 'delete', { id: key, version: edited.updated_at })
  assert.equal(await total(owner), 0)
  await run(member, 'restore', { id: key, version: (await rpc(db, owner)).transactions[0].updated_at })
  assert.equal(await total(owner), 55000)
})
test('bulk edits are version checked and atomic', async () => {
  const state = await rpc(db, member)
  const x = state.transactions[0]
  const category_id = state.categories.find((c) => c.name === 'Shopping').id
  const items = [{ id: x.id, version: x.updated_at }]
  await assert.rejects(
    run(member, 'bulk', { category_id, items: [...items, { id: uuid(), version: x.updated_at }] }),
  )
  assert.equal((await rpc(db, owner)).transactions[0].category_id, x.category_id)
  await run(member, 'bulk', { category_id, items })
  assert.equal((await rpc(db, owner)).transactions[0].category_id, category_id)
  await assert.rejects(run(member, 'bulk', { category_id, items }))
})
test('RLS denies cross-family reads and direct writes on every household table', async () => {
  const tables = (
    await db.query("select tablename,rowsecurity from pg_tables where schemaname='public'")
  ).rows
  for (const { tablename, rowsecurity } of tables) {
    assert.ok(rowsecurity)
    await db.transaction(async (tx) => {
      await tx.exec('set local role authenticated')
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [other])
      const key = tablename === 'profiles' || tablename === 'families' ? 'id' : 'family_id'
      assert.equal(
        (
          await tx.query('select * from public.' + tablename + ' where ' + key + '=$1', [
            tablename === 'profiles' ? owner : family_id,
          ])
        ).rows.length,
        0,
      )
      for (const mode of ['INSERT', 'UPDATE', 'DELETE'])
        assert.equal(
          (await tx.query('select has_table_privilege(current_user,$1,$2) as can', [tablename, mode]))
            .rows[0].can,
          false,
        )
    })
  }
  const a = (await rpc(db, other)).accounts[0]
  await assert.rejects(run(member, 'transaction', { ...base, account_id: a.id }))
  await assert.rejects(run(other, 'transaction', base))
})
test('approval, viewer and member permissions', async () => {
  const { token } = await run(owner, 'invite', { approval: true, role: 'viewer' })
  await act(viewer, 'join', { token })
  const request = (await rpc(db, owner)).family_join_requests[0]
  await run(owner, 'approve', { id: request.id })
  assert.equal(await total(viewer), await total(owner))
  await assert.rejects(run(viewer, 'transaction', base))
  await assert.rejects(run(member, 'invite'))
  await assert.rejects(run(member, 'deleteFamily'))
})
test('duplicate bill payment produces one expense and one next bill', async () => {
  await run(owner, 'bill', { ...base, frequency: 'Monthly' })
  const bill = (await rpc(db, owner)).bills[0]
  const before = await total(owner)
  await Promise.all([1, 2].map(() => run(owner, 'pay', { id: bill.id, account_id: base.account_id })))
  const state = await rpc(db, owner)
  assert.equal(state.bill_payments.length, 1)
  assert.equal(state.bills.length, 2)
  assert.equal(await total(owner), before + base.amount)
})
test('split settlements and transfers do not change spending', async () => {
  const before = await total(owner)
  const m = (await rpc(db, member)).family_members.find((x) => x.user_id === member)
  await run(owner, 'transaction', { ...base, splits: [{ id: m.id, amount: base.amount }] })
  const s = (await rpc(db, owner)).transaction_splits[0]
  await run(member, 'settle', { id: s.id, amount: 20000 })
  await assert.rejects(run(owner, 'settle', { id: s.id, amount: 40000 }))
  await run(owner, 'account', { name: 'Wallet', amount: 0, type: 'Cash' })
  const acc = (await rpc(db, owner)).accounts.find((a) => a.name === 'Wallet')
  await run(owner, 'transaction', {
    ...base,
    kind: 'transfer',
    destination_id: acc.id,
    category_id: null,
  })
  assert.equal(await total(member), before + base.amount)
  assert.equal(balance(acc, (await rpc(db, member)).transactions), base.amount)
})
test('shopping conversion, savings, member removal and reload', async () => {
  await run(member, 'item', { ...base, id: d.shopping_lists[0].id, quantity: '2' })
  const item = (await rpc(db, owner)).shopping_items[0]
  await run(member, 'purchase', { id: item.id, amount: 60000 })
  const before = await total(member)
  for (let i = 0; i < 2; i++) await run(owner, 'convert', { id: item.id, account_id: base.account_id })
  await run(owner, 'goal', base)
  await run(member, 'contribute', { id: (await rpc(db, member)).savings_goals[0].id, amount: 20000 })
  assert.equal(await total(member), before + 60000)
  await run(owner, 'remove', {
    id: (await rpc(db, member)).family_members.find((x) => x.user_id === member).id,
  })
  assert.equal((await rpc(db, member)).family, null)
  await assert.rejects(run(member, 'transaction', base))
})
test('scheduled transactions, threshold notifications and stop', async () => {
  const today = (await db.query("select (now() at time zone 'Asia/Kolkata')::date::text as today"))
    .rows[0].today
  const key = uuid()
  await run(owner, 'transaction', { ...base, amount: 5000000, date: today, recurring: true, key })
  const state = await rpc(db, owner)
  assert.ok(state.notifications.some((n) => n.event === 'Budget alert'))
  const recurring = state.recurring_transactions.find((x) => x.transaction_id === key)
  await db.query('update public.recurring_transactions set next_date=$1 where id=$2', [
    today,
    recurring.id,
  ])
  const before = await total(owner)
  await db.exec('select gk.schedule();select gk.schedule()')
  assert.equal(await total(owner), before + 5000000)
  await run(owner, 'stop', { id: recurring.id })
  assert.equal((await rpc(db, owner)).recurring_transactions[0].active, false)
})
test('reconciliation changes balance without changing expenses', async () => {
  const state = await rpc(db, owner)
  const before = await total(owner)
  const account = state.accounts[0]
  const expected = balance(account, state.transactions)
  await run(owner, 'reconcile', { id: account.id, expected, amount: 45000 })
  assert.equal(balance(account, (await rpc(db, owner)).transactions), 45000)
  assert.equal(await total(owner), before)
  await assert.rejects(run(owner, 'reconcile', { id: account.id, expected, amount: 55000 }))
})
test('revoke invite, transfer ownership and delete family', async () => {
  const { token } = await run(owner, 'invite')
  const invite = (await rpc(db, owner)).family_invitations.find((x) => !x.revoked)
  await run(owner, 'revoke', { id: invite.id })
  await assert.rejects(act(member, 'join', { token }))
  const who = (await rpc(db, owner)).family_members.find((x) => x.user_id === viewer)
  await run(owner, 'transferOwner', { id: who.id })
  await assert.rejects(run(owner, 'deleteFamily'))
  await run(viewer, 'deleteFamily')
  assert.equal((await rpc(db, owner)).family, null)
  assert.ok((await rpc(db, other)).family.id)
})
