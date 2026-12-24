import NextLink from 'next/link'
export default function Missing() {
  return (
    <main className="center">
      <h1>Page not found</h1>
      <NextLink className="primary" href="/">
        Go home
      </NextLink>
    </main>
  )
}
