import { createBrowserClient } from '@supabase/ssr'
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
export const configured = !!url && !!key
export const demo = !url && !key && process.env.NODE_ENV === 'development'
export const browser = () => createBrowserClient(url, key)
