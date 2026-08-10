'use client'

import React from 'react'
import {
  MessageCircle, Hash, Send, AtSign, MessageSquare, Mail, Phone,
  Globe, Puzzle, Check, AlertTriangle, ChevronRight, X,
} from 'lucide-react'

/**
 * AddChannelWizard — three-step modal for adding a new channel.
 *
 * Step 1 — Catalog: pick a kind from the registry, grouped by
 *          category (Messaging / Email / Social / Internal /
 *          Custom). Each card shows capabilities at a glance.
 *
 * Step 2 — Configure: render the adapter's setupFields as a form,
 *          alongside the kind's instructions. The webhook path
 *          gets shown live with the chosen channel code.
 *
 * Step 3 — Verify: POST /api/discuss/channels/:id/verify, show
 *          success / failure, give the user a one-click "Open
 *          channel" jump.
 *
 * Inspired by Respond.io's channel marketplace + Slack's app-add
 * flow. The whole thing reads from /api/discuss/kinds — no
 * channel kinds are hardcoded into this component, so new kinds
 * (Viber, LINE, custom) appear automatically once their server
 * registration runs.
 */
interface Props {
  open: boolean
  onClose: () => void
  /** Notified when the wizard creates a channel; host typically
   *  refreshes the channel list + jumps into the new channel. */
  onChannelCreated?: (channel: any) => void
}

interface KindManifest {
  code: string
  displayName: string
  icon: string
  color: string
  direction: 'external' | 'internal' | 'both'
  description: string
  category: string
  capabilities?: Record<string, boolean>
  docsUrl?: string
  adapters: Array<{
    code: string
    label: string
    recommended?: boolean
    webhookPathTemplate?: string
    setupFields: Array<{
      key: string; label: string; type: string;
      required?: boolean; enum?: string[]; placeholder?: string; help?: string
    }>
    instructions?: string[]
  }>
}

type Step = 'catalog' | 'configure' | 'verify'

