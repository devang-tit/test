import { supabase } from '@/lib/server'
import { configured } from '@/lib/config'
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get('path')
  if (!path || !configured || !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(path))
    return new Response(null, { status: 400 })
  const client = await supabase()
  const { data, error } = await client.storage.from('household').createSignedUrl(path, 60)
  if (error) return new Response(null, { status: 403 })
  return new Response(null, {
    status: 307,
    headers: { location: data.signedUrl, 'cache-control': 'private, no-store' },
  })
}
