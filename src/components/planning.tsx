'use client'
import { format, parseISO, differenceInCalendarDays, eachDayOfInterval } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { useApp, Card, Link, Empty, Meter, Badge, dateLabel } from './common'
import { BudgetOverview } from './dashboard'
import { Button } from './ui/button'
import { sum, spend, earned, money, pct, iso } from '@/lib/money'
import { Action } from './operations'

export function Budgets() {
  const { d, manager, open, live, current } = useApp()
  return (
    <div className="stack">
      <BudgetOverview />
      <div className="gridcards">
        {d.budgets
          .filter((x) => x.start_date <= current.to && x.end_date >= current.from)
          .map((b) => {
            const spent = sum(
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
              <Card key={b.id} title={b.name}>
                <div className="stack">
                  <small>
                    {dateLabel(b.start_date)} — {dateLabel(b.end_date)}
                  </small>
                  <strong>
                    {money(spent)} / {money(b.amount)} · {pct(spent, b.amount)}%
                  </strong>
                  <Meter value={pct(spent, b.amount)} />
                  <p>{money(b.amount - spent)} remaining</p>
                  {manager && (
                    <div className="row">
                      <button className="textbutton" onClick={() => open('Copy Budget', b.id)}>
                        Copy to next month
                      </button>
                      <Action ask cmd={{ op: 'removeBudget', id: b.id }}>
                        Delete
                      </Action>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
      </div>
    </div>
  )
}

export function Goals() {
  const { d, member, open, manager, write, today } = useApp()
  return d.savings_goals.length ? (
    <div className="gridcards">
      {d.savings_goals.map((g) => {
        const history = d.savings_contributions.filter((x) => x.goal_id === g.id),
          saved = sum(history, (x) => x.amount),
          left = Math.max(0, g.amount - saved)
        const months = Math.max(
          1,
          Math.ceil(differenceInCalendarDays(parseISO(g.date), parseISO(today)) / 30),
        )
        return (
          <Card key={g.id} title={(g.icon || '') + ' ' + g.name}>
            <div className="stack">
              <h2>
                {money(saved)} / {money(g.amount)}
              </h2>
              <Meter color="#6366f1" value={pct(saved, g.amount)} />
              <p>
                {left
                  ? money(left) + ' left · ' + money(Math.ceil(left / months)) + '/month (estimate)'
                  : '🎉 Goal reached'}{' '}
                · {dateLabel(g.date)}
              </p>
              {write && (
                <div className="buttons">
                  <Button onClick={() => open('Add Savings', g.id)}>Add Savings</Button>
                  {manager && (
                    <Button variant="outline" onClick={() => open('Withdraw', g.id)}>
                      Withdraw
                    </Button>
                  )}
                </div>
              )}
              {history.map((x) => (
                <div className="row" key={x.id}>
                  <span>
                    {member(x.member_id)?.name}
                    <small>{dateLabel(x.created_at)}</small>
                  </span>
                  {money(x.amount)}
                </div>
              ))}
            </div>
          </Card>
        )
      })}
    </div>
  ) : (
    <Empty />
  )
}

export function Bills({ calendar }: { calendar: boolean }) {
  const { d, open, today, manager, member, current } = useApp()
  const bills = [...d.bills].sort((a, b) => a.date.localeCompare(b.date))
  const from = parseISO(current.from)
  const payment = (id: string) => d.bill_payments.find((p) => p.bill_id === id)
  return (
    <Card
      title={calendar ? 'Calendar' : 'Bills & Reminders'}
      action={
        <Link to={calendar ? 'bills' : 'calendar'}>
          <CalendarDays size={18} />
          {calendar ? 'List' : 'Calendar'}
        </Link>
      }
    >
      {calendar && (
        <div className="calendar">
          {eachDayOfInterval({ start: parseISO(current.from), end: parseISO(current.to) }).map((day) => (
            <div
              key={iso(day)}
              className={iso(day) === today ? 'today' : ''}
              style={
                day.getDate() === from.getDate() ? { gridColumnStart: from.getDay() + 1 } : undefined
              }
            >
              <small>
                {format(day, 'EEE')} <b>{format(day, 'd')}</b>
              </small>
              {bills
                .filter((b) => b.date === iso(day))
                .map((b) => (
                  <strong key={b.id}>
                    {b.name} · {money(b.amount)}
                  </strong>
                ))}
            </div>
          ))}
        </div>
      )}
      {!bills.length ? (
        <Empty />
      ) : (
        bills
          .filter((b) => !calendar || (b.date >= current.from && b.date <= current.to))
          .map((b) => {
            const paid = payment(b.id)
            return (
              <div className="listrow" key={b.id}>
                <Badge name={b.name} />
                <div>
                  <strong>{b.name}</strong>
                  <small>
                    {[dateLabel(b.date, 'dd MMM yyyy'), b.frequency, member(b.member_id)?.name]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </div>
                <div>
                  <b>{money(b.amount)}</b>
                  {paid ? (
                    <Link to={'transactions/' + paid.transaction_id}>Paid</Link>
                  ) : (
                    <small className={b.date < today ? 'red' : ''}>
                      {b.cancelled
                        ? 'Cancelled'
                        : b.date < today
                          ? 'Overdue'
                          : b.date === today
                            ? 'Due today'
                            : 'Upcoming'}
                    </small>
                  )}
                </div>
                {manager && !paid && !b.cancelled && (
                  <span className="rowactions">
                    <button className="textbutton" onClick={() => open('Pay bill', b.id)}>
                      Mark paid
                    </button>
                    <Action ask cmd={{ op: 'cancelBill', id: b.id }}>
                      Cancel
                    </Action>
                  </span>
                )}
              </div>
            )
          })
      )}
    </Card>
  )
}

export function Insights() {
  const { rows, prev, d, current, today, cat } = useApp()
  const spent = sum(rows, spend),
    income = sum(rows, earned),
    prior = sum(prev, spend)
  const top = d.categories
    .map((c) => ({
      name: cat(c.id)?.name,
      total: sum(
        rows.filter((x) => x.category_id === c.id),
        spend,
      ),
    }))
    .sort((a, b) => b.total - a.total)[0]
  const days = differenceInCalendarDays(parseISO(current.to), parseISO(current.from)) + 1,
    elapsed = days - current.days + 1
  const projected = Number((BigInt(spent) * BigInt(days)) / BigInt(Math.min(days, elapsed)))
  return (
    <div className="stack">
      <Card title="Financial Insights">
        <div className="stack">
          <p>
            {income ? pct(income - spent, income) + '% saved' : 'No income this period'} ·{' '}
            {money(income - spent)} net
          </p>
          {!!prior && (
            <p>
              Spending is {Math.abs(pct(spent - prior, prior))}% {spent >= prior ? 'higher' : 'lower'}{' '}
              than the previous cycle.
            </p>
          )}
          {!!top?.total && (
            <p>
              Highest spending · {top.name} at {money(top.total)}
            </p>
          )}
          {today >= current.from && today <= current.to && (
            <p>
              Estimated month-end spending {money(projected)} ·{' '}
              {money(Math.abs(projected - d.family.budget))}{' '}
              {projected > d.family.budget ? 'over' : 'under'} budget.
            </p>
          )}
          {rows
            .filter((x) => spend(x) > 0 && spend(x) > spent / 4)
            .map((x) => (
              <Link key={x.id} to={'transactions/' + x.id}>
                Large purchase · {x.title} · {money(x.amount)}
              </Link>
            ))}
        </div>
      </Card>
      <BudgetOverview />
      <Bills calendar={false} />
    </div>
  )
}
