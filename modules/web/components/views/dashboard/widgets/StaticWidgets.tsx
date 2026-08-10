import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type {
  TextWidget as TextWidgetDef,
  DividerWidget as DividerWidgetDef,
  IframeWidget as IframeWidgetDef,
  CustomWidget as CustomWidgetDef,
} from '@/types/view.types'
import type { Domain } from '@/lib/domain'
import { getDashboardWidget } from './customRegistry'
import { AlertTriangle } from 'lucide-react'

/**
 * Static / layout-only widgets — no aggregate query needed. These exist
 * so authors can compose a dashboard the same way they'd compose a
 * Notion page: drop a heading, a paragraph of context, an embedded
 * iframe (Looker, Metabase, anything), then back to charts.
 */

// ── TextWidget ─────────────────────────────────────────────────────

/**
 * Lightweight markdown-ish: **bold**, *italic*, `code`, [link](url),
 * blank-line paragraphs, `- ` list items. Heavier formatting belongs
 * in a doc view, not on a dashboard.
 */
function renderMarkdown(text: string): React.ReactNode[] {
  const blocks = text.split(/\n{2,}/)
  return blocks.map((block, bi) => {
    const lines = block.split('\n').filter(l => l.trim().length > 0)
    const isList = lines.every(l => l.startsWith('- '))
    if (isList) {
      return (
        <ul key={bi} className="list-disc ps-5 space-y-0.5">
          {lines.map((l, i) => <li key={i}>{renderInline(l.slice(2))}</li>)}
        </ul>
      )
    }
    return <p key={bi}>{lines.map((l, i) => <React.Fragment key={i}>{renderInline(l)}{i < lines.length - 1 && <br />}</React.Fragment>)}</p>
  })
}

function renderInline(text: string): React.ReactNode {
  // Pattern order matters — bold/italic before link before code.
  const tokens: React.ReactNode[] = []
  let rest = text
  let key = 0
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/
  while (rest.length > 0) {
    const m = re.exec(rest)
    if (!m) { tokens.push(rest); break }
    if (m.index > 0) tokens.push(rest.slice(0, m.index))
    const tk = m[0]
    if (tk.startsWith('**')) tokens.push(<strong key={key++}>{tk.slice(2, -2)}</strong>)
    else if (tk.startsWith('*')) tokens.push(<em key={key++}>{tk.slice(1, -1)}</em>)
    else if (tk.startsWith('`')) tokens.push(<code key={key++} className="rounded bg-muted px-1 text-[0.85em]">{tk.slice(1, -1)}</code>)
    else if (tk.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tk)
      if (linkMatch) tokens.push(<a key={key++} href={linkMatch[2]} className="text-primary underline" target="_blank" rel="noreferrer">{linkMatch[1]}</a>)
    }
    rest = rest.slice(m.index + tk.length)
  }
  return tokens
}

export const TextWidget: React.FC<{ widget: TextWidgetDef }> = ({ widget }) => {
  const align = widget.textAlign === 'center' ? 'text-center' : widget.textAlign === 'right' ? 'text-end' : 'text-start'
  const variantClasses = widget.variant === 'callout'
    ? 'border-primary/30 bg-primary/5'
    : widget.variant === 'muted'
      ? 'bg-muted/30 border-transparent'
      : ''
  return (
    <Card className={cn('h-full flex flex-col overflow-hidden', variantClasses)}>
      <CardContent className={cn('p-5 flex-1 overflow-auto space-y-2 text-sm leading-relaxed', align)}>
        {widget.title && <h3 className="text-base font-semibold mb-2">{widget.title}</h3>}
        {renderMarkdown(widget.content || '')}
      </CardContent>
    </Card>
  )
}

// ── DividerWidget ──────────────────────────────────────────────────

/** Section heading separator. Used to break a dashboard into "Sales",
 *  "Operations", "Compliance" zones. Renders flush with the grid so the
 *  surrounding widgets feel intentionally grouped. */
export const DividerWidget: React.FC<{ widget: DividerWidgetDef }> = ({ widget }) => {
  return (
    <div className="h-full flex items-center gap-3 px-1">
      {widget.label ? (
        <>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            {widget.label}
          </h3>
          <div className="flex-1 h-px bg-border" />
        </>
      ) : (
        <div className="flex-1 h-px bg-border" />
      )}
    </div>
  )
}

// ── IframeWidget ───────────────────────────────────────────────────

/** Embed a URL. Default sandbox keeps things safe (no top-nav, no
 *  parent-window scripting) while allowing typical embed behaviour
 *  (scripts in the iframe, forms, popups). Override via `sandbox`. */
export const IframeWidget: React.FC<{ widget: IframeWidgetDef }> = ({ widget }) => {
  const sandbox = widget.sandbox ?? 'allow-scripts allow-forms allow-same-origin allow-popups'
  return (
    <Card className="h-full flex flex-col overflow-hidden">
      {widget.title && (
        <div className="px-4 py-2 border-b text-sm font-medium truncate">{widget.title}</div>
      )}
      <iframe
        src={widget.url}
        sandbox={sandbox}
        allow={widget.allow}
        className="flex-1 w-full bg-background"
        title={widget.title || widget.id}
      />
    </Card>
  )
}

// ── CustomWidgetHost ───────────────────────────────────────────────

/** Render a user-registered React widget. If the requested component
 *  isn't registered we show a clear "missing component" panel rather
 *  than crashing the whole dashboard. */
export const CustomWidgetHost: React.FC<{
  widget: CustomWidgetDef
  domain: Domain
  token: string
  refreshKey: number
}> = ({ widget, domain, token, refreshKey }) => {
  const Comp = getDashboardWidget(widget.component)
  if (!Comp) {
    return (
      <Card className="h-full flex flex-col">
        <CardContent className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-2">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
          <p className="text-sm font-medium">Custom widget not registered</p>
          <p className="text-xs text-muted-foreground">
            <code className="rounded bg-muted px-1">{widget.component}</code>
          </p>
        </CardContent>
      </Card>
    )
  }
  return <Comp widget={widget} domain={domain} token={token} refreshKey={refreshKey} />
}
