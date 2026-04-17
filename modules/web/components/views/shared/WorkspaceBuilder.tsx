import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  LayoutGrid,
  Trash2,
  BarChart3,
  List,
  FileText,
  Link2,
  StickyNote,
  Image,
  ArrowUp,
  ArrowDown,
  Pencil,
  Save,
  Eye,
  Copy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { toast } from 'sonner'

// ── Block Types ──────────────────────────────────────────────────────

type BlockType =
  | 'shortcut'    // Quick link to a model/menu
  | 'list'        // Embedded list view
  | 'chart'       // Chart widget
  | 'note'        // Rich text note
  | 'counter'     // Number counter (record count)
  | 'image'       // Image/banner
  | 'spacer'      // Empty space
  | 'heading'     // Section heading

interface WorkspaceBlock {
  id: string
  type: BlockType
  title?: string
  config: Record<string, any>
  /** Grid column span: 1-4 */
  colSpan: number
}

interface WorkspaceDefinition {
  id?: string
  name: string
  icon?: string
  blocks: WorkspaceBlock[]
}

interface WorkspaceBuilderProps {
  workspace: WorkspaceDefinition
  onChange: (workspace: WorkspaceDefinition) => void
  onSave?: (workspace: WorkspaceDefinition) => void
  token: string
  /** Available models for shortcuts/lists */
  models?: Array<{ name: string; label: string }>
  /** Read-only preview mode */
  preview?: boolean
}

// ── Block Templates ──────────────────────────────────────────────────

