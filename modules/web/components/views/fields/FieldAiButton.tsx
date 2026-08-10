'use client'

import React from 'react'
import { Sparkles, Lightbulb, Wand2, ShieldCheck, X } from 'lucide-react'

/**
 * FieldAiButton — inline Yahya coachmark over a form field.
 *
 * Mounted by ValidationWrapper on every field that has both
 * `model` and `fieldName`. On click it opens a tiny menu with:
 *
 *   • Explain    → POST /api/ai/field/explain   — what is this field?
 *   • Suggest    → POST /api/ai/field/suggest   — fill it for me
 *   • Validate   → POST /api/ai/field/validate  — does this value clash with what we know?
 *
 * Each call hits the namespaced field.* tool (read-only, no
 * approval). Suggested values that the user accepts are written
 * back to the focused input via the native value setter so
 * controlled React inputs pick it up.
 */
interface FieldAiButtonProps {
  model: string
  field: string
  /** Wrapper element used to locate the input/textarea + show menu. */
  wrapperRef: React.RefObject<HTMLDivElement | null>
}

type Verb = 'explain' | 'suggest' | 'validate' | null

export const FieldAiButton: React.FC<FieldAiButtonProps> = ({ model, field, wrapperRef }) => {
  const [open, setOpen] = React.useState<Verb>(null)
  const [loading, setLoading] = React.useState(false)
  const [result, setResult] = React.useState<any>(null)
  const [error, setError] = React.useState<string | null>(null)

  const closeMenu = () => {
    setOpen(null)
    setResult(null)
    setError(null)
  }

  const run = async (verb: Exclude<Verb, null>) => {
    setOpen(verb)
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const body: Record<string, unknown> = { model, field }
      const input = findInput(wrapperRef.current)
      if (verb === 'suggest') {
        body.record = readSiblingFields(wrapperRef.current)
      }
      if (verb === 'validate') {
        body.value = input?.value ?? ''
      }
      const res = await fetch(`/api/ai/field/${verb}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (json.ok === false) setError(json.error || 'Failed')
      else setResult(json.data)
    } catch (e: any) {
      setError(e?.message || String(e))
    } finally {
      setLoading(false)
    }
  }

  const applyCandidate = (value: any) => {
    const input = findInput(wrapperRef.current)
    if (!input) return
    const setter = nativeValueSetter(input)
    if (setter) {
      setter.call(input, String(value ?? ''))
      input.dispatchEvent(new Event('input', { bubbles: true }))
    } else {
      input.value = String(value ?? '')
    }
    closeMenu()
  }

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        aria-label="Yahya suggestions for this field"
        title="Yahya"
        onClick={() => (open ? closeMenu() : run('explain'))}
        // Sized to sit unobtrusively at the field's right edge — the
        // parent wrapper applies `relative` so this floats correctly.
        className="absolute top-1.5 end-1.5 z-10 h-5 w-5 rounded inline-flex items-center justify-center text-foreground/35 hover:text-foreground hover:bg-foreground/[0.06] transition-colors"
      >
        <Sparkles className="h-3 w-3" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Yahya · ${field}`}
          className="absolute top-7 end-0 z-50 w-72 rounded-lg border border-foreground/10 bg-background shadow-xl"
        >
          <div className="flex items-center gap-1 px-2 py-1.5 border-b border-foreground/[0.06]">
            <VerbBtn active={open === 'explain'}  onClick={() => run('explain')}  icon={<Lightbulb className="h-3 w-3" />}  label="Explain" />
            <VerbBtn active={open === 'suggest'}  onClick={() => run('suggest')}  icon={<Wand2 className="h-3 w-3" />}      label="Suggest" />
            <VerbBtn active={open === 'validate'} onClick={() => run('validate')} icon={<ShieldCheck className="h-3 w-3" />} label="Check" />
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close"
              className="ms-auto h-6 w-6 rounded inline-flex items-center justify-center text-foreground/40 hover:text-foreground hover:bg-foreground/[0.06]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="p-3 text-[12.5px] max-h-72 overflow-auto">
            {loading && <div className="text-foreground/50">Asking Yahya…</div>}
            {!loading && error && <div className="text-red-600">{error}</div>}
            {!loading && !error && result && (
              <ResultView verb={open!} data={result} onApply={applyCandidate} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Result views ───────────────────────────────────────────────────

function ResultView({ verb, data, onApply }: { verb: Verb; data: any; onApply: (v: any) => void }) {
  if (verb === 'explain') {
    const f = data?.field
    return (
      <div className="space-y-1.5">
        <div className="font-medium text-foreground/85">{f?.string || f?.name || 'Field'}</div>
        {f?.description && <p className="text-foreground/70 leading-relaxed">{f.description}</p>}
        {f?.examples && Array.isArray(f.examples) && f.examples.length > 0 && (
          <div className="text-foreground/55">
            <span className="text-[10px] uppercase tracking-wider font-semibold mr-1">Examples</span>
            {f.examples.slice(0, 3).join(' · ')}
          </div>
        )}
        {Array.isArray(data?.linkedMemories) && data.linkedMemories.length > 0 && (
          <div className="pt-1.5 mt-1.5 border-t border-foreground/[0.06] text-[11.5px] text-foreground/65">
            <div className="text-[10px] uppercase tracking-wider font-semibold mb-1">Remembered</div>
            {data.linkedMemories.slice(0, 3).map((m: any) => (
              <div key={m.id} className="truncate">• {m.text}</div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (verb === 'suggest') {
    const candidates: any[] = data?.candidates ?? []
    if (candidates.length === 0) return <div className="text-foreground/55">No suggestions yet.</div>
    return (
      <div className="space-y-1">
        {candidates.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onApply(c.value)}
            className="w-full text-left rounded-md p-2 hover:bg-foreground/[0.04] transition-colors"
          >
            <div className="font-medium text-foreground/85 truncate">{String(c.value)}</div>
            <div className="text-[11px] text-foreground/55 mt-0.5 line-clamp-2">{c.reason}</div>
            <div className="text-[10px] text-foreground/40 mt-0.5">
              {Math.round((c.confidence ?? 0) * 100)}% · via {c.source}
            </div>
          </button>
        ))}
      </div>
    )
  }

  if (verb === 'validate') {
    const verdict = data?.verdict
    const conflicts: any[] = data?.conflicts ?? []
    if (verdict === 'ok') {
      return <div className="text-emerald-600">No conflicts — looks fine.</div>
    }
    return (
      <div className="space-y-1.5">
        <div className="text-red-600 font-medium">Memory says:</div>
        {conflicts.slice(0, 3).map((c, i) => (
          <div key={i} className="text-foreground/75">
            • Expected <span className="font-medium">{c.expected}</span> — <span className="text-foreground/55">{truncate(c.text, 100)}</span>
          </div>
        ))}
      </div>
    )
  }

  return null
}

function VerbBtn({
  active, onClick, icon, label,
}: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'h-7 px-2 rounded-md text-[11.5px] inline-flex items-center gap-1 transition-colors',
        active
          ? 'bg-foreground/[0.06] text-foreground'
          : 'text-foreground/60 hover:text-foreground hover:bg-foreground/[0.04]',
      ].join(' ')}
    >
      {icon}
      {label}
    </button>
  )
}

// ── helpers ────────────────────────────────────────────────────────

function findInput(root: HTMLElement | null): HTMLInputElement | HTMLTextAreaElement | null {
  if (!root) return null
  return (root.querySelector('input, textarea') as HTMLInputElement | HTMLTextAreaElement | null) ?? null
}

/**
 * Read the values of other fields in the same FormView, scoped to
 * the nearest `<form>` ancestor. Used as `record` context for
 * field.suggest so suggestions can reflect the in-flight row.
 */
function readSiblingFields(root: HTMLElement | null): Record<string, any> {
  const out: Record<string, any> = {}
  if (!root) return out
  const form = root.closest('form')
  const scope: ParentNode = form ?? document
  const wrappers = scope.querySelectorAll<HTMLElement>('[data-field][data-model]')
  for (const w of Array.from(wrappers)) {
    if (w === root) continue
    const name = w.getAttribute('data-field')
    if (!name) continue
    const inp = w.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
    if (inp && inp.value) out[name] = inp.value
  }
  return out
}

function nativeValueSetter(el: HTMLInputElement | HTMLTextAreaElement): ((v: string) => void) | null {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  return setter ? (setter as (v: string) => void) : null
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function truncate(s: any, n: number): string {
  const str = String(s ?? '')
  return str.length > n ? str.slice(0, n - 1) + '…' : str
}
