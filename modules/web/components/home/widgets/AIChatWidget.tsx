/**
 * AIChatWidget — inline ComposerChat on the home screen.
 *
 * Renders the existing Mosaic-protocol chat inside a collapsible card.
 * Default state is collapsed (a one-line "Ask anything…" prompt);
 * clicking expands the full chat. Operators can set `defaultOpen: true`
 * in the layout config to make a tenant lean AI-first by default.
 *
 * ComposerChat pulls @buildlish/core's runtime barrel (which re-exports
 * server-only modules like database/queue/etc), so we lazy-load it
 * with React.lazy + Suspense. Two wins:
 *   • the home's initial bundle stays small and React mounts fast
 *   • collapsed cards never touch ComposerChat code at all
 */
import React, { Suspense, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'
import type { HomeWidgetProps } from '@/core/HomeRegistry'

// Lazy import — the chunk is only fetched the first time the user
// expands the widget. Falls back to a small loader while it streams in.
const ComposerChat = React.lazy(() =>
  import('@/components/composer').then((m) => ({ default: m.ComposerChat })),
)

export interface AIChatConfig {
  /** Open the full chat on mount. */
  defaultOpen?: boolean
  /** Collapsed-state prompt. */
  prompt?: string
  /** Heading shown above the chat when open. */
  heading?: string
  /** Hide the collapse toggle (always open). */
  alwaysOpen?: boolean
}

export const AIChatWidget: React.FC<HomeWidgetProps> = ({ token, config }) => {
  const c = (config || {}) as AIChatConfig
  const [open, setOpen] = useState(!!c.defaultOpen || !!c.alwaysOpen)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-xl overflow-hidden shadow-xs"
    >
      <button
        type="button"
        onClick={() => !c.alwaysOpen && setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-start"
        aria-expanded={open}
        disabled={!!c.alwaysOpen}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 shadow-sm">
          <Sparkles className="h-4 w-4 text-white" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium tracking-tight">
            {c.heading ?? 'Ask AI'}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {open ? 'Live chat — Mosaic UI streams back in line' : (c.prompt ?? 'Ask anything — "Show me overdue invoices", "Draft an email to the sales team"…')}
          </p>
        </div>
        {!c.alwaysOpen && (
          open ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
               : <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-border/60"
          >
            <div className="h-[480px]">
              <Suspense fallback={
                <div className="h-full flex items-center justify-center text-muted-foreground gap-2 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading AI chat…
                </div>
              }>
                <ComposerChat token={token} />
              </Suspense>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
