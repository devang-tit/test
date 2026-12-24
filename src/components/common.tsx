'use client'
import { createContext, useContext, useEffect, useRef } from 'react'
import { create } from 'zustand'
import {
  ArrowRight,
  ArrowLeftRight,
  ShoppingBasket,
  ShoppingBag,
  Home,
  GraduationCap,
  Car,
  Utensils,
  HeartPulse,
  Zap,
  Wallet,
  Coins,
  ReceiptText,
  Smartphone,
  Landmark,
  Inbox,
  X,
  BriefcaseBusiness,
  PiggyBank,
  type LucideIcon,
} from 'lucide-react'
import type { Data, Tx } from '@/lib/money'
import { balance, between, cycle, earned, spend, sum, money } from '@/lib/money'
import { format, parseISO } from 'date-fns'
import { demo } from '@/lib/config'
import { translator } from '@/lib/i18n'
export type Cmd = Record<string, unknown>
export type Modal = { name: string; id?: string; duplicate?: boolean }
export const useUI = create<{
  collapsed: boolean
  drawer: boolean
  toggle: () => void
  show: (x: boolean) => void
}>((set) => ({
  collapsed: false,
  drawer: false,
  toggle: () => set((s) => ({ collapsed: !s.collapsed })),
  show: (drawer) => set({ drawer }),
}))
export type Session = {
  data: Data
  user: string
  today: string
  hour: number
  phone: boolean
  online: string[]
  period: number
  go: (page: string) => void
  open: (name: string, id?: string, duplicate?: boolean) => void
  run: (p: Cmd, silent?: boolean) => Promise<{ version?: string; token?: string; name?: string }>
  pending: boolean
  search: string
  setSearch: (s: string) => void
  theme: boolean
  toggleTheme: () => void
}
export const Context = createContext<ReturnType<typeof viewModel> | null>(null)
export function useApp() {
  return useContext(Context)!
}
export function viewModel(ctx: Session) {
  const { data: d, user, today, period } = ctx
  const members = d.family_members.filter((m) => m.active)
  const me = members.find((m) => m.user_id === user)!
  const manager = ['owner', 'admin'].includes(me.role),
    write = me.role !== 'viewer'
  const current = cycle(today, d.family.start_day, period)
  const previous = cycle(today, d.family.start_day, period - 1)
  const live = d.transactions.filter((t) => !t.deleted)
  const rows = between(live, current.from, current.to)
  const prev = between(live, previous.from, previous.to)
  const stats = (list: Tx[], end: string) => {
    const income = sum(list, earned),
      expenses = sum(list, spend)
    return [
      sum(d.accounts, (a) =>
        balance(
          a,
          live.filter((t) => t.date <= end),
        ),
      ),
      income,
      expenses,
      income - expenses,
    ]
  }
  const cat = (id: string | null) => d.categories.find((c) => c.id === id)
  const member = (id: string | null) => d.family_members.find((m) => m.id === id)
  const t = translator(d.profile?.language || 'en')
  return {
    ...ctx,
    d,
    me,
    members,
    manager,
    write,
    current,
    previous,
    rows,
    prev,
    live,
    stats,
    cat,
    member,
    t,
  }
}
export function Link({
  to,
  children,
  className = '',
}: {
  to: string
  children: React.ReactNode
  className?: string
}) {
  const { go } = useContext(Context)!
  return (
    <a
      className={className}
      href={'/' + to}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault()
          go(to)
        }
      }}
    >
      {children}
    </a>
  )
}
export function Card({
  title,
  to,
  action,
  children,
  className = '',
}: {
  title: string
  to?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  const { t } = useApp()
  return (
    <section className={'card ' + className}>
      <div className="row cardhead">
        <h2>{t(title)}</h2>
        {to ? (
          <Link to={to}>
            {t('View all')} <ArrowRight size={15} />
          </Link>
        ) : (
          action
        )}
      </div>
      {children}
    </section>
  )
}
export function Empty() {
  const { t } = useApp()
  return (
    <div className="empty">
      <Inbox size={38} strokeWidth={1.35} />
      {t('Nothing here yet')}
    </div>
  )
}
export const dateLabel = (date: string, pattern = 'dd/MM/yyyy') => format(parseISO(date), pattern)
export const icons: Record<string, LucideIcon> = {
  Groceries: ShoppingBasket,
  Shopping: ShoppingBag,
  'House Rent': Home,
  Education: GraduationCap,
  Transportation: Car,
  'Food and Dining': Utensils,
  Medical: HeartPulse,
  Electricity: Zap,
  Salary: BriefcaseBusiness,
  Internet: Smartphone,
  'Mobile Recharge': Smartphone,
  Wallet,
  Coins,
  Landmark,
  Transfer: ArrowLeftRight,
  PiggyBank,
  ReceiptText,
}
export const palette = ['#10b981', '#6166f3', '#ffa927', '#f47767', '#36b5df', '#a1aec2']
export function Badge({
  name,
  color,
  icon,
}: {
  name: string
  color?: string | null
  icon?: string | null
}) {
  const I = icons[icon || name] || ReceiptText
  const shade =
    color ||
    (
      {
        Groceries: '#0ca879',
        Shopping: '#d45da7',
        'House Rent': '#6464e7',
        Transportation: '#2989e7',
        Education: '#9851db',
        'Food and Dining': '#f48128',
        'Mobile Recharge': '#7165e8',
      } as Record<string, string>
    )[name] ||
    '#139876'
  return (
    <span className="badge" style={{ color: shade, background: shade + '17' }}>
      <I size={19} />
    </span>
  )
}
export function Avatar({
  name,
  size = 32,
  path,
}: {
  name: string
  size?: number
  path?: string | null
}) {
  const i = ['Rahul', 'Rajesh', 'Priya', 'Neha'].indexOf(name.split(' ')[0])
  const img = path
    ? '/files?path=' + encodeURIComponent(path)
    : demo && i >= 0
      ? '/avatar' + i + '.svg'
      : ''
  return (
    <span
      role="img"
      aria-label={name}
      className="avatar"
      style={{ width: size, height: size, backgroundImage: img ? 'url("' + img + '")' : undefined }}
    >
      {!img && name[0]}
    </span>
  )
}
export function Line({ x }: { x: Tx }) {
  const { member, cat, d, t, manager } = useApp(),
    c = cat(x.category_id),
    m = member(x.member_id)
  const positive = ['income', 'refund', 'credit'].includes(x.kind)
  return (
    <Link className="txline" to={'transactions/' + x.id}>
      <Badge
        name={c?.name || (x.origin === 'reconcile' ? 'Wallet' : 'Transfer')}
        color={c?.color}
        icon={c?.icon}
      />
      <div className="truncate">
        <strong>{x.title}</strong>
        <small>
          {!manager && m && <span className="paid-by">{m.name.split(' ')[0]} · </span>}
          {t(c?.name || (x.origin === 'reconcile' ? 'Wallet' : 'Transfer'))} ·{' '}
          {d.payment_methods.find((y) => y.id === x.method_id)?.name ||
            d.accounts.find((a) => a.id === x.account_id)?.name}
        </small>
      </div>
      <div className="inline txmember">
        <Avatar size={25} name={m?.name || '?'} path={m?.avatar} />
        {m?.name.split(' ')[0]}
      </div>
      <div className="txdate">
        {dateLabel(x.date, 'dd MMM')}
        <small>{x.time.slice(0, 5)}</small>
      </div>
      <b className={positive ? 'green' : ['expense', 'debit'].includes(x.kind) ? 'red' : ''}>
        {positive ? '+' : ['expense', 'debit'].includes(x.kind) ? '−' : ''}
        {money(x.amount)}
      </b>
    </Link>
  )
}
export function Meter({ value, color }: { value: number; color?: string }) {
  return (
    <div className="meter">
      <div
        style={{
          width: Math.max(0, Math.min(100, value)) + '%',
          background: color || (value >= 90 ? '#ef4444' : value >= 70 ? '#f59e0b' : '#059669'),
        }}
      />
    </div>
  )
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string
  children: React.ReactNode
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  const drag = (y: number) => {
    if (start.current !== null)
      dialog.current!.style.transform = 'translateY(' + Math.max(0, y - start.current) + 'px)'
  }
  const release = (y?: number) => {
    const from = start.current
    start.current = null
    dialog.current!.style.transform = ''
    if (from !== null && y !== undefined && y - from > 90) close()
  }
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="stack">
        <div
          className="row sheet-head"
          onTouchStart={(e) => {
            if (matchMedia('(max-width: 620px)').matches) start.current = e.touches[0].clientY
          }}
          onTouchMove={(e) => drag(e.touches[0].clientY)}
          onTouchEnd={(e) => release(e.changedTouches[0].clientY)}
          onTouchCancel={() => release()}
        >
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
