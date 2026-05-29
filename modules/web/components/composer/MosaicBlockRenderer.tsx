import React, { useState } from 'react'
// Type-only import from the slim mosaic subpath. Even though `import
// type` is erased at compile time, Vite still resolves the module
// during pre-bundling — so the full @buildlish/core barrel would pull
// pg/redis/etc into the client deps cache. The subpath avoids it.
import type {
  ActionsBlock, AlertBlock, CodeBlock, CustomBlock, DividerBlock, EmbedBlock,
  FormBlock, ImageBlock, MarkdownBlock, MosaicAction, MosaicBlock, MosaicButton,
  MosaicField, MosaicMessage, ProgressBlock, QuoteBlock, StatBlock, TextBlock,
  ViewBlock,
} from '@buildlish/core/mosaic'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent } from '@/components/ui/card'
import {
  AlertCircle, CheckCircle2, Info, AlertTriangle, ArrowUp, ArrowDown, Minus, Loader2,
} from 'lucide-react'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

/**
 * Render a Mosaic message inline (chat surface or anywhere else).
 *
 *   <MosaicMessageRenderer message={msg} onAction={handleAction} token={token} />
 *
 * `onAction` receives every user interaction. The default handler:
 *   - `tool`     → posts back to the LLM endpoint as a tool result
 *   - `mutation` → calls the model API directly (no LLM round-trip)
 *   - `navigate` → triggers router navigation
 *   - `emit`     → bubbles to the host app
 *
 * Hosts that don't pass `onAction` get sensible defaults (mutations call
 * the standard data API, navigations open the URL, tool/emit are logged).
 */

export interface MosaicActionContext {
  block: MosaicBlock
  values?: Record<string, any>
  token?: string
}

interface RendererProps {
  message: MosaicMessage
  token?: string
  onAction?: (action: MosaicAction, ctx: MosaicActionContext) => void | Promise<void>
}

export const MosaicMessageRenderer: React.FC<RendererProps> = ({ message, token, onAction }) => {
  const handle = async (action: MosaicAction, ctx: MosaicActionContext) => {
    if (onAction) {
      try { await onAction(action, ctx) } catch (e: any) { toast.error(e?.message || String(e)) }
      return
    }
    // Default handlers
    if (action.kind === 'mutation') return defaultMutation(action, ctx, token)
    if (action.kind === 'navigate') return defaultNavigate(action)
    if (action.kind === 'tool')     return toast.info(`Tool: ${action.tool}`)
    if (action.kind === 'emit')     return toast.info(`Emit: ${action.name}`)
  }

  return (
    <div className="space-y-3">
      {message.title && <h3 className="text-sm font-semibold text-muted-foreground">{message.title}</h3>}
      {message.blocks.map((block, i) => (
        <BlockRenderer key={i} block={block} token={token} onAction={handle} />
      ))}
    </div>
  )
}

// ─── Per-block dispatch ─────────────────────────────────────────────────

const BlockRenderer: React.FC<{
  block: MosaicBlock
  token?: string
  onAction: (action: MosaicAction, ctx: MosaicActionContext) => void
}> = ({ block, token, onAction }) => {
  switch (block.type) {
    case 'text':     return <TextBlockView block={block as TextBlock} />
    case 'markdown': return <MarkdownBlockView block={block as MarkdownBlock} />
    case 'view':     return <ViewBlockView block={block as ViewBlock} token={token} />
    case 'form':     return <FormBlockView block={block as FormBlock} onAction={onAction} />
    case 'actions':  return <ActionsBlockView block={block as ActionsBlock} onAction={onAction} />
    case 'stat':     return <StatBlockView block={block as StatBlock} />
    case 'image':    return <ImageBlockView block={block as ImageBlock} />
    case 'divider':  return <DividerBlockView block={block as DividerBlock} />
    case 'embed':    return <EmbedBlockView block={block as EmbedBlock} />
    case 'code':     return <CodeBlockView block={block as CodeBlock} />
    case 'quote':    return <QuoteBlockView block={block as QuoteBlock} />
    case 'progress': return <ProgressBlockView block={block as ProgressBlock} />
    case 'alert':    return <AlertBlockView block={block as AlertBlock} onAction={onAction} />
    case 'custom':   return <CustomBlockView block={block as CustomBlock} token={token} onAction={onAction} />
    default:         return <div className="text-xs text-muted-foreground italic">Unknown block: {(block as any).type}</div>
  }
}

