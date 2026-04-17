import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { Image } from '@tiptap/extension-image'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import { TextAlign } from '@tiptap/extension-text-align'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { Underline } from '@tiptap/extension-underline'
import { Highlight } from '@tiptap/extension-highlight'
import { Placeholder } from '@tiptap/extension-placeholder'
import { Link } from '@tiptap/extension-link'
import { FontFamily } from '@tiptap/extension-font-family'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { Settings2Icon } from 'lucide-react'
import { MergeField, DataTable, PageBreak } from './extensions'
import { TipTapToolbar } from './TipTapToolbar'
import { TipTapFieldSidebar } from './TipTapFieldSidebar'
import { TipTapPageSetup, type PageSetup, type DocumentMeta } from './TipTapPageSetup'
import './tiptap-styles.css'

export interface TipTapDocumentDefinition {
  type: 'document'
  version: 2
  content: any
  header?: any
  footer?: any
  pageSetup: PageSetup
  context: Record<string, string>
  currency?: { field: string }
  watermark?: { field: string; values: string[] }
  defaultFont: string
  defaultFontSize: number
}

interface TipTapDocumentEditorProps {
  value: TipTapDocumentDefinition
  onChange: (value: TipTapDocumentDefinition) => void
  modelFields?: { name: string; type: string; label?: string }[]
}

const DEFAULT_CONTENT = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Document Title' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Start editing your document template...' }] },
  ],
}

export function createDefaultDocumentTemplate(): TipTapDocumentDefinition {
  return {
    type: 'document',
    version: 2,
    content: DEFAULT_CONTENT,
    pageSetup: {
      paperSize: 'A4',
      orientation: 'portrait',
      margins: { top: 20, right: 15, bottom: 20, left: 15 },
    },
    context: {},
    defaultFont: 'Helvetica',
    defaultFontSize: 11,
  }
}

export function isValidDocumentTemplate(val: any): val is TipTapDocumentDefinition {
  return val && typeof val === 'object' && val.version === 2 && val.content
}

export function TipTapDocumentEditor({ value, onChange, modelFields = [] }: TipTapDocumentEditorProps) {
  const [pageSetupOpen, setPageSetupOpen] = useState(false)
  const templateRef = useRef(value)
  templateRef.current = value

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      FontFamily,
      Image.configure({ allowBase64: true }),
      Link.configure({ openOnClick: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder: 'Start typing your document template...' }),
      MergeField,
      DataTable,
      PageBreak,
    ],
    content: value.content || DEFAULT_CONTENT,
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON()
      onChange({
        ...templateRef.current,
        content: json,
      })
    },
  })

  // Sync content from prop only on mount
  useEffect(() => {
    if (editor && value.content && !editor.isDestroyed) {
      // Only set on initial mount, not on every prop change
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleInsertDataTable = useCallback(() => {
    if (!editor) return
    editor.chain().focus().insertContent({
      type: 'dataTable',
      attrs: {
        source: 'lines',
        columns: [
          { field: 'name', label: 'Description', width: '40%', align: 'left', format: 'string' },
          { field: 'quantity', label: 'Qty', width: '15%', align: 'center', format: 'number' },
          { field: 'unitPrice', label: 'Unit Price', width: '20%', align: 'right', format: 'currency' },
          { field: 'total', label: 'Total', width: '25%', align: 'right', format: 'currency' },
        ],
      },
    }).run()
  }, [editor])

  const handlePageSetupSave = useCallback((pageSetup: PageSetup, meta: DocumentMeta) => {
    onChange({
      ...templateRef.current,
      pageSetup,
      defaultFont: meta.defaultFont,
      defaultFontSize: meta.defaultFontSize,
      currency: meta.currency,
      watermark: meta.watermark,
      context: meta.context,
    })
  }, [onChange])

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full bg-background">
        {/* Toolbar */}
        <div className="flex items-center">
          <div className="flex-1">
            <TipTapToolbar editor={editor} />
          </div>
          <div className="px-2 border-b">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setPageSetupOpen(true)}
            >
              <Settings2Icon className="h-3.5 w-3.5" />
              Page Setup
            </Button>
          </div>
        </div>

        {/* Editor + Sidebar */}
        <div className="flex flex-1 overflow-hidden">
          {/* Editor area */}
          <div className="flex-1 overflow-auto bg-muted/30 p-6">
            <div
              className="tiptap-document mx-auto bg-background shadow-md rounded border"
              style={{
                maxWidth: value.pageSetup?.orientation === 'landscape' ? '1100px' : '800px',
                minHeight: '600px',
                padding: `${value.pageSetup?.margins?.top || 20}mm ${value.pageSetup?.margins?.right || 15}mm ${value.pageSetup?.margins?.bottom || 20}mm ${value.pageSetup?.margins?.left || 15}mm`,
              }}
            >
              <EditorContent editor={editor} />
            </div>
          </div>

          {/* Field sidebar */}
          <TipTapFieldSidebar
            editor={editor}
            modelFields={modelFields}
            onInsertDataTable={handleInsertDataTable}
          />
        </div>

        {/* Page Setup Dialog */}
        <TipTapPageSetup
          open={pageSetupOpen}
          onOpenChange={setPageSetupOpen}
          pageSetup={value.pageSetup}
          meta={{
            context: value.context || {},
            currency: value.currency,
            watermark: value.watermark,
            defaultFont: value.defaultFont || 'Helvetica',
            defaultFontSize: value.defaultFontSize || 11,
          }}
          onSave={handlePageSetupSave}
        />
      </div>
    </TooltipProvider>
  )
}
