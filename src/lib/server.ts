import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { url, key, demo, previewUsers } from './config'
import type { Data } from './money'
export async function supabase() {
  const jar = await cookies()
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => jar.set(name, value, options))
        } catch {
          /* Server components refresh through proxy */
        }
      },
    },
  })
}
export async function identity() {
  if (demo) {
    const role = (await cookies()).get('gk-preview')?.value
    return previewUsers[role === 'member' || role === 'viewer' ? role : 'owner']
  }
  const { data } = await (await supabase()).auth.getUser()
  return data.user?.id
}
type Local = typeof import('../../scripts/db.mjs')
const globalDB = globalThis as typeof globalThis & { localHousehold?: ReturnType<Local['database']> }
export async function call(user: string, command?: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'development' && demo) {
    const local = await import('../../scripts/db.mjs')
    const db = await (globalDB.localHousehold ??= local.database())
    try {
      return await local.rpc(db, user, command)
    } catch (error) {
      throw Error((error as Error).message)
    }
  }
  const client = await supabase()
  const { error, data } = command
    ? await client.rpc('act', { p: command })
    : await client.rpc('snapshot')
  if (error) throw Error(error.message)
  return data
}
export async function snapshot(user: string): Promise<Data> {
  return call(user)
}
