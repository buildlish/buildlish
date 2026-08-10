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
import { persist } from 'zustand/middleware'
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

/**
 * ConversationSummary — what's stored per conversation in localStorage.
 *
 * `title` is derived from the first user message (truncated). `updatedAt`
 * is an ISO timestamp so the sidebar can sort newest-first.
 *
 * We persist the FULL `turns` array so flipping back to a past
 * conversation restores the actual exchange. Heavy turns (artifact
 * payloads, structured tool data) are dropped before write — only
 * blocks the user reads need to survive a reload.
 */
export interface ConversationSummary {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  turns: Turn[]
  /** Last attached context — restored when the conversation is opened. */
  attachedContext?: AssistantContext | null
  /** Which agent the conversation runs under (when picked). */
  agentCode?: string | null
  /** Short-term working memory the agent maintains across turns
   *  WITHIN this conversation. Not persisted to AiMemory — cleared
   *  on `newConversation()`. Use for "I'm currently looking at
   *  lead #L-128" kind of facts that should bias the next turn
   *  but shouldn't pollute the global memory. */
  workingMemory?: Record<string, unknown>
}

/**
 * AgentOption — minimal shape returned by GET /api/ai/agents. The full
 * AiAgent row has more (skills, scope, budget) but the picker only
 * needs id/code/name/description/sourceModule for rendering + selection.
 */
export interface AgentOption {
  id: string
  code: string
  name: string
  description?: string | null
  sourceModule?: string | null
  persona?: string | null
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

  /** Saved conversations (newest first). Persisted to localStorage. */
  conversations: ConversationSummary[]
  /** The conversation `turns` currently belong to. Null = unsaved draft. */
  currentConversationId: string | null

  /** Cached list of agents loaded from GET /api/ai/agents. */
  agents: AgentOption[]
  agentsLoading: boolean
  /** Selected agent code (e.g. "contacts.lead_qualifier"). */
  selectedAgentCode: string | null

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
  /** Thumbs-up / thumbs-down on an assistant turn — fires the
   *  verdict loop that produces a preference memory. */
  sendFeedback: (turnId: string, verdict: 'up' | 'down', note?: string) => Promise<void>

  // ── Conversation management ────────────────────────────────────
  /** Start a fresh conversation; the in-flight turns are discarded. */
  newConversation: () => void
  /** Open a saved conversation — replaces `turns` with the stored set. */
  loadConversation: (id: string) => void
  /** Drop a saved conversation. If it was current, switch to a new one. */
  deleteConversation: (id: string) => void
  /** Rename an existing conversation. */
  renameConversation: (id: string, title: string) => void

  // ── Agents ─────────────────────────────────────────────────────
  loadAgents: () => Promise<void>
  setAgentCode: (code: string | null) => void

  // ── Working memory (conversation-scoped) ───────────────────────
  /** Merge key/values into the current conversation's working memory.
   *  Persisted alongside the conversation so reopening it restores
   *  context. */
  setWorkingMemory: (patch: Record<string, unknown>) => void

  /** Internals — exposed for the panel components. */
  _pushTurn: (turn: Turn) => void
  _setArtifact: (artifact: ArtifactBlock | null) => void
  _newId: () => string
  /** Snapshot the active turns into the conversations list. Called
   *  whenever a turn lands so the sidebar stays in sync. */
  _saveCurrentConversation: () => void
}

/**
 * Persistence — `conversations`, the current conversation pointer, and
 * the chosen agent survive a reload. Volatile UI state (open/closed,
 * streaming, ephemeral artifact, providers cache) is intentionally
 * EXCLUDED via `partialize` so a refresh always lands the panel in a
 * clean, closed state with the user's history intact.
 */
