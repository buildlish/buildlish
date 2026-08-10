import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <h1 className="text-3xl font-semibold">404</h1>
      <p className="mt-2 text-[color:var(--muted)]">That page doesn&apos;t exist.</p>
      <Link href="/" className="mt-4 inline-flex px-4 h-10 rounded-lg bg-brand text-brand-fg font-medium items-center">Home</Link>
    </div>
  )
}
