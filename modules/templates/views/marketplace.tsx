'use client'

import React from 'react'
import { Sparkles, Check, AlertCircle, Loader2, X, Search } from 'lucide-react'

/**
 * TemplateMarketplaceView — full-page browse + install UI.
 *
 *  Left rail   — search + vertical filter
 *  Centre grid — published templates as cards
 *  Right panel — selected template detail + install button
 *
 * Install flow:
 *  1. Click "Install" — POST /api/templates/<code>/install
 *  2. Stream / poll the TemplateRun for progress
 *  3. Show step-by-step checkmarks as the installer reports back
 *  4. On success, jump the user to their new dashboard
 *
 * Yahya can author + install from chat alongside this UI — both
 * call the same TemplateInstaller service.
 */
interface Template {
  id: string
  code: string
  name: string
  summary?: string
  description?: string
  vertical?: string
  icon?: string
  color?: string
  modules?: string[]
  installCount?: number
  tags?: string[]
  status: string
}

export const TemplateMarketplaceView: React.FC = () => {
  const [templates, setTemplates] = React.useState<Template[]>([])
  const [filter, setFilter] = React.useState('')
  const [selected, setSelected] = React.useState<Template | null>(null)
  const [detail, setDetail] = React.useState<any | null>(null)
  const [installing, setInstalling] = React.useState(false)
  const [installResult, setInstallResult] = React.useState<any | null>(null)

  React.useEffect(() => {
    let cancelled = false
    void fetch('/api/templates/templates', { headers: authHeaders() })
      .then((r) => r.json())
      .then((rows) => { if (!cancelled) setTemplates(Array.isArray(rows) ? rows : []) })
      .catch(() => { if (!cancelled) setTemplates([]) })
    return () => { cancelled = true }
  }, [])

  React.useEffect(() => {
    if (!selected) { setDetail(null); return }
    void fetch(`/api/templates/templates/${selected.code}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then(setDetail)
      .catch(() => setDetail(null))
  }, [selected?.code])

  const filtered = filter
    ? templates.filter((t) =>
        t.name.toLowerCase().includes(filter.toLowerCase()) ||
        (t.vertical || '').toLowerCase().includes(filter.toLowerCase()) ||
        (t.tags || []).some((x) => x.toLowerCase().includes(filter.toLowerCase())))
    : templates

  const verticals = Array.from(new Set(templates.map((t) => t.vertical).filter(Boolean))) as string[]

  const install = async () => {
    if (!selected) return
    setInstalling(true)
    setInstallResult(null)
    try {
      const res = await fetch(`/api/templates/templates/${selected.code}/install`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({}),
      })
      const json = await res.json()
      setInstallResult(json)
    } finally {
      setInstalling(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 bg-background">
      {/* Left rail */}
      <aside className="w-60 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] p-3 flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/40" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search templates"
            className="w-full h-8 pl-8 pr-2 rounded-md bg-foreground/[0.05] text-xs focus:bg-background focus:border-foreground/15 border border-transparent focus:outline-none"
          />
        </div>
        <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/45 mt-2">Verticals</div>
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setFilter('')}
            className="text-left text-[12px] text-foreground/70 hover:text-foreground hover:bg-foreground/[0.04] px-2 h-7 rounded-md"
          >
            All
          </button>
          {verticals.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setFilter(v)}
              className="text-left text-[12px] text-foreground/70 hover:text-foreground hover:bg-foreground/[0.04] px-2 h-7 rounded-md capitalize"
            >
              {v.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </aside>

      {/* Grid */}
      <main className="flex-1 min-w-0 overflow-auto p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-4 w-4 text-violet-500" />
          <h1 className="text-[16px] font-semibold text-foreground/85">Business templates</h1>
          <span className="text-[11px] text-foreground/45 ms-2">{filtered.length} available</span>
        </div>
        {filtered.length === 0 ? (
          <div className="text-[12.5px] text-foreground/55">No templates match. Ask Yahya to author one — say <em>"build me a template for &lt;vertical&gt;"</em> in chat.</div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => setSelected(t)}
                className={[
                  'text-left rounded-xl border p-4 transition-colors',
                  selected?.code === t.code
                    ? 'border-foreground/30 bg-foreground/[0.04]'
                    : 'border-foreground/10 hover:border-foreground/20 hover:bg-foreground/[0.025]',
                ].join(' ')}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[13px] font-semibold text-white"
                    style={{ background: t.color || '#7C3AED' }}
                  >
                    {t.name.slice(0, 1)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-foreground/85 truncate">{t.name}</div>
                    <div className="text-[10.5px] text-foreground/50 capitalize">
                      {t.vertical?.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
                {t.summary && (
                  <p className="text-[11.5px] text-foreground/65 line-clamp-3 leading-snug">{t.summary}</p>
                )}
                <div className="flex items-center gap-2 mt-2 text-[10.5px] text-foreground/45">
                  <span>{(t.modules || []).length} modules</span>
                  {typeof t.installCount === 'number' && t.installCount > 0 && (
                    <>· <span>{t.installCount} installs</span></>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Detail */}
      {selected && (
        <aside className="w-96 shrink-0 border-l border-foreground/10 bg-foreground/[0.015] flex flex-col min-h-0">
          <div className="p-4 border-b border-foreground/[0.06] flex items-start gap-2">
            <span
              className="h-10 w-10 rounded-xl inline-flex items-center justify-center font-semibold text-white"
              style={{ background: selected.color || '#7C3AED' }}
            >
              {selected.name.slice(0, 1)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold text-foreground/85">{selected.name}</div>
              <div className="text-[10.5px] text-foreground/50 capitalize">
                {selected.vertical?.replace(/_/g, ' ')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="h-7 w-7 rounded-md inline-flex items-center justify-center text-foreground/45 hover:text-foreground hover:bg-foreground/[0.06]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-4 space-y-3">
            {selected.description && (
              <p className="text-[12.5px] text-foreground/75 leading-relaxed whitespace-pre-wrap">
                {selected.description}
              </p>
            )}

            {detail?.modules && Array.isArray(detail.modules) && detail.modules.length > 0 && (
              <Section title="Modules">
                <div className="flex flex-wrap gap-1">
                  {detail.modules.map((m: string) => (
                    <span key={m} className="px-2 h-6 rounded-full bg-foreground/[0.06] text-[11px] inline-flex items-center">
                      {m}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {detail?.skills && Array.isArray(detail.skills) && detail.skills.length > 0 && (
              <Section title="Skills installed">
                <ul className="text-[12px] text-foreground/75 space-y-1">
                  {detail.skills.map((s: any) => (
                    <li key={s.code}><span className="font-mono text-[11.5px]">{s.code}</span> — {s.name}</li>
                  ))}
                </ul>
              </Section>
            )}

            {detail?.knowledgeEntries?.entries?.length > 0 && (
              <Section title="Knowledge seeded">
                <ul className="text-[12px] text-foreground/75 space-y-0.5">
                  {detail.knowledgeEntries.entries.map((e: any) => (
                    <li key={e.slug}>• {e.title}</li>
                  ))}
                </ul>
              </Section>
            )}

            {installResult && (
              <div className={[
                'rounded-lg p-3 text-[12px] border',
                installResult.ok ? 'border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-700' : 'border-red-500/30 bg-red-500/[0.06] text-red-700',
              ].join(' ')}>
                <div className="flex items-center gap-1.5 font-semibold">
                  {installResult.ok ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                  {installResult.ok ? `Installed successfully` : 'Install failed'}
                </div>
                {installResult.error && (
                  <p className="mt-1 text-[11px] font-mono">{installResult.error}</p>
                )}
                {installResult.pieces?.skillCodes?.length > 0 && (
                  <p className="mt-1 text-[11px]">
                    Installed {installResult.pieces.skillCodes.length} skills
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-foreground/[0.06]">
            <button
              type="button"
              disabled={installing}
              onClick={install}
              className="w-full h-9 rounded-lg text-[12.5px] font-medium text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)' }}
            >
              {installing ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Installing…</> : 'Install template'}
            </button>
            <p className="text-[10.5px] text-foreground/45 text-center mt-1.5">
              Idempotent — safe to re-run. Existing data is preserved.
            </p>
          </div>
        </aside>
      )}
    </div>
  )
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/45 mb-1">{title}</div>
    {children}
  </div>
)

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
