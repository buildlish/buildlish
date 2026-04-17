import type { Editor } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  BoldIcon, ItalicIcon, UnderlineIcon, StrikethroughIcon,
  AlignLeftIcon, AlignCenterIcon, AlignRightIcon, AlignJustifyIcon,
  ListIcon, ListOrderedIcon, QuoteIcon,
  ImageIcon, TableIcon, MinusIcon, ScissorsIcon,
  LinkIcon, Undo2Icon, Redo2Icon, PlusIcon,
  PaintBucketIcon, TypeIcon, ChevronDownIcon,
} from 'lucide-react'

interface TipTapToolbarProps {
  editor: Editor | null
}

const FONT_FAMILIES = [
  { value: 'Helvetica', label: 'Helvetica' },
  { value: 'Arial', label: 'Arial' },
  { value: 'Times New Roman', label: 'Times' },
  { value: 'Courier New', label: 'Courier' },
  { value: 'Georgia', label: 'Georgia' },
]

const FONT_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '32', '36', '48', '72']

const COLORS = [
  '#000000', '#434343', '#666666', '#999999', '#cccccc',
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
  '#991b1b', '#9a3412', '#854d0e', '#166534', '#115e59',
  '#1e40af', '#3730a3', '#6b21a8', '#9d174d', '#9f1239',
]

function ToolbarButton({ icon: Icon, tooltip, active, disabled, onClick }: {
  icon: any; tooltip: string; active?: boolean; disabled?: boolean; onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          size="sm"
          pressed={active}
          disabled={disabled}
          onPressedChange={() => onClick()}
          className="h-7 w-7 p-0"
        >
          <Icon className="h-3.5 w-3.5" />
        </Toggle>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">{tooltip}</TooltipContent>
    </Tooltip>
  )
}

