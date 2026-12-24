import { NextResponse } from 'next/server'
import { configured } from '@/lib/config'
import { supabase } from '@/lib/server'
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code = searchParams.get('code')
  if (configured && code && !(await (await supabase()).auth.exchangeCodeForSession(code)).error)
    return NextResponse.redirect(
      new URL(searchParams.get('reset') ? '/reset-password' : '/dashboard', req.url),
    )
  return NextResponse.redirect(new URL('/login?expired=1', req.url))
}
