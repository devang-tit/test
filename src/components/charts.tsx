'use client'
import { useState } from 'react'
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Bar,
  BarChart,
} from 'recharts'
import { format, parseISO, addDays, startOfWeek } from 'date-fns'
import { useApp, Card, Empty, palette } from './common'
import { sum, spend, earned, money, shift, iso, pct, type Tx } from '@/lib/money'
const colors = ['#08ac80', '#ff775c']
export default function Charts({ filtered }: { filtered?: Tx[] }) {
  const { rows, current, live, cat, t, go, setSearch } = useApp()
  const [view, setView] = useState(filtered ? 'Daily' : 'Last 6 months'),
    [focus, setFocus] = useState(-1)
  const selected = filtered || rows
  const series = new Map<string, Tx[]>()
  const key = (date: string) =>
    view === 'Daily'
      ? date
      : view === 'Weekly'
        ? iso(startOfWeek(parseISO(date), { weekStartsOn: 1 }))
        : view === 'Yearly'
          ? date.slice(0, 4)
          : date.slice(0, 7)
  const source =
    filtered || (view === 'Daily' || view === 'Weekly' ? rows : live.filter((x) => x.date <= current.to))
  if (!filtered && view === 'Last 6 months')
    for (let i = 5; i >= 0; i--) series.set(shift(current.from, -i).slice(0, 7), [])
  if (!filtered && ['Daily', 'Weekly'].includes(view))
    for (let day = current.from; day <= current.to; day = iso(addDays(parseISO(day), 1)))
      series.set(key(day), [])
  source.forEach((x) => {
    const k = key(x.date)
    if (!series.has(k)) series.set(k, [])
    series.get(k)!.push(x)
  })
  const chart = Array.from(series)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(view === 'Last 6 months' ? -6 : 0)
    .map(([k, items]) => ({
      label: format(parseISO(k), k.length === 4 ? 'yyyy' : k.length === 7 ? 'MMM' : 'd MMM'),
      Income: sum(items, earned),
      Expenses: sum(items, spend),
    }))
  const values = new Map<string, number>()
  selected.forEach((x) => {
    const c = cat(x.category_id)?.name || 'Others'
    values.set(c, (values.get(c) || 0) + spend(x))
  })
  const sorted = Array.from(values)
    .filter((x) => x[1] > 0)
    .sort((a, b) => b[1] - a[1])
  const sections = (
    sorted.length > 6
      ? [...sorted.slice(0, 5), ['Others', sum(sorted.slice(5), (x) => x[1])] as [string, number]]
      : sorted
  ).map(([name, value], i) => ({ name, value, fill: dColor(name) || palette[i] }))
  function dColor(name: string) {
    return cat(selected.find((x) => cat(x.category_id)?.name === name)?.category_id || null)?.color
  }
  const total = sum(sections, (x) => x.value)
  const axes = (
    <>
      <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="var(--border)" />
      <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={12} minTickGap={15} />
      <YAxis
        tickFormatter={(x) =>
          x
            ? '₹' + (x >= 10000000 ? x / 10000000 + 'L' : x >= 100000 ? x / 100000 + 'k' : x / 100)
            : '₹0'
        }
        axisLine={false}
        tickLine={false}
        width={55}
        tickMargin={10}
      />
      <Tooltip
        formatter={(value) => money(Number(value))}
        contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12 }}
      />
    </>
  )
  const bars = filtered || chart.length < 3
  return (
    <div className="twocol">
      <Card
        title="Income vs Expenses"
        className="chart"
        action={
          <select
            aria-label="Chart period"
            className="mini"
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            {['Daily', 'Weekly', filtered ? 'Monthly' : 'Last 6 months', 'Yearly'].map((x) => (
              <option key={x} value={x}>
                {t(x)}
              </option>
            ))}
          </select>
        }
      >
        <div className="legend inline">
          {['Income', 'Expenses'].map((x, i) => (
            <span className="inline" key={x}>
              <i style={{ background: colors[i] }} />
              {t(x)}
            </span>
          ))}
        </div>
        <div className="plot">
          <ResponsiveContainer minWidth={0} width="100%" height="100%">
            {bars ? (
              <BarChart data={chart} margin={{ bottom: 10, right: 8 }}>
                {axes}
                {['Income', 'Expenses'].map((x, i) => (
                  <Bar key={x} dataKey={x} fill={colors[i]} radius={[5, 5, 0, 0]} maxBarSize={36} />
                ))}
              </BarChart>
            ) : (
              <AreaChart data={chart} margin={{ top: 8, right: 15, bottom: 12, left: 0 }}>
                <defs>
                  {colors.map((x, i) => (
                    <linearGradient key={x} id={'fill' + i} x2="0" y2="1">
                      <stop offset="0%" stopColor={x} stopOpacity={0.21} />
                      <stop offset="100%" stopColor={x} stopOpacity={0.01} />
                    </linearGradient>
                  ))}
                </defs>
                {axes}
                {['Income', 'Expenses'].map((x, i) => (
                  <Area
                    key={x}
                    type="monotone"
                    dataKey={x}
                    fill={'url(#fill' + i + ')'}
                    stroke={colors[i]}
                    strokeWidth={2.8}
                    dot={{ r: 3.5, fill: 'var(--card)', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    animationDuration={500}
                  />
                ))}
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>
      <Card
        title="Expense Breakdown"
        className="chart"
        action={
          <button aria-label="View expense report" onClick={() => go(filtered ? 'expenses' : 'reports')}>
            •••
          </button>
        }
      >
        {!total ? (
          <Empty />
        ) : (
          <div className="breakdown">
            <div className="ring">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={sections}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="73%"
                    outerRadius="97%"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    paddingAngle={sections.length > 1 ? 2 : 0}
                    cornerRadius={3}
                    animationDuration={540}
                    onMouseEnter={(_, i) => setFocus(i)}
                    onMouseLeave={() => setFocus(-1)}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div>
                <small>{t(sections[focus]?.name || 'Total spent')}</small>
                <b>{money(sections[focus]?.value || sum(selected, spend))}</b>
              </div>
            </div>
            <div className="key">
              {sections.map((x, i) => (
                <button
                  key={x.name}
                  onMouseEnter={() => setFocus(i)}
                  onMouseLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => {
                    go('transactions')
                    setSearch(x.name === 'Others' ? '' : x.name)
                  }}
                  title={money(x.value)}
                >
                  <i style={{ background: x.fill }} />
                  <span>{t(x.name)}</span>
                  <strong>{pct(x.value, total)}%</strong>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
