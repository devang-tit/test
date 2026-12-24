'use server'
import { identity, call, snapshot, supabase } from '@/lib/server'
import { demo, url } from '@/lib/config'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
const schema = z
  .object({
    key: z.uuid(),
    op: z.string().max(24),
    family_id: z.uuid().optional(),
    id: z.uuid().optional(),
    amount: z.number().int().min(-1e12).max(1e12).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    timezone: z
      .string()
      .refine((t) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: t })
          return true
        } catch {
          return false
        }
      })
      .optional(),
  })
  .catchall(z.unknown())
export async function refresh() {
  const user = await identity()
  if (!user) return null
  return snapshot(user)
}
export async function mutate(input: Record<string, unknown>) {
  try {
    const user = await identity()
    if (!user) throw Error('Sign in again')
    const p = schema.parse(input)
    if (p.actor && p.actor !== user) throw Error('Session changed. Reload this tab.')
    if (!['create', 'join', 'preview', 'read', 'profile'].includes(p.op)) {
      const role = demo
        ? (await snapshot(user)).family_members.find(
            (m) => m.user_id === user && m.active && m.family_id === p.family_id,
          )?.role
        : (
            await (
              await supabase()
            )
              .from('family_members')
              .select('role')
              .eq('family_id', p.family_id)
              .eq('user_id', user)
              .eq('active', true)
              .maybeSingle()
          ).data?.role
      if (
        !role ||
        (role === 'viewer' && p.op !== 'leave') ||
        (role === 'member' &&
          ![
            'leave',
            'transaction',
            'bulk',
            'delete',
            'restore',
            'item',
            'purchase',
            'convert',
            'list',
            'settle',
            'contribute',
          ].includes(p.op)) ||
        (role !== 'owner' &&
          ['role', 'transferOwner', 'deleteFamily', 'family', 'remove'].includes(p.op))
      )
        throw Error('Permission denied')
    }
    return (await call(user, p)) as {
      version?: string
      name?: string
      token?: string
      pending?: boolean
      error?: string
    }
  } catch (e) {
    return { error: e instanceof z.ZodError ? 'Check your input' : (e as Error).message }
  }
}
export async function upload(file: File) {
  const user = await identity()
  if (!user || demo || file.size > 5242880) throw Error('File unavailable')
  const data = await snapshot(user)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const header = Buffer.from(bytes.slice(0, 12)).toString('hex')
  const mime = header.startsWith('89504e470d0a1a0a')
    ? 'image/png'
    : header.startsWith('ffd8ff')
      ? 'image/jpeg'
      : /^52494646.{8}57454250/.test(header)
        ? 'image/webp'
        : header.startsWith('255044462d')
          ? 'application/pdf'
          : ''
  if (!mime || file.type !== mime) throw Error('Invalid document')
  const path = data.family.id + '/' + user + '/' + crypto.randomUUID()
  const { error } = await (
    await supabase()
  ).storage
    .from('household')
    .upload(path, bytes, { contentType: mime })
  if (error) throw Error(error.message)
  return path
}
export async function deleteUser() {
  const id = await identity()
  if (!id || demo || !process.env.SUPABASE_SECRET_KEY) return 'Account deletion is not configured'
  const data = await snapshot(id)
  if (data.family) return 'Leave or transfer and leave your family first'
  const { error } = await createClient(url, process.env.SUPABASE_SECRET_KEY).auth.admin.deleteUser(id)
  return error?.message
}
