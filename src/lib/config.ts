import { createBrowserClient } from '@supabase/ssr'
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
export const configured = !!url && !!key
export const demo = !url && !key && process.env.NODE_ENV === 'development'
export const browser = () => createBrowserClient(url, key)

export const previewUsers = {
  member: '11111111-1111-4111-8111-111111111111',
  viewer: '44444444-1111-4111-8111-111111111111',
  owner: '22222222-1111-4111-8111-111111111111',
} as const
