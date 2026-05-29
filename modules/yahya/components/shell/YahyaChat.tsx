'use client'

import React from 'react'
import {
  ChatStream,
  Composer,
  ArtifactCanvas,
  useAssistant,
} from '@buildlish/module-ai/client'
import { YahyaHeroMark } from './YahyaMarks'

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
}

export const YahyaChat: React.FC<YahyaChatProps> = ({
  sidebar,
  showArtifactCanvas = true,
  emptyHero,
  maxChatWidth = '48rem',
}) => {
  const hasTurns = useAssistant((s) => s.turns.length > 0)
  const currentArtifact = useAssistant((s) => s.currentArtifact)
  const showCanvas = showArtifactCanvas && !!currentArtifact

  return (
    <div className="flex-1 flex min-h-0">
      {sidebar}

      <div className="flex-1 flex flex-col min-h-0">
        {hasTurns ? (
          <ChatColumn maxChatWidth={maxChatWidth} />
        ) : (
          emptyHero ?? <YahyaEmptyHero maxChatWidth={maxChatWidth} />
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

/**
 * The default empty state. The composer here is the SAME shared
 * `<Composer />` used in the active chat path — no duplicated input
 * markup. It just sits inside a centered hero card so the surface
 * doesn't feel barren before the first message.
 */
function YahyaEmptyHero({ maxChatWidth }: { maxChatWidth: string }) {
  return (
    // Anchored a bit above visual center — perfectly-centered feels
    // bottom-heavy once the topbar is in. Roughly a Brain / ChatGPT
    // proportion: hero ~30% from the top.
    <div className="flex-1 flex flex-col items-center px-6 pt-[14vh] pb-12 overflow-auto">
      <div className="w-full" style={{ maxWidth: maxChatWidth }}>
        <div className="text-center mb-6">
          <YahyaHeroMark />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">
            Yahya
            <span className="text-foreground/40 text-xs align-super ml-1 font-normal">
              TM
            </span>
          </h1>
          <p className="mt-2 text-foreground/55 text-sm leading-relaxed max-w-md mx-auto">
            Just ask. I'll open views, run workflows, fill forms, and act on your behalf.
          </p>
        </div>

        {/* Same composer used in the active chat path. No duplication. */}
        <Composer />

        <p className="mt-5 text-center text-[11px] text-foreground/40">
          Tip — switch to{' '}
          <span className="text-foreground/70 font-medium">Workspace</span>{' '}
          in the topbar to mix the assistant with hands-on UI.
        </p>
      </div>
    </div>
  )
}
