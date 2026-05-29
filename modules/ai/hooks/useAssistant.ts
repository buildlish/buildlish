'use client'

/**
 * useAssistant — global Zustand store for the AssistantPanel.
 *
 * Any component in the app can push context, open the panel with a
 * pre-filled prompt, or read the current artifact. Examples:
 *
 *   openAssistant({ withMessage: 'Summarise this page' })
 *   useAssistant.getState().attachContext({ kind: 'view', id: 'invoices.list' })
 *
 * Single source of truth for messages, model selection, fullscreen
 * state, and the currently-rendered artifact. Real LLM calls + tool
 * execution are delegated to /api/ai/assistant; this hook owns the
 * UI state only.
 */
import { create } from 'zustand'
import type { Turn, Block, ArtifactBlock, ApprovalBlock } from '../components/AssistantPanel/protocol'

/**
 * authHeaders — pulls the JWT the host shell persists under
 * `localStorage.authToken` (see modules/web/core/AppContext.tsx) and
 * returns it as a `Authorization: Bearer …` header. The gateway's
 * apiAuth middleware accepts either this header or a cookie literally
 * named `token`; the web shell doesn't set that cookie, so the header
 * is the only working path.
 *
 * Returns `{}` outside the browser or when no token is stored —
 * useful for SSR / tests / first-paint where the user hasn't logged in.
 */
function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/**
 * AssistantModel — kept for backwards compatibility (logo-only label
 * in older code paths). The real selection is now `providerId`, the
 * UUID of an llm_providers row populated from
 * GET /api/ai/providers. `null` means "let the registry pick the
 * tenant default (defaultFor='reasoning')".
 */
export type AssistantModel = 'auto' | string

export interface ProviderOption {
  id: string
  name: string
  kind: 'claude' | 'openai' | 'azure_openai' | 'ollama' | 'custom' | string
  model: string
  defaultFor: 'reasoning' | 'embeddings' | 'cheap' | 'vision' | null
}

export interface AssistantContext {
  /** Where the user was when they opened the panel — used to prime the agent. */
  kind: 'view' | 'record' | 'route' | 'free'
  id?: string
  label?: string
  data?: unknown
}

interface AssistantState {
  open: boolean
  fullscreen: boolean
  /** UUID of the chosen llm_providers row, or null for tenant default. */
  providerId: string | null
  /** Cached list of providers loaded from GET /api/ai/providers. */
  providers: ProviderOption[]
  providersLoading: boolean
  turns: Turn[]
  /** Most recent artifact emitted — what shows on the right canvas. */
  currentArtifact: ArtifactBlock | null
  /** Pending approvals awaiting the user's click. */
  pendingApprovals: ApprovalBlock[]
  /** Free-form context pinned at the top of the chat (page, view, record). */
  attachedContext: AssistantContext | null
  /** When true the agent is streaming a response. */
  streaming: boolean

  // ── Actions ────────────────────────────────────────────────────
  toggle: () => void
  openWith: (opts?: { withMessage?: string; context?: AssistantContext }) => void
  close: () => void
  toggleFullscreen: () => void
  setProvider: (providerId: string | null) => void
  /** Fetch active llm_providers rows from the gateway. Idempotent. */
  loadProviders: () => Promise<void>
  attachContext: (ctx: AssistantContext | null) => void

  /** Append a user message and ask the agent to respond. */
  send: (text: string) => Promise<void>
  /** Approve / reject a pending action — resumes the agent. */
  resolveApproval: (id: string, decision: 'approve' | 'reject') => Promise<void>

  /** Internals — exposed for the panel components. */
  _pushTurn: (turn: Turn) => void
  _setArtifact: (artifact: ArtifactBlock | null) => void
  _newId: () => string
}

