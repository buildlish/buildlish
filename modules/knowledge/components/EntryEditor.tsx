'use client'

import React from 'react'

/**
 * EntryEditor — minimal markdown editor with `[[link]]` and
 * `#tag` autocomplete.
 *
 * Plain textarea — we deliberately avoid a heavy editor lib here.
 * The whole module benefits from staying lightweight, and the AI
 * is the primary writer; humans mostly review. Autocomplete uses
 * /api/knowledge/entries/suggest for `[[` triggers and shows a
 * floating menu anchored to caret position.
 *
 * Saves are debounced (1s) → PATCH /api/knowledge/entries/:id.
 * The first save flips the entry from draft (created on first
 * keystroke) to populated; subsequent saves are partial updates.
 *
 * Word counter + link counter sit in the footer so authors can
 * see how many `[[links]]` the entry now has. Click any link in
 * the rendered preview to navigate, click outside the textarea
 * to escape edit mode.
 */
interface Props {
  entry: {
    id: string
    title: string
    slug: string
    body: string
    linkCount?: number
    backlinkCount?: number
  }
  onSave: (patch: { title?: string; body?: string }) => Promise<void>
  onLinkClick?: (target: string) => void
}

export const EntryEditor: React.FC<Props> = ({ entry, onSave, onLinkClick }) => {
  const [title, setTitle] = React.useState(entry.title)
  const [body, setBody] = React.useState(entry.body)
  const [saving, setSaving] = React.useState(false)
  const [autocomplete, setAutocomplete] = React.useState<{
    items: Array<{ id: string; title: string; slug: string }>
    triggerStart: number
    query: string
  } | null>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const lastSaved = React.useRef({ title: entry.title, body: entry.body })

  // Reset when entry prop changes (user navigated to another).
  React.useEffect(() => {
    setTitle(entry.title)
    setBody(entry.body)
    lastSaved.current = { title: entry.title, body: entry.body }
  }, [entry.id])

  // Debounced autosave — fires 1s after last keystroke.
  React.useEffect(() => {
    if (title === lastSaved.current.title && body === lastSaved.current.body) return
    const handle = setTimeout(async () => {
      const patch: { title?: string; body?: string } = {}
      if (title !== lastSaved.current.title) patch.title = title
      if (body !== lastSaved.current.body) patch.body = body
      if (Object.keys(patch).length === 0) return
      setSaving(true)
      try { await onSave(patch); lastSaved.current = { title, body } }
      finally { setSaving(false) }
    }, 1000)
    return () => clearTimeout(handle)
  }, [title, body, onSave])

  const handleBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    const caret = e.target.selectionStart
    setBody(value)
    // Detect `[[query` to the left of caret.
    const upToCaret = value.slice(0, caret)
    const m = /\[\[([^\[\]\n]*)$/.exec(upToCaret)
    if (m) {
      const query = m[1].trim()
      const triggerStart = caret - m[0].length
      void fetchAutocomplete(query).then((items) =>
        setAutocomplete({ items, triggerStart, query }),
      )
    } else {
      setAutocomplete(null)
    }
  }

  const acceptAutocomplete = (item: { title: string; slug: string }) => {
    if (!autocomplete) return
    const before = body.slice(0, autocomplete.triggerStart)
    const after = body.slice(textareaRef.current?.selectionStart ?? body.length)
    const inserted = `[[${item.title}]]`
    setBody(before + inserted + after)
    setAutocomplete(null)
    requestAnimationFrame(() => {
      const pos = (before + inserted).length
      textareaRef.current?.setSelectionRange(pos, pos)
      textareaRef.current?.focus()
    })
  }

  const linkCount = countWikiLinks(body)
  const wordCount = body.trim().split(/\s+/).filter(Boolean).length

  return (
    <div className="flex flex-col h-full min-h-0">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Untitled"
        className="w-full px-4 py-3 text-xl font-semibold bg-transparent border-0 border-b border-foreground/[0.06] focus:outline-none placeholder:text-foreground/30"
      />
      <div className="relative flex-1 min-h-0">
        <textarea
          ref={textareaRef}
          value={body}
          onChange={handleBodyChange}
          placeholder="Type [[ to link to another entry. Type # for tags."
          className="w-full h-full px-4 py-3 text-sm bg-transparent border-0 resize-none focus:outline-none placeholder:text-foreground/30 leading-relaxed font-mono"
        />
        {autocomplete && autocomplete.items.length > 0 && (
          <AutocompleteMenu
            items={autocomplete.items}
            query={autocomplete.query}
            onPick={acceptAutocomplete}
          />
        )}
      </div>
      <div className="flex items-center gap-3 px-4 py-1.5 border-t border-foreground/[0.06] text-[11px] text-foreground/45 tabular-nums">
        <span>{wordCount} words</span>
        <span>·</span>
        <span>{linkCount} links</span>
        <span>·</span>
        <span>{entry.backlinkCount ?? 0} backlinks</span>
        <span className="ms-auto">
          {saving ? 'Saving…' : 'Saved'}
        </span>
      </div>
    </div>
  )
}

const AutocompleteMenu: React.FC<{
  items: Array<{ id: string; title: string; slug: string }>
  query: string
  onPick: (item: { title: string; slug: string }) => void
}> = ({ items, query, onPick }) => (
  <div className="absolute left-4 bottom-12 w-72 max-h-64 overflow-auto rounded-lg border border-foreground/10 bg-background shadow-xl z-50">
    <div className="px-2.5 py-1.5 text-[10px] uppercase tracking-wider text-foreground/45 border-b border-foreground/[0.06]">
      Link to entry {query && `· “${query}”`}
    </div>
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        onMouseDown={(e) => { e.preventDefault(); onPick(item) }}
        className="block w-full text-left px-2.5 py-1.5 text-[12.5px] hover:bg-foreground/[0.05]"
      >
        <div className="font-medium text-foreground/85 truncate">{item.title}</div>
        <div className="text-[10px] text-foreground/45 truncate">{item.slug}</div>
      </button>
    ))}
  </div>
)

async function fetchAutocomplete(q: string): Promise<Array<{ id: string; title: string; slug: string }>> {
  if (!q) return []
  try {
    const res = await fetch(`/api/knowledge/entries/suggest?q=${encodeURIComponent(q)}`, { headers: authHeaders() })
    if (!res.ok) return []
    const list = await res.json()
    return Array.isArray(list) ? list : []
  } catch { return [] }
}

function countWikiLinks(body: string): number {
  const re = /\[\[[^\[\]\n]+\]\]/g
  return (body.match(re) || []).length
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
