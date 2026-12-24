'use client'
import { useState, useRef } from 'react'
import { toast } from 'sonner'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChartPie,
  ChevronDown,
  PiggyBank,
  ReceiptText,
  Split,
  type LucideIcon,
} from 'lucide-react'
import { useApp, Dialog, icons, type Modal, type Cmd } from './common'
import { Button } from './ui/button'
import { paise, decimal, split, shift, balance, sum, spend, money } from '@/lib/money'
import { upload } from '@/app/actions'
import { demo } from '@/lib/config'
import { relations } from './auth'
type Option = string | { id: string; name: string }
function Field({
  label,
  name,
  values,
  value,
  type = 'text',
  optional = false,
  ...rest
}: {
  label: string
  name: string
  values?: Option[]
  value?: string | number | null
  type?: string
  optional?: boolean
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const { t } = useApp()
  const props = { name, required: !optional, defaultValue: value ?? undefined }
  return (
    <label>
      {t(label)}
      {values ? (
        <select {...props}>
          {optional && <option value="">—</option>}
          {values.map((x) =>
            typeof x === 'string' ? (
              <option key={x} value={x}>
                {t(x)}
              </option>
            ) : (
              <option key={x.id} value={x.id}>
                {t(x.name)}
              </option>
            ),
          )}
        </select>
      ) : (
        <input {...props} type={type} {...rest} />
      )}
    </label>
  )
}
function Check({ name, label, checked = false }: { name: string; label: string; checked?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  )
}
const quick: Record<string, [LucideIcon, number]> = {
  'Add Expense': [ArrowUpRight, 0],
  'Add Income': [ArrowDownLeft, 1],
  'Transfer Money': [ArrowLeftRight, 2],
  'Add Bill': [ReceiptText, 3],
  'Create Budget': [ChartPie, 1],
  'Split Expenses': [Split, 2],
  'Add Savings': [PiggyBank, 2],
}
const operations: Record<string, string> = {
  Reconcile: 'reconcile',
  'Add Account': 'account',
  'Create Budget': 'budget',
  'Copy Budget': 'budget',
  'Add Bill': 'bill',
  'Pay bill': 'pay',
  'Create Goal': 'goal',
  'Add Savings': 'contribute',
  Withdraw: 'contribute',
  Settle: 'settle',
  'Create List': 'list',
  'Add Item': 'item',
  Purchase: 'purchase',
  'Invite Member': 'invite',
  'Family Settings': 'family',
  'Edit Profile': 'profile',
  'Add Category': 'category',
  'Payment method': 'method',
}
const types: Record<string, string> = {
  'Add Expense': 'expense',
  'Add Income': 'income',
  'Transfer Money': 'transfer',
  'Split Expenses': 'expense',
  Refund: 'refund',
  'Add Transaction': 'expense',
}
export function Editor({ modal, close }: { modal: Modal | null; close: () => void }) {
  const { t, open, manager, d, write } = useApp()
  if (!modal || (!write && modal.name !== 'Edit Profile')) return null
  if (
    !manager &&
    [
      'Transfer Money',
      'Add Bill',
      'Create Budget',
      'Family Settings',
      'Invite Member',
      'Create Goal',
      'Add Account',
      'Pay bill',
      'Reconcile',
      'Withdraw',
      'Copy Budget',
      'Add Category',
      'Payment method',
    ].includes(modal.name)
  )
    return null
  return (
    <Dialog title={t(modal.name)} close={close}>
      {modal.name === 'Quick actions' ? (
        <div className="choices">
          {[
            'Add Expense',
            'Add Income',
            ...(manager ? ['Transfer Money', 'Add Bill', 'Create Budget'] : ['Split Expenses']),
            ...(d.savings_goals.length ? ['Add Savings'] : []),
          ].map((x) => {
            const [Icon, tone] = quick[x]
            return (
              <button key={x} onClick={() => open(x)}>
                <span className={'shortcut tone' + tone}>
                  <Icon size={21} />
                </span>
                {t(x)}
              </button>
            )
          })}
        </div>
      ) : (
        <Form key={modal.name + modal.id} modal={modal} close={close} />
      )}
    </Dialog>
  )
}
function Form({ modal, close }: { modal: Modal; close: () => void }) {
  const { d, me, t, current, members, manager, run, today, pending, live, write } = useApp()
  const { name: label, id, duplicate } = modal
  const tx = d.transactions.find((x) => x.id === id)
  const [kind, setKind] = useState(tx?.kind || types[label])
  const [mode, setMode] = useState(label === 'Split Expenses' ? 'Equal' : 'None')
  const [invite, setInvite] = useState('')
  const [busy, setBusy] = useState(false)
  const [batch, setBatch] = useState(0)
  const retry = useRef<{ hash: string; key: string } | null>(null)
  const op = operations[label] || 'transaction'
  const edit = tx && !duplicate
  const bill = d.bills.find((b) => b.id === id)
  const budget = d.budgets.find((b) => b.id === id)
  const shop = d.shopping_items.find((b) => b.id === id)
  const accounts = d.accounts.filter((x) => !x.archived)
  const account = <Field name="account_id" label="Account" values={accounts} value={tx?.account_id} />
  const member = (
    <Field
      name="member_id"
      label="Member"
      values={members}
      optional={op !== 'transaction'}
      value={op === 'transaction' ? tx?.member_id || me.id : budget?.member_id}
    />
  )
  const categories = d.categories
    .filter((x) => x.kind === (kind === 'income' ? 'income' : 'expense'))
    .sort((a, b) => a.name.localeCompare(b.name))
  const category = (
    <Field
      key={kind}
      name="category_id"
      label="Category"
      values={categories}
      value={
        tx?.category_id ||
        budget?.category_id ||
        (op === 'budget'
          ? undefined
          : categories.find((x) => x.name === (kind === 'income' ? 'Salary' : 'Groceries'))?.id)
      }
      optional={op === 'budget'}
    />
  )
  const file = (name: string) =>
    demo ? null : (
      <Field
        type="file"
        optional
        name={name}
        label={name === 'receipt' ? 'Receipt (up to 5 MB)' : 'Picture'}
        accept={
          name === 'receipt'
            ? 'image/png,image/webp,image/jpeg,application/pdf'
            : 'image/png,image/webp,image/jpeg'
        }
      />
    )
  const amount =
    tx?.amount ??
    bill?.amount ??
    budget?.amount ??
    shop?.amount ??
    (op === 'family' ? d.family.budget : undefined)
  const recon = d.accounts.find((x) => x.id === id)
  const rollover = budget
    ? Math.max(
        0,
        budget.amount -
          sum(
            live.filter(
              (x) =>
                x.date >= budget.start_date &&
                x.date <= budget.end_date &&
                (!budget.category_id || x.category_id === budget.category_id) &&
                (!budget.member_id || x.member_id === budget.member_id),
            ),
            spend,
          ),
      )
    : 0
  const amt = (
    <Field
      name="amount"
      label={
        op === 'reconcile'
          ? 'Statement balance'
          : op === 'account'
            ? 'Opening balance'
            : op === 'family'
              ? 'Monthly Budget'
              : op === 'item'
                ? 'Estimated price'
                : op === 'goal'
                  ? 'Target amount'
                  : 'Amount'
      }
      inputMode="decimal"
      placeholder="₹ 0.00"
      className="amount"
      value={amount !== undefined ? decimal(amount) : undefined}
      autoFocus
    />
  )
  const name = (
    <Field
      name="name"
      label={kind ? 'Title' : 'Name'}
      maxLength={120}
      value={
        tx?.title || budget?.name || (op === 'family' ? d.family.name : op === 'profile' ? me.name : '')
      }
      placeholder={kind === 'expense' ? 'e.g. Groceries' : undefined}
    />
  )
  const date = (
    <Field
      name="date"
      label={op === 'goal' ? 'Target date' : op === 'bill' ? 'Due date' : 'Date'}
      type="date"
      value={tx && !duplicate ? tx.date : today}
    />
  )
  const sub = d.subcategories.find((x) => x.id === tx?.subcategory_id)?.name
  const tags = d.transaction_tags
    .filter((x) => x.transaction_id === tx?.id)
    .map((x) => d.tags.find((y) => y.id === x.tag_id)?.name)
    .join(', ')
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const again = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'again'
    const form = new FormData(e.currentTarget)
    setBusy(true)
    try {
      const p: Cmd = { op }
      if (id && !duplicate && label !== 'Copy Budget') p.id = id
      for (const [k, v] of form.entries()) {
        if (v instanceof File) {
          if (v.size) p[k] = await upload(v)
        } else if (v && !k.startsWith('share-') && k !== 'selected') p[k] = k === 'amount' ? paise(v) : v
      }
      if (kind) {
        p.kind = kind
        if (edit) p.version = tx.updated_at
        if (
          !edit &&
          live.some(
            (x) =>
              x.date === p.date &&
              x.amount === p.amount &&
              x.title.toLowerCase() === String(p.name).toLowerCase(),
          ) &&
          !confirm('A matching transaction exists. Add anyway?')
        )
          return
        if (mode !== 'None') {
          const selected = form.getAll('selected').map(String)
          const amounts = split(
            Number(p.amount),
            selected.map((x) => (mode === 'Equal' ? 1 : paise(String(form.get('share-' + x))))),
            mode,
          )
          p.splits = selected.map((id, i) => ({ id, amount: amounts[i] }))
        }
      }
      if (op === 'reconcile' && recon) p.expected = balance(recon, live)
      if (op === 'budget' && form.has('rollover')) p.amount = Number(p.amount) + rollover
      if (label === 'Withdraw') p.amount = -Number(p.amount)
      if (op === 'profile') p.alerts = form.has('alerts')
      const hash = JSON.stringify(p)
      if (retry.current?.hash !== hash) retry.current = { hash, key: crypto.randomUUID() }
      let result
      try {
        result = await run({ ...p, key: retry.current.key })
      } catch {
        return
      }
      retry.current = null
      if (result.token) {
        setInvite(location.origin + '/invite/' + result.token)
        return
      }
      if (again) {
        setBatch((x) => x + 1)
        return
      }
      close()
    } catch (err) {
      toast.error(t((err as Error).message))
    } finally {
      setBusy(false)
    }
  }
  if (invite)
    return (
      <div className="stack">
        <QRCodeSVG value={invite} size={180} marginSize={2} />
        <small>Single use · valid for 7 days</small>
        <input aria-label="Invite link" readOnly value={invite} />
        <code>{invite.split('/').pop()}</code>
        <Button
          onClick={async () => {
            await navigator.clipboard.writeText(invite)
            toast.success('Copied')
          }}
        >
          Copy link
        </Button>
      </div>
    )
  return (
    <form key={batch} className="stack" onSubmit={submit}>
      {kind ? (
        <>
          {!tx && label !== 'Split Expenses' && (
            <div className="segmented">
              {['expense', 'income', ...(manager ? ['transfer'] : []), 'refund'].map((x) => (
                <button
                  type="button"
                  className={x === kind ? 'selected' : ''}
                  key={x}
                  onClick={() => {
                    setKind(x)
                    setMode('None')
                  }}
                >
                  {t(x[0].toUpperCase() + x.slice(1))}
                </button>
              ))}
            </div>
          )}
          {amt}
          {name}
          <div className="pair">
            {kind !== 'transfer' ? (
              category
            ) : (
              <Field
                name="destination_id"
                label="Destination"
                values={accounts}
                value={tx?.destination_id || accounts[1]?.id}
              />
            )}
            {account}
          </div>
          {kind === 'transfer' && accounts.length < 2 && (
            <small>Create a second account before transferring.</small>
          )}
          <div className="pair">
            {date}
            <Field
              name="method_id"
              label="Payment method"
              values={d.payment_methods}
              value={tx?.method_id || d.payment_methods.find((x) => x.name === 'UPI')?.id}
            />
          </div>
          <details open={label === 'Split Expenses'}>
            <summary>
              {t('More details')} <ChevronDown size={16} />
            </summary>
            <div className="stack">
              <div className="pair">
                {member}
                <Field
                  name="time"
                  type="time"
                  label="Time"
                  value={
                    edit
                      ? tx.time.slice(0, 5)
                      : new Date().toLocaleTimeString('en-GB', {
                          timeZone: d.family.timezone,
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                  }
                />
              </div>
              {kind !== 'transfer' && (
                <Field name="subcategory" label="Subcategory" value={sub} optional />
              )}
              <Field name="notes" label="Notes" optional value={tx?.notes} />
              <Field name="tags" label="Tags (comma separated)" optional value={tags} />
              {file('receipt')}
              {!edit && mode === 'None' && <Check name="recurring" label="Repeat monthly" />}
              {kind === 'expense' && !edit && (
                <>
                  <label>
                    {t('Split Expenses')}
                    <select value={mode} onChange={(e) => setMode(e.target.value)}>
                      {['None', 'Equal', 'Amount', 'Percentage'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {mode !== 'None' &&
                    members.map((m) => (
                      <div className="pair" key={m.id}>
                        <label className="check">
                          <input type="checkbox" value={m.id} name="selected" defaultChecked />
                          {m.name}
                        </label>
                        {mode !== 'Equal' && (
                          <input
                            placeholder={mode}
                            aria-label={m.name + ' share'}
                            name={'share-' + m.id}
                            inputMode="decimal"
                          />
                        )}
                      </div>
                    ))}
                </>
              )}
            </div>
          </details>
        </>
      ) : (
        <>
          {!['reconcile', 'settle', 'pay', 'contribute', 'purchase', 'invite'].includes(op) && name}
          {[
            'account',
            'budget',
            'bill',
            'goal',
            'pay',
            'contribute',
            'settle',
            'item',
            'purchase',
            'family',
          ].includes(op) && amt}
          {op === 'reconcile' && recon && (
            <>
              <p>
                {recon.name} · Current balance {money(balance(recon, live))}. The difference posts as an
                adjustment, excluded from income and expenses.
              </p>
              {amt}
              <Field name="notes" label="Notes" />
            </>
          )}
          {op === 'account' && (
            <>
              <Field
                name="type"
                label="Account type"
                values={[
                  'Cash',
                  'Savings Bank Account',
                  'Current Account',
                  'Credit Card',
                  'Digital Wallet',
                  'Joint Family Account',
                  'Other',
                ]}
              />
              {member}
            </>
          )}
          {op === 'budget' && (
            <>
              <div className="pair">
                <Field
                  name="start_date"
                  type="date"
                  label="Start"
                  value={budget ? shift(budget.start_date, 1) : current.from}
                />
                <Field
                  name="end_date"
                  type="date"
                  label="End"
                  value={budget ? shift(budget.end_date, 1) : current.to}
                />
              </div>
              {category}
              {member}
              {rollover > 0 && (
                <Check label={'Roll over ' + money(rollover) + ' unused budget'} name="rollover" />
              )}
            </>
          )}
          {op === 'bill' && (
            <>
              {date}
              {category}
              {member}
              <Field label="Repeat" name="frequency" values={['Once', 'Monthly', 'Weekly', 'Yearly']} />
              <Field label="Reminder days" type="number" min={0} max={60} value={3} name="reminder" />
            </>
          )}
          {op === 'pay' && (
            <>
              {account}
              {file('receipt')}
            </>
          )}
          {op === 'goal' && (
            <>
              {date}
              <Field name="icon" label="Icon" values={['🏠', '🚗', '🎓', '🏖️', '💍', '🎁', '🛟']} />
            </>
          )}
          {op === 'contribute' && !id && <Field name="id" label="Goal" values={d.savings_goals} />}
          {op === 'item' && (
            <>
              <Field name="quantity" label="Quantity and unit" value="1 kg" />
              {category}
              {member}
              <Check name="priority" label="High priority" />
              <Field name="notes" label="Notes" optional />
            </>
          )}
          {op === 'invite' && (
            <>
              <Field name="role" label="Role" values={['member', 'viewer']} />
              <Check label="Require approval" name="approval" />
            </>
          )}
          {op === 'family' && (
            <>
              <Field name="description" label="Description" value={d.family.description} optional />
              <Field
                name="start_day"
                label="Budget start day"
                value={d.family.start_day}
                type="number"
                min={1}
                max={28}
              />
              <Field
                name="threshold"
                label="Budget alert (%)"
                type="number"
                min={1}
                max={100}
                value={d.family.threshold}
              />
              <Field name="timezone" label="Time zone" value={d.family.timezone} />
              {file('logo')}
            </>
          )}
          {op === 'profile' && (
            <>
              {write && file('avatar')}
              <Field
                name="relationship"
                label="Relationship"
                values={['Self', ...relations]}
                value={me.relationship}
              />
              <Check name="alerts" label="Show unread count" checked={!!d.profile.alerts} />
            </>
          )}
          {op === 'category' && (
            <>
              <Field label="Type" name="kind" values={['expense', 'income']} />
              <Field label="Color" name="color" type="color" value="#059669" />
              <Field label="Icon" name="icon" values={Object.keys(icons)} />
            </>
          )}
        </>
      )}
      <div className="buttons">
        {kind && !edit && (
          <Button variant="outline" disabled={pending || busy} value="again">
            {t('Save & add another')}
          </Button>
        )}
        <Button disabled={pending || busy}>{busy ? '…' : t('Save')}</Button>
      </div>
    </form>
  )
}
