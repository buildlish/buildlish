import React from 'react'
import { Loader2 } from 'lucide-react'
import { useViewData } from '../shared/useViewData'

/**
 * DocView — rich-text / markdown reader for a single record (or the
 * first inline-data row). Shows a title + body, optionally followed by
 * metadata badges. Read-only; pair with FormView for editing.
 *
 * Lightweight markdown rendering (no `react-markdown` dep yet) — basic
 * heading / paragraph / list / code block handling is good enough for
 * 80% of cases. Swap in `react-markdown` when added to deps.
 */
interface Props { definition: any; token: string }

export const DocView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  if (isLoading) return <div className="flex items-center justify-center h-32 text-sm"><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</div>
  if (error) return <div className="flex items-center justify-center h-32 text-sm text-destructive">{error}</div>

  const record = rows[0]
  if (!record) return <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">No document</div>

  const titleField = definition?.titleField || 'name'
  const bodyField = definition?.bodyField || 'description'

  return (
    <div className="max-w-3xl mx-auto px-6 py-6 space-y-4">
      {record[titleField] && (
        <h1 className="text-3xl font-bold tracking-tight">{record[titleField]}</h1>
      )}
      <RenderedBody content={record[bodyField] || ''} />
    </div>
  )
}

function RenderedBody({ content }: { content: string }) {
  if (!content) return <p className="text-muted-foreground text-sm italic">Empty document</p>
  // Tiny markdown — headings, paragraphs, lists, fenced code, bold/italic
  const blocks = content.split(/\n{2,}/)
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none">
      {blocks.map((b, i) => <Block key={i} text={b} />)}
    </div>
  )
}

function Block({ text }: { text: string }) {
  const trimmed = text.trim()
  if (!trimmed) return null
  // Heading
  const heading = trimmed.match(/^(#{1,6})\s+(.+)$/)
  if (heading) {
    const level = heading[1]!.length
    const Tag = `h${level}` as any
    return <Tag>{inline(heading[2]!)}</Tag>
  }
  // Fenced code
  if (trimmed.startsWith('```')) {
    const m = trimmed.match(/^```(\w*)\n([\s\S]*?)\n```$/)
    if (m) return (
      <pre className="text-xs font-mono bg-muted/30 border rounded p-3 overflow-auto"><code>{m[2]}</code></pre>
    )
  }
  // Bulleted list
  if (trimmed.split('\n').every((l) => /^[-*]\s/.test(l))) {
    return <ul>{trimmed.split('\n').map((l, i) => <li key={i}>{inline(l.replace(/^[-*]\s/, ''))}</li>)}</ul>
  }
  // Numbered list
  if (trimmed.split('\n').every((l) => /^\d+\.\s/.test(l))) {
    return <ol>{trimmed.split('\n').map((l, i) => <li key={i}>{inline(l.replace(/^\d+\.\s/, ''))}</li>)}</ol>
  }
  // Paragraph
  return <p>{inline(trimmed)}</p>
}

function inline(s: string): React.ReactNode {
  // Convert **bold** and *italic* and `code` and [text](url) — naive but safe
  const parts: React.ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let i = 0
  const matches = s.matchAll(pattern)
  for (const m of matches) {
    const idx = m.index ?? 0
    if (idx > last) parts.push(s.slice(last, idx))
    const tok = m[0]
    if (tok.startsWith('**')) parts.push(<strong key={i++}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('*')) parts.push(<em key={i++}>{tok.slice(1, -1)}</em>)
    else if (tok.startsWith('`')) parts.push(<code key={i++} className="px-1 py-0.5 bg-muted rounded text-xs">{tok.slice(1, -1)}</code>)
    else {
      const link = tok.match(/\[([^\]]+)\]\(([^)]+)\)/)
      if (link) parts.push(<a key={i++} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>)
      else parts.push(tok)
    }
    last = idx + tok.length
  }
  if (last < s.length) parts.push(s.slice(last))
  return parts
}