export const useAssistant = create<AssistantState>()(
  persist(
    (set, get) => ({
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
  conversations: [],
  currentConversationId: null,
  agents: [],
  agentsLoading: false,
  selectedAgentCode: null,

  toggle: () => set((s) => ({ open: !s.open })),
  openWith: (opts) =>
    set(() => {
      const next: Partial<AssistantState> = { open: true }
      if (opts?.context) next.attachedContext = opts.context
      // Lazy-load providers on first open.
      if (get().providers.length === 0 && !get().providersLoading) {
        setTimeout(() => get().loadProviders(), 0)
      }
      if (get().agents.length === 0 && !get().agentsLoading) {
        setTimeout(() => get().loadAgents(), 0)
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

  // ── Conversation management ────────────────────────────────────
  newConversation: () =>
    set({
      turns: [],
      currentConversationId: null,
      currentArtifact: null,
      pendingApprovals: [],
      attachedContext: null,
    }),

  loadConversation: (id) => {
    const conv = get().conversations.find((c) => c.id === id)
    if (!conv) return
    set({
      turns: conv.turns,
      currentConversationId: conv.id,
      attachedContext: conv.attachedContext ?? null,
      selectedAgentCode: conv.agentCode ?? get().selectedAgentCode,
      currentArtifact: null,
      pendingApprovals: [],
      open: true,
    })
  },

  deleteConversation: (id) => {
    const wasCurrent = get().currentConversationId === id
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      ...(wasCurrent ? { turns: [], currentConversationId: null } : {}),
    }))
  },

  renameConversation: (id, title) => {
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === id ? { ...c, title, updatedAt: new Date().toISOString() } : c,
      ),
    }))
  },

  // ── Agents ─────────────────────────────────────────────────────
  loadAgents: async () => {
    if (get().agentsLoading) return
    set({ agentsLoading: true })
    try {
      const res = await fetch('/api/ai/agents', { headers: authHeaders() })
      if (!res.ok) throw new Error(`/api/ai/agents → ${res.status}`)
      const list = (await res.json()) as AgentOption[]
      set({ agents: Array.isArray(list) ? list : [], agentsLoading: false })
    } catch {
      set({ agents: [], agentsLoading: false })
    }
  },
  setAgentCode: (code) => {
    set({ selectedAgentCode: code })
    // Persist on the current conversation so reopening it keeps the
    // chosen agent.
    const { currentConversationId } = get()
    if (currentConversationId) {
      set((s) => ({
        conversations: s.conversations.map((c) =>
          c.id === currentConversationId ? { ...c, agentCode: code, updatedAt: new Date().toISOString() } : c,
        ),
      }))
    }
  },

  setWorkingMemory: (patch: Record<string, unknown>) => {
    const { currentConversationId, conversations } = get()
    if (!currentConversationId) return
    set({
      conversations: conversations.map((c) =>
        c.id === currentConversationId
          ? {
              ...c,
              workingMemory: { ...(c.workingMemory || {}), ...patch },
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    })
  },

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
          agentCode: get().selectedAgentCode,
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
      // Snapshot into the conversation history so the sidebar reflects
      // the latest exchange even if the user backs out without
      // explicitly saving.
      get()._saveCurrentConversation()
    }
  },

  /**
   * Send thumbs-up / thumbs-down on a Yahya turn. Feeds the
   * SuggestionService → preference memory pipeline so the next run
   * with the same subject / agent / user sees the verdict.
   */
  sendFeedback: async (turnId: string, verdict: 'up' | 'down', note?: string) => {
    // Optimistically stash the verdict on the turn so the UI updates
    // immediately; revert on failure.
    set((s) => ({
      turns: s.turns.map((t) =>
        t.id === turnId ? { ...t, feedback: verdict } : t,
      ) as any,
    }))
    try {
      const userTurn = get().turns.find((t) => t.role === 'user')
      const firstText =
        userTurn?.blocks.find((b): b is { type: 'text'; text: string } => b.type === 'text')?.text
      await fetch('/api/ai/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          turnId,
          conversationId: get().currentConversationId,
          verdict,
          note,
          agentCode: get().selectedAgentCode,
          subjectModel: get().attachedContext?.kind === 'view' ? String(get().attachedContext?.id ?? '') : undefined,
          summary: (firstText || '').slice(0, 200),
        }),
      })
    } catch {
      set((s) => ({
        turns: s.turns.map((t) =>
          t.id === turnId ? { ...t, feedback: null } : t,
        ) as any,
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

  /**
   * Snapshot the active turns into `conversations`. Called from the
   * SSE event handler whenever a turn lands so the sidebar reflects
   * the latest exchange. Builds a title from the first user message
   * the first time a draft is saved.
   */
  _saveCurrentConversation: () => {
    const { turns, currentConversationId, conversations, attachedContext, selectedAgentCode } = get()
    if (turns.length === 0) return
    const now = new Date().toISOString()

    // Derive the title from the first user text block (or fall back).
    const firstUser = turns.find((t) => t.role === 'user')
    const firstText =
      firstUser?.blocks.find((b): b is { type: 'text'; text: string } => b.type === 'text')?.text
    const title = (firstText || 'New conversation').slice(0, 80)

    if (currentConversationId) {
      set({
        conversations: conversations.map((c) =>
          c.id === currentConversationId
            ? { ...c, turns, attachedContext, agentCode: selectedAgentCode, updatedAt: now }
            : c,
        ),
      })
    } else {
      const id = `conv_${Math.random().toString(36).slice(2, 10)}`
      set({
        currentConversationId: id,
        conversations: [
          {
            id,
            title,
            createdAt: now,
            updatedAt: now,
            turns,
            attachedContext,
            agentCode: selectedAgentCode,
          },
          ...conversations,
        ],
      })
    }
  },
    }),
    {
      name: 'buildlish.yahya',
      version: 1,
      // Only persist user-meaningful state. Live UI (open / streaming /
      // pendingApprovals / currentArtifact) and server caches (providers
      // / agents) are intentionally NOT stored — they reload on demand.
      partialize: (s) => ({
        conversations: s.conversations,
        currentConversationId: s.currentConversationId,
        turns: s.turns,
        attachedContext: s.attachedContext,
        selectedAgentCode: s.selectedAgentCode,
        providerId: s.providerId,
      }),
    },
  ),
)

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
  | { type: 'subagent';    update: { id: string; agentCode?: string; agentName?: string; reason?: string; parentRunId?: string; status?: 'started' | 'streaming' | 'done' | 'error'; result?: string; durationMs?: number; trace?: any[] } }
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

    case 'subagent': {
      // Merge into the latest subagent block on the turn, or append
      // a new one. Lets the server emit a single SSE event per state
      // change without the client having to track ordering.
      const u = event.update
      set((s) => ({
        turns: s.turns.map((t) => {
          if (t.id !== assistantId) return t
          const blocks = [...t.blocks]
          const idx = blocks.findIndex(
            (b: any) => b.type === 'subagent' && b.id === u.id,
          )
          if (idx >= 0) {
            blocks[idx] = { ...(blocks[idx] as any), ...u, type: 'subagent', id: u.id }
          } else {
            blocks.push({
              type: 'subagent',
              id: u.id,
              agentCode: u.agentCode ?? 'unknown',
              agentName: u.agentName,
              reason: u.reason,
              parentRunId: u.parentRunId,
              status: u.status ?? 'started',
              result: u.result,
              durationMs: u.durationMs,
              trace: u.trace ?? [],
            } as any)
          }
          return { ...t, blocks }
        }),
      }))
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