export const useAssistant = create<AssistantState>((set, get) => ({
  open: false,
  fullscreen: false,
  providerId: null,
  providers: [],
  providersLoading: false,
  turns: [],
  currentArtifact: null,
  pendingApprovals: [],
  attachedContext: null,
  streaming: false,

  toggle: () => set((s) => ({ open: !s.open })),
  openWith: (opts) =>
    set(() => {
      const next: Partial<AssistantState> = { open: true }
      if (opts?.context) next.attachedContext = opts.context
      // Lazy-load providers on first open.
      if (get().providers.length === 0 && !get().providersLoading) {
        setTimeout(() => get().loadProviders(), 0)
      }
      if (opts?.withMessage) {
        setTimeout(() => get().send(opts.withMessage!), 50)
      }
      return next
    }),
  close: () => set({ open: false }),
  toggleFullscreen: () => set((s) => ({ fullscreen: !s.fullscreen })),
  setProvider: (providerId) => set({ providerId }),
  loadProviders: async () => {
    if (get().providersLoading) return
    set({ providersLoading: true })
    try {
      const res = await fetch('/api/ai/providers', { headers: authHeaders() })
      if (!res.ok) throw new Error(`/api/ai/providers → ${res.status}`)
      const list = (await res.json()) as ProviderOption[]
      set({ providers: Array.isArray(list) ? list : [], providersLoading: false })
    } catch {
      set({ providers: [], providersLoading: false })
    }
  },
  attachContext: (ctx) => set({ attachedContext: ctx }),

  send: async (text) => {
    // 1. Push the user's turn immediately so the UI updates.
    const userId = get()._newId()
    get()._pushTurn({
      id: userId,
      role: 'user',
      blocks: [{ type: 'text', text }],
      createdAt: new Date().toISOString(),
    })

    // 2. Open an empty assistant turn that the SSE stream will fill.
    const assistantId = get()._newId()
    get()._pushTurn({
      id: assistantId,
      role: 'assistant',
      blocks: [],
      createdAt: new Date().toISOString(),
      pending: true,
    })
    set({ streaming: true })

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          message: text,
          providerId: get().providerId,
          context: get().attachedContext,
          // Send prior turns as flat AIMessage[] for multi-turn context.
          history: get().turns.slice(0, -2).flatMap((t) =>
            t.blocks
              .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
              .map((b) => ({ role: t.role === 'assistant' ? 'assistant' : 'user', content: b.text })),
          ),
        }),
      })

      if (!res.ok || !res.body) {
        throw new Error(`Assistant API returned ${res.status}`)
      }

      // 3. Parse the SSE stream. Each event mutates the assistant turn
      // or swaps the artifact canvas.
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        // SSE events are separated by blank lines (\n\n).
        const events = buffer.split('\n\n')
        buffer = events.pop() ?? ''

        for (const raw of events) {
          // Each event has one or more `data: …` lines; ignore comments (`:`).
          const dataLines = raw
            .split('\n')
            .filter((l) => l.startsWith('data: '))
            .map((l) => l.slice(6))
          if (dataLines.length === 0) continue
          let parsed: { type: string; [k: string]: unknown }
          try {
            parsed = JSON.parse(dataLines.join('\n'))
          } catch {
            continue
          }
          handleEvent(assistantId, parsed, set, get)
        }
      }
    } catch (err: unknown) {
      // Surface the failure as an error block on the assistant turn.
      set((s) => ({
        turns: s.turns.map((t) =>
          t.id === assistantId
            ? { ...t, blocks: [...t.blocks, { type: 'error', message: (err as Error).message }], pending: false }
            : t,
        ),
      }))
    } finally {
      set((s) => ({
        streaming: false,
        turns: s.turns.map((t) => (t.id === assistantId ? { ...t, pending: false } : t)),
      }))
    }
  },

  resolveApproval: async (id, decision) => {
    set((s) => ({
      pendingApprovals: s.pendingApprovals.map((a) =>
        a.id === id ? { ...a, status: decision === 'approve' ? 'approved' : 'rejected' } : a,
      ),
    }))
    // TODO: POST /api/ai/assistant/approve {id, decision} to resume the agent
  },

  _pushTurn: (turn) => set((s) => ({ turns: [...s.turns, turn] })),
  _setArtifact: (artifact) => set({ currentArtifact: artifact }),
  _newId: () => `t_${Math.random().toString(36).slice(2, 10)}`,
}))