const BLOCK_TEMPLATES: Array<{ type: BlockType; label: string; icon: React.ReactNode; defaultConfig: Record<string, any>; defaultColSpan: number }> = [
  { type: 'shortcut', label: 'Shortcut', icon: <Link2 className="h-4 w-4" />, defaultConfig: { label: 'New Shortcut', model: '', icon: 'link' }, defaultColSpan: 1 },
  { type: 'list', label: 'List', icon: <List className="h-4 w-4" />, defaultConfig: { model: '', limit: 5 }, defaultColSpan: 2 },
  { type: 'chart', label: 'Chart', icon: <BarChart3 className="h-4 w-4" />, defaultConfig: { model: '', chartType: 'bar', field: '' }, defaultColSpan: 2 },
  { type: 'counter', label: 'Counter', icon: <Badge variant="outline" className="text-[10px]">#</Badge>, defaultConfig: { model: '', label: 'Records', domain: [] }, defaultColSpan: 1 },
  { type: 'note', label: 'Note', icon: <StickyNote className="h-4 w-4" />, defaultConfig: { content: '' }, defaultColSpan: 2 },
  { type: 'heading', label: 'Heading', icon: <FileText className="h-4 w-4" />, defaultConfig: { text: 'Section Title', level: 2 }, defaultColSpan: 4 },
  { type: 'image', label: 'Image', icon: <Image className="h-4 w-4" />, defaultConfig: { url: '', alt: '' }, defaultColSpan: 2 },
  { type: 'spacer', label: 'Spacer', icon: <span className="h-4 w-4 border border-dashed rounded" />, defaultConfig: { height: 32 }, defaultColSpan: 4 },
]

let blockIdCounter = 0
function generateBlockId(): string {
  return `block_${Date.now()}_${++blockIdCounter}`
}

// ── Main Component ──────────────────────────────────────────────────

export const WorkspaceBuilder: React.FC<WorkspaceBuilderProps> = ({
  workspace,
  onChange,
  onSave,
  token: _token,
  models = [],
  preview = false,
}) => {
  const { t } = useTranslation()
  const [editingBlock, setEditingBlock] = useState<WorkspaceBlock | null>(null)
  const [isPreview, setIsPreview] = useState(preview)

  const addBlock = (type: BlockType) => {
    const template = BLOCK_TEMPLATES.find((b) => b.type === type)
    if (!template) return

    const newBlock: WorkspaceBlock = {
      id: generateBlockId(),
      type,
      title: template.label,
      config: { ...template.defaultConfig },
      colSpan: template.defaultColSpan,
    }

    onChange({
      ...workspace,
      blocks: [...workspace.blocks, newBlock],
    })
  }

  const updateBlock = (id: string, updates: Partial<WorkspaceBlock>) => {
    onChange({
      ...workspace,
      blocks: workspace.blocks.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    })
  }

  const removeBlock = (id: string) => {
    onChange({
      ...workspace,
      blocks: workspace.blocks.filter((b) => b.id !== id),
    })
  }

  const duplicateBlock = (id: string) => {
    const block = workspace.blocks.find((b) => b.id === id)
    if (!block) return
    const newBlock = { ...block, id: generateBlockId(), config: { ...block.config } }
    const index = workspace.blocks.findIndex((b) => b.id === id)
    const newBlocks = [...workspace.blocks]
    newBlocks.splice(index + 1, 0, newBlock)
    onChange({ ...workspace, blocks: newBlocks })
  }

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    const index = workspace.blocks.findIndex((b) => b.id === id)
    if (index === -1) return
    const target = direction === 'up' ? index - 1 : index + 1
    if (target < 0 || target >= workspace.blocks.length) return

    const newBlocks = [...workspace.blocks]
    const moved = newBlocks.splice(index, 1)[0]!
    newBlocks.splice(target, 0, moved)
    onChange({ ...workspace, blocks: newBlocks })
  }

  const handleSave = () => {
    onSave?.(workspace)
    toast.success(t('base.msg.saved') || 'Workspace saved')
  }

  // ── Block Renderer ──────────────────────────────────────────────

  const renderBlockContent = (block: WorkspaceBlock) => {
    switch (block.type) {
      case 'shortcut':
        return (
          <button className="flex flex-col items-center gap-2 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors w-full h-full justify-center">
            <Link2 className="h-8 w-8 text-primary" />
            <span className="text-sm font-medium">{block.config.label || 'Shortcut'}</span>
          </button>
        )

      case 'counter':
        return (
          <div className="flex flex-col items-center justify-center p-4 h-full">
            <span className="text-3xl font-bold text-primary">—</span>
            <span className="text-xs text-muted-foreground mt-1">{block.config.label || 'Counter'}</span>
          </div>
        )

      case 'heading':
        return (
          <div className="py-2">
            {block.config.level === 1 ? (
              <h1 className="text-2xl font-bold">{block.config.text}</h1>
            ) : block.config.level === 3 ? (
              <h3 className="text-base font-semibold text-muted-foreground">{block.config.text}</h3>
            ) : (
              <h2 className="text-lg font-semibold">{block.config.text}</h2>
            )}
          </div>
        )

      case 'note':
        return (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 min-h-[80px]">
            <p className="text-sm whitespace-pre-wrap">{block.config.content || 'Empty note...'}</p>
          </div>
        )

      case 'list':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{block.config.model || 'Model'}</span>
              <Badge variant="secondary" className="text-[10px]">{block.config.limit || 5} items</Badge>
            </div>
            <div className="space-y-1">
              {Array.from({ length: Math.min(block.config.limit || 3, 5) }).map((_, i) => (
                <div key={i} className="h-8 rounded bg-muted animate-pulse" />
              ))}
            </div>
          </div>
        )

      case 'chart':
        return (
          <div className="flex items-center justify-center h-32 bg-muted/30 rounded-lg">
            <BarChart3 className="h-12 w-12 text-muted-foreground/30" />
          </div>
        )

      case 'image':
        return block.config.url ? (
          <img src={block.config.url} alt={block.config.alt || ''} className="w-full rounded-lg object-cover max-h-48" />
        ) : (
          <div className="flex items-center justify-center h-32 bg-muted/30 rounded-lg">
            <Image className="h-12 w-12 text-muted-foreground/30" />
          </div>
        )

      case 'spacer':
        return <div style={{ height: block.config.height || 32 }} />

      default:
        return <div className="p-4 text-sm text-muted-foreground">Unknown block type</div>
    }
  }

  const renderBlock = (block: WorkspaceBlock, index: number) => {
    const colSpanClass = {
      1: 'col-span-1',
      2: 'col-span-2',
      3: 'col-span-3',
      4: 'col-span-4',
    }[block.colSpan] || 'col-span-1'

    if (isPreview) {
      return (
        <div key={block.id} className={colSpanClass}>
          {renderBlockContent(block)}
        </div>
      )
    }

    return (
      <div
        key={block.id}
        className={cn(
          colSpanClass,
          'group relative rounded-lg border border-dashed border-muted-foreground/20 hover:border-primary/40 transition-colors',
          block.type === 'spacer' ? '' : 'p-3'
        )}
      >
        {/* Block controls overlay */}
        <div className="absolute -top-3 end-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-background rounded-md border shadow-sm px-1 py-0.5">
          <button
            className="p-0.5 text-muted-foreground hover:text-foreground"
            onClick={() => moveBlock(block.id, 'up')}
            disabled={index === 0}
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            className="p-0.5 text-muted-foreground hover:text-foreground"
            onClick={() => moveBlock(block.id, 'down')}
            disabled={index === workspace.blocks.length - 1}
          >
            <ArrowDown className="h-3 w-3" />
          </button>
          <button
            className="p-0.5 text-muted-foreground hover:text-foreground"
            onClick={() => setEditingBlock(block)}
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            className="p-0.5 text-muted-foreground hover:text-foreground"
            onClick={() => duplicateBlock(block.id)}
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            className="p-0.5 text-muted-foreground hover:text-destructive"
            onClick={() => removeBlock(block.id)}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>

        {renderBlockContent(block)}

        {/* Block type label */}
        <div className="absolute -top-2 start-2 px-1.5 bg-background text-[10px] text-muted-foreground uppercase tracking-wider">
          {block.type}
        </div>
      </div>
    )
  }

  // ── Block Editor Dialog ──────────────────────────────────────────

  const renderBlockEditor = () => {
    if (!editingBlock) return null

    const updateConfig = (key: string, value: any) => {
      const updated = { ...editingBlock, config: { ...editingBlock.config, [key]: value } }
      setEditingBlock(updated)
    }

    return (
      <Dialog open={!!editingBlock} onOpenChange={() => setEditingBlock(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4" />
              Edit {editingBlock.type} Block
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Column span */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Column Span</label>
              <Select
                value={String(editingBlock.colSpan)}
                onValueChange={(v) => setEditingBlock({ ...editingBlock, colSpan: Number(v) })}
              >
                <SelectTrigger className="h-8 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 column (25%)</SelectItem>
                  <SelectItem value="2">2 columns (50%)</SelectItem>
                  <SelectItem value="3">3 columns (75%)</SelectItem>
                  <SelectItem value="4">Full width</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Type-specific fields */}
            {editingBlock.type === 'shortcut' && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Label</label>
                  <Input
                    value={editingBlock.config.label || ''}
                    onChange={(e) => updateConfig('label', e.target.value)}
                    className="h-8 mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Model</label>
                  <Select
                    value={editingBlock.config.model || ''}
                    onValueChange={(v) => updateConfig('model', v)}
                  >
                    <SelectTrigger className="h-8 mt-1">
                      <SelectValue placeholder="Select model..." />
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m) => (
                        <SelectItem key={m.name} value={m.name}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {editingBlock.type === 'heading' && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Text</label>
                  <Input
                    value={editingBlock.config.text || ''}
                    onChange={(e) => updateConfig('text', e.target.value)}
                    className="h-8 mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Level</label>
                  <Select
                    value={String(editingBlock.config.level || 2)}
                    onValueChange={(v) => updateConfig('level', Number(v))}
                  >
                    <SelectTrigger className="h-8 mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">H1 — Large</SelectItem>
                      <SelectItem value="2">H2 — Medium</SelectItem>
                      <SelectItem value="3">H3 — Small</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {editingBlock.type === 'note' && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Content</label>
                <textarea
                  value={editingBlock.config.content || ''}
                  onChange={(e) => updateConfig('content', e.target.value)}
                  className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm min-h-[100px] resize-none"
                />
              </div>
            )}

            {editingBlock.type === 'counter' && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Label</label>
                  <Input
                    value={editingBlock.config.label || ''}
                    onChange={(e) => updateConfig('label', e.target.value)}
                    className="h-8 mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Model</label>
                  <Select
                    value={editingBlock.config.model || ''}
                    onValueChange={(v) => updateConfig('model', v)}
                  >
                    <SelectTrigger className="h-8 mt-1">
                      <SelectValue placeholder="Select model..." />
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m) => (
                        <SelectItem key={m.name} value={m.name}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {editingBlock.type === 'list' && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Model</label>
                  <Select
                    value={editingBlock.config.model || ''}
                    onValueChange={(v) => updateConfig('model', v)}
                  >
                    <SelectTrigger className="h-8 mt-1">
                      <SelectValue placeholder="Select model..." />
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m) => (
                        <SelectItem key={m.name} value={m.name}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Limit</label>
                  <Input
                    type="number"
                    value={editingBlock.config.limit || 5}
                    onChange={(e) => updateConfig('limit', Number(e.target.value))}
                    className="h-8 mt-1"
                    min={1}
                    max={20}
                  />
                </div>
              </>
            )}

            {editingBlock.type === 'image' && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Image URL</label>
                  <Input
                    value={editingBlock.config.url || ''}
                    onChange={(e) => updateConfig('url', e.target.value)}
                    placeholder="https://..."
                    className="h-8 mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Alt Text</label>
                  <Input
                    value={editingBlock.config.alt || ''}
                    onChange={(e) => updateConfig('alt', e.target.value)}
                    className="h-8 mt-1"
                  />
                </div>
              </>
            )}

            {editingBlock.type === 'spacer' && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Height (px)</label>
                <Input
                  type="number"
                  value={editingBlock.config.height || 32}
                  onChange={(e) => updateConfig('height', Number(e.target.value))}
                  className="h-8 mt-1"
                  min={8}
                  max={200}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBlock(null)}>
              {t('base.action.cancel') || 'Cancel'}
            </Button>
            <Button
              onClick={() => {
                updateBlock(editingBlock.id, editingBlock)
                setEditingBlock(null)
              }}
            >
              <Save className="h-4 w-4" />
              {t('base.action.apply') || 'Apply'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      {!preview && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LayoutGrid className="h-5 w-5 text-primary" />
            <div>
              <Input
                value={workspace.name}
                onChange={(e) => onChange({ ...workspace, name: e.target.value })}
                className="h-7 text-sm font-semibold border-transparent hover:border-border focus:border-border px-1 -ms-1"
                placeholder="Workspace name..."
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5"
              onClick={() => setIsPreview(!isPreview)}
            >
              <Eye className="h-3.5 w-3.5" />
              {isPreview ? 'Edit' : 'Preview'}
            </Button>
            {onSave && (
              <Button size="sm" className="h-8 text-xs gap-1.5" onClick={handleSave}>
                <Save className="h-3.5 w-3.5" />
                {t('base.action.save') || 'Save'}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Add block toolbar */}
      {!isPreview && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {BLOCK_TEMPLATES.map((tmpl) => (
            <Button
              key={tmpl.type}
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 shrink-0"
              onClick={() => addBlock(tmpl.type)}
            >
              {tmpl.icon}
              {tmpl.label}
            </Button>
          ))}
        </div>
      )}

      {/* Block grid */}
      <div className="grid grid-cols-4 gap-4 auto-rows-auto">
        {workspace.blocks.length === 0 ? (
          <div className="col-span-4 flex flex-col items-center justify-center py-16 text-muted-foreground border-2 border-dashed rounded-lg">
            <LayoutGrid className="h-12 w-12 mb-3 opacity-30" />
            <p className="text-sm font-medium mb-1">{t('base.workspace.empty') || 'Empty workspace'}</p>
            <p className="text-xs">{t('base.workspace.add_blocks') || 'Click a block type above to get started'}</p>
          </div>
        ) : (
          workspace.blocks.map((block, index) => renderBlock(block, index))
        )}
      </div>

      {/* Block editor dialog */}
      {renderBlockEditor()}
    </div>
  )
}
