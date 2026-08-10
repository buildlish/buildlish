'use client'

import React from 'react'
import { Bot, ChevronDown, Check } from 'lucide-react'
import { useAssistant } from '@buildlish/module-ai/client'

/**
 * AgentSelector — compact dropdown that lets the user pick which
 * agent runs the conversation.
 *
 * The list is dynamic: it comes from GET /api/ai/agents, which reads
 * `ai_agents`. Every module that drops an agent file at
 * `modules/<m>/ai/agents/*.ts` is auto-discovered by SkillRegistry
 * at boot, so this picker grows as modules ship without any UI
 * changes here.
 *
 * Selection persists per conversation (via the useAssistant store),
 * so flipping back to an old chat restores its agent.
 */
export const AgentSelector: React.FC = () => {
  const agents = useAssistant((s) => s.agents)
  const loading = useAssistant((s) => s.agentsLoading)
  const selectedCode = useAssistant((s) => s.selectedAgentCode)
  const setAgentCode = useAssistant((s) => s.setAgentCode)
  const loadAgents = useAssistant((s) => s.loadAgents)

  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)

  // First-mount fetch + click-away to close.
  React.useEffect(() => {
    if (agents.length === 0 && !loading) loadAgents()
  }, [agents.length, loading, loadAgents])

  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const selected = selectedCode ? agents.find((a) => a.code === selectedCode) : null
  const label = selected?.name || (loading ? 'Loading…' : 'Auto agent')

  // Group by sourceModule so the menu is browsable when modules ship
  // multiple agents. Agents with no module fall under "—".
  const grouped = React.useMemo(() => {
    const buckets = new Map<string, typeof agents>()
    for (const a of agents) {
      const key = a.sourceModule || '—'
      const list = buckets.get(key) ?? []
      list.push(a)
      buckets.set(key, list)
    }
    return Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [agents])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 h-7 pl-2 pr-2 rounded-md text-[12px] font-medium text-foreground/75 hover:text-foreground hover:bg-foreground/[0.05] border border-foreground/10 transition-colors"
        title="Pick an agent"
      >
        <Bot className="h-3 w-3 text-foreground/55" />
        <span className="truncate max-w-[8rem]">{label}</span>
        <ChevronDown className="h-3 w-3 text-foreground/45" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 right-0 mt-1 w-72 rounded-lg border border-foreground/10 bg-background shadow-xl py-1 max-h-[60vh] overflow-auto"
        >
          {/* Auto option — fall back to the default agent on the server. */}
          <AgentRow
            label="Auto"
            sub="Let the server pick"
            active={!selectedCode}
            onSelect={() => {
              setAgentCode(null)
              setOpen(false)
            }}
          />

          {agents.length === 0 && !loading && (
            <div className="px-3 py-3 text-[12px] text-foreground/45">
              No agents discovered yet. Drop one at <code>modules/&lt;code&gt;/ai/agents/*.ts</code>.
            </div>
          )}

          {grouped.map(([module, list]) => (
            <div key={module}>
              <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-[0.18em] text-foreground/40 font-semibold">
                {module === '—' ? 'Other' : module}
              </div>
              {list.map((a) => (
                <AgentRow
                  key={a.id}
                  label={a.name}
                  sub={a.description || a.code}
                  active={a.code === selectedCode}
                  onSelect={() => {
                    setAgentCode(a.code)
                    setOpen(false)
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface AgentRowProps {
  label: string
  sub?: string | null
  active: boolean
  onSelect: () => void
}

function AgentRow({ label, sub, active, onSelect }: AgentRowProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      role="option"
      aria-selected={active}
      className="w-full text-left px-3 py-2 hover:bg-foreground/[0.04] flex items-start gap-2"
    >
      <Check
        className={[
          'h-3.5 w-3.5 mt-0.5 shrink-0',
          active ? 'text-foreground/80' : 'text-transparent',
        ].join(' ')}
      />
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground/85 truncate">{label}</div>
        {sub && <div className="text-[11px] text-foreground/55 truncate">{sub}</div>}
      </div>
    </button>
  )
}
