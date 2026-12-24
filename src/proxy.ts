import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { url, key, configured } from './lib/config'
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req })
  if (configured) {
    const client = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => req.cookies.set(name, value))
          res = NextResponse.next({ request: req })
          values.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
        },
      },
    })
    await client.auth.getUser()
  }
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}
export const config = { matcher: ['/((?!_next|.*\\.(?:png|svg|woff2|webmanifest|js|html)$).*)'] }
