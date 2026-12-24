'use client'
import NextLink from 'next/link'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { browser, configured } from '@/lib/config'
import { mutate, deleteUser, refresh } from '@/app/actions'
import { paise } from '@/lib/money'
import { Button } from './ui/button'
import { Install } from './pwa'
import { toast } from 'sonner'
export const relations =
  'Father Mother Husband Wife Son Daughter Brother Sister Grandfather Grandmother Other'.split(' ')
export function Auth({
  page,
  token = '',
  signedIn = false,
}: {
  page: string
  token?: string
  signedIn?: boolean
}) {
  const [family, setFamily] = useState('')
  const [code, setCode] = useState(token)
  const [sms, setSms] = useState(false)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(async () => {
      if ((await refresh())?.family) location.replace('/dashboard')
    }, 5000)
    return () => clearInterval(timer)
  }, [pending])
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Record<string, string>>()
  const titles: Record<string, string> = {
    login: 'Welcome back',
    register: 'Create an account',
    'forgot-password': 'Recover your password',
    'reset-password': 'New password',
    'verify-email': 'Check your inbox',
    onboarding: 'Your household',
    'create-family': 'Create a family',
    'join-family': 'Join a family',
  }
  useEffect(() => {
    if (page === 'onboarding') {
      const invite = sessionStorage.getItem('invite')
      if (invite && /^[a-f0-9]{32}$/.test(invite)) location.replace('/invite/' + invite)
    }
  }, [page])
  const auth = ['login', 'register'].includes(page)
  function remember() {
    if (/^[a-f0-9]{32}$/.test(code)) sessionStorage.setItem('invite', code)
  }
  async function submit(v: Record<string, string>) {
    try {
      if (page === 'join-family' || page === 'create-family') {
        const result = await mutate(
          page === 'create-family'
            ? {
                op: 'create',
                name: v.name,
                key: crypto.randomUUID(),
                amount: paise(v.budget),
                start_day: v.day,
                description: v.description,
                timezone: v.timezone,
              }
            : {
                op: family ? 'join' : 'preview',
                token: code.trim().split('/').pop(),
                relationship: v.relationship,
                key: crypto.randomUUID(),
              },
        )
        if (result.error) {
          sessionStorage.removeItem('invite')
          throw Error(result.error)
        }
        if (result.name) {
          setFamily(result.name)
          return
        }
        sessionStorage.removeItem('invite')
        if (result.pending) {
          setCode('')
          setFamily('')
          setPending(true)
          toast.success('Request sent. Return after approval.')
          return
        }
        location.replace('/dashboard')
        return
      }
      const client = browser().auth
      const callback = location.origin + '/auth/callback'
      const credentials = { email: v.email, password: v.password }
      const { error } =
        page === 'register'
          ? await client.signUp({
              ...credentials,
              options: { emailRedirectTo: callback, data: { full_name: v.name } },
            })
          : page === 'forgot-password'
            ? await client.resetPasswordForEmail(v.email, { redirectTo: callback + '?reset=1' })
            : page === 'reset-password'
              ? await client.updateUser({ password: v.password })
              : sms
                ? await client.verifyOtp({ phone: v.phone, token: v.otp, type: 'sms' })
                : await client.signInWithPassword(credentials)
      if (error) throw error
      const invite = sessionStorage.getItem('invite')
      location.assign(
        page === 'forgot-password' || page === 'register'
          ? '/verify-email'
          : invite
            ? '/invite/' + encodeURIComponent(invite)
            : '/dashboard',
      )
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  return (
    <main className="center">
      <section className="card auth stack">
        <div className="brand">
          <span className="logo" />
          Swarnika
        </div>
        <h1>{titles[page]}</h1>
        {pending ? (
          <p>Waiting for family approval…</p>
        ) : !configured ? (
          <p>Authentication requires Supabase configuration.</p>
        ) : page === 'verify-email' ? (
          <>
            <p>Follow the link we emailed you to continue.</p>
            <NextLink href="/login">Sign in</NextLink>
          </>
        ) : page === 'onboarding' ? (
          <>
            <NextLink className="primary" href="/create-family">
              Create a family
            </NextLink>
            <NextLink className="outlineBtn" href="/join-family">
              Join an existing family
            </NextLink>
            <Button
              variant="ghost"
              onClick={async () => {
                await browser().auth.signOut()
                location.replace('/login')
              }}
            >
              Sign out
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                if (confirm('Permanently delete your account?')) {
                  const err = await deleteUser()
                  if (err) toast.error(err)
                  else location.replace('/login')
                }
              }}
            >
              Delete account
            </Button>
          </>
        ) : token && !signedIn ? (
          <>
            <p>Sign in to preview this invitation.</p>
            <NextLink className="primary" onClick={remember} href="/login">
              Sign in
            </NextLink>
            <NextLink onClick={remember} href="/register">
              Register
            </NextLink>
          </>
        ) : (
          <form className="stack" onSubmit={handleSubmit(submit)}>
            {page === 'join-family' ? (
              <>
                <label>
                  Invitation code or link
                  <input
                    required
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value)
                      setFamily('')
                    }}
                  />
                </label>
                <Scanner
                  acceptCode={(value) => {
                    setCode(value)
                    setFamily('')
                  }}
                />
                {family && (
                  <>
                    <h2>{family}</h2>
                    <label>
                      Relationship to owner
                      <select {...register('relationship')}>
                        {relations.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </>
            ) : page === 'create-family' ? (
              <>
                <label>
                  Family name
                  <input required {...register('name')} />
                </label>
                <label>
                  Monthly budget (₹)
                  <input required inputMode="decimal" {...register('budget')} />
                </label>
                <label>
                  Start day
                  <input type="number" min="1" max="28" defaultValue="1" required {...register('day')} />
                </label>
                <label>
                  Description
                  <input {...register('description')} />
                </label>
                <label>
                  Time zone
                  <input defaultValue="Asia/Kolkata" {...register('timezone')} />
                </label>
              </>
            ) : (
              <>
                {page === 'register' && (
                  <label>
                    Full name
                    <input required {...register('name')} />
                  </label>
                )}
                {!sms && page !== 'reset-password' && (
                  <label>
                    Email
                    <input type="email" required {...register('email')} />
                  </label>
                )}
                {!sms && page !== 'forgot-password' && (
                  <label>
                    Password
                    <input
                      type="password"
                      minLength={page === 'login' ? 1 : 8}
                      required
                      {...register('password')}
                    />
                  </label>
                )}
                {page === 'login' && process.env.NEXT_PUBLIC_PHONE_AUTH === 'true' && (
                  <>
                    <input aria-label="Phone" placeholder="+91" {...register('phone')} />
                    <Button
                      variant="outline"
                      type="button"
                      onClick={async (e) => {
                        const { error } = await browser().auth.signInWithOtp({
                          phone: String(new FormData(e.currentTarget.form!).get('phone')),
                        })
                        if (error) toast.error(error.message)
                        else setSms(true)
                      }}
                    >
                      Send SMS code
                    </Button>
                    {sms && <input required placeholder="SMS code" {...register('otp')} />}
                  </>
                )}
              </>
            )}
            <Button disabled={isSubmitting}>
              {isSubmitting
                ? 'Please wait…'
                : page === 'join-family'
                  ? family
                    ? 'Join family'
                    : 'Preview family'
                  : page === 'login'
                    ? 'Sign in'
                    : 'Continue'}
            </Button>
            {auth && process.env.NEXT_PUBLIC_GOOGLE_AUTH === 'true' && (
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const { error } = await browser().auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: location.origin + '/auth/callback' },
                  })
                  if (error) toast.error(error.message)
                }}
              >
                Continue with Google
              </Button>
            )}
            {page === 'login' && <Install className="outlineBtn" />}
            {page === 'login' ? (
              <div className="row">
                <NextLink href="/register">Register</NextLink>
                <NextLink href="/forgot-password">Forgot password?</NextLink>
              </div>
            ) : (
              <NextLink
                onClick={() => sessionStorage.removeItem('invite')}
                href={signedIn ? '/onboarding' : '/login'}
              >
                Back
              </NextLink>
            )}
          </form>
        )}
      </section>
    </main>
  )
}

type BarcodeReader = { detect: (image: ImageBitmap) => Promise<{ rawValue: string }[]> }
function Scanner({ acceptCode }: { acceptCode: (s: string) => void }) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setEnabled('BarcodeDetector' in window))
    return () => cancelAnimationFrame(id)
  }, [])
  if (!enabled)
    return (
      <small>You can also scan the invitation QR code using your phone camera and open the link.</small>
    )
  return (
    <label>
      Scan invitation QR
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          if (!file) return
          try {
            const detector = (
              window as unknown as {
                BarcodeDetector: new (options: { formats: string[] }) => BarcodeReader
              }
            ).BarcodeDetector
            const bitmap = await createImageBitmap(file)
            const [code] = await new detector({ formats: ['qr_code'] }).detect(bitmap)
            bitmap.close()
            const token = code?.rawValue.split('/').pop()
            if (!token || !/^[0-9a-f]{32}$/.test(token)) throw Error()
            acceptCode(token)
          } catch {
            toast.error('Unable to scan. Paste the invitation link or code.')
          }
        }}
      />
    </label>
  )
}
