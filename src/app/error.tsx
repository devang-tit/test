'use client'
import NextLink from 'next/link'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="center">
      <h1>Couldn’t load your household</h1>
      <button className="primary" onClick={reset}>
        Try again
      </button>
      <NextLink href="/login">Sign in</NextLink>
    </main>
  )
}
