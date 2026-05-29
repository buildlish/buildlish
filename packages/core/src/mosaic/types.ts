/**
 * Mosaic — Buildlish's generative UI protocol.
 *
 * An AI agent (or any backend) returns a `MosaicMessage` instead of
 * markdown text. The renderer turns each block into a live, interactive
 * UI component. User interactions either:
 *
 *   1. Fire a tool call back to the LLM (`tool` action)
 *   2. Write directly to a Buildlish model via the existing API engine
 *      (`mutation` action) — no LLM round-trip required
 *   3. Navigate to another view (`navigate` action)
 *   4. Emit a custom event the host app handles
 *
 * Every block is renderable, embeddable, and serialisable.
 */

export type MosaicVersion = '0.1'

export interface MosaicMessage {
  type: 'mosaic.message'
  version: MosaicVersion
  /** Stable id used to deduplicate / update streaming messages. */
  streamId?: string
  /** Optional title for the whole message (shown in collapsed previews). */
  title?: string
  blocks: MosaicBlock[]
  /** Metadata for analytics / debugging. */
  meta?: {
    model?: string                           // LLM model that emitted this
    tenantId?: string
    locale?: string
    [k: string]: any
  }
}

// ─── Blocks ──────────────────────────────────────────────────────────────

export type MosaicBlock =
  | TextBlock
  | MarkdownBlock
  | ViewBlock
  | FormBlock
  | ActionsBlock
  | StatBlock
  | ImageBlock
  | DividerBlock
  | EmbedBlock
  | CodeBlock
  | QuoteBlock
  | ProgressBlock
  | AlertBlock
  | CustomBlock

export interface TextBlock {
  type: 'text'
  content: string
  emphasis?: 'normal' | 'muted' | 'strong'
}

export interface MarkdownBlock {
  type: 'markdown'
  content: string
}

/**
 * The killer block — embeds ANY of the 32 Buildlish view types inline.
 * `view` follows the same shape as a row in `View.definition` so any
 * existing renderer works without changes.
 */
export interface ViewBlock {
  type: 'view'
  title?: string
  view: ViewInstance
  /** Optional height in px or '100%' / 'auto'. */
  height?: number | string
  /** Show a toolbar with view-type switcher (list ↔ kanban ↔ table). */
  switchable?: boolean
  /** When true, embed a refresh button + auto-refresh interval (seconds). */
  refreshIntervalSec?: number
}

/**
 * Form block — collects user input that the AI consumes via the bound action.
 * Fields use the same shape as form view fields.
 */
export interface FormBlock {
  type: 'form'
  title?: string
  submitLabel?: string
  cancelLabel?: string
  fields: Record<string, MosaicField>
  layout?: 'stacked' | 'inline' | 'two-column'
  initialValues?: Record<string, any>
  submitAction: MosaicAction
  cancelAction?: MosaicAction
}

/**
 * Action button group — first-class CTAs rather than wrapping them in a form.
 */
export interface ActionsBlock {
  type: 'actions'
  buttons: MosaicButton[]
  align?: 'start' | 'center' | 'end' | 'between'
}

/**
 * Single big-number stat — useful for the AI to highlight a KPI before a
 * more detailed view.
 */
export interface StatBlock {
  type: 'stat'
  label: string
  value: string | number
  unit?: string
  delta?: { value: number; direction: 'up' | 'down' | 'flat'; label?: string }
  icon?: string
  color?: string
  trend?: number[]    // optional sparkline data
}

export interface ImageBlock {
  type: 'image'
  url: string
  alt?: string
  caption?: string
  width?: number
  height?: number
  rounded?: boolean
}

export interface DividerBlock {
  type: 'divider'
  label?: string
}

/** iframe embed of external content (with sandbox enforced). */
export interface EmbedBlock {
  type: 'embed'
  url: string
  title?: string
  height?: number
  sandbox?: string
}

export interface CodeBlock {
  type: 'code'
  language?: string
  content: string
  filename?: string
}

export interface QuoteBlock {
  type: 'quote'
  content: string
  attribution?: string
}

export interface ProgressBlock {
  type: 'progress'
  label?: string
  /** 0..100 */
  value: number
  status?: 'idle' | 'running' | 'success' | 'failed'
  description?: string
}

export interface AlertBlock {
  type: 'alert'
  variant: 'info' | 'success' | 'warning' | 'error'
  title?: string
  message: string
  action?: MosaicButton
}

/**
 * Escape hatch for component packs that aren't in core. The host renderer
 * resolves the component via ComponentRegistry: `mosaic.{kind}`.
 */
export interface CustomBlock {
  type: 'custom'
  kind: string
  props?: Record<string, any>
  children?: MosaicBlock[]
}

// ─── View instance (what gets rendered inside a ViewBlock) ──────────────

