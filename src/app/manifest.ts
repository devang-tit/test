import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/dashboard',
    name: 'Swarnika',
    short_name: 'Swarnika',
    description: 'Shared household money management',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    theme_color: '#059669',
    background_color: '#f8fafc',
    categories: ['finance', 'productivity'],
    icons: [
      { src: '/icon192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      ['Transactions', '/transactions'],
      ['Bills', '/bills'],
      ['Shopping list', '/shopping-list'],
    ].map(([name, url]) => ({
      name,
      url,
      icons: [{ src: '/icon192.png', sizes: '192x192', type: 'image/png' }],
    })),
  }
}
