import test from 'node:test'
import assert from 'node:assert/strict'
import { balance, sum, spend, earned, split, paise, money, cycle, pct } from '../src/lib/money.ts'
test('exact paise, Indian grouping and rounding', () => {
  assert.equal(paise('125000.09'), 12500009)
  assert.equal(money(paise('125000'), true), '₹1,25,000.00')
  assert.throws(() => paise('0.001'))
  assert.equal(pct(1, 0), 0)
  assert.deepEqual(split(100, [1, 1, 1], 'Equal'), [34, 33, 33])
  assert.deepEqual(split(501, [2500, 7500], 'Percentage'), [126, 375])
  assert.throws(() => split(100, [35, 75], 'Amount'))
})
test('custom cycles handle year and leap day', () => {
  assert.deepEqual(cycle('2024-02-29', 1), { from: '2024-02-01', to: '2024-02-29', days: 1 })
  assert.deepEqual(cycle('2025-01-01', 20), { from: '2024-12-20', to: '2025-01-19', days: 19 })
})
test('transfers, refunds, deleted records and negative balance', () => {
  const rows = [
    { kind: 'transfer', amount: 800, account_id: 1, destination_id: 2 },
    { kind: 'expense', account_id: 1, amount: 1000 },
    { kind: 'refund', account_id: 1, amount: 125 },
    { kind: 'income', account_id: 1, amount: 500 },
    { kind: 'income', account_id: 1, amount: 500, deleted: true },
  ]
  assert.equal(sum(rows, spend), 875)
  assert.equal(sum(rows, earned), 500)
  assert.equal(balance({ id: 1, opening: 0 }, rows), -1175)
  assert.equal(balance({ id: 2, opening: 0 }, rows), 800)
})
test('CSV preview rejects malformed and duplicate rows', async () => {
  const { preview } = await import('../src/lib/import.ts')
  const row = '2026-12-13,"Food, milk",expense,12.34,Groceries,Mum,Cash,Cash'
  const list = preview(
    'date,title,kind,amount,category,member,account,method\n' + row + '\n' + row + '\nbad',
    {
      transactions: [],
      accounts: [{ id: 1, name: 'Cash' }],
      categories: [{ id: 1, name: 'Groceries', kind: 'expense' }],
      family_members: [{ id: 1, name: 'Mum', active: true }],
      payment_methods: [{ id: 1, name: 'Cash' }],
    },
  )
  assert.equal(list[0].command.amount, 1234)
  assert.equal(list[1].error, 'Possible duplicate')
  assert.ok(list[2].error)
})
