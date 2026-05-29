'use client'

/**
 * WaitlistForm — email + optional "what would you build first" textarea.
 * Posts to /api/waitlist which appends to a local JSON store. Replace
 * the API handler with Mailchimp / Loops / Resend Audiences when ready.
 *
 * `variant="inline"` is the compact 1-line layout (email + button only),
 * used in the nav and at the bottom of the Pillars section.
 * `variant="full"` includes the prompt textarea and is used as the big
 * CTA at the bottom of the page.
 */
import { useState, type FormEvent } from 'react'
import { AURORA } from '@/lib/brand'

interface WaitlistFormProps {
  variant?: 'inline' | 'full'
  prefillPrompt?: string
}

type Status = 'idle' | 'loading' | 'success' | 'error'

export function WaitlistForm({ variant = 'full', prefillPrompt }: WaitlistFormProps) {
  const [email, setEmail]   = useState('')
  const [prompt, setPrompt] = useState(prefillPrompt ?? '')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError]   = useState<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim()) return
    setStatus('loading')
    setError(null)

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), prompt: prompt.trim() }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Something went wrong. Please try again.')
      }
      setStatus('success')
    } catch (err: unknown) {
      setStatus('error')
      setError((err as Error).message)
    }
  }

  if (status === 'success') {
    return <SuccessCard email={email} />
  }

  if (variant === 'inline') {
    return (
      <form onSubmit={onSubmit} className="flex gap-2 w-full max-w-md">
        <input
          type="email"
          name="email"
          required
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={status === 'loading'}
          className="flex-1 h-11 px-4 rounded-lg border border-foreground/15 bg-background text-sm placeholder:text-foreground/40 focus:outline-none focus:border-foreground/40 focus:ring-2 focus:ring-foreground/[0.06] transition-all disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={status === 'loading' || !email.trim()}
          className="btn-brand inline-flex h-11 items-center px-5 rounded-lg font-medium text-sm shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {status === 'loading' ? 'Joining…' : 'Join waitlist'}
        </button>
        {error && <p className="absolute mt-14 text-xs text-red-600">{error}</p>}
      </form>
    )
  }

  // Full variant — email + prompt textarea + submit
  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-xl mx-auto group rounded-2xl border border-foreground/10 bg-background shadow-lg overflow-hidden"
    >
      <div className="p-1.5">
        <input
          type="email"
          name="email"
          required
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={status === 'loading'}
          className="w-full h-12 px-4 rounded-xl bg-foreground/[0.02] text-base placeholder:text-foreground/45 focus:outline-none focus:bg-background focus:ring-2 focus:ring-foreground/[0.08] transition-all"
        />
        <textarea
          name="prompt"
          rows={2}
          placeholder="Optional: what would you build first? e.g. a CRM for my B2B sales team"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={status === 'loading'}
          className="mt-1.5 w-full px-4 py-3 rounded-xl bg-foreground/[0.02] text-sm placeholder:text-foreground/40 resize-none focus:outline-none focus:bg-background focus:ring-2 focus:ring-foreground/[0.08] transition-all"
        />
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-foreground/[0.06] bg-foreground/[0.015]">
        <p className="text-[11px] text-foreground/55">
          <span className="inline-flex h-1.5 w-1.5 rounded-full mr-1.5 align-middle" style={{ background: AURORA.coral }} />
          We'll email you the moment access opens — no spam, no marketing list resale.
        </p>
        <button
          type="submit"
          disabled={status === 'loading' || !email.trim()}
          className="btn-brand inline-flex h-10 items-center px-5 rounded-lg font-medium text-sm shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {status === 'loading' ? 'Joining…' : 'Join the waitlist'}
        </button>
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-100 text-xs text-red-600">{error}</div>
      )}
    </form>
  )
}

function SuccessCard({ email }: { email: string }) {
  return (
    <div className="w-full max-w-xl mx-auto rounded-2xl border-2 p-6 text-center relative overflow-hidden"
         style={{ borderColor: AURORA.coral, background: `linear-gradient(135deg, ${AURORA.coral}10, transparent 60%)` }}>
      <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full blur-3xl opacity-30 pointer-events-none"
           style={{ backgroundColor: AURORA.coral }} />
      <div className="relative">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-full text-white text-xl font-bold mb-3"
             style={{ background: AURORA.coral }}>
          ✓
        </div>
        <h3 className="text-lg font-semibold tracking-tight">You're on the list.</h3>
        <p className="mt-2 text-sm text-foreground/65">
          We'll email <span className="font-medium text-foreground">{email}</span> the moment access opens.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-foreground/55">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.mint }} />
            No spam
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.marigold }} />
            One launch email
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.iris }} />
            Unsubscribe any time
          </span>
        </div>
      </div>
    </div>
  )
}
