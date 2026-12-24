import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime.js'
import { Workspace } from '../src/components/workspace.tsx'
import { database, rpc, uid } from '../scripts/db.mjs'
test('seeded server render of the dashboard and household pages', async () => {
  const db = await database()
  try {
    const initial = await rpc(db, uid)
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
    for (const path of [
      'dashboard',
      'income',
      'expenses',
      'transactions',
      'accounts',
      'budgets',
      'calendar',
      'bills',
      'shopping-list',
      'savings',
      'family',
      'reports',
      'insights',
      'split-expenses',
      'profile',
      'activity',
      'notifications',
      'settings',
      'transactions/' + initial.transactions[0].id,
    ]) {
      const html = renderToString(
        React.createElement(
          PathnameContext.Provider,
          { value: '/' + path },
          React.createElement(Workspace, { initial, today, user: uid, hour: 10 }),
        ),
      )
      assert.ok(html.includes('Patel Family'), path)
      if (path === 'dashboard') {
        assert.ok(html.includes('₹85,000'))
        assert.ok(html.includes('₹60,000'))
      }
    }
  } finally {
    await db.close()
  }
})

test('owner preview, translation changes and unread state', async () => {
  const db = await database()
  const user = '22222222-1111-4111-8111-111111111111'
  try {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
    for (const [language, expected] of [
      ['hi', 'मासिक बजट'],
      ['gu', 'માસિક બજેટ'],
    ]) {
      await rpc(db, user, { key: crypto.randomUUID(), op: 'profile', language })
      const initial = await rpc(db, user)
      const html = renderToString(
        React.createElement(
          PathnameContext.Provider,
          { value: '/dashboard' },
          React.createElement(Workspace, { initial, today, user, hour: 12 }),
        ),
      )
      assert.ok(html.includes(expected))
      assert.ok(html.includes('Rajesh'))
    }
    const id = (await rpc(db, user)).activity_logs[0].id
    await rpc(db, user, { op: 'read', key: crypto.randomUUID(), id })
    assert.ok((await rpc(db, user)).profile.read_ids.includes(id))
    assert.ok(!(await rpc(db, uid)).profile.read_ids.includes(id))
  } finally {
    await db.close()
  }
})
