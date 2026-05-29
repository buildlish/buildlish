'use client'

import { useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'

/**
 * ModelSelector — pill that lets the user pick which configured
 * LlmProvider row (modules/ai/models/LlmProvider.model.ts) handles
 * this conversation. Options are loaded live from GET /api/ai/providers
 * — modules adding new providers (Claude, OpenAI, Ollama, custom) flow
 * through automatically.
 *
 * "Auto" maps to providerId=null, which lets LLMProviderRegistry pick
 * the row tagged defaultFor='reasoning' (or first active row).
 */
export function ModelSelector() {
  const providerId    = useAssistant((s) => s.providerId)
  const providers     = useAssistant((s) => s.providers)
  const loading       = useAssistant((s) => s.providersLoading)
  const setProvider   = useAssistant((s) => s.setProvider)
  const loadProviders = useAssistant((s) => s.loadProviders)

  // Lazy-load on first mount so the panel doesn't request providers
  // before the user opens it.
  useEffect(() => {
    if (providers.length === 0 && !loading) loadProviders()
  }, [providers.length, loading, loadProviders])

  const label = (() => {
    if (providerId === null) {
      const def = providers.find((p) => p.defaultFor === 'reasoning')
      return def ? `Auto · ${def.name}` : 'Auto'
    }
    const chosen = providers.find((p) => p.id === providerId)
    return chosen ? chosen.name : 'Auto'
  })()

  return (
    <div className="relative">
      <select
        value={providerId ?? ''}
        onChange={(e) => setProvider(e.target.value === '' ? null : e.target.value)}
        disabled={loading}
        className="appearance-none text-[11px] text-foreground/65 bg-foreground/[0.04] hover:bg-foreground/[0.07] rounded-md pl-2 pr-6 h-6 cursor-pointer focus:outline-none disabled:opacity-50"
      >
        <option value="">Auto (recommended)</option>
        {providers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}{p.model ? ` · ${p.model}` : ''}
          </option>
        ))}
        {!loading && providers.length === 0 && (
          <option value="" disabled>No providers configured</option>
        )}
      </select>
      <ChevronDown className="absolute right-1 top-1.5 h-3 w-3 text-foreground/45 pointer-events-none" />
      <span className="sr-only">Current model: {label}</span>
    </div>
  )
}
