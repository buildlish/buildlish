'use client'

import React from 'react'
import { PenSquare, GraduationCap, Code2, Workflow, Search } from 'lucide-react'
import {
  ChatStream,
  Composer,
  ArtifactCanvas,
  useAssistant,
} from '@buildlish/module-ai/client'
import { YahyaPetalIcon } from './YahyaMarks'
import { AgentSelector } from './AgentSelector'

/**
 * YahyaChat — the single reusable Yahya chat surface.
 *
 * One component used by every Yahya entry point (full-bleed mode,
 * the Yahya app's Ask tab, any future drawer/dialog embed) so:
 *   1. The composer + stream behave identically everywhere.
 *   2. There's a single home for evolution (new send affordances,
 *      voice, agent picker, @-mentions, etc).
 *   3. Bug fixes land in one place.
 *
 * Composition only — the actual chat plumbing lives in the shared
 * `ChatStream` + `Composer` + `useAssistant` exports from
 * `@buildlish/module-ai/client`. This file is purely Yahya-flavoured
 * branding + layout (empty hero, max-width capping, optional artifact
 * canvas, optional left sidebar slot).
 *
 * Props
 * ─────
 *   • `sidebar` — when set, rendered on the LEFT (conversation list,
 *     etc). Optional; the surface lays out fine without it.
 *
 *   • `showArtifactCanvas` (default true) — turn off when the parent
 *     wants a chat-only embed (e.g. a sheet that's narrower than the
 *     canvas).
 *
 *   • `emptyHero` — override the centered empty state. Defaults to
 *     the Yahya petal + tagline; pass your own to brand a sub-surface
 *     (e.g. an in-app "Set up your data" coachmark).
 *
 *   • `maxChatWidth` (default '48rem' / 3xl) — caps reading width so
 *     long lines stay scannable. Mobile collapses to full width.
 */
export interface YahyaChatProps {
  sidebar?: React.ReactNode
  showArtifactCanvas?: boolean
  emptyHero?: React.ReactNode
  maxChatWidth?: string
  /** When false, hide the agent picker in the chat toolbar. Default true. */
  showAgentSelector?: boolean
  /** Extra controls rendered next to the agent picker (e.g. model selector). */
  toolbarRight?: React.ReactNode
  /** Display name woven into the empty-state greeting. Optional. */
  userName?: string
}

export const YahyaChat: React.FC<YahyaChatProps> = ({
  sidebar,
  showArtifactCanvas = true,
  emptyHero,
  maxChatWidth = '48rem',
  showAgentSelector = true,
  toolbarRight,
  userName,
}) => {
  const hasTurns = useAssistant((s) => s.turns.length > 0)
  const currentArtifact = useAssistant((s) => s.currentArtifact)
  const showCanvas = showArtifactCanvas && !!currentArtifact

  return (
    <div className="flex-1 flex min-h-0">
      {sidebar}

      <div className="flex-1 flex flex-col min-h-0">
        {(showAgentSelector || toolbarRight) && (
          <div className="flex items-center justify-end gap-2 px-4 py-2 border-b border-foreground/[0.06]">
            {showAgentSelector && <AgentSelector />}
            {toolbarRight}
          </div>
        )}
        {hasTurns ? (
          <ChatColumn maxChatWidth={maxChatWidth} />
        ) : (
          emptyHero ?? <YahyaEmptyHero maxChatWidth={maxChatWidth} userName={userName} />
        )}
      </div>

      {showCanvas && (
        <aside className="hidden lg:flex w-[560px] xl:w-[640px] border-l border-foreground/10 bg-foreground/[0.015] flex-col min-h-0">
          <ArtifactCanvas artifact={currentArtifact!} />
        </aside>
      )}
    </div>
  )
}

// ── Active chat column ─────────────────────────────────────────────

function ChatColumn({ maxChatWidth }: { maxChatWidth: string }) {
  return (
    <>
      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="h-full mx-auto w-full" style={{ maxWidth: maxChatWidth }}>
          <ChatStream />
        </div>
      </div>
      <div className="mx-auto w-full" style={{ maxWidth: maxChatWidth }}>
        <Composer />
      </div>
    </>
  )
}

// ── Empty state hero ───────────────────────────────────────────────

interface YahyaEmptyHeroProps {
  maxChatWidth: string
  userName?: string
}

/**
 * The default empty state. The composer here is the SAME shared
 * `<Composer />` used in the active chat path — no duplicated input
 * markup. It just sits inside a centered hero card so the surface
 * doesn't feel barren before the first message.
 *
 * Layout takes its cues from Claude's chat surface: a single-line
 * inline greeting (small petal mark + heading), composer below, and a
 * row of quick-action chips beneath the composer. The earlier
 * vertically-stacked "mark + title + subtitle + composer + tip"
 * design felt monumentally branded; the inline form lets the surface
 * read as a tool the user is about to use rather than a landing page.
 */
function YahyaEmptyHero({ maxChatWidth, userName }: YahyaEmptyHeroProps) {
  const greeting = userName ? `Welcome back, ${userName}.` : 'How can I help today?'
  return (
    <div className="flex-1 flex flex-col items-center px-6 pt-[16vh] pb-12 overflow-auto">
      <div className="w-full" style={{ maxWidth: maxChatWidth }}>
        {/* Inline mark + heading — a single row instead of a stacked
            hero block. Tracks Claude's "✷ <name> returns!" pattern. */}
        <div className="flex items-center justify-center gap-3 mb-7">
          <YahyaPetalIcon className="text-[28px]" />
          <h1 className="text-[28px] font-medium tracking-tight text-foreground/90">
            {greeting}
          </h1>
        </div>

        {/* Same composer used in the active chat path. No duplication. */}
        <Composer />

        <QuickActions />
      </div>
    </div>
  )
}

interface QuickAction {
  label: string
  icon: React.ComponentType<{ className?: string }>
  /** Sent verbatim to the composer when the chip is clicked. */
  prompt: string
}

const QUICK_ACTIONS: QuickAction[] = [
  { label: 'Write',    icon: PenSquare,      prompt: 'Help me draft ' },
  { label: 'Learn',    icon: GraduationCap,  prompt: 'Explain ' },
  { label: 'Code',     icon: Code2,          prompt: 'Write code that ' },
  { label: 'Workflow', icon: Workflow,       prompt: 'Build a workflow that ' },
  { label: 'Find',     icon: Search,         prompt: 'Find ' },
]

/**
 * Capability chips beneath the composer. These describe what Yahya
 * can DO (write/learn/code/...) — they are NOT installed-app
 * shortcuts, which is the distinction the host launcher's removed
 * "Quick" chips violated. Clicking one seeds the composer with a
 * starter prompt so the user can keep typing instead of hitting a
 * blank textarea.
 */
function QuickActions() {
  const send = useAssistant((s) => s.send)
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {QUICK_ACTIONS.map(({ label, icon: Icon, prompt }) => (
        <button
          key={label}
          type="button"
          onClick={() => send(prompt)}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-foreground/10 bg-foreground/[0.03] hover:bg-foreground/[0.06] text-foreground/75 hover:text-foreground text-[12.5px] font-medium transition-colors"
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  )
}
