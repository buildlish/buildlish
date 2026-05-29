'use client'

import React, { useState } from 'react'
import {
  Sparkles, MessageSquare, Plug, UserCheck, MessagesSquare,
  Workflow, ListChecks,
} from 'lucide-react'
import { useNavigationStore } from '@/stores/navigation'
import { openAssistant } from '@buildlish/module-ai/client'
import type { PageProps } from '@/lib/pageRegistry'
import { YahyaChat } from '../shell/YahyaChat'

export const fullPage = true

/**
 * yahya_assistant — the Yahya app landing page.
 *
 * Two top-level surfaces the user can switch between:
 *
 *   • Ask — the shared <YahyaChat /> surface. Same component used by
 *     full Yahya mode (YahyaChatSurface) so the composer, hero,
 *     streaming, and artifacts behave identically here.
 *
 *   • UI  — the existing channel admin (Channels / Identities /
 *     Conversations / Messages). Cards link straight to those menu
 *     items so the user can configure the messaging gateway when
 *     they prefer hands-on management to talking to Yahya.
 */
const YahyaAssistantPage: React.FC<PageProps> = () => {
  const [tab, setTab] = useState<'ask' | 'ui'>('ask')

  return (
    <div className="h-full flex flex-col bg-background">
      <Tabs value={tab} onChange={setTab} />
      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 'ask' ? <YahyaChat /> : <UIPanel />}
      </div>
    </div>
  )
}

export default YahyaAssistantPage

// ── Tabs ────────────────────────────────────────────────────────────

function Tabs({
  value, onChange,
}: { value: 'ask' | 'ui'; onChange: (v: 'ask' | 'ui') => void }) {
  return (
    <div className="flex items-center gap-1 px-6 pt-4 pb-3 border-b border-foreground/[0.06]">
      <TabBtn active={value === 'ask'} onClick={() => onChange('ask')} icon={<Sparkles className="h-3.5 w-3.5" />}>
        Ask Yahya
      </TabBtn>
      <TabBtn active={value === 'ui'} onClick={() => onChange('ui')} icon={<ListChecks className="h-3.5 w-3.5" />}>
        UI
      </TabBtn>
    </div>
  )
}

function TabBtn({
  active, onClick, icon, children,
}: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm transition-colors',
        active
          ? 'bg-foreground/[0.06] text-foreground font-medium'
          : 'text-foreground/55 hover:text-foreground hover:bg-foreground/[0.04]',
      ].join(' ')}
    >
      {icon}
      {children}
    </button>
  )
}

// ── UI tab — channels admin landing ─────────────────────────────────

const UI_TILES: Array<{
  code: string
  name: string
  description: string
  icon: React.ReactNode
}> = [
  { code: 'yahya_channels',      name: 'Channels',      description: 'Connected platforms (Slack, WhatsApp, Telegram, email, webhooks).', icon: <Plug className="h-4 w-4" /> },
  { code: 'yahya_identities',    name: 'Identities',    description: 'Verified links between platform users and Buildlish users.', icon: <UserCheck className="h-4 w-4" /> },
  { code: 'yahya_conversations', name: 'Conversations', description: 'Per-peer threads with agent memory.', icon: <MessagesSquare className="h-4 w-4" /> },
  { code: 'yahya_messages',      name: 'Messages',      description: 'Inbound + outbound message audit trail.', icon: <MessageSquare className="h-4 w-4" /> },
]

function UIPanel() {
  const navigateToMenu = useNavigationStore((s) => s.navigateToMenu)

  return (
    <div className="h-full overflow-auto">
      <div className="px-6 py-8 max-w-4xl mx-auto">
        <div className="mb-6">
          <h2 className="text-lg font-semibold">Channel Admin</h2>
          <p className="text-sm text-foreground/55 mt-1">
            Manage the messaging surfaces Yahya routes through. Use Ask if you'd rather configure these by talking to Yahya.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {UI_TILES.map((t) => (
            <button
              key={t.code}
              type="button"
              onClick={() => navigateToMenu(t.code)}
              className="text-left rounded-xl border border-foreground/10 hover:border-foreground/25 hover:bg-foreground/[0.03] transition-colors p-4"
            >
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-lg bg-foreground/[0.05] flex items-center justify-center text-foreground/70">
                  {t.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t.name}</div>
                  <div className="text-[12px] text-foreground/55 mt-0.5 leading-snug">
                    {t.description}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Quick suggestion cards — these used to live above the
            composer; now they belong with the UI tab so they don't
            distract the chat surface. Each one opens the docked
            AssistantPanel pre-filled with the prompt. */}
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-foreground/80 mb-2">Quick prompts</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SuggestionCard
              icon={<Sparkles className="h-3.5 w-3.5" />}
              title="Brainstorm"
              sub="ideas for new projects"
              prompt="Brainstorm ideas for new projects based on my workspace data."
            />
            <SuggestionCard
              icon={<Workflow className="h-3.5 w-3.5" />}
              title="Build workflow"
              sub="from a description"
              prompt="Help me build a workflow. Ask me what trigger and outcome I want."
            />
            <SuggestionCard
              icon={<MessageSquare className="h-3.5 w-3.5" />}
              title="Draft message"
              sub="to a customer / team"
              prompt="Draft a message I can send. Ask me the audience and goal."
            />
            <SuggestionCard
              icon={<ListChecks className="h-3.5 w-3.5" />}
              title="Summarise"
              sub="what changed today"
              prompt="Summarise what changed in my workspace today."
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function SuggestionCard({
  icon, title, sub, prompt,
}: { icon: React.ReactNode; title: string; sub: string; prompt: string }) {
  return (
    <button
      type="button"
      onClick={() => openAssistant({ withMessage: prompt })}
      className="text-left rounded-xl border border-foreground/10 hover:border-foreground/25 hover:bg-foreground/[0.03] transition-colors p-3"
    >
      <span className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-foreground/[0.05] text-foreground/65 text-[11px] mb-2">
        {icon}
        {title}
      </span>
      <div className="text-[12px] text-foreground/55 leading-snug">
        {sub}
      </div>
    </button>
  )
}
