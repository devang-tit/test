'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { preview } from '@/lib/import'
import { money } from '@/lib/money'
import { useApp, Card } from './common'
import { Button } from './ui/button'
export function Importer() {
  const { d, run } = useApp()
  const [rows, setRows] = useState<ReturnType<typeof preview>>([])
  const [busy, setBusy] = useState(false)
  const valid = rows.filter((r) => r.command)
  async function submit() {
    setBusy(true)
    try {
      for (const row of valid) {
        await run(row.command!, true)
        setRows((current) => current.filter((r) => r.line !== row.line))
      }
      toast.success('Imported ' + valid.length + ' transactions')
    } catch {
      toast.error('Import paused. Remaining records are listed below.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title="Import transactions">
      <div className="stack">
        <small>
          Use the exported CSV format. Up to 100 income, expense or refund rows. Existing matches and
          invalid rows will be skipped.
        </small>
        <input
          type="file"
          aria-label="CSV file"
          accept=".csv"
          disabled={busy}
          onChange={async (e) => {
            setRows([])
            const file = e.target.files?.[0]
            if (!file) return
            try {
              if (file.size > 200000) throw Error('File too large')
              setRows(preview(await file.text(), d))
            } catch (err) {
              toast.error((err as Error).message)
            }
          }}
        />
        {rows.map((r) => (
          <div className="row" key={r.line}>
            Row {r.line}
            {r.command ? (
              <span>
                {r.command.date} · {r.command.name} · {money(r.command.amount)}
              </span>
            ) : (
              <span className="red">{r.error}</span>
            )}
          </div>
        ))}
        {valid.length > 0 && (
          <Button disabled={busy} onClick={submit}>
            Import {valid.length} records
          </Button>
        )}
      </div>
    </Card>
  )
}
