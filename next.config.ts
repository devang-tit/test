import type { NextConfig } from 'next'
const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ['@electric-sql/pglite'],
  experimental: {
    useTypeScriptCli: false,
    webpackBuildWorker: false,
    serverActions: { bodySizeLimit: '6mb' },
    cpus: 2,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ]
  },
}
export default nextConfig
