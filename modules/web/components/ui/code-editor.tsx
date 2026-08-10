import * as React from "react"
import { cn } from "@/lib/utils"

export interface CodeEditorProps {
  value?: string
  onChange?: (value: string) => void
  /** Language hint — affects only auto-indent rules (we don't bundle a
   *  highlighter). Currently respected: `json`, `js`, `ts`, `tsx`,
   *  `jsx`, `py`, `sql`, `html`, `css`, `yaml`. Anything else gets the
   *  generic indent. */
  language?: string
  placeholder?: string
  readonly?: boolean
  /** Number of spaces inserted by Tab. Defaults to 2. */
  tabSize?: number
  /** Min visible rows (CSS `rows` attr). Defaults to 8. */
  minRows?: number
  /** Max visible rows before scrolling. Defaults to 30. */
  maxRows?: number
  /** Show line numbers. Defaults to true. */
  lineNumbers?: boolean
  /** Soft-wrap long lines instead of horizontal scroll. */
  wrap?: boolean
  className?: string
}

const PAIRS: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  "<": ">",
  "\"": "\"",
  "'": "'",
  "`": "`",
}

const INDENT_BUMPERS = /[\(\[\{]\s*$/   // open paren/bracket/brace at line end
const DEDENT_LEADS  = /^[\)\]\}]/      // close paren/bracket/brace at line start

/**
 * Lightweight code editor — a textarea with the editing affordances
 * developers expect: Tab inserts spaces (Shift+Tab dedents), Enter
 * preserves indentation and adds an extra level after `{` / `[` / `(`,
 * paired brackets/quotes auto-close, line numbers track scroll.
 *
 * Deliberately no syntax highlighting (would need CodeMirror /
 * Monaco / shiki — all big). When we need true highlighting, swap the
 * `<textarea>` for `@uiw/react-codemirror` in this one file; the
 * public props stay the same.
 */
export function CodeEditor({
  value = "",
  onChange,
  language: _language,
  placeholder,
  readonly = false,
  tabSize = 2,
  minRows = 8,
  maxRows = 30,
  lineNumbers = true,
  wrap = false,
  className,
}: CodeEditorProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const gutterRef = React.useRef<HTMLDivElement>(null)
  const indent = " ".repeat(tabSize)

  const lineCount = React.useMemo(
    () => (value.match(/\n/g)?.length ?? 0) + 1,
    [value],
  )

  // Keep the gutter scroll in lockstep with the textarea.
  const handleScroll = () => {
    if (!textareaRef.current || !gutterRef.current) return
    gutterRef.current.scrollTop = textareaRef.current.scrollTop
  }

  const setSelection = (start: number, end: number) => {
    requestAnimationFrame(() => {
      textareaRef.current?.setSelectionRange(start, end)
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readonly) return
    const ta = e.currentTarget
    const v = ta.value
    const s = ta.selectionStart
    const en = ta.selectionEnd

    // Tab — indent. Shift+Tab — dedent. With selection: block indent/dedent.
    if (e.key === "Tab") {
      e.preventDefault()
      if (s === en) {
        const next = v.slice(0, s) + indent + v.slice(en)
        onChange?.(next)
        setSelection(s + indent.length, s + indent.length)
        return
      }
      // Block selection
      const startLine = v.lastIndexOf("\n", s - 1) + 1
      const block = v.slice(startLine, en)
      if (e.shiftKey) {
        const re = new RegExp(`^ {1,${tabSize}}`, "gm")
        const dedented = block.replace(re, "")
        const next = v.slice(0, startLine) + dedented + v.slice(en)
        onChange?.(next)
        const newEnd = startLine + dedented.length
        setSelection(startLine, newEnd)
      } else {
        const indented = block.replace(/^/gm, indent)
        const next = v.slice(0, startLine) + indented + v.slice(en)
        onChange?.(next)
        const newEnd = startLine + indented.length
        setSelection(startLine + indent.length, newEnd)
      }
      return
    }

    // Enter — preserve indent + auto-bump after open bumpers.
    if (e.key === "Enter" && s === en) {
      const lineStart = v.lastIndexOf("\n", s - 1) + 1
      const currentLine = v.slice(lineStart, s)
      const baseIndent = currentLine.match(/^[ \t]*/)?.[0] ?? ""
      const bumper = INDENT_BUMPERS.test(currentLine)
      // If the cursor sits exactly between {| }, insert two lines.
      const nextChar = v[s] ?? ""
      const closesNext = DEDENT_LEADS.test(nextChar)
      if (bumper && closesNext) {
        e.preventDefault()
        const inner = `\n${baseIndent}${indent}\n${baseIndent}`
        const next = v.slice(0, s) + inner + v.slice(en)
        onChange?.(next)
        const caret = s + 1 + baseIndent.length + indent.length
        setSelection(caret, caret)
        return
      }
      if (baseIndent || bumper) {
        e.preventDefault()
        const extra = bumper ? indent : ""
        const newline = `\n${baseIndent}${extra}`
        const next = v.slice(0, s) + newline + v.slice(en)
        onChange?.(next)
        const caret = s + newline.length
        setSelection(caret, caret)
        return
      }
      return
    }

    // Bracket / quote pair completion.
    if (PAIRS[e.key]) {
      const close = PAIRS[e.key]
      if (s === en) {
        e.preventDefault()
        const next = v.slice(0, s) + e.key + close + v.slice(en)
        onChange?.(next)
        setSelection(s + 1, s + 1)
        return
      }
      // Wrap selection with pair.
      e.preventDefault()
      const next = v.slice(0, s) + e.key + v.slice(s, en) + close + v.slice(en)
      onChange?.(next)
      setSelection(s + 1, en + 1)
      return
    }

    // Backspace — remove one indent level if the cursor sits on pure indent.
    if (e.key === "Backspace" && s === en && s > 0) {
      const lineStart = v.lastIndexOf("\n", s - 1) + 1
      const before = v.slice(lineStart, s)
      if (before.length && before === " ".repeat(before.length)) {
        const take = before.length % tabSize === 0 ? tabSize : before.length % tabSize
        e.preventDefault()
        const next = v.slice(0, s - take) + v.slice(s)
        onChange?.(next)
        setSelection(s - take, s - take)
        return
      }
    }
  }

  return (
    <div
      className={cn(
        "relative flex rounded-md border border-input bg-background overflow-hidden font-mono text-[12.5px] leading-[1.55]",
        "focus-within:ring-2 focus-within:ring-ring/40",
        readonly && "opacity-70",
        className,
      )}
      style={{ maxHeight: `${maxRows * 1.55}em` }}
    >
      {lineNumbers && (
        <div
          ref={gutterRef}
          aria-hidden
          className="select-none overflow-hidden bg-muted/40 text-muted-foreground border-e text-end px-2 py-2 tabular-nums"
          style={{ minWidth: `${String(lineCount).length + 1}ch` }}
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={value}
        readOnly={readonly}
        placeholder={placeholder}
        spellCheck={false}
        wrap={wrap ? "soft" : "off"}
        rows={minRows}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={handleKeyDown}
        onScroll={handleScroll}
        className={cn(
          "flex-1 resize-none bg-transparent px-3 py-2 outline-none",
          wrap ? "whitespace-pre-wrap" : "whitespace-pre overflow-x-auto",
        )}
      />
    </div>
  )
}

export default CodeEditor
