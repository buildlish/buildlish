/**
 * AssistantPanel protocol — the JSON envelope the agent emits.
 *
 * Borrows the Mosaic protocol spirit (see MOSAIC_STRATEGY.md): every
 * assistant turn is a stream of *blocks*. Some blocks are text, some
 * are tool calls in flight, some are tool results, and some are
 * artifacts (a rendered view / dashboard / form / code edit / approval
 * card) the user sees materialise on the right-hand artifact canvas.
 *
 * This file is the single source of truth — keep it server-shareable
 * (no imports of React) so the streaming agent on the gateway and the
 * panel UI both compile against the same types.
 */

// ── Identity & turns ───────────────────────────────────────────────

export type Role = 'user' | 'assistant' | 'system' | 'tool'

export interface Turn {
  id: string
  role: Role
  blocks: Block[]
  createdAt: string
  /** Reasoning chain (Claude/GPT extended thinking) — collapsed by default. */
  thinking?: string
  /** If true, this turn is still streaming. */
  pending?: boolean
}

// ── Blocks ─────────────────────────────────────────────────────────

export type Block =
  | TextBlock
  | ToolCallBlock
  | ToolResultBlock
  | ArtifactBlock
  | ApprovalBlock
  | ErrorBlock
  | SubagentBlock

export interface TextBlock {
  type: 'text'
  text: string
  /** Streaming partial — `text` is appended as deltas arrive. */
  pending?: boolean
}

export interface ToolCallBlock {
  type: 'tool_call'
  id: string
  /** Dot-namespaced tool name. e.g. "view.open", "record.create". */
  tool: string
  args: Record<string, unknown>
  /** Wall-clock duration once finished. */
  durationMs?: number
}

export interface ToolResultBlock {
  type: 'tool_result'
  /** Matches ToolCallBlock.id */
  callId: string
  ok: boolean
  /** Compact, human-readable result for the chat stream. */
  summary?: string
  /** Full payload (renders in the artifact canvas if `artifact` set). */
  data?: unknown
  /** When set, the canvas swaps to this artifact. */
  artifact?: ArtifactBlock
  error?: string
}

/**
 * ArtifactBlock — what shows up on the right-hand canvas.
 *
 * `kind` decides the renderer. Each kind has its own typed payload so
 * the canvas can render natively (a real view, a real dashboard, a real
 * editor) instead of generic markdown.
 */
export type ArtifactBlock =
  | { type: 'artifact'; kind: 'view';     id: string; title?: string; payload: ViewArtifact }
  | { type: 'artifact'; kind: 'dashboard'; id: string; title?: string; payload: DashboardArtifact }
  | { type: 'artifact'; kind: 'form';     id: string; title?: string; payload: FormArtifact }
  | { type: 'artifact'; kind: 'report';   id: string; title?: string; payload: ReportArtifact }
  | { type: 'artifact'; kind: 'workflow'; id: string; title?: string; payload: WorkflowArtifact }
  | { type: 'artifact'; kind: 'code';     id: string; title?: string; payload: CodeArtifact }
  | { type: 'artifact'; kind: 'html';     id: string; title?: string; payload: HtmlArtifact }

export interface ViewArtifact {
  /** Buildlish view id (e.g. "crmlead.list") OR an inline view definition. */
  viewId?: string
  inline?: unknown
  model?: string
  filters?: unknown[]
  /** When true, the user can interact (write back to the DB). */
  interactive?: boolean
}

export interface DashboardArtifact {
  widgets: Array<{ type: string; props: Record<string, unknown> }>
  layout?: 'grid' | 'flow'
}

export interface FormArtifact {
  fields: Array<{ name: string; type: string; label: string; required?: boolean; help?: string }>
  /** Tool to invoke on submit. */
  submitTool: string
  /** Static bindings or `$field` placeholders. */
  bindings?: Record<string, unknown>
}

export interface ReportArtifact {
  /** Buildlish report id, or inline definition. */
  reportId?: string
  params?: Record<string, unknown>
  /** Pre-rendered HTML if the agent already generated it. */
  html?: string
}

export interface WorkflowArtifact {
  /** Inline workflow definition (nodes + edges) for visualisation. */
  nodes: Array<{ id: string; label: string; kind: 'trigger' | 'action' | 'branch' | 'end' }>
  edges: Array<{ from: string; to: string; label?: string }>
}

export interface CodeArtifact {
  /** File path being edited (relative to repo). */
  path: string
  language: string
  /** Full file contents OR a unified diff. */
  content: string
  isDiff?: boolean
}

export interface HtmlArtifact {
  html: string
  sandbox?: boolean   // render inside iframe
}

/**
 * ApprovalBlock — pause the agent and ask the user to confirm a
 * destructive or expensive action. Renders inline in the chat stream
 * as an action card (Mosaic UI for approvals). Once the user clicks
 * approve / reject, the agent resumes with the answer in the next turn.
 */
export interface ApprovalBlock {
  type: 'approval'
  id: string
  /** Human title — "Delete 12 records?" */
  title: string
  /** Body — what will happen, what's at stake. */
  body: string
  /** Tool that will execute on approval. */
  tool: string
  args: Record<string, unknown>
  /** Severity — affects colour treatment. */
  severity?: 'info' | 'warning' | 'danger'
  status?: 'pending' | 'approved' | 'rejected'
}

export interface ErrorBlock {
  type: 'error'
  message: string
  /** Tool call id that failed, if any. */
  callId?: string
}

/**
 * SubagentBlock — chat-side visibility for `AgentOrchestrator.fanOut`
 * and `agent_route`. When Yahya routes a turn to a specialist agent,
 * the SSE stream emits one of these so the UI can render the chain
 * as a collapsible row ("→ contacts.lead_qualifier · 4 tools · 1.2s").
 *
 * `status` flips as the sub-agent progresses; `result` carries the
 * final summary string once `status === 'done'`.
 */
export interface SubagentBlock {
  type: 'subagent'
  id: string
  agentCode: string
  agentName?: string
  reason?: string
  parentRunId?: string
  /** Nested tool calls / sub-agents observed during this run. */
  trace?: Array<{ tool?: string; summary?: string; ok?: boolean }>
  durationMs?: number
  result?: string
  status: 'started' | 'streaming' | 'done' | 'error'
}
