import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'
export const uid = '11111111-1111-4111-8111-111111111111'
export async function database(seed = true) {
  const db = new PGlite({ extensions: { pgcrypto } })
  for (const file of [
    'scripts/bootstrap.sql',
    'supabase/migrations/001_household.sql',
    'supabase/migrations/002_commands.sql',
    ...(seed ? ['supabase/seed.sql'] : []),
  ]) {
    try {
      await db.exec(readFileSync(process.cwd() + '/' + file, 'utf8'))
    } catch (e) {
      console.error(file, e.message, e.where, e.position, e.internalQuery)
      throw new Error(e.message)
    }
  }
  return db
}
export function rpc(db, user, command) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    return (
      await tx.query(
        command ? 'select public.act($1::jsonb) as data' : 'select public.snapshot() as data',
        command ? [JSON.stringify(command)] : [],
      )
    ).rows[0].data
  })
}
