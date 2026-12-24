'use client'
import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Download, Printer, ArrowRight, SlidersHorizontal } from 'lucide-react'
import { useApp, Card, Link, Empty, Line, dateLabel } from './common'
import { Charts } from './dashboard'
import { Button } from './ui/button'
import { balance, sum, spend, earned, money, decimal, pct, type Tx } from '@/lib/money'
import { Action, download } from './operations'

export function Ledger({ page }: { page: string }) {
  const { d, current, search, setSearch, member, cat, t } = useApp()
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [sort, setSort] = useState('Newest'),
    [group, setGroup] = useState('Daily'),
    [deleted, setDeleted] = useState(false),
    [limit, setLimit] = useState(40)
  const [selected, setSelected] = useState<string[]>([])
  const { manager, me, run, write, phone } = useApp()
  const compact = !manager || phone
  const [expanded, setExpanded] = useState(false)
  const [bulk, setBulk] = useState(false)
  const active = Object.values(filters).filter(Boolean).length + +!!from + +!!to + +deleted
  const reports = page === 'reports'
  const [query, setQuery] = useState(search)
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 160)
    return () => clearTimeout(timer)
  }, [search])
  const choices = {
    category_id: d.categories,
    member_id: d.family_members,
    method_id: d.payment_methods,
    account_id: d.accounts,
  }
  const rows = d.transactions.filter(
    (x) =>
      x.deleted === deleted &&
      (!['income', 'expenses'].includes(page) ||
        (page === 'income' ? x.kind === 'income' : ['expense', 'refund'].includes(x.kind))) &&
      x.date >= (from || current.from) &&
      x.date <= (to || current.to) &&
      [
        x.title,
        x.notes,
        x.kind,
        member(x.member_id)?.name,
        cat(x.category_id)?.name,
        d.accounts.find((a) => a.id === x.account_id)?.name,
        ...d.transaction_tags
          .filter((y) => y.transaction_id === x.id)
          .map((y) => d.tags.find((a) => a.id === y.tag_id)?.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      Object.entries(filters).every(
        ([k, v]) => !v || x[k as keyof Tx] === v || (k === 'account_id' && x.destination_id === v),
      ),
  )
  if (sort === 'Oldest') rows.reverse()
  if (sort === 'Highest') rows.sort((a, b) => b.amount - a.amount)
  if (sort === 'Lowest') rows.sort((a, b) => a.amount - b.amount)
  const income = sum(rows, earned),
    expenses = sum(rows, spend)
  function csv(excel = false) {
    const lines = [
      ['date', 'title', 'kind', 'amount', 'category', 'member', 'account', 'method'],
      ...rows.map((x) => [
        x.date,
        x.title,
        x.kind,
        decimal(x.amount),
        cat(x.category_id)?.name,
        member(x.member_id)?.name,
        d.accounts.find((a) => a.id === x.account_id)?.name,
        d.payment_methods.find((a) => a.id === x.method_id)?.name,
      ]),
    ]
    if (excel) {
      const xml = lines
        .map(
          (row) =>
            '<Row>' +
            row
              .map(
                (v, i) =>
                  '<Cell><Data ss:Type="' +
                  (i === 3 && v !== 'amount' ? 'Number' : 'String') +
                  '">' +
                  (v || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
                  '</Data></Cell>',
              )
              .join('') +
            '</Row>',
        )
        .join('')
      download(
        'Swarnika.xml',
        '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Ledger"><Table>' +
          xml +
          '</Table></Worksheet></Workbook>',
        'application/vnd.ms-excel',
      )
      return
    }
    download(
      'Swarnika.csv',
      '\ufeff' +
        lines
          .map((line) =>
            line
              .map((v) => '"' + (v || '').replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"')
              .join(','),
          )
          .join('\r\n'),
      'text/csv;charset=utf-8',
    )
  }
  const key = (x: Tx) => x.date.slice(0, group === 'Daily' ? 10 : 7)
  return (
    <div className="stack">
      <section className={'card filters ' + (compact && !expanded ? 'compact-filter' : '')}>
        <input
          aria-label="Filter transactions"
          placeholder={t('Search transactions...')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {compact && (
          <button
            className="textbutton show-filters"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal size={17} />
            {t('Filters')}
            {!!active && <span className="count">{active}</span>}
          </button>
        )}
        {compact && write && !reports && (
          <button
            className="textbutton"
            aria-pressed={bulk}
            onClick={() => {
              setSelected([])
              setBulk(!bulk)
            }}
          >
            {t(bulk ? 'Done' : 'Select expenses')}
          </button>
        )}
        <input
          aria-label="From date"
          type="date"
          value={from || current.from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <input
          aria-label="To date"
          type="date"
          value={to || current.to}
          onChange={(e) => setTo(e.target.value)}
        />
        {Object.entries(choices).map(([k, values]) => (
          <select
            aria-label={k}
            key={k}
            value={filters[k] || ''}
            onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
          >
            <option value="">
              {t('All')} {k.split('_')[0]}
            </option>
            {values.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        ))}
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          {['Newest', 'Oldest', 'Highest', 'Lowest'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="Grouping" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option>Daily</option>
          <option>Monthly</option>
        </select>
        {!reports && write && (
          <label className="check">
            <input type="checkbox" checked={deleted} onChange={(e) => setDeleted(e.target.checked)} />
            Deleted
          </label>
        )}
        <button
          className="textbutton"
          onClick={() => {
            setFrom('')
            setTo('')
            setFilters({})
            setSearch('')
            setDeleted(false)
          }}
        >
          Reset
        </button>
        <button className="textbutton" onClick={() => csv()}>
          <Download size={16} />
          CSV
        </button>
        <button className="textbutton" onClick={() => csv(true)}>
          Excel
        </button>
        <button className="textbutton" onClick={() => window.print()}>
          <Printer size={16} />
          Print / PDF
        </button>
      </section>
      {!deleted && (
        <div className="gridcards ledger-totals">
          {[
            [t('Income'), money(income)],
            [t('Expenses'), money(expenses)],
            [t('Net Savings'), money(income - expenses)],
          ].map(([x, y]) => (
            <div key={x} className="card">
              <small>{x}</small>
              <h2>{y}</h2>
            </div>
          ))}
        </div>
      )}
      {reports && (
        <>
          <Charts filtered={rows} />
          <div className="gridcards">
            {Object.entries(choices).map(([k, values]) => (
              <Card key={k} title={k.split('_')[0].toUpperCase()}>
                {values.map((v) => {
                  const list = rows.filter((x) => x[k as keyof Tx] === v.id)
                  return list.length ? (
                    <div key={v.id} className="listrow">
                      <strong>{v.name}</strong>
                      <div>
                        {money(sum(list, spend))}
                        <small>Income {money(sum(list, earned))}</small>
                      </div>
                    </div>
                  ) : null
                })}
              </Card>
            ))}
          </div>
          <Card title="Recurring transactions">
            {d.recurring_transactions.map((rec) => {
              const x = rows.find((x) => x.id === rec.transaction_id)
              return x ? (
                <div key={rec.id}>
                  <Line x={x} />
                  <small>{rec.active ? 'Next ' + dateLabel(rec.next_date) : 'Stopped'}</small>
                </div>
              ) : null
            })}
            {!d.recurring_transactions.some((rec) => rows.some((x) => x.id === rec.transaction_id)) && (
              <Empty />
            )}
          </Card>
          <Card title="Daily spending">
            <div className="heat">
              {Array.from(new Set(rows.map((x) => x.date))).map((date) => {
                const spent = sum(
                  rows.filter((x) => x.date === date),
                  spend,
                )
                return (
                  <span
                    key={date}
                    style={{
                      background:
                        'rgba(5,150,105,' +
                        Math.max(0.06, Math.min(0.5, pct(spent, expenses) / 50)) +
                        ')',
                    }}
                  >
                    {dateLabel(date, 'dd MMM')}
                    <strong>{money(spent)}</strong>
                  </span>
                )
              })}
            </div>
          </Card>
        </>
      )}
      <Card title={t('Transactions') + ' · ' + rows.length}>
        {write && !!selected.length && (
          <label>
            Change category for selected expenses
            <select
              value=""
              onChange={async (e) => {
                const c = e.target.value
                if (!c) return
                try {
                  const items = rows
                    .filter((x) => selected.includes(x.id))
                    .map((x) => ({ id: x.id, version: x.updated_at }))
                  await run({ op: 'bulk', items, category_id: c }, true)
                  toast.success('Updated')
                  setSelected([])
                } catch {}
              }}
            >
              <option value="">Select category</option>
              {d.categories
                .filter((c) => c.kind === 'expense')
                .map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {!rows.length ? (
          <Empty />
        ) : (
          rows.slice(0, reports ? undefined : limit).map((x, i) => (
            <div key={x.id}>
              {['Newest', 'Oldest'].includes(sort) && (!i || key(rows[i - 1]) !== key(x)) && (
                <h3>{dateLabel(x.date, group === 'Daily' ? 'dd MMMM yyyy' : 'MMMM yyyy')}</h3>
              )}
              <div
                className={
                  'inline ledger ' +
                  (group === 'Daily' && ['Newest', 'Oldest'].includes(sort) ? 'dated' : '')
                }
              >
                {!reports &&
                  write &&
                  (!compact || bulk) &&
                  !deleted &&
                  x.kind === 'expense' &&
                  !x.origin &&
                  (manager || me.user_id === x.created_by) &&
                  !d.transaction_splits.some((s) => s.transaction_id === x.id) && (
                    <input
                      type="checkbox"
                      aria-label={'Select ' + x.title}
                      checked={selected.includes(x.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? [...selected, x.id] : selected.filter((z) => z !== x.id),
                        )
                      }
                    />
                  )}
                <Line x={x} />
              </div>
            </div>
          ))
        )}
        {!reports && rows.length > limit && (
          <Button variant="outline" onClick={() => setLimit(limit + 40)}>
            Show more
          </Button>
        )}
      </Card>
    </div>
  )
}

export function Details({ id }: { id: string }) {
  const { d, member, cat, write, manager, me, open, go, run, t } = useApp()
  const x = d.transactions.find((x) => x.id === id)
  if (!x) return <Empty />
  const attachment = d.transaction_attachments.find((a) => a.transaction_id === id)
  const can = write && !x.origin && (manager || x.created_by === me.user_id)
  const recurring = d.recurring_transactions.find((y) => y.transaction_id === id && y.active)
  const accountName = (key: string | null) => d.accounts.find((a) => a.id === key)?.name
  const facts: [string, string | null | undefined][] = [
    ['Member', member(x.member_id)?.name],
    [
      'Category',
      [cat(x.category_id)?.name, d.subcategories.find((c) => c.id === x.subcategory_id)?.name]
        .filter(Boolean)
        .join(' · '),
    ],
    ['Account', [accountName(x.account_id), accountName(x.destination_id)].filter(Boolean).join(' → ')],
    ['Payment method', d.payment_methods.find((a) => a.id === x.method_id)?.name],
    ['Notes', x.notes],
    [
      'Tags',
      d.transaction_tags
        .filter((y) => y.transaction_id === id)
        .map((y) => '#' + d.tags.find((a) => a.id === y.tag_id)?.name)
        .join(' '),
    ],
  ]
  return (
    <Card title={x.title} to="transactions">
      <div className="stack">
        <div className="receipt">
          <h1>{money(x.amount, true)}</h1>
          <p>
            <span className="capitalize">{t(x.kind[0].toUpperCase() + x.kind.slice(1))}</span> ·{' '}
            {dateLabel(x.date, 'dd MMM yyyy')} · {x.time.slice(0, 5)}
          </p>
        </div>
        <dl className="facts">
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        {attachment && (
          <a
            href={'/files?path=' + encodeURIComponent(attachment.path)}
            target="_blank"
            rel="noreferrer"
          >
            View receipt
          </a>
        )}
        {recurring && (
          <p>
            Repeats {dateLabel(recurring.next_date)}{' '}
            {manager && (
              <Action ask cmd={{ op: 'stop', id: recurring.id }}>
                Stop
              </Action>
            )}
          </p>
        )}
        <div className="buttons">
          {can && !x.deleted && !d.transaction_splits.some((s) => s.transaction_id === id) && (
            <Button onClick={() => open('Edit', id)}>{t('Edit')}</Button>
          )}
          {write && x.origin !== 'reconcile' && (manager || x.kind !== 'transfer') && (
            <Button variant="outline" onClick={() => open('Duplicate', id, true)}>
              Duplicate
            </Button>
          )}
          {can && (
            <Button
              variant="destructive"
              onClick={async () => {
                if (!x.deleted && !confirm('Delete ' + x.title + '?')) return
                try {
                  const result = await run(
                    { op: x.deleted ? 'restore' : 'delete', id, version: x.updated_at },
                    !x.deleted,
                  )
                  go('transactions')
                  if (!x.deleted)
                    toast('Deleted', {
                      action: {
                        label: 'Undo',
                        onClick: () => {
                          void run({ op: 'restore', id, version: result.version }).catch(() => {})
                        },
                      },
                    })
                } catch {}
              }}
            >
              {t(x.deleted ? 'Restore' : 'Delete')}
            </Button>
          )}
        </div>
        {d.activity_logs
          .filter((a) => a.record_id === id)
          .map((a) => (
            <small key={a.id}>
              {dateLabel(a.created_at, 'dd MMM yyyy HH:mm')} · {a.event}
            </small>
          ))}
      </div>
    </Card>
  )
}

export function Accounts({ id }: { id?: string }) {
  const { d, live, open, manager, member, phone } = useApp()
  return (
    <div className="stack">
      {manager && (
        <Button
          className={phone ? '' : 'self-start'}
          variant={phone ? 'outline' : 'default'}
          onClick={() => open('Transfer Money')}
        >
          Transfer Money
        </Button>
      )}
      {d.accounts
        .filter((a) => !id || a.id === id)
        .map((a) => {
          const amount = balance(a, live)
          return (
            <Card
              key={a.id}
              title={a.name}
              action={
                <Link to={'accounts/' + a.id}>
                  History <ArrowRight size={16} />
                </Link>
              }
            >
              <div className="stack">
                <div className="row actionrow">
                  <div>
                    <h2>{money(amount, true)}</h2>
                    <small>
                      {a.type} · {member(a.member_id)?.name || 'Family'} · Opening {money(a.opening)}
                    </small>
                  </div>
                  {manager && (
                    <span className="rowactions">
                      {!a.archived && (
                        <button className="textbutton" onClick={() => open('Reconcile', a.id)}>
                          Reconcile
                        </button>
                      )}
                      <Action ask cmd={{ op: 'archive', id: a.id, archived: !a.archived }}>
                        {a.archived ? 'Restore' : 'Archive'}
                      </Action>
                    </span>
                  )}
                </div>
                {a.type === 'Credit Card' && <p>Outstanding {money(Math.max(0, -amount))}</p>}
                {id &&
                  live
                    .filter((x) => x.account_id === id || x.destination_id === id)
                    .map((x) => <Line x={x} key={x.id} />)}
              </div>
            </Card>
          )
        })}
    </div>
  )
}