// ─── Block components ───────────────────────────────────────────────────

const TextBlockView: React.FC<{ block: TextBlock }> = ({ block }) => (
  <p className={cn('text-sm leading-relaxed', block.emphasis === 'muted' && 'text-muted-foreground', block.emphasis === 'strong' && 'font-medium')}>
    {block.content}
  </p>
)

const MarkdownBlockView: React.FC<{ block: MarkdownBlock }> = ({ block }) => (
  // Lightweight markdown → swap with react-markdown when added to deps
  <div className="prose prose-sm dark:prose-invert max-w-none">
    <pre className="whitespace-pre-wrap font-sans text-sm">{block.content}</pre>
  </div>
)

const ViewBlockView: React.FC<{ block: ViewBlock; token?: string }> = ({ block, token }) => {
  const [activeType, setActiveType] = useState(block.view.type)
  const definition = { ...block.view, type: activeType }
  const ViewComp = ComponentRegistry.resolve(`view.${activeType}`)
  const height = typeof block.height === 'number' ? `${block.height}px` : (block.height || 480)

  return (
    <Card className="overflow-hidden">
      {(block.title || block.switchable) && (
        <div className="flex items-center gap-2 border-b px-3 py-2 bg-muted/30">
          {block.title && <span className="text-sm font-medium">{block.title}</span>}
          {block.switchable && (
            <div className="ms-auto flex gap-1">
              {['list', 'kanban', 'table', 'calendar', 'gallery'].map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={activeType === t ? 'secondary' : 'ghost'}
                  className="h-6 text-[11px] px-2"
                  onClick={() => setActiveType(t)}
                >
                  {t}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      <div style={{ height }}>
        {ViewComp ? <ViewComp definition={definition} token={token} /> : (
          <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
            View type "{activeType}" not registered
          </div>
        )}
      </div>
    </Card>
  )
}

const FormBlockView: React.FC<{
  block: FormBlock
  onAction: (action: MosaicAction, ctx: MosaicActionContext) => void
}> = ({ block, onAction }) => {
  const [values, setValues] = useState<Record<string, any>>(block.initialValues || {})
  const [submitting, setSubmitting] = useState(false)

  const layout = block.layout || 'stacked'
  const gridCls =
    layout === 'two-column' ? 'grid grid-cols-1 md:grid-cols-2 gap-3' :
    layout === 'inline' ? 'flex flex-wrap gap-3 items-end' :
    'space-y-3'

  const submit = async () => {
    setSubmitting(true)
    try {
      await onAction(bindValues(block.submitAction, values), { block, values })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        {block.title && <div className="text-sm font-semibold">{block.title}</div>}
        <div className={gridCls}>
          {Object.entries(block.fields).map(([name, field]) => (
            <FieldInput
              key={name}
              name={name}
              field={field}
              value={values[name] ?? field.defaultValue ?? ''}
              onChange={(v) => setValues((prev) => ({ ...prev, [name]: v }))}
            />
          ))}
        </div>
        <div className="flex gap-2 pt-2 justify-end">
          {block.cancelAction && (
            <Button variant="ghost" size="sm" onClick={() => onAction(block.cancelAction!, { block, values })}>
              {block.cancelLabel || 'Cancel'}
            </Button>
          )}
          <Button size="sm" onClick={submit} disabled={submitting}>
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin me-1" />}
            {block.submitLabel || 'Submit'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

const FieldInput: React.FC<{
  name: string
  field: MosaicField
  value: any
  onChange: (v: any) => void
}> = ({ name, field, value, onChange }) => {
  if (field.hidden) return null
  const label = field.label || name
  const wrap = (input: React.ReactNode) => (
    <div className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">
        {label}{field.required && <span className="text-destructive ms-0.5">*</span>}
      </label>
      {input}
      {field.helpText && <p className="text-[10px] text-muted-foreground">{field.helpText}</p>}
    </div>
  )

  switch (field.type) {
    case 'text': case 'rich_text':
      return wrap(<Textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="text-sm" rows={3} readOnly={field.readonly} />)
    case 'boolean': case 'toggle':
      return wrap(<Checkbox checked={!!value} onCheckedChange={(v) => onChange(!!v)} disabled={field.readonly} />)
    case 'select': case 'radio':
      return wrap(
        <Select value={String(value ?? '')} onValueChange={onChange} disabled={field.readonly}>
          <SelectTrigger className="h-8 text-sm"><SelectValue placeholder={field.placeholder} /></SelectTrigger>
          <SelectContent>
            {(field.options || []).map((o) => (
              <SelectItem key={o.value} value={String(o.value)} className="text-sm">{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>,
      )
    case 'integer': case 'number': case 'money': case 'percentage': case 'currency':
      return wrap(<Input type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} placeholder={field.placeholder} className="h-8 text-sm" min={field.min} max={field.max} step={field.step} readOnly={field.readonly} />)
    case 'date':
      return wrap(<Input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'datetime':
      return wrap(<Input type="datetime-local" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'time':
      return wrap(<Input type="time" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'email':
      return wrap(<Input type="email" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'url':
      return wrap(<Input type="url" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'password':
      return wrap(<Input type="password" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'color':
      return wrap(<input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} className="h-8 w-16 rounded border" disabled={field.readonly} />)
    case 'phone':
      return wrap(<Input type="tel" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="h-8 text-sm" readOnly={field.readonly} />)
    case 'slider':
      return wrap(<input type="range" min={field.min ?? 0} max={field.max ?? 100} step={field.step ?? 1} value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} className="w-full" disabled={field.readonly} />)
    case 'rating': {
      const max = field.max ?? 5
      return wrap(
        <div className="flex gap-0.5">
          {Array.from({ length: max }).map((_, i) => (
            <button key={i} type="button" onClick={() => onChange(i + 1)} disabled={field.readonly} className="text-lg leading-none">
              {(value ?? 0) > i ? '★' : '☆'}
            </button>
          ))}
        </div>,
      )
    }
    default:
      return wrap(<Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className="h-8 text-sm" readOnly={field.readonly} />)
  }
}

const ActionsBlockView: React.FC<{ block: ActionsBlock; onAction: (a: MosaicAction, c: MosaicActionContext) => void }> = ({ block, onAction }) => {
  const align = block.align === 'between' ? 'justify-between' : block.align === 'center' ? 'justify-center' : block.align === 'end' ? 'justify-end' : 'justify-start'
  return (
    <div className={cn('flex gap-2 flex-wrap', align)}>
      {block.buttons.map((b, i) => (
        <ActionButton key={i} button={b} onAction={(a) => onAction(a, { block })} />
      ))}
    </div>
  )
}

const ActionButton: React.FC<{ button: MosaicButton; onAction: (a: MosaicAction) => void }> = ({ button, onAction }) => {
  const variant = button.variant === 'primary' ? 'default' : (button.variant as any) || 'secondary'
  return (
    <Button variant={variant} size={button.size === 'sm' ? 'sm' : button.size === 'lg' ? 'lg' : 'default'} disabled={button.disabled} onClick={() => onAction(button.action)}>
      {button.label}
    </Button>
  )
}

const StatBlockView: React.FC<{ block: StatBlock }> = ({ block }) => (
  <Card className="px-4 py-3">
    <div className="text-xs text-muted-foreground">{block.label}</div>
    <div className="flex items-baseline gap-2 mt-1">
      <div className="text-2xl font-semibold tabular-nums">{block.value}</div>
      {block.unit && <div className="text-xs text-muted-foreground">{block.unit}</div>}
      {block.delta && (
        <div className={cn('flex items-center text-xs font-medium', block.delta.direction === 'up' ? 'text-emerald-600' : block.delta.direction === 'down' ? 'text-destructive' : 'text-muted-foreground')}>
          {block.delta.direction === 'up' ? <ArrowUp className="h-3 w-3" /> : block.delta.direction === 'down' ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
          {Math.abs(block.delta.value)}{block.delta.label && <span className="ms-1 opacity-70">{block.delta.label}</span>}
        </div>
      )}
    </div>
  </Card>
)

const ImageBlockView: React.FC<{ block: ImageBlock }> = ({ block }) => (
  <figure className="space-y-1">
    <img src={block.url} alt={block.alt || ''} className={cn('max-w-full', block.rounded && 'rounded-lg')} width={block.width} height={block.height} />
    {block.caption && <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption>}
  </figure>
)

const DividerBlockView: React.FC<{ block: DividerBlock }> = ({ block }) => (
  block.label
    ? <div className="flex items-center gap-2 my-2"><div className="flex-1 h-px bg-border" /><span className="text-[10px] uppercase text-muted-foreground">{block.label}</span><div className="flex-1 h-px bg-border" /></div>
    : <hr className="my-2 border-border" />
)

const EmbedBlockView: React.FC<{ block: EmbedBlock }> = ({ block }) => (
  <Card className="overflow-hidden">
    {block.title && <div className="px-3 py-2 border-b bg-muted/30 text-sm font-medium">{block.title}</div>}
    <iframe
      src={block.url}
      title={block.title || 'Embed'}
      sandbox={block.sandbox || 'allow-scripts allow-same-origin allow-forms allow-popups'}
      style={{ width: '100%', height: block.height || 480, border: 0 }}
    />
  </Card>
)

const CodeBlockView: React.FC<{ block: CodeBlock }> = ({ block }) => (
  <Card className="overflow-hidden">
    {(block.filename || block.language) && (
      <div className="flex items-center gap-2 px-3 py-1.5 border-b bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground font-mono">
        {block.filename}
        {block.language && <Badge variant="secondary" className="text-[10px] ms-auto">{block.language}</Badge>}
      </div>
    )}
    <pre className="text-xs font-mono p-3 overflow-auto bg-muted/20">{block.content}</pre>
  </Card>
)

const QuoteBlockView: React.FC<{ block: QuoteBlock }> = ({ block }) => (
  <blockquote className="border-s-4 border-primary/40 ps-3 py-1 text-sm italic">
    {block.content}
    {block.attribution && <footer className="text-xs text-muted-foreground mt-1 not-italic">— {block.attribution}</footer>}
  </blockquote>
)

const ProgressBlockView: React.FC<{ block: ProgressBlock }> = ({ block }) => (
  <div className="space-y-1">
    {block.label && (
      <div className="flex items-center justify-between text-xs">
        <span>{block.label}</span>
        <span className="text-muted-foreground tabular-nums">{Math.round(block.value)}%</span>
      </div>
    )}
    <Progress value={block.value} className="h-2" />
    {block.description && <p className="text-[11px] text-muted-foreground">{block.description}</p>}
  </div>
)

const AlertBlockView: React.FC<{ block: AlertBlock; onAction: (a: MosaicAction, c: MosaicActionContext) => void }> = ({ block, onAction }) => {
  const variantCls =
    block.variant === 'success' ? 'border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200' :
    block.variant === 'warning' ? 'border-amber-500/30 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200' :
    block.variant === 'error' ? 'border-destructive/30 bg-destructive/10 text-destructive' :
    'border-blue-500/30 bg-blue-50 dark:bg-blue-950/20 text-blue-900 dark:text-blue-200'
  const Icon = block.variant === 'success' ? CheckCircle2 : block.variant === 'warning' ? AlertTriangle : block.variant === 'error' ? AlertCircle : Info
  return (
    <div className={cn('rounded-lg border p-3 flex gap-3', variantCls)}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="flex-1 space-y-1">
        {block.title && <div className="text-sm font-semibold">{block.title}</div>}
        <div className="text-sm">{block.message}</div>
        {block.action && (
          <div className="pt-1">
            <ActionButton button={block.action} onAction={(a) => onAction(a, { block })} />
          </div>
        )}
      </div>
    </div>
  )
}

const CustomBlockView: React.FC<{
  block: CustomBlock
  token?: string
  onAction: (a: MosaicAction, c: MosaicActionContext) => void
}> = ({ block, token, onAction }) => {
  const Comp = ComponentRegistry.resolve(`mosaic.${block.kind}`)
  if (!Comp) {
    return (
      <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        Unknown Mosaic component: <span className="font-mono">mosaic.{block.kind}</span>
      </div>
    )
  }
  return <Comp {...(block.props || {})} token={token} onAction={onAction} />
}

// ─── Default action handlers ────────────────────────────────────────────

function bindValues(action: MosaicAction, values: Record<string, any>): MosaicAction {
  if (action.kind === 'tool' || action.kind === 'mutation') {
    const binds = (action as any).binds as Record<string, string> | undefined
    if (!binds) return action
    const resolved: Record<string, any> = {}
    for (const [k, v] of Object.entries(binds)) {
      if (typeof v === 'string' && v.startsWith('$')) {
        resolved[k] = values[v.slice(1)]
      } else {
        resolved[k] = v
      }
    }
    if (action.kind === 'mutation') {
      return { ...action, values: { ...action.values, ...resolved } }
    }
    return { ...action, passthrough: { ...action.passthrough, ...resolved } }
  }
  return action
}

async function defaultMutation(action: MutationActionLike, ctx: MosaicActionContext, token?: string): Promise<void> {
  if (!token) { toast.error('Missing auth token'); return }
  const headers: Record<string, string> = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  const base = `/api/v1/${action.model}`
  const merged = { ...action.values, ...(ctx.values || {}) }
  try {
    if (action.op === 'create') {
      const res = await fetch(base, { method: 'POST', headers, body: JSON.stringify(merged) })
      if (!res.ok) throw new Error(await res.text())
      toast.success(action.successMessage || 'Created')
    } else if (action.op === 'update' && action.recordId) {
      const res = await fetch(`${base}/${action.recordId}`, { method: 'PATCH', headers, body: JSON.stringify(merged) })
      if (!res.ok) throw new Error(await res.text())
      toast.success(action.successMessage || 'Updated')
    } else if (action.op === 'delete' && action.recordId) {
      const res = await fetch(`${base}/${action.recordId}`, { method: 'DELETE', headers })
      if (!res.ok) throw new Error(await res.text())
      toast.success(action.successMessage || 'Deleted')
    } else if (action.op === 'action' && action.recordId && action.method) {
      const res = await fetch(`${base}/${action.recordId}/${action.method}`, { method: 'POST', headers, body: JSON.stringify(merged) })
      if (!res.ok) throw new Error(await res.text())
      toast.success(action.successMessage || 'Done')
    }
  } catch (e: any) {
    toast.error(e?.message || String(e))
  }
}

function defaultNavigate(action: NavigateActionLike) {
  if (action.target === 'url') {
    window.open(action.ref, '_blank', 'noopener,noreferrer')
  } else {
    // Trust the host's router to react to a custom event
    window.dispatchEvent(new CustomEvent('mosaic:navigate', { detail: action }))
  }
}

type MutationActionLike = Extract<MosaicAction, { kind: 'mutation' }>
type NavigateActionLike = Extract<MosaicAction, { kind: 'navigate' }>
