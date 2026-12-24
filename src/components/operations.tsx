'use client'
import { useApp, type Cmd } from './common'

export function Action({
  children,
  cmd,
  ask = false,
}: {
  children: React.ReactNode
  cmd: Cmd
  ask?: boolean
}) {
  const { run, pending } = useApp()
  return (
    <button
      className={'textbutton ' + (ask ? 'red' : '')}
      disabled={pending}
      onClick={() => {
        if (!ask || confirm('Confirm this change?')) void run(cmd).catch(() => {})
      }}
    >
      {children}
    </button>
  )
}

export function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
