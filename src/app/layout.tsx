import './globals.css'
import './personal.css'
import './mobile.css'
import './glass.css'
import { Toaster } from 'sonner'
import { PwaSetup } from '@/components/pwa'
export const metadata = {
  title: 'Swarnika · Family finances',
  description: 'Shared household money management',
  icons: { icon: '/logo.svg', apple: '/apple-icon.png' },
  appleWebApp: { capable: true, title: 'Swarnika' },
}
export const viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PwaSetup />
        <Toaster richColors position="top-center" />
      </body>
    </html>
  )
}
