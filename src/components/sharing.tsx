'use client'
import { useState } from 'react'
import { Plus, Check } from 'lucide-react'
import { useApp, Card, Link, Empty, Meter, dateLabel } from './common'
import { Button } from './ui/button'
import { sum, money, pct } from '@/lib/money'
import { Action } from './operations'

export function Shopping() {
  const { d, write, member, open } = useApp()
  const [account, setAccount] = useState(d.accounts.find((x) => !x.archived)?.id)
  return (
    <div className="stack">
      {write && (
        <label>
          Charge purchases to
          <select value={account} onChange={(e) => setAccount(e.target.value)}>
            {d.accounts
              .filter((a) => !a.archived)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {d.shopping_lists.map((l) => {
        const items = d.shopping_items.filter((i) => i.list_id === l.id)
        return (
          <Card
            key={l.id}
            title={l.name}
            action={
              write && (
                <Button onClick={() => open('Add Item', l.id)}>
                  <Plus size={16} />
                  Add item
                </Button>
              )
            }
          >
            <p>
              Estimated {money(sum(items, (i) => i.amount))} · Purchased{' '}
              {money(sum(items, (i) => i.actual || 0))}
            </p>
            <Meter value={pct(items.filter((i) => i.actual !== null).length, items.length)} />
            {items.map((i) => (
              <div key={i.id} className="listrow">
                <div>
                  <strong>
                    {i.priority ? '★ ' : ''}
                    {i.name} · {i.quantity}
                  </strong>
                  <small>
                    {member(i.member_id)?.name} {i.notes}
                  </small>
                </div>
                <span>{money(i.actual ?? i.amount)}</span>
                {i.transaction_id ? (
                  <Link to={'transactions/' + i.transaction_id}>Expense</Link>
                ) : (
                  write && (
                    <>
                      {i.actual === null ? (
                        <button className="textbutton" onClick={() => open('Purchase', i.id)}>
                          Purchased
                        </button>
                      ) : (
                        <Action cmd={{ op: 'convert', id: i.id, account_id: account }}>
                          Record expense
                        </Action>
                      )}
                    </>
                  )
                )}
              </div>
            ))}
          </Card>
        )
      })}
    </div>
  )
}

export function Splits() {
  const { d, member, live, manager, me, write, open } = useApp()
  const items = d.transaction_splits.filter((s) =>
    live.some((x) => x.id === s.transaction_id && x.member_id !== s.member_id),
  )
  return (
    <Card title="Split Expenses">
      {!items.length ? (
        <Empty />
      ) : (
        items.map((s) => {
          const x = live.find((x) => x.id === s.transaction_id)!,
            history = d.settlements.filter((z) => z.split_id === s.id),
            due = s.amount - sum(history, (y) => y.amount)
          return (
            <div className="listrow" key={s.id}>
              <div>
                <Link to={'transactions/' + x.id}>{x.title}</Link>
                <strong>
                  {member(s.member_id)?.name} owes {member(x.member_id)?.name}
                </strong>
                {history.map((y) => (
                  <small key={y.id}>
                    Paid {dateLabel(y.created_at)} · {money(y.amount)}
                  </small>
                ))}
              </div>
              <b>{money(due)}</b>
              {!due ? (
                <Check />
              ) : (
                write &&
                (manager || [s.member_id, x.member_id].includes(me.id)) && (
                  <Button onClick={() => open('Settle', s.id)}>Settle</Button>
                )
              )}
            </div>
          )
        })
      )}
    </Card>
  )
}
