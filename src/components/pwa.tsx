'use client'
import { useEffect, useSyncExternalStore } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
type InstallEvent = Event & { prompt: () => Promise<unknown> }
type Mode = 'none' | 'prompt' | 'ios'
let event: InstallEvent | undefined
const listeners = new Set<() => void>()
const update = (next?: InstallEvent) => {
  event = next
  listeners.forEach((listener) => listener())
}
// The browser can offer installation before any component mounts, so listen on load.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    update(e as InstallEvent)
  })
  window.addEventListener('appinstalled', () => update())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function mode(): Mode {
  if (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  )
    return 'none'
  if (event) return 'prompt'
  // iPadOS identifies itself as a Mac with a touch screen.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    ? 'ios'
    : 'none'
}
export function PwaSetup() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch((e) => console.error('Service worker registration failed', e))
  }, [])
  return null
}
export function Install({ className = 'inline' }: { className?: string }) {
  const current = useSyncExternalStore<Mode>(subscribe, mode, () => 'none')
  if (current === 'none') return null
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (current === 'ios') {
          toast.info('Install Swarnika', {
            description: 'Tap the Share button in your browser, then choose Add to Home Screen.',
            duration: 10000,
          })
          return
        }
        const offer = event
        // Each browser offer can be used only once.
        update()
        await offer?.prompt()
      }}
    >
      <Download size={18} />
      Install app
    </button>
  )
}
