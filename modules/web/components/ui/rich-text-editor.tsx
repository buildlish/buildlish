import * as React from "react"
import { useEditor, EditorContent, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import Link from "@tiptap/extension-link"
import Underline from "@tiptap/extension-underline"
import TextAlign from "@tiptap/extension-text-align"
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Quote,
  Link2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo,
  Redo,
  Heading1,
  Heading2,
  Heading3,
  Minus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export interface RichTextEditorProps {
  /** HTML string value. Editor renders + emits HTML. */
  value?: string
  onChange?: (html: string) => void
  placeholder?: string
  readonly?: boolean
  /** Auto-focus on mount. Off by default. */
  autoFocus?: boolean
  /** Min editor height. Defaults to 8rem. */
  minHeight?: string
  className?: string
  /** Hide the toolbar — just the editable surface. */
  hideToolbar?: boolean
}

interface ToolButtonProps {
  editor: Editor | null
  onClick: () => void
  active?: boolean
  disabled?: boolean
  label: string
  icon: React.ReactNode
}

function ToolButton({ editor, onClick, active, disabled, label, icon }: ToolButtonProps) {
  if (!editor) return null
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-7 w-7 p-0 rounded-md",
        active && "bg-muted text-foreground",
      )}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
    >
      {icon}
    </Button>
  )
}

/**
 * Rich text editor — WYSIWYG built on Tiptap (already a workspace dep).
 * Emits HTML, accepts HTML. Ships a sensible default toolbar covering
 * the 90% of formatting marks any document / email / blog body
 * surface needs — headings, lists, links, alignment, code, quote.
 *
 * For the long tail (tables, images, color, font-family) bring in the
 * matching `@tiptap/extension-*` and pass a configured `extensions`
 * array via a wrapper — keeping the default API minimal so most callers
 * just drop it in and go.
 *
 * Markdown round-trip is not supported here on purpose: storing HTML
 * keeps the API surface narrow and lets the print pipeline render it
 * with one renderer.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write something…",
  readonly = false,
  autoFocus = false,
  minHeight = "8rem",
  className,
  hideToolbar = false,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // StarterKit ships heading + list + blockquote + code + history
        // by default; configure if you ever need to disable a node.
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { class: "underline text-primary" },
      }),
      Placeholder.configure({ placeholder }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value || "",
    editable: !readonly,
    autofocus: autoFocus,
    onUpdate({ editor }) {
      onChange?.(editor.getHTML())
    },
  })

  // Sync external value changes (record swap, undo from form layer) into
  // the editor — but skip the round-trip when the change came from us.
  React.useEffect(() => {
    if (!editor) return
    const current = editor.getHTML()
    if ((value ?? "") !== current) {
      editor.commands.setContent(value || "", { emitUpdate: false })
    }
  }, [value, editor])

  React.useEffect(() => {
    editor?.setEditable(!readonly)
  }, [readonly, editor])

  // Memoize toolbar-button state lookups so each mark check doesn't
  // re-render every keystroke.
  const setLink = React.useCallback(() => {
    if (!editor) return
    const prev = editor.getAttributes("link").href
    const url = window.prompt("URL", prev || "https://")
    if (url === null) return
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
  }, [editor])

  if (!editor) {
    return (
      <div
        className={cn("rounded-md border bg-muted/30 animate-pulse", className)}
        style={{ minHeight }}
      />
    )
  }

  return (
    <div
      className={cn(
        "rounded-md border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring/40",
        readonly && "opacity-70 pointer-events-none",
        className,
      )}
    >
      {!hideToolbar && (
        <div className="flex items-center gap-0.5 px-1.5 py-1 border-b bg-muted/40 flex-wrap">
          <ToolButton editor={editor} label="Bold" icon={<Bold className="h-3.5 w-3.5" />}
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()} />
          <ToolButton editor={editor} label="Italic" icon={<Italic className="h-3.5 w-3.5" />}
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()} />
          <ToolButton editor={editor} label="Underline" icon={<UnderlineIcon className="h-3.5 w-3.5" />}
            active={editor.isActive("underline")}
            onClick={() => editor.chain().focus().toggleUnderline().run()} />
          <ToolButton editor={editor} label="Strikethrough" icon={<Strikethrough className="h-3.5 w-3.5" />}
            active={editor.isActive("strike")}
            onClick={() => editor.chain().focus().toggleStrike().run()} />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <ToolButton editor={editor} label="Heading 1" icon={<Heading1 className="h-3.5 w-3.5" />}
            active={editor.isActive("heading", { level: 1 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
          <ToolButton editor={editor} label="Heading 2" icon={<Heading2 className="h-3.5 w-3.5" />}
            active={editor.isActive("heading", { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
          <ToolButton editor={editor} label="Heading 3" icon={<Heading3 className="h-3.5 w-3.5" />}
            active={editor.isActive("heading", { level: 3 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <ToolButton editor={editor} label="Bullet list" icon={<List className="h-3.5 w-3.5" />}
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()} />
          <ToolButton editor={editor} label="Numbered list" icon={<ListOrdered className="h-3.5 w-3.5" />}
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()} />
          <ToolButton editor={editor} label="Quote" icon={<Quote className="h-3.5 w-3.5" />}
            active={editor.isActive("blockquote")}
            onClick={() => editor.chain().focus().toggleBlockquote().run()} />
          <ToolButton editor={editor} label="Code" icon={<Code className="h-3.5 w-3.5" />}
            active={editor.isActive("code")}
            onClick={() => editor.chain().focus().toggleCode().run()} />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <ToolButton editor={editor} label="Align start" icon={<AlignLeft className="h-3.5 w-3.5" />}
            active={editor.isActive({ textAlign: "left" })}
            onClick={() => editor.chain().focus().setTextAlign("left").run()} />
          <ToolButton editor={editor} label="Align center" icon={<AlignCenter className="h-3.5 w-3.5" />}
            active={editor.isActive({ textAlign: "center" })}
            onClick={() => editor.chain().focus().setTextAlign("center").run()} />
          <ToolButton editor={editor} label="Align end" icon={<AlignRight className="h-3.5 w-3.5" />}
            active={editor.isActive({ textAlign: "right" })}
            onClick={() => editor.chain().focus().setTextAlign("right").run()} />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <ToolButton editor={editor} label="Link" icon={<Link2 className="h-3.5 w-3.5" />}
            active={editor.isActive("link")}
            onClick={setLink} />
          <ToolButton editor={editor} label="Horizontal rule" icon={<Minus className="h-3.5 w-3.5" />}
            onClick={() => editor.chain().focus().setHorizontalRule().run()} />
          <div className="ms-auto flex items-center gap-0.5">
            <ToolButton editor={editor} label="Undo" icon={<Undo className="h-3.5 w-3.5" />}
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()} />
            <ToolButton editor={editor} label="Redo" icon={<Redo className="h-3.5 w-3.5" />}
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()} />
          </div>
        </div>
      )}
      <EditorContent
        editor={editor}
        className="prose prose-sm dark:prose-invert max-w-none px-3 py-2 outline-none [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[var(--rte-min-h)]"
        style={{ ["--rte-min-h" as any]: minHeight }}
      />
    </div>
  )
}

export default RichTextEditor