function ColorPicker({ value, onChange, tooltip, icon: Icon }: {
  value?: string; onChange: (color: string) => void; tooltip: string; icon: any
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 relative">
              <Icon className="h-3.5 w-3.5" />
              <div
                className="absolute bottom-0.5 left-1 right-1 h-0.5 rounded"
                style={{ backgroundColor: value || '#000000' }}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">{tooltip}</TooltipContent>
        </Tooltip>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <div className="grid grid-cols-5 gap-1">
          {COLORS.map(color => (
            <button
              key={color}
              className="h-6 w-6 rounded border border-border hover:scale-110 transition-transform"
              style={{ backgroundColor: color }}
              onClick={() => onChange(color)}
            />
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full mt-1 text-xs h-6"
          onClick={() => onChange('')}
        >
          Remove
        </Button>
      </PopoverContent>
    </Popover>
  )
}

export function TipTapToolbar({ editor }: TipTapToolbarProps) {
  if (!editor) return null

  const currentFontFamily = editor.getAttributes('textStyle').fontFamily || 'Helvetica'

  function insertImage() {
    const url = window.prompt('Image URL:')
    if (url) {
      editor!.chain().focus().setImage({ src: url }).run()
    }
  }

  function insertLink() {
    const url = window.prompt('Link URL:', 'https://')
    if (url) {
      editor!.chain().focus().setLink({ href: url }).run()
    }
  }

  return (
    <div className="flex items-center gap-0.5 px-2 py-1 border-b bg-background flex-wrap">
      {/* Undo / Redo */}
      <ToolbarButton
        icon={Undo2Icon}
        tooltip="Undo (Ctrl+Z)"
        disabled={!editor.can().undo()}
        onClick={() => editor.chain().focus().undo().run()}
      />
      <ToolbarButton
        icon={Redo2Icon}
        tooltip="Redo (Ctrl+Y)"
        disabled={!editor.can().redo()}
        onClick={() => editor.chain().focus().redo().run()}
      />

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Font Family */}
      <Select
        value={currentFontFamily}
        onValueChange={v => editor.chain().focus().setFontFamily(v).run()}
      >
        <SelectTrigger className="h-7 w-[100px] text-xs border-0 bg-transparent">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FONT_FAMILIES.map(f => (
            <SelectItem key={f.value} value={f.value} style={{ fontFamily: f.value }}>
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Heading / Paragraph */}
      <Select
        value={
          editor.isActive('heading', { level: 1 }) ? '1' :
          editor.isActive('heading', { level: 2 }) ? '2' :
          editor.isActive('heading', { level: 3 }) ? '3' : 'p'
        }
        onValueChange={v => {
          if (v === 'p') editor.chain().focus().setParagraph().run()
          else editor.chain().focus().toggleHeading({ level: parseInt(v) as 1 | 2 | 3 }).run()
        }}
      >
        <SelectTrigger className="h-7 w-[90px] text-xs border-0 bg-transparent">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="p">Paragraph</SelectItem>
          <SelectItem value="1">Heading 1</SelectItem>
          <SelectItem value="2">Heading 2</SelectItem>
          <SelectItem value="3">Heading 3</SelectItem>
        </SelectContent>
      </Select>

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Text formatting */}
      <ToolbarButton icon={BoldIcon} tooltip="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
      <ToolbarButton icon={ItalicIcon} tooltip="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <ToolbarButton icon={UnderlineIcon} tooltip="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <ToolbarButton icon={StrikethroughIcon} tooltip="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Text color */}
      <ColorPicker
        icon={TypeIcon}
        tooltip="Text Color"
        value={editor.getAttributes('textStyle').color}
        onChange={color => {
          if (color) editor.chain().focus().setColor(color).run()
          else editor.chain().focus().unsetColor().run()
        }}
      />
      <ColorPicker
        icon={PaintBucketIcon}
        tooltip="Highlight"
        value={editor.getAttributes('highlight').color}
        onChange={color => {
          if (color) editor.chain().focus().toggleHighlight({ color }).run()
          else editor.chain().focus().unsetHighlight().run()
        }}
      />

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Alignment */}
      <ToolbarButton icon={AlignLeftIcon} tooltip="Align Left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
      <ToolbarButton icon={AlignCenterIcon} tooltip="Center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
      <ToolbarButton icon={AlignRightIcon} tooltip="Align Right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
      <ToolbarButton icon={AlignJustifyIcon} tooltip="Justify" active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()} />

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Lists */}
      <ToolbarButton icon={ListIcon} tooltip="Bullet List" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <ToolbarButton icon={ListOrderedIcon} tooltip="Ordered List" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
      <ToolbarButton icon={QuoteIcon} tooltip="Blockquote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />

      <Separator orientation="vertical" className="h-5 mx-1" />

      {/* Insert dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
            <PlusIcon className="h-3.5 w-3.5" />
            Insert
            <ChevronDownIcon className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={insertImage}>
            <ImageIcon className="h-4 w-4 mr-2" />
            Image
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
            <TableIcon className="h-4 w-4 mr-2" />
            Table
          </DropdownMenuItem>
          <DropdownMenuItem onClick={insertLink}>
            <LinkIcon className="h-4 w-4 mr-2" />
            Link
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => editor.chain().focus().setHorizontalRule().run()}>
            <MinusIcon className="h-4 w-4 mr-2" />
            Horizontal Rule
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => editor.commands.insertContent({ type: 'pageBreak' })}>
            <ScissorsIcon className="h-4 w-4 mr-2" />
            Page Break
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Table operations — shown when cursor is in a table */}
      {editor.isActive('table') && (
        <>
          <Separator orientation="vertical" className="h-5 mx-1" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
                <TableIcon className="h-3.5 w-3.5" />
                Table
                <ChevronDownIcon className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => editor.chain().focus().addRowBefore().run()}>Add Row Above</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().addRowAfter().run()}>Add Row Below</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().addColumnBefore().run()}>Add Column Left</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().addColumnAfter().run()}>Add Column Right</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => editor.chain().focus().deleteRow().run()}>Delete Row</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().deleteColumn().run()}>Delete Column</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => editor.chain().focus().mergeCells().run()}>Merge Cells</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().splitCell().run()}>Split Cell</DropdownMenuItem>
              <DropdownMenuItem onClick={() => editor.chain().focus().toggleHeaderRow().run()}>Toggle Header Row</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => editor.chain().focus().deleteTable().run()}>Delete Table</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </div>
  )
}
