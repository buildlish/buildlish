'use client'

import { Command } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'
import { YahyaMark } from './YahyaMark'

/**
 * AssistantTrigger — the visible affordance to open Yahya.
 *
 * Two variants:
 *   • `floating` (default) — bottom-right fixed pill, used as a fallback
 *     when the host doesn't have a topbar slot.
 *   • `topbar` — compact button intended to be mounted next to the
 *     notification bell / user dropdown in the app shell's topbar.
 *     Same Cmd+K shortcut.
 */
export function AssistantTrigger({ variant = 'floating' }: { variant?: 'floating' | 'topbar' } = {}) {
  const { open, toggle } = useAssistant()

  if (variant === 'topbar') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label="Open Yahya — Cmd+K"
        title="Ask Yahya · ⌘K"
        className="inline-flex items-center gap-2 h-8 pl-1.5 pr-2.5 rounded-md hover:bg-foreground/[0.05] text-foreground/75 hover:text-foreground transition-colors"
      >
        <YahyaMark size={18} />
        <span className="text-sm font-medium hidden md:inline">Ask Yahya</span>
        <span className="hidden lg:inline-flex items-center gap-0.5 text-[10px] text-foreground/45 mono ml-1">
          <Command className="h-2.5 w-2.5" />K
        </span>
      </button>
    )
  }

  if (open) return null
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Open Yahya"
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-full shadow-lg bg-foreground text-background hover:scale-[1.03] transition-transform"
    >
      <YahyaMark size={22} />
      <span className="text-sm font-medium">Ask Yahya</span>
      <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] text-background/70 mono">
        <Command className="h-2.5 w-2.5" />K
      </span>
    </button>
  )
}
