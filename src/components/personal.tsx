'use client'

import { useState, type ReactNode } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  House,
  ArrowLeftRight,
  ChartNoAxesCombined,
  LayoutGrid,
  Eye,
  EyeOff,
  Users,
  Plus,
  ShoppingBasket,
  PiggyBank,
  ChartPie,
  ReceiptText,
  Wallet,
  CalendarClock,
  type LucideIcon,
} from 'lucide-react'
import { Link, useApp, Avatar, Empty, Line, Meter, Badge, dateLabel, Dialog, useUI } from './common'
import { motion } from 'motion/react'
import { money, sum, pct } from '@/lib/money'
import { Spending } from './dashboard'

const roleName = (role: string) => role[0].toUpperCase() + role.slice(1)

export const parentOf = (path: string) =>
  path.startsWith('transactions/')
    ? 'transactions'
    : path.startsWith('accounts/')
      ? 'accounts'
      : path.startsWith('family/')
        ? 'family'
        : 'dashboard'

const pill = (
  <motion.span
    className="tab-pill"
    layoutId="tab-pill"
    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
  />
)

export function PersonalNav({
  path,
  desktop = false,
  compact = false,
}: {
  path: string
  desktop?: boolean
  compact?: boolean
}) {
  const { open, write, t } = useApp()
  const { show } = useUI()
  const tab = (to: string, label: string, Icon: LucideIcon) => {
    const chosen = path === to || path.startsWith(to + '/')
    return (
      <Link to={to} className={chosen ? 'chosen' : ''}>
        {chosen && !desktop && pill}
        <Icon />
        <span className="tab-label">{t(label)}</span>
      </Link>
    )
  }
  const more = !['dashboard', 'transactions', 'reports'].includes(path.split('/')[0])
  const tabs = (
    <>
      {tab('dashboard', 'Home', House)}
      {tab('transactions', 'History', ArrowLeftRight)}
      {tab('reports', 'Reports', ChartNoAxesCombined)}
      <button onClick={() => show(true)} className={more ? 'chosen' : ''}>
        {more && !desktop && pill}
        <LayoutGrid />
        <span className="tab-label">{t('More')}</span>
      </button>
    </>
  )
  return (
    <div
      role="navigation"
      aria-label="Main"
      className={'personal-nav ' + (desktop ? 'wide-nav' : 'phone-nav') + (compact ? ' compact' : '')}
    >
      {desktop ? tabs : <div className="tabs">{tabs}</div>}
      {write && !desktop && (
        <button
          className="new-entry"
          aria-label={t('Quick actions')}
          onClick={() => open('Quick actions')}
        >
          <Plus />
        </button>
      )}
    </div>
  )
}

const tints: Record<string, string> = {
  expenses: '#d9442f',
  income: '#1b8a4b',
  accounts: '#0b6fd6',
  budgets: '#b85c00',
  bills: '#c2343f',
  savings: '#6a4fd8',
  'shopping-list': '#a8610a',
  'split-expenses': '#0a7d8c',
  insights: '#946200',
  family: '#0b6fd6',
  'family/invitations': '#1b8a4b',
  activity: '#5b6673',
  settings: '#5b6673',
  help: '#6a4fd8',
}

export function PersonalMenu({
  groups,
  children,
}: {
  groups: [string, [string, string, LucideIcon][]][]
  children: ReactNode
}) {
  const { show } = useUI()
  const { me, d, t, manager } = useApp()
  return (
    <Dialog title={t('More')} close={() => show(false)}>
      <Link to="profile" className="who">
        <Avatar name={me.name} path={me.avatar} size={44} />
        <div>
          <strong>{me.name}</strong>
          <small>
            {d.family.name} · {t(roleName(me.role))}
          </small>
        </div>
        <ChevronRight size={18} />
      </Link>
      {groups.map(([group, items]) => {
        const rows = items.filter(
          ([key]) =>
            !['dashboard', 'reports', 'transactions', 'notifications'].includes(key) &&
            (manager || key !== 'family/invitations'),
        )
        return (
          <section key={group} className="menu-section">
            <h3>{t(group)}</h3>
            <div className="menu-list">
              {rows.map(([key, label, Icon]) => (
                <Link key={key} to={key}>
                  <span className="menu-icon" style={{ background: tints[key] }}>
                    <Icon size={17} />
                  </span>
                  <span>{t(label)}</span>
                  <ChevronRight size={17} />
                </Link>
              ))}
            </div>
          </section>
        )
      })}
      {children}
    </Dialog>
  )
}

