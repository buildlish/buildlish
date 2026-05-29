'use client'

/**
 * PromptHero — Lovable-style centered prompt input.
 *
 * Right now it just routes to /get-started with the prompt as a query
 * string; once the in-app composer is reachable from a public URL
 * (signed-trial flow), wire it to POST directly to /api/ai/compose.
 *
 * Client component on purpose — the input needs state + keyboard
 * shortcuts + the future "stream a preview right here" treatment.
 */
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'

const SUGGESTIONS = [
  'A CRM for my B2B sales team',
  'An admin panel for our internal tools',
  'A customer portal with invoices and tickets',
  'A vendor onboarding tracker with approvals',
  'A dashboard showing this month\'s revenue by region',
]

export function PromptHero() {
  const router = useRouter()
  const [value, setValue] = useState('')

  const submit = (prompt: string) => {
    const trimmed = prompt.trim()
    if (!trimmed) return
    router.push(`/get-started?prompt=${encodeURIComponent(trimmed)}`)
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Prompt textarea */}
      <form
        onSubmit={(e) => { e.preventDefault(); submit(value) }}
        className="group relative rounded-2xl border border-foreground/10 bg-foreground/[0.02] shadow-sm focus-within:border-foreground/30 focus-within:bg-background focus-within:shadow-md transition-all"
      >
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit(value)
            }
          }}
          placeholder="Describe what you want to build…"
          rows={3}
          className="w-full resize-none bg-transparent px-5 py-4 text-base text-foreground placeholder:text-foreground/40 focus:outline-none"
        />
        <div className="flex items-center justify-between px-3 py-2.5 border-t border-foreground/[0.06]">
          <span className="inline-flex items-center gap-1.5 text-xs text-foreground/55">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by your data model — apps come out production-ready
          </span>
          <button
            type="submit"
            disabled={!value.trim()}
            className="btn-brand inline-flex h-9 items-center gap-1.5 px-4 rounded-lg text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
          >
            Build it
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>

      {/* Suggestion chips */}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => submit(s)}
            className="inline-flex h-8 items-center px-3 rounded-full border border-foreground/10 bg-background hover:bg-foreground/[0.04] hover:border-foreground/20 text-xs text-foreground/70 hover:text-foreground transition-all"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
