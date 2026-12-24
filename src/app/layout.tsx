import './globals.css'
import './personal.css'
import { Toaster } from 'sonner'
export const metadata = {
  title: 'Ghar Kharch · Family finances',
  description: 'Shared household money management',
  icons: { icon: '/logo.svg', apple: '/icon192.png' },
  appleWebApp: { capable: true, title: 'Ghar Kharch' },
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
        <Toaster richColors position="top-center" />
      </body>
    </html>
  )
}