export function PersonalTitle({
  path,
  title,
  monthly,
  setPeriod,
  action,
}: {
  path: string
  title: string
  monthly: boolean
  setPeriod: (n: number) => void
  action?: string
}) {
  const { d, me, t, hour, period, current, open, phone } = useApp()
  const home = path === 'dashboard'
  return (
    <div className={'personal-title ' + (home ? 'welcome ' : '') + (monthly ? 'monthly' : '')}>
      {home ? (
        <div>
          <h1>
            {t(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')},{' '}
            {me.name.split(' ')[0]} <span className="wave">👋</span>
          </h1>
          <Link to="family">
            <Users size={15} />
            {d.family.name}
            <span className="role-tag">{t(roleName(me.role))}</span>
          </Link>
        </div>
      ) : (
        <div className="inline">
          {!phone && (
            <Link to={parentOf(path)} className="roundButton">
              <ArrowLeft size={20} aria-label={t('Back')} />
            </Link>
          )}
          <h1>{t(title)}</h1>
        </div>
      )}
      {(monthly || action) && (
        <div className="personal-tools">
          {monthly && (
            <div className="personal-month">
              <button aria-label={t('Previous month')} onClick={() => setPeriod(period - 1)}>
                <ChevronLeft />
              </button>
              <button onClick={() => setPeriod(0)} title={t('This month')}>
                <CalendarDays />
                {dateLabel(current.from, 'MMM yyyy')}
              </button>
              <button aria-label={t('Next month')} onClick={() => setPeriod(period + 1)}>
                <ChevronRight />
              </button>
            </div>
          )}
          {action && (
            <button
              className="primary"
              aria-label={phone ? t(action) : undefined}
              onClick={() => open(action)}
            >
              <Plus size={phone ? 23 : 16} />
              {!phone && t(action)}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Balance() {
  const { t, stats, rows, current } = useApp()
  const [hidden, setHidden] = useState(false)
  const [amount, income, expense] = stats(rows, current.to)
  const show = (value: number) => (hidden ? '••••••' : money(value))
  return (
    <section className="family-wallet">
      <div className="wallet-top">
        <div className="wallet-title">
          <Wallet size={17} />
          {t('Family balance')}
          <button
            aria-label={t(hidden ? 'Show balance' : 'Hide balance')}
            aria-pressed={hidden}
            onClick={() => setHidden(!hidden)}
          >
            {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        <Link to="accounts" className="wallet-amount">
          {show(amount)}
        </Link>
        <Link to="accounts" className="wallet-link">
          {t('Accounts')}
          <ChevronRight size={15} />
        </Link>
      </div>
      <div className="wallet-flow">
        <Link to="income">
          <span>
            <ArrowDownLeft />
          </span>
          <div>
            {t('Income')}
            <strong>{show(income)}</strong>
          </div>
        </Link>
        <Link to="expenses">
          <span>
            <ArrowUpRight />
          </span>
          <div>
            {t('Expenses')}
            <strong>{show(expense)}</strong>
          </div>
        </Link>
      </div>
    </section>
  )
}

function Shortcuts() {
  const { d, write, manager, t, open, go } = useApp()
  type Shortcut = [string, LucideIcon, () => void]
  const items: Shortcut[] = manager
    ? [
        ['Add Expense', ArrowUpRight, () => open('Add Expense')],
        ['Add Income', ArrowDownLeft, () => open('Add Income')],
        ['Transfer Money', ArrowLeftRight, () => open('Transfer Money')],
        ['Add Bill', ReceiptText, () => open('Add Bill')],
      ]
    : write
      ? [
          ['Add Expense', ArrowUpRight, () => open('Add Expense')],
          ['Add Income', ArrowDownLeft, () => open('Add Income')],
          d.savings_goals.length
            ? ['Add Savings', PiggyBank, () => open('Add Savings')]
            : ['Split Expenses', Users, () => open('Split Expenses')],
          ['Shopping List', ShoppingBasket, () => go('shopping-list')],
        ]
      : [
          ['Budgets', ChartPie, () => go('budgets')],
          ['Bills', ReceiptText, () => go('bills')],
          ['Savings Goals', PiggyBank, () => go('savings')],
          ['Family', Users, () => go('family')],
        ]
  return (
    <div className="shortcuts">
      {items.map(([label, Icon, click], i) => (
        <button key={label} onClick={click}>
          <span className={'shortcut tone' + i}>
            <Icon size={23} />
          </span>
          {t(label)}
        </button>
      ))}
    </div>
  )
}

function Budget() {
  const { d, rows, current, t, stats } = useApp()
  const spent = stats(rows, current.to)[2],
    amount = d.family.budget,
    remaining = amount - spent
  const usage = pct(spent, amount)
  const colour = usage >= 90 ? '#e75045' : usage >= 70 ? '#ed9416' : '#059669'
  return (
    <Link to="budgets" className="personal-panel pocket-budget">
      <div className="row">
        <h2>{t('Monthly Budget')}</h2>
        <ChevronRight size={19} />
      </div>
      <div className="budget-body">
        <div className="progress-dial">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="43" fill="none" stroke="var(--hover)" strokeWidth="10" />
            <circle
              cx="50"
              cy="50"
              r="43"
              fill="none"
              stroke={colour}
              strokeWidth="10"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={Math.max(0, Math.min(usage, 100)) + ' 100'}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div>
            <b>{amount ? Math.floor(usage) + '%' : '—'}</b>
            <small>{t('used')}</small>
          </div>
        </div>
        <div className="budget-copy">
          <small>
            {amount ? t(remaining >= 0 ? 'Remaining Budget' : 'Over budget') : t('Budget not set')}
          </small>
          <strong className={remaining < 0 ? 'red' : ''}>
            {amount ? money(Math.abs(remaining)) : '—'}
          </strong>
          <small>
            {money(spent)} {t('of')} {money(amount)}
          </small>
        </div>
      </div>
      <div className="budget-foot">
        <CalendarClock size={16} />
        {current.days} {t('days left')}
        {current.days > 0 && remaining > 0 && (
          <strong>
            {money(Math.floor(remaining / current.days))} / {t('day')}
          </strong>
        )}
      </div>
    </Link>
  )
}

function Recent() {
  const { rows, me, t } = useApp()
  const [mine, setMine] = useState(false)
  const items = mine ? rows.filter((x) => x.member_id === me.id) : rows
  return (
    <section className="personal-panel pocket-recent">
      <div className="row">
        <h2>{t('Recent Transactions')}</h2>
        <Link to="transactions">
          {t('View all')}
          <ChevronRight size={14} />
        </Link>
      </div>
      <div className="pocket-tabs">
        {[false, true].map((option) => (
          <button key={String(option)} aria-pressed={mine === option} onClick={() => setMine(option)}>
            {t(option ? 'Mine' : 'Family')}
          </button>
        ))}
      </div>
      {items.length ? items.slice(0, 6).map((x) => <Line key={x.id} x={x} />) : <Empty />}
    </section>
  )
}

function ComingUp() {
  const { d, t, today, cat } = useApp()
  const bills = d.bills
    .filter((b) => !b.cancelled && !d.bill_payments.some((x) => x.bill_id === b.id))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
  return (
    <section className="personal-panel pocket-bills">
      <div className="row">
        <h2>{t('Upcoming Bills')}</h2>
        <Link to="bills">
          {t('View all')}
          <ChevronRight size={14} />
        </Link>
      </div>
      {bills.length ? (
        bills.map((b) => (
          <Link to="bills" className="pocket-bill" key={b.id}>
            <Badge name={cat(b.category_id)?.name || b.name} />
            <div>
              <strong>{b.name}</strong>
              <small className={b.date < today ? 'red' : ''}>
                {t(b.date < today ? 'Overdue' : 'Due')} · {dateLabel(b.date, 'dd MMM')}
              </small>
            </div>
            <b>{money(b.amount)}</b>
          </Link>
        ))
      ) : (
        <Empty />
      )}
    </section>
  )
}

function Targets() {
  const { d, t } = useApp()
  return (
    <section className="personal-panel pocket-goals">
      <div className="row">
        <h2>{t('Savings Goals')}</h2>
        <Link to="savings">
          {t('View all')}
          <ChevronRight size={14} />
        </Link>
      </div>
      {d.savings_goals.length ? (
        d.savings_goals.slice(0, 2).map((g) => {
          const amount = sum(
            d.savings_contributions.filter((x) => x.goal_id === g.id),
            (x) => x.amount,
          )
          return (
            <Link to="savings" key={g.id} className="pocket-goal">
              <div className="row">
                <strong>
                  {g.icon} {g.name}
                </strong>
                <small>{pct(amount, g.amount)}%</small>
              </div>
              <Meter value={pct(amount, g.amount)} color="#7562e7" />
              <small>
                {money(amount)} {t('of')} {money(g.amount)}
              </small>
            </Link>
          )
        })
      ) : (
        <Empty />
      )}
    </section>
  )
}

export function PersonalHome() {
  const { manager } = useApp()
  return (
    <div className="personal-home">
      <Balance />
      <Shortcuts />
      <Budget />
      <Recent />
      <div className="plans">
        <ComingUp />
        <Targets />
        {manager && <Spending />}
      </div>
    </div>
  )
}
