import { isMatch } from 'date-fns'
import { paise, type Data } from './money'
function fields(line: string) {
  const result: string[] = []
  let value = '',
    quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"'
        i++
      } else quoted = !quoted
    } else if (char === ',' && !quoted) {
      result.push(value.trim())
      value = ''
    } else value += char
  }
  if (quoted) throw Error('Unclosed quote')
  return [...result, value.trim()]
}
export function preview(text: string, d: Data) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  if (fields(header).join(',') !== 'date,title,kind,amount,category,member,account,method')
    throw Error('Use the exported CSV header')
  if (lines.length > 100 || !lines.length) throw Error('Select a CSV with 1–100 records')
  const seen = new Set(
    d.transactions
      .filter((x) => !x.deleted)
      .map((x) => JSON.stringify([x.date, x.title, x.kind, x.amount, x.account_id])),
  )
  return lines.map((line, i) => {
    try {
      const v = fields(line)
      const [date, name, kind, raw, category, member, account, method] = v
      const amount = paise(raw)
      const category_id = d.categories.find(
        (x) => x.name === category && x.kind === (kind === 'refund' ? 'expense' : kind),
      )?.id
      const account_id = d.accounts.find((x) => x.name === account && !x.archived)?.id
      const member_id = d.family_members.find((x) => x.name === member && x.active)?.id
      const method_id = d.payment_methods.find((x) => x.name === method)?.id
      if (
        v.length !== 8 ||
        !isMatch(date, 'yyyy-MM-dd') ||
        !name ||
        name.length > 120 ||
        amount <= 0 ||
        !category_id ||
        !account_id ||
        !member_id ||
        (method && !method_id)
      )
        throw Error('Check date, title, amount, category, member, account and method')
      const hash = JSON.stringify([date, name, kind, amount, account_id])
      if (seen.has(hash)) throw Error('Possible duplicate')
      seen.add(hash)
      return {
        line: i + 2,
        command: {
          op: 'transaction',
          key: crypto.randomUUID(),
          date,
          name,
          kind,
          amount,
          category_id,
          account_id,
          member_id,
          method_id,
        },
      }
    } catch (e) {
      return { line: i + 2, error: (e as Error).message }
    }
  })
}
