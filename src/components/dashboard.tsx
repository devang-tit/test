'use client'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  TrendingUp,
  TrendingDown,
  Plus,
  CalendarDays,
  ArrowRight,
} from 'lucide-react'
import { animate, useReducedMotion } from 'motion/react'
import { sum, money, earned, spend, pct } from '@/lib/money'
import { useApp, Card, Empty, Link, Line, Meter, Avatar, Badge, dateLabel } from './common'
export const Charts = dynamic(() => import('./charts'), {
  ssr: false,
  loading: () => <div className="skeleton" />,
})
function Counter({ value }: { value: number }) {
  const [display, set] = useState(value)
  const reduce = useReducedMotion()
  useEffect(() => {
    const a = animate(0, 1, { duration: reduce ? 0 : 0.35, onUpdate: (x) => set(Math.round(x * value)) })
    return () => a.stop()
  }, [value, reduce])
  return money(display)
}
export function Dashboard() {
  const { d, rows, prev, stats, current, previous, t, write, manager, open, today, live } = useApp()
  const now = stats(rows, current.to),
    before = stats(prev, previous.to)
  const labels = ['Total Balance', 'Monthly Income', 'Monthly Expenses', 'Net Savings']
  const bills = d.bills
    .filter((b) => !b.cancelled && !d.bill_payments.some((x) => x.bill_id === b.id))
    .sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div className="stack mainstack">
      <div className="metrics">
        {[Wallet, ArrowDownLeft, ArrowUpRight, PiggyBank].map((Icon, i) => {
          const change = pct(now[i] - before[i], Math.abs(before[i]))
          const Trend = change < 0 ? TrendingDown : TrendingUp
          return (
            <Link
              key={i}
              className={'metric card metric' + i}
              to={['accounts', 'income', 'expenses', 'reports'][i]}
            >
              {i === 0 && (
                <svg className="waves" viewBox="0 0 300 170" preserveAspectRatio="none">
                  {Array.from({ length: 22 }, (_, j) => (
                    <path
                      key={j}
                      d={`M ${36 + j * 6} 200 Q ${190 + j * 4} ${142 + j * 3} ${224 + j * 4} ${56 + j * 3} T 380 ${35 + j * 4}`}
                      stroke="white"
                      strokeWidth="1.15"
                      opacity=".14"
                      fill="none"
                    />
                  ))}
                </svg>
              )}
              <div className="inline">
                <span className="metricIcon">
                  <Icon size={20} />
                </span>
                {t(labels[i])}
              </div>
              <div className="number">
                <Counter value={now[i]} />
              </div>
              <div className="inline compare">
                <span className={'inline ' + ((i === 2 ? change > 0 : change < 0) ? 'red' : 'green')}>
                  <Trend size={15} />
                  {before[i] ? Math.abs(change) + '%' : '—'}
                </span>
                {t('vs last month')}
              </div>
            </Link>
          )
        })}
      </div>
      <Charts />
      <div className="twocol">
        <Card title="Recent Transactions" to="transactions">
          {rows.length ? rows.slice(0, 5).map((x) => <Line key={x.id} x={x} />) : <Empty />}
        </Card>
        <BudgetOverview />
      </div>
      {write && (
        <div className="quick">
          {[
            'Add Expense',
            'Add Income',
            ...(manager ? ['Transfer Money', 'Add Bill', 'Create Budget'] : []),
            ...(d.savings_goals.length ? ['Add Savings'] : []),
          ].map((x) => (
            <button key={x} onClick={() => open(x)}>
              <Plus size={17} />
              {t(x)}
            </button>
          ))}
        </div>
      )}
      <div className="twocol">
        <Spending />
        <Card title="Upcoming Bills" to="bills">
          {!bills.length ? (
            <Empty />
          ) : (
            bills.slice(0, 4).map((b) => (
              <div key={b.id} className="listrow">
                <Badge name={b.name} />
                <div>
                  <strong>{b.name}</strong>
                  <small>Due {dateLabel(b.date)}</small>
                </div>
                <b>{money(b.amount)}</b>
                {manager && (
                  <button className="textbutton" onClick={() => open('Pay bill', b.id)}>
                    Pay
                  </button>
                )}
              </div>
            ))
          )}
        </Card>
      </div>
      <div className="twocol">
        <Card title="Savings Goals" to="savings">
          {!d.savings_goals.length ? (
            <Empty />
          ) : (
            d.savings_goals.map((g) => {
              const saved = sum(
                d.savings_contributions.filter((x) => x.goal_id === g.id),
                (x) => x.amount,
              )
              return (
                <div className="blockrow" key={g.id}>
                  <div className="row">
                    <strong>
                      {g.icon} {g.name}
                    </strong>
                    {money(saved)} / {money(g.amount)}
                  </div>
                  <Meter value={pct(saved, g.amount)} color="#6366f1" />
                </div>
              )
            })
          )}
        </Card>
        <Card title="Activity History" to="activity">
          {d.activity_logs.slice(0, 4).map((x) => (
            <div key={x.id} className="listrow">
              <strong>{x.title || x.event}</strong>
              <small>
                {x.event} · {dateLabel(x.created_at)}
              </small>
            </div>
          ))}
        </Card>
      </div>
      <Link className="card row" to="expenses">
        <strong>
          {t('Today’s Expenses')} · {dateLabel(today)}
        </strong>
        {money(
          sum(
            live.filter((x) => x.date === today),
            spend,
          ),
        )}
        <ArrowRight size={18} />
      </Link>
    </div>
  )
}
export function Spending() {
  const { members, rows } = useApp()
  return (
    <Card title="Family Spending" to="reports">
      {members.map((m) => {
        const own = rows.filter((x) => x.member_id === m.id),
          amount = sum(own, spend)
        return (
          <div className="listrow" key={m.id}>
            <Avatar name={m.name} path={m.avatar} />
            <div>
              <strong>{m.name}</strong>
              <small>
                {own.filter(spend).length} expenses · {pct(amount, sum(rows, spend))}%
              </small>
            </div>
            <span>
              {money(amount)}
              <small>Income {money(sum(own, earned))}</small>
            </span>
          </div>
        )
      })}
    </Card>
  )
}
export function BudgetOverview() {
  const { d, current, rows, t, live, cat } = useApp()
  const amount = sum(rows, spend),
    budget = d.family.budget,
    left = budget - amount,
    value = pct(amount, budget)
  return (
    <Card title="Monthly Budget" to="budgets" className="budget">
      <div className="row amountrow">
        <div>
          <b>{money(amount)}</b> <span>of {money(budget)}</span>
        </div>
        <strong className={value >= 90 ? 'red' : value >= 70 ? 'amber' : 'green'}>
          {budget ? value + '% used' : 'Unset'}
        </strong>
      </div>
      <Meter value={value} />
      <div className="row budgetdesc">
        <span>
          {money(left)} {left >= 0 ? 'left' : 'over budget'}
        </span>
        <span className="inline">
          <CalendarDays size={14} />
          {current.days} days left
        </span>
      </div>
      {d.budgets
        .filter((b) => b.end_date >= current.from && b.start_date <= current.to)
        .slice(0, 3)
        .map((b) => {
          const used = sum(
            live.filter(
              (x) =>
                x.date >= b.start_date &&
                x.date <= b.end_date &&
                (!b.category_id || b.category_id === x.category_id) &&
                (!b.member_id || b.member_id === x.member_id),
            ),
            spend,
          )
          return (
            <div className="listrow" key={b.id}>
              <Badge name={cat(b.category_id)?.name || b.name} />
              <div>
                <div className="row">
                  <strong>{b.name}</strong>
                  <span>
                    {money(used)} / {money(b.amount)}
                  </span>
                </div>
                <Meter value={pct(used, b.amount)} />
              </div>
            </div>
          )
        })}
      <div className="row recommendation">
        {t('Remaining Budget')}
        <strong>{money(left)}</strong>
      </div>
      <small>
        Recommended per day · {money(current.days ? Math.max(0, Math.floor(left / current.days)) : 0)}
      </small>
    </Card>
  )
}
