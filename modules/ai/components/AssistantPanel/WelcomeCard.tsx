'use client'

/**
 * WelcomeCard — empty-state surface shown before the first turn.
 *
 * **No hardcoded suggestions.** Every section + prompt comes from
 * `GET /api/ai/starter-prompts`, which is fed by the
 * `StarterPromptRegistry`. Modules contribute via
 * `modules/{code}/ai/prompts.ts`. Zero contributors → the card
 * renders just the hero with no suggestion list, which is the
 * correct empty state.
 *
 * The hero copy itself is intentionally generic; product surfaces
 * that want a branded greeting pass `title` / `subtitle` as props
 * (e.g. AssistantPanel pulls them from i18n or the active brand).
 */
import { useEffect, useState } from 'react'
import {
  Sparkles, Search, Wrench, FileText, Workflow, Plug, Star, Zap, Lightbulb,
  MessageSquare, BarChart3, Box,
} from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'
import { YahyaMark } from './YahyaMark'
import { AURORA, YAHYA_GRADIENT } from './tokens'

/** Lucide icon name → component. Modules pass icon as a string in
 *  their prompts.ts so the registry payload stays JSON-clean; the
 *  panel resolves it here. Unknown names fall through to MessageSquare. */
const ICONS: Record<string, typeof Sparkles> = {
  sparkles: Sparkles,
  search: Search,
  wrench: Wrench,
  'file-text': FileText,
  workflow: Workflow,
  plug: Plug,
  star: Star,
  zap: Zap,
  lightbulb: Lightbulb,
  'message-square': MessageSquare,
  'bar-chart': BarChart3,
  box: Box,
}

/** Per-section icon background hue cycle. Stable across sections so
 *  the same section always gets the same colour without modules
 *  having to specify it. */
const HUE_CYCLE: Array<keyof typeof AURORA> = ['coral', 'marigold', 'mint', 'iris']

interface StarterPrompt {
  id: string
  label: string
  section: string
  icon?: string
  badge?: 'New' | 'Beta'
}

interface Section {
  section: string
  items: StarterPrompt[]
}

interface WelcomeCardProps {
  name?: string
  /** Hero title. Defaults to a brand-neutral string. */
  title?: string
  /** Hero subtitle. Defaults to a brand-neutral string. */
  subtitle?: string
}

export function WelcomeCard({ name, title, subtitle }: WelcomeCardProps) {
  const sections = useStarterPrompts()
  // When the host shell publishes the current view via attachContext
  // (e.g. user is on "Contacts"), swap the greeting to mention it so
  // the empty state feels live rather than generic.
  const context = useAssistant((s) => s.attachedContext)
  const contextLabel = context?.label || null
  const greeting =
    title ??
    (contextLabel
      ? (name ? `Hi ${name} — how can I help with ${contextLabel}?` : `How can I help with ${contextLabel}?`)
      : (name ? `Hi ${name} — how can I help?` : 'How can I help?'))
  const blurb = subtitle ?? 'Ask anything about your data. I run on the workflows, integrations, and tools your team has connected.'

  return (
    <div className="space-y-4">
      {/* Hero — copy is brand-neutral by default; AssistantPanel
          overrides via props when a tenant brand is active. Padding
          trimmed (p-4) and mark inlined next to the greeting so the
          card reads as a single header block rather than a tall
          stacked banner that dominates the empty state. */}
      <div
        className="relative overflow-hidden rounded-2xl p-4 text-white"
        style={{ background: 'linear-gradient(135deg, #0F0B1F 0%, #261447 60%, #4C1D95 100%)' }}
      >
        <div
          aria-hidden
          className="absolute -top-8 -right-8 h-32 w-32 rounded-full blur-3xl opacity-50"
          style={{ background: YAHYA_GRADIENT }}
        />
        <div className="relative flex items-start gap-3">
          <YahyaMark size={22} />
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-semibold tracking-tight leading-snug">
              {greeting}
            </h3>
            <p className="mt-1 text-[12.5px] text-white/65 leading-relaxed">
              {blurb}
            </p>
          </div>
        </div>
      </div>

      {/* Suggestions are rendered only when at least one module
          contributed prompts. Until then the welcome state is
          intentionally quiet — no fake suggestions. */}
      {sections.length > 0 && (
        <div className="space-y-4">
          {sections.map((section, idx) => (
            <SuggestionGroup
              key={section.section}
              section={section}
              hue={HUE_CYCLE[idx % HUE_CYCLE.length]!}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function SuggestionGroup({
  section,
  hue,
}: {
  section: Section
  hue: keyof typeof AURORA
}) {
  const send = useAssistant((s) => s.send)
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.18em] text-foreground/45 font-semibold mb-2 px-1">
        {section.section}
      </p>
      <div className="space-y-1">
        {section.items.map((item) => {
          const Icon = (item.icon && ICONS[item.icon]) || MessageSquare
          const bg = AURORA[hue]
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => send(item.label)}
              className="w-full flex items-center gap-2.5 h-9 px-2.5 rounded-lg hover:bg-foreground/[0.04] transition-colors text-left group"
            >
              <span
                className="h-6 w-6 rounded-md flex items-center justify-center text-white flex-shrink-0"
                style={{ background: bg }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="text-[13px] text-foreground/85 truncate">{item.label}</span>
              {item.badge && (
                <span
                  className="ml-auto text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded"
                  style={{ background: `${AURORA.iris}1A`, color: AURORA.iris }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Fetches sections from the gateway. Cached for the session lifetime
 * via the component-local state — the registry only changes when
 * modules are installed/uninstalled, which already triggers a full
 * gateway reload, so there's no benefit to revalidating per render.
 *
 * On 404 / network error returns an empty array. That's the intended
 * fallback — no fake suggestions, ever.
 */
function useStarterPrompts(): Section[] {
  const [sections, setSections] = useState<Section[]>([])
  useEffect(() => {
    let cancelled = false
    fetch('/api/ai/starter-prompts')
      .then((r) => (r.ok ? r.json() : { ok: false }))
      .then((json) => {
        if (cancelled) return
        if (json?.ok && Array.isArray(json.data?.sections)) {
          setSections(json.data.sections)
        }
      })
      .catch(() => { /* graceful empty */ })
    return () => { cancelled = true }
  }, [])
  return sections
}
