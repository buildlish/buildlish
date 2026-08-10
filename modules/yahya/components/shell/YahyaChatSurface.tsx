'use client'

import React from 'react'
import { ModeSwitcher } from './ModeSwitcher'
import { YahyaChat } from './YahyaChat'
import { YahyaHeaderMark } from './YahyaMarks'

/**
 * YahyaChatSurface — the full-bleed Yahya-only interaction mode.
 *
 * Replaces the conventional shell (sidebar / breadcrumb / view router)
 * with a single chat surface. Yahya is the entire workspace here;
 * flipping back to "Workspace" via the topbar mode switcher leaves
 * the navigation store untouched so users resume where they were.
 *
 * Composition only — the chat itself lives in <YahyaChat />, which
 * is the single source of truth for Yahya's chat UI everywhere
 * (full mode, Ask tab, future drawer embeds). Surface-level concerns
 * (full-screen scaffolding, topbar, host slots) stay here.
 *
 * `topbarSlot` lets the host inject auth-tied widgets (notifications,
 * user menu) without modules/yahya needing to know about them.
 * `sidebar` forwards through to <YahyaChat /> so a host can render a
 * conversation list on the left.
 */
interface YahyaChatSurfaceProps {
  topbarSlot?: React.ReactNode
  /** Optional left sidebar (conversation history, etc). */
  sidebar?: React.ReactNode
  /** Display name for the personalised hero greeting. Optional —
   *  falls back to a generic prompt when absent. */
  userName?: string
}

export const YahyaChatSurface: React.FC<YahyaChatSurfaceProps> = ({
  topbarSlot,
  sidebar,
  userName,
}) => {
  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Minimal topbar — same height as the workspace shell's header
          so toggling modes doesn't shift the layout vertically. The
          mode switcher is absolutely centered so its position is
          consistent across every shell surface. */}
      <header className="relative flex h-header shrink-0 items-center gap-3 bg-transparent px-[--page-padding-x] md:px-[--page-padding-x-md]">
        <YahyaHeaderMark />

        <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="pointer-events-auto">
            <ModeSwitcher />
          </div>
        </div>

        <div className="ms-auto flex items-center gap-1.5">{topbarSlot}</div>
      </header>

      <YahyaChat sidebar={sidebar} userName={userName} />
    </div>
  )
}
