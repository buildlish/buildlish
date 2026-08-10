'use client'

import React from 'react'
import { FileText, Search, CheckCircle2, XCircle, Clock } from 'lucide-react'

/**
 * TemplatePicker — UI dropdown shown in the conversation composer
 * when the 24h window has expired (or when the user explicitly
 * chooses "Use template").
 *
 * Loads `/api/whatsapp/templates?channelId=…&status=approved` and
 * lets the user pick one, fill in any `{{n}}` variables, then
 * submit. The pick is materialised as an outbound Message with
 * `metadata.templateName` + `metadata.templateLanguage` +
 * `metadata.templateVariables` so the WhatsAppMetaAdapter knows
 * to send via the template endpoint instead of plain text.
 *
 * Quality-score badge (green / yellow / red) helps the user avoid
 * sending degraded templates.
 */
interface Props {
  channelId: string
  /** Pre-filter to a known purpose ('onboarding', 'shipping', 'reminder'). */
  purpose?: string
  onPick: (payload: {
    templateName: string
    templateLanguage: string
    templateVariables: Record<string, string>
    previewBody: string
  }) => void
  onCancel: () => void
}

interface Template {
  id: string
  name: string
  category: string
  language: string
  status: string
  qualityScore: string
  componentsJson: any[]
  purpose?: string | null
}

export const TemplatePicker: React.FC<Props> = ({ channelId, purpose, onPick, onCancel }) => {
  const [templates, setTemplates] = React.useState<Template[]>([])
  const [query, setQuery] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [selected, setSelected] = React.useState<Template | null>(null)
  const [variables, setVariables] = React.useState<Record<string, string>>({})

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    void fetch(
      `/api/whatsapp/templates?channelId=${encodeURIComponent(channelId)}&status=approved`,
      { headers: authHeaders() },
    )
      .then((r) => r.json())
      .then((rows) => {
        if (cancelled) return
        const list = Array.isArray(rows) ? rows : []
        const filtered = purpose ? list.filter((t) => t.purpose === purpose) : list
        setTemplates(filtered)
      })
      .catch(() => { if (!cancelled) setTemplates([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [channelId, purpose])

  const filtered = query
    ? templates.filter((t) =>
        (t.name || '').toLowerCase().includes(query.toLowerCase()) ||
        (t.purpose || '').toLowerCase().includes(query.toLowerCase()),
      )
    : templates

  // Build variable inputs from the body component.
  const placeholders = React.useMemo(() => {
    if (!selected) return [] as string[]
    const body = (selected.componentsJson || []).find((c: any) => c?.type === 'BODY')
    const text = String(body?.text || '')
    const found = new Set<string>()
    const re = /\{\{(\d+)\}\}/g
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) found.add(m[1])
    return Array.from(found).sort((a, b) => Number(a) - Number(b))
  }, [selected])

  const previewBody = React.useMemo(() => {
    if (!selected) return ''
    const body = (selected.componentsJson || []).find((c: any) => c?.type === 'BODY')
    let text = String(body?.text || '')
    for (const ph of placeholders) {
      text = text.replaceAll(`{{${ph}}}`, variables[ph] || `{{${ph}}}`)
    }
    return text
  }, [selected, placeholders, variables])

  const canSubmit = !!selected && placeholders.every((p) => (variables[p] || '').trim().length > 0)

  return (
    <div className="border border-foreground/15 rounded-lg bg-background shadow-xl w-[420px]">
      <div className="px-3 py-2 border-b border-foreground/[0.06] flex items-center gap-2">
        <FileText className="h-3.5 w-3.5 text-foreground/55" />
        <span className="text-[12px] font-medium text-foreground/85">Pick a template</span>
        <span className="text-[10.5px] text-foreground/45 ms-auto">
          Outside the 24h window
        </span>
      </div>

      {!selected ? (
        <>
          <div className="p-2 border-b border-foreground/[0.06]">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/40" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates"
                className="w-full h-8 pl-8 pr-2 rounded-md bg-foreground/[0.05] text-xs focus:bg-background focus:border-foreground/15 focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-72 overflow-auto p-1">
            {loading && <div className="p-3 text-[12px] text-foreground/55">Loading…</div>}
            {!loading && filtered.length === 0 && (
              <div className="p-3 text-[12px] text-foreground/55 flex items-center gap-1.5">
                <XCircle className="h-3 w-3" />
                No approved templates. Author one in the Templates view.
              </div>
            )}
            {filtered.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelected(t)}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-foreground/[0.05]"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] font-medium text-foreground/85 truncate">{t.name}</span>
                  <QualityBadge q={t.qualityScore} />
                  <span className="text-[10px] text-foreground/45 ms-auto">{t.language}</span>
                </div>
                <div className="text-[10.5px] text-foreground/55">{t.category}{t.purpose ? ` · ${t.purpose}` : ''}</div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[12px] font-medium text-foreground/85">{selected.name}</span>
            <QualityBadge q={selected.qualityScore} />
            <button
              type="button"
              onClick={() => { setSelected(null); setVariables({}) }}
              className="ms-auto text-[11px] text-foreground/55 hover:text-foreground hover:underline"
            >
              Back
            </button>
          </div>
          {placeholders.map((p) => (
            <div key={p}>
              <label className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/55">
                Variable {p}
              </label>
              <input
                type="text"
                value={variables[p] || ''}
                onChange={(e) => setVariables((v) => ({ ...v, [p]: e.target.value }))}
                placeholder={`{{${p}}}`}
                className="mt-0.5 w-full h-8 px-2 rounded-md bg-foreground/[0.04] text-[12.5px] border border-transparent focus:bg-background focus:border-foreground/15 focus:outline-none"
              />
            </div>
          ))}
          <div className="border-t border-foreground/[0.06] pt-2">
            <div className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/55 mb-1">
              Preview
            </div>
            <div className="text-[12.5px] text-foreground/85 whitespace-pre-wrap bg-foreground/[0.03] rounded-md p-2">
              {previewBody}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => onPick({
                templateName: selected.name,
                templateLanguage: selected.language,
                templateVariables: variables,
                previewBody,
              })}
              className="h-8 px-3 rounded-md bg-foreground text-background text-[12px] font-medium disabled:opacity-40"
            >
              Send template
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="h-8 px-3 rounded-md text-[12px] text-foreground/65 hover:text-foreground hover:bg-foreground/[0.05]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const QualityBadge: React.FC<{ q: string }> = ({ q }) => {
  if (q === 'green') return <CheckCircle2 className="h-3 w-3 text-emerald-500" />
  if (q === 'yellow') return <Clock className="h-3 w-3 text-amber-500" />
  if (q === 'red') return <XCircle className="h-3 w-3 text-red-500" />
  return null
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
