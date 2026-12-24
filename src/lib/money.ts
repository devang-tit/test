import { addMonths, format, parseISO, subDays, differenceInCalendarDays } from 'date-fns'
import type { Tables } from './database'
export type Tx = Tables['transactions']
export type Data = {
  [K in Exclude<keyof Tables, 'profiles' | 'families' | 'commands'>]: Tables[K][]
} & { profile: Tables['profiles']; family: Tables['families'] }
export function paise(value: string) {
  if (!/^-?\d{1,11}(\.\d{1,2})?$/.test(value))
    throw Error('Enter an amount with up to two decimal places')
  const [rs, p = ''] = value.replace('-', '').split('.')
  const amount = Number(rs) * 100 + Number(p.padEnd(2, '0'))
  if (amount > 1e12) throw Error('Amount is too large')
  return value.startsWith('-') ? -amount : amount
}
export function decimal(a: number) {
  return (
    (a < 0 ? '-' : '') + Math.trunc(Math.abs(a) / 100) + '.' + String(Math.abs(a) % 100).padStart(2, '0')
  )
}
export function money(a: number, full = false) {
  if (!Number.isSafeInteger(a)) throw Error('Invalid amount or total outside supported range')
  return (
    (a < 0 ? '−' : '') +
    '₹' +
    Math.trunc(Math.abs(a) / 100).toLocaleString('en-IN') +
    (full || a % 100 ? '.' + decimal(a).split('.')[1] : '')
  )
}
export const sum = <T>(items: T[], fn: (i: T) => number) =>
  items.reduce((s, t) => {
    const result = s + fn(t)
    if (!Number.isSafeInteger(result)) throw Error('Total outside supported range')
    return result
  }, 0)
export const spend = (t: Tx) =>
  t.deleted ? 0 : t.kind === 'expense' ? t.amount : t.kind === 'refund' ? -t.amount : 0
export const earned = (t: Tx) => (!t.deleted && t.kind === 'income' ? t.amount : 0)
export const balance = (acc: Tables['accounts'], rows: Tx[]) =>
  acc.opening +
  sum(rows, (t) =>
    t.deleted
      ? 0
      : t.account_id === acc.id
        ? t.kind === 'transfer' || t.kind === 'debit'
          ? -t.amount
          : t.kind === 'credit'
            ? t.amount
            : earned(t) - spend(t)
        : t.destination_id === acc.id
          ? t.amount
          : 0,
  )
export const pct = (a: number, b: number) => (b ? Number((BigInt(a) * 1000n) / BigInt(b)) / 10 : 0)
export const iso = (d: Date) => format(d, 'yyyy-MM-dd')
export const shift = (date: string, n: number) => iso(addMonths(parseISO(date), n))
export function cycle(today: string, start: number, offset = 0) {
  const from = shift(
    today.slice(0, 8) + String(start).padStart(2, '0'),
    offset - (Number(today.slice(8)) < start ? 1 : 0),
  )
  const to = iso(subDays(parseISO(shift(from, 1)), 1))
  return {
    from,
    to,
    days: Math.max(0, differenceInCalendarDays(parseISO(to), parseISO(today < from ? from : today)) + 1),
  }
}
export const between = (rows: Tx[], from: string, to: string) =>
  rows.filter((t) => !t.deleted && t.date >= from && t.date <= to)
export function split(amount: number, shares: number[], mode: string) {
  const base = mode === 'Equal' ? shares.length : mode === 'Percentage' ? 10000 : amount
  if (!base || sum(shares, (x) => x) !== base) throw Error('Shares must add up to the total')
  const parts = shares.map((s) => Number((BigInt(amount) * BigInt(s)) / BigInt(base)))
  const remainder = amount - sum(parts, (x) => x)
  return parts.map((x, i) => x + Number(i < remainder))
}