/** Convenience binding so non-React code can open the panel. */
export function openAssistant(opts?: { withMessage?: string; context?: AssistantContext }) {
  useAssistant.getState().openWith(opts)
}

// ── SSE event → store mutation ──────────────────────────────────────
//
// Each event type from /api/ai/assistant lands here. Mutations target
// the in-flight assistant turn by id (so concurrent turns don't cross-
// contaminate) and the global currentArtifact.
//
//   { type: 'block',       block: Block }          — append a complete block
//   { type: 'text_delta',  text: string }          — append to the latest text block
//   { type: 'artifact',    artifact: ArtifactBlock} — swap the canvas
//   { type: 'ui_action',   action: UiAction }      — drive the live cursor overlay
//   { type: 'end' }                                — turn finished
//   { type: 'error',       message: string }       — surface as an error block

type UiAction =
  | { kind: 'highlight'; selector: string; durationMs?: number; label?: string }
  | { kind: 'type';      selector: string; text: string; perCharMs?: number; label?: string }
  | { kind: 'click';     selector: string; label?: string }
  | { kind: 'clear' }

type SsePayload =
  | { type: 'block';       block: Block }
  | { type: 'text_delta';  text: string }
  | { type: 'artifact';    artifact: ArtifactBlock }
  | { type: 'ui_action';   action: UiAction }
  | { type: 'end' }
  | { type: 'error';       message: string }

type Set = (
  partial: Partial<AssistantState> | ((s: AssistantState) => Partial<AssistantState>),
) => void
type Get = () => AssistantState

function handleEvent(
  assistantId: string,
  raw: { type: string; [k: string]: unknown },
  set: Set,
  _get: Get,
): void {
  const event = raw as SsePayload

  switch (event.type) {
    case 'block': {
      // If it's an approval block, also stash it in pendingApprovals
      // so the panel can prompt the user.
      const block = event.block
      set((s) => {
        const turns = s.turns.map((t) =>
          t.id === assistantId ? { ...t, blocks: [...t.blocks, block] } : t,
        )
        const next: Partial<AssistantState> = { turns }
        if (block.type === 'approval') {
          next.pendingApprovals = [...s.pendingApprovals, block]
        }
        return next
      })
      return
    }

    case 'text_delta': {
      // Append to the last text block on the assistant turn. If the
      // last block isn't a text block (e.g. a tool_call landed in
      // between), open a new one.
      set((s) => ({
        turns: s.turns.map((t) => {
          if (t.id !== assistantId) return t
          const blocks = [...t.blocks]
          const last = blocks[blocks.length - 1]
          if (last && last.type === 'text') {
            blocks[blocks.length - 1] = { ...last, text: last.text + event.text }
          } else {
            blocks.push({ type: 'text', text: event.text })
          }
          return { ...t, blocks }
        }),
      }))
      return
    }

    case 'artifact': {
      set({ currentArtifact: event.artifact })
      return
    }

    case 'ui_action': {
      // Drive the live cursor overlay. The overlay is mounted at the
      // shell root; it installs `window.aiCursor` lazily, so we route
      // through that to avoid a hard import cycle here.
      if (typeof window !== 'undefined' && window.aiCursor) {
        const a = event.action
        switch (a.kind) {
          case 'highlight': window.aiCursor.highlight(a.selector, { durationMs: a.durationMs, label: a.label }); break
          case 'type':      window.aiCursor.type(a.selector, a.text, { perCharMs: a.perCharMs, label: a.label }); break
          case 'click':     window.aiCursor.click(a.selector, { label: a.label }); break
          case 'clear':     window.aiCursor.clear(); break
        }
      }
      return
    }

    case 'error': {
      set((s) => ({
        turns: s.turns.map((t) =>
          t.id === assistantId
            ? { ...t, blocks: [...t.blocks, { type: 'error', message: event.message }] }
            : t,
        ),
      }))
      return
    }

    case 'end':
      // Handled by the .finally() in send(); no-op here.
      return
  }
}
