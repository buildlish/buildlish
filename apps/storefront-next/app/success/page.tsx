import Link from 'next/link'
import { Check } from 'lucide-react'

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams
  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-600 inline-flex items-center justify-center mb-4">
        <Check className="h-7 w-7" />
      </div>
      <h1 className="text-3xl font-bold">Thanks for your order</h1>
      {order && <p className="mt-2 text-sm text-[color:var(--muted)] font-mono">Order #{order.slice(0, 8)}</p>}
      <p className="mt-4 text-[color:var(--muted)]">We&apos;ve emailed you a receipt. You can track this order in your account.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/account" className="px-4 h-10 rounded-lg border border-[color:var(--border)] inline-flex items-center font-medium">Track order</Link>
        <Link href="/products" className="px-4 h-10 rounded-lg bg-brand text-brand-fg inline-flex items-center font-medium">Keep shopping</Link>
      </div>
    </div>
  )
}