/**
 * Mosaic-flavoured view definition. Compatible with the existing View
 * model's `definition` shape, with TWO extra capabilities:
 *
 *   1. `data?: any[]` — inline data, bypassing the model layer. Lets
 *      the AI render results from a third-party API without our DB
 *      needing to know about it.
 *
 *   2. `actions?` — per-row / per-cell action bindings that fire when
 *      the user clicks / edits / drags. Each action either rounds back
 *      to the LLM or writes directly to the model.
 */
export interface ViewInstance {
  /** Any registered view type — list/form/kanban/calendar/gantt/etc. */
  type: string
  /** Model-bound data path. Mutually exclusive with `data`. */
  model?: string
  /** Inline data array (for non-Buildlish API results). */
  data?: any[]
  /** Filters (Buildlish domain syntax). */
  filters?: any[]
  /** Other type-specific config (fields, layout, startField, etc.). */
  [key: string]: any
}

// ─── Fields, actions, buttons ───────────────────────────────────────────

export interface MosaicField {
  type:
    | 'string' | 'text' | 'rich_text' | 'password'
    | 'integer' | 'number' | 'money' | 'percentage' | 'currency'
    | 'boolean' | 'toggle'
    | 'date' | 'datetime' | 'time' | 'duration'
    | 'select' | 'multi_select' | 'radio' | 'pill' | 'chip_input'
    | 'color' | 'image' | 'file' | 'url' | 'email' | 'phone'
    | 'json' | 'code'
    | 'relation' | 'multi_relation'
    | 'coordinate' | 'rating' | 'slider'
  label?: string
  placeholder?: string
  required?: boolean
  readonly?: boolean
  hidden?: boolean
  defaultValue?: any
  options?: Array<{ value: any; label: string; color?: string; icon?: string }>
  min?: number
  max?: number
  step?: number
  relationModel?: string
  pattern?: string
  helpText?: string
  validate?: { regex?: string; min?: number; max?: number; oneOf?: any[] }
}

export type MosaicAction = ToolAction | MutationAction | NavigateAction | EmitAction

/** Round-trip to the LLM with the collected values. */
export interface ToolAction {
  kind: 'tool'
  tool: string                                // e.g. 'send_dunning'
  binds?: Record<string, string>              // { amount: '$amount' }
  passthrough?: Record<string, any>
  confirm?: { title: string; message?: string; danger?: boolean }
}

/** Direct write to a Buildlish model — no LLM round-trip. */
export interface MutationAction {
  kind: 'mutation'
  model: string                               // 'acc_payments'
  op: 'create' | 'update' | 'delete' | 'action'
  recordId?: string                           // for update/delete/action
  values?: Record<string, any>                // for create/update
  method?: string                             // for action (e.g. 'rotateSecret')
  binds?: Record<string, string>              // { amount: '$amount' }
  optimistic?: boolean
  confirm?: { title: string; message?: string; danger?: boolean }
  successMessage?: string
}

/** Open another view / form / external URL. */
export interface NavigateAction {
  kind: 'navigate'
  target: 'view' | 'form' | 'url' | 'model'
  ref: string                                  // view id, model name, URL, etc.
  recordId?: string
}

/** Emit a custom event the host app captures via onAction. */
export interface EmitAction {
  kind: 'emit'
  name: string
  payload?: Record<string, any>
}

export interface MosaicButton {
  label: string
  icon?: string
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  action: MosaicAction
  disabled?: boolean
}

// ─── Helpers ────────────────────────────────────────────────────────────

/** Type-guard a Mosaic message — useful when an LLM may return either text or Mosaic. */
export function isMosaicMessage(input: any): input is MosaicMessage {
  return !!input
    && typeof input === 'object'
    && input.type === 'mosaic.message'
    && Array.isArray(input.blocks)
}

/**
 * Parse a string that may or may not contain Mosaic JSON. Common forms:
 *   1. Full JSON: `{"type":"mosaic.message",...}`
 *   2. Fenced block: ```mosaic\n{...}\n```
 *   3. Mixed prose + fenced block
 *   4. Plain text — wrapped into a single TextBlock
 */
export function parseMosaic(raw: string): MosaicMessage {
  const trimmed = raw.trim()
  // Direct JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (isMosaicMessage(parsed)) return parsed
    } catch {}
  }
  // Fenced block
  const fence = trimmed.match(/```(?:mosaic|json)\s*\n([\s\S]*?)\n```/)
  if (fence?.[1]) {
    try {
      const parsed = JSON.parse(fence[1])
      if (isMosaicMessage(parsed)) return parsed
    } catch {}
  }
  // Fallback: wrap as plain text
  return {
    type: 'mosaic.message',
    version: '0.1',
    blocks: [{ type: 'text', content: raw }],
  }
}