export const AddChannelWizard: React.FC<Props> = ({ open, onClose, onChannelCreated }) => {
  const [step, setStep] = React.useState<Step>('catalog')
  const [kinds, setKinds] = React.useState<KindManifest[]>([])
  const [selectedKind, setSelectedKind] = React.useState<KindManifest | null>(null)
  const [selectedAdapter, setSelectedAdapter] = React.useState<KindManifest['adapters'][0] | null>(null)
  const [channelName, setChannelName] = React.useState('')
  const [channelCode, setChannelCode] = React.useState('')
  const [config, setConfig] = React.useState<Record<string, string>>({})
  const [createdChannel, setCreatedChannel] = React.useState<any | null>(null)
  const [verifyResult, setVerifyResult] = React.useState<{ ok: boolean; message?: string } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setStep('catalog')
    setSelectedKind(null)
    setSelectedAdapter(null)
    setChannelName('')
    setChannelCode('')
    setConfig({})
    setCreatedChannel(null)
    setVerifyResult(null)
    setError(null)
    void fetch('/api/discuss/kinds', { headers: authHeaders() })
      .then((r) => r.json())
      .then((rows) => setKinds(Array.isArray(rows) ? rows : []))
      .catch(() => setKinds([]))
  }, [open])

  if (!open) return null

  const goConfigure = (kind: KindManifest) => {
    setSelectedKind(kind)
    setSelectedAdapter(kind.adapters.find((a) => a.recommended) ?? kind.adapters[0] ?? null)
    setChannelName(kind.displayName)
    setChannelCode(suggestCode(kind.displayName))
    setStep('configure')
  }

  const handleCreate = async () => {
    if (!selectedKind || !selectedAdapter) return
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/v1/discuss_channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          code: channelCode,
          name: channelName,
          kind: selectedKind.code,
          direction: selectedKind.direction === 'both' ? 'external' : selectedKind.direction,
          adapter: selectedAdapter.code,
          config,
          isActive: true,
          requireApproval: selectedKind.direction !== 'internal',
          connectionStatus: 'configuring',
          webhookPath: selectedAdapter.webhookPathTemplate?.replace('{channelCode}', channelCode),
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error || `HTTP ${res.status}`)
      }
      const json = await res.json()
      const created = json?.record ?? json
      setCreatedChannel(created)
      setStep('verify')
      const verifyRes = await fetch(`/api/discuss/channels/${created.id}/verify`, {
        method: 'POST', headers: authHeaders(),
      })
      const verdict = await verifyRes.json()
      setVerifyResult(verdict)
    } catch (err: any) {
      setError(err?.message || String(err))
    } finally {
      setBusy(false)
    }
  }

  const handleDone = () => {
    if (createdChannel) onChannelCreated?.(createdChannel)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[200] bg-black/40 flex items-center justify-center p-6">
      <div className="bg-background rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <header className="flex items-center gap-2 px-5 py-3 border-b border-foreground/[0.06]">
          <div className="text-[13px] font-semibold text-foreground/85">Add channel</div>
          <StepDots step={step} />
          <button type="button" onClick={onClose} className="ms-auto h-7 w-7 rounded-md inline-flex items-center justify-center text-foreground/50 hover:bg-foreground/[0.06]">
            <X className="h-3.5 w-3.5" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-auto p-5">
          {step === 'catalog' && (
            <Catalog kinds={kinds} onPick={goConfigure} />
          )}

          {step === 'configure' && selectedKind && selectedAdapter && (
            <Configure
              kind={selectedKind}
              adapter={selectedAdapter}
              channelName={channelName}
              channelCode={channelCode}
              config={config}
              onChannelNameChange={setChannelName}
              onChannelCodeChange={(v) => setChannelCode(suggestCode(v))}
              onAdapterChange={(adapterCode) =>
                setSelectedAdapter(selectedKind.adapters.find((a) => a.code === adapterCode) ?? selectedAdapter)
              }
              onConfigChange={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {step === 'verify' && (
            <Verify
              busy={busy}
              channel={createdChannel}
              result={verifyResult}
              error={error}
            />
          )}
        </div>

        <footer className="flex items-center gap-2 px-5 py-3 border-t border-foreground/[0.06]">
          {step === 'configure' && (
            <button
              type="button"
              onClick={() => setStep('catalog')}
              className="h-8 px-3 rounded-md text-[12px] text-foreground/65 hover:text-foreground hover:bg-foreground/[0.05]"
            >
              Back
            </button>
          )}
          <div className="ms-auto flex items-center gap-2">
            {error && <span className="text-[11px] text-red-600">{error}</span>}
            {step === 'configure' && (
              <button
                type="button"
                disabled={busy || !canSubmit(selectedAdapter, config, channelCode)}
                onClick={handleCreate}
                className="h-8 px-3 rounded-md bg-foreground text-background text-[12px] font-medium disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                Create channel <ChevronRight className="h-3 w-3" />
              </button>
            )}
            {step === 'verify' && (
              <button
                type="button"
                onClick={handleDone}
                className="h-8 px-3 rounded-md bg-foreground text-background text-[12px] font-medium"
              >
                Done
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}

// ── Steps ───────────────────────────────────────────────────────────

const StepDots: React.FC<{ step: Step }> = ({ step }) => {
  const order: Step[] = ['catalog', 'configure', 'verify']
  return (
    <div className="flex items-center gap-1 ms-3">
      {order.map((s) => (
        <span key={s} className={`h-1.5 w-4 rounded-full ${s === step ? 'bg-foreground' : 'bg-foreground/15'}`} />
      ))}
    </div>
  )
}

const Catalog: React.FC<{ kinds: KindManifest[]; onPick: (k: KindManifest) => void }> = ({ kinds, onPick }) => {
  const groups = ['messaging', 'email', 'voice', 'social', 'internal', 'custom']
  return (
    <div className="space-y-5">
      {groups.map((cat) => {
        const items = kinds.filter((k) => k.category === cat)
        if (items.length === 0) return null
        return (
          <div key={cat}>
            <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/45 mb-2">{cat}</div>
            <div className="grid grid-cols-2 gap-2">
              {items.map((k) => <KindCard key={k.code} kind={k} onPick={() => onPick(k)} />)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'message-circle': MessageCircle, hash: Hash, send: Send, 'at-sign': AtSign,
  'message-square': MessageSquare, mail: Mail, phone: Phone, globe: Globe, puzzle: Puzzle,
}

const KindCard: React.FC<{ kind: KindManifest; onPick: () => void }> = ({ kind, onPick }) => {
  const Icon = ICONS[kind.icon] ?? MessageCircle
  return (
    <button
      type="button"
      onClick={onPick}
      className="text-left rounded-lg border border-foreground/10 hover:border-foreground/25 hover:bg-foreground/[0.025] p-3 transition-colors"
    >
      <div className="flex items-center gap-2">
        <span className="h-7 w-7 rounded-md inline-flex items-center justify-center text-white" style={{ background: kind.color }}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="text-[12.5px] font-semibold text-foreground/85">{kind.displayName}</span>
      </div>
      <p className="mt-1.5 text-[11.5px] text-foreground/60 line-clamp-2">{kind.description}</p>
    </button>
  )
}

const Configure: React.FC<{
  kind: KindManifest
  adapter: KindManifest['adapters'][0]
  channelName: string
  channelCode: string
  config: Record<string, string>
  onChannelNameChange: (v: string) => void
  onChannelCodeChange: (v: string) => void
  onAdapterChange: (code: string) => void
  onConfigChange: (patch: Record<string, string>) => void
}> = ({
  kind, adapter, channelName, channelCode, config,
  onChannelNameChange, onChannelCodeChange, onAdapterChange, onConfigChange,
}) => {
  const webhookPath = adapter.webhookPathTemplate?.replace('{channelCode}', channelCode || '<code>')
  return (
    <div className="grid grid-cols-5 gap-5">
      <div className="col-span-3 space-y-3">
        <Field label="Channel name">
          <input
            type="text"
            value={channelName}
            onChange={(e) => onChannelNameChange(e.target.value)}
            className="w-full h-9 px-2.5 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-[12.5px] focus:outline-none"
          />
        </Field>
        <Field label="Stable code (used in URLs)">
          <input
            type="text"
            value={channelCode}
            onChange={(e) => onChannelCodeChange(e.target.value)}
            className="w-full h-9 px-2.5 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-[12.5px] font-mono focus:outline-none"
          />
        </Field>

        {kind.adapters.length > 1 && (
          <Field label="Adapter">
            <select
              value={adapter.code}
              onChange={(e) => onAdapterChange(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-[12.5px] focus:outline-none"
            >
              {kind.adapters.map((a) => (
                <option key={a.code} value={a.code}>{a.label}{a.recommended ? ' · recommended' : ''}</option>
              ))}
            </select>
          </Field>
        )}

        {adapter.setupFields.map((f) => (
          <Field key={f.key} label={f.label + (f.required ? ' *' : '')} help={f.help}>
            <input
              type={f.type === 'secret' ? 'password' : 'text'}
              value={config[f.key] ?? ''}
              placeholder={f.placeholder}
              onChange={(e) => onConfigChange({ [f.key]: e.target.value })}
              className="w-full h-9 px-2.5 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-[12.5px] focus:outline-none"
            />
          </Field>
        ))}
      </div>

      <div className="col-span-2 space-y-3">
        {webhookPath && (
          <div className="rounded-lg border border-foreground/[0.08] bg-foreground/[0.02] p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/50 mb-1">
              Webhook URL
            </div>
            <code className="block text-[11px] font-mono text-foreground/85 break-all">
              {origin()}{webhookPath}
            </code>
            <div className="text-[10.5px] text-foreground/55 mt-1.5">
              Paste this into the provider's webhook settings.
            </div>
          </div>
        )}
        {Array.isArray(adapter.instructions) && adapter.instructions.length > 0 && (
          <div className="rounded-lg border border-foreground/[0.08] p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-foreground/50 mb-1.5">
              Setup steps
            </div>
            <ol className="text-[11.5px] text-foreground/70 list-decimal pl-4 space-y-1">
              {adapter.instructions.map((line, i) => <li key={i} dangerouslySetInnerHTML={{ __html: renderMarkdownInline(line) }} />)}
            </ol>
          </div>
        )}
        {kind.docsUrl && (
          <a href={kind.docsUrl} target="_blank" rel="noreferrer" className="text-[11px] text-foreground/60 hover:text-foreground hover:underline">
            Provider docs →
          </a>
        )}
      </div>
    </div>
  )
}

const Verify: React.FC<{
  busy: boolean
  channel: any | null
  result: { ok: boolean; message?: string } | null
  error: string | null
}> = ({ busy, channel, result, error }) => {
  if (busy && !result) {
    return <div className="p-6 text-center text-[12.5px] text-foreground/65">Running connection check…</div>
  }
  if (error) {
    return (
      <div className="p-6 text-center text-[12.5px] text-red-600">
        <AlertTriangle className="h-5 w-5 mx-auto mb-2" />
        {error}
      </div>
    )
  }
  if (!channel || !result) return null
  return (
    <div className="p-6 text-center space-y-2">
      {result.ok ? (
        <>
          <div className="h-12 w-12 rounded-full bg-emerald-500/15 text-emerald-600 inline-flex items-center justify-center">
            <Check className="h-5 w-5" />
          </div>
          <div className="text-[13.5px] font-semibold text-foreground/85">{channel.name} is ready</div>
          <div className="text-[12px] text-foreground/55">{result.message}</div>
        </>
      ) : (
        <>
          <div className="h-12 w-12 rounded-full bg-red-500/15 text-red-600 inline-flex items-center justify-center">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="text-[13.5px] font-semibold text-foreground/85">Couldn't verify</div>
          <div className="text-[12px] text-foreground/55">{result.message}</div>
          <div className="text-[11px] text-foreground/45">The channel was saved as draft — fix the config and run verify again.</div>
        </>
      )}
    </div>
  )
}

const Field: React.FC<{ label: string; help?: string; children: React.ReactNode }> = ({ label, help, children }) => (
  <div>
    <label className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/55 block mb-1">{label}</label>
    {children}
    {help && <div className="text-[10.5px] text-foreground/50 mt-0.5">{help}</div>}
  </div>
)

// ── helpers ────────────────────────────────────────────────────────

function suggestCode(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
}

function canSubmit(adapter: any, config: Record<string, string>, channelCode: string): boolean {
  if (!channelCode || !adapter) return false
  for (const f of adapter.setupFields || []) {
    if (f.required && !(config[f.key] && config[f.key].toString().trim())) return false
  }
  return true
}

function origin(): string {
  if (typeof window === 'undefined') return ''
  return window.location.origin
}

function renderMarkdownInline(s: string): string {
  return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
