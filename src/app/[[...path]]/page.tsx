import { headers } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { identity, snapshot } from '@/lib/server'
import { configured, demo } from '@/lib/config'
import { Auth } from '@/components/auth'
import { Workspace } from '@/components/workspace'
export const dynamic = 'force-dynamic'
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const [route = 'dashboard', id, extra] = (await params).path || []
  if (
    extra ||
    (id && !['transactions', 'accounts', 'family', 'invite'].includes(route)) ||
    (id && route === 'family' && id !== 'invitations') ||
    !'login register forgot-password reset-password verify-email onboarding create-family join-family invite dashboard transactions expenses income accounts budgets bills calendar savings shopping-list split-expenses reports insights family activity notifications settings profile help access-denied offline'
      .split(' ')
      .includes(route)
  )
    notFound()
  if (!configured && !demo)
    return (
      <main className="center">
        <h1>Swarnika</h1>Configure Supabase to continue. See README.md.
      </main>
    )
  const user = await identity()
  if (route === 'invite' && id) return <Auth page="join-family" token={id} signedIn={!!user} />
  if (!user || route === 'reset-password') {
    if (!['login', 'register', 'forgot-password', 'verify-email', 'reset-password'].includes(route))
      redirect('/login')
    return <Auth page={route} />
  }
  const data = await snapshot(user)
  if (!data.family)
    return (
      <Auth page={['join-family', 'create-family'].includes(route) ? route : 'onboarding'} signedIn />
    )
  if (
    [
      'login',
      'register',
      'verify-email',
      'forgot-password',
      'onboarding',
      'join-family',
      'create-family',
    ].includes(route)
  )
    redirect('/dashboard')
  const now = new Date()
  const today = now.toLocaleDateString('sv-SE', { timeZone: data.family.timezone })
  const hour = Number(
    now.toLocaleTimeString('en-GB', { timeZone: data.family.timezone, hour: '2-digit' }),
  )
  // A first guess so phones receive the phone layout in the initial HTML. The browser width decides after that.
  const phone = /mobi|android|iphone/i.test((await headers()).get('user-agent') || '')
  return <Workspace initial={data} user={user} today={today} hour={hour} phone={phone} />
}
