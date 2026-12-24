import { NextResponse } from 'next/server'
import { demo } from '@/lib/config'

export async function GET(request: Request, { params }: { params: Promise<{ role: string }> }) {
  const { role } = await params
  if (!demo || (role !== 'member' && role !== 'owner' && role !== 'viewer')) {
    return new Response(null, { status: 404 })
  }

  const response = NextResponse.redirect(new URL('/dashboard', request.url), 303)
  response.headers.set('Cache-Control', 'private, no-store')
  response.cookies.set('gk-preview', role, { path: '/', httpOnly: true, sameSite: 'strict' })
  return response
}
