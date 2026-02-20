import React, { useState, useEffect, useCallback } from 'react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { GripVertical, Trash2, X, Copy, Settings2 } from 'lucide-react'
import { BlockPalette, type AvailableBlock } from './BlockPalette'
import { PropertyEditor } from './PropertyEditor'
import { BlockPreview } from './BlockPreview'
import { useTranslation } from '@/lib/i18n'

interface BlockInstance {
  id: string
  blockType: string
  blockCode: string
  blockName: string
  props: Record<string, any>
  order: number
}

interface PageBuilderFieldProps {
  name: string
  label: string
  required?: boolean
  value?: any
  onChange?: (val: any) => void
  readonly?: boolean
}

export const PageBuilderField: React.FC<PageBuilderFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
}) => {
  const [blocks, setBlocks] = useState<BlockInstance[]>([])
  const [availableBlocks, setAvailableBlocks] = useState<AvailableBlock[]>([])
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const { t } = useTranslation()

  // Load available blocks from API
  useEffect(() => {
    fetch('/api/data/web_blocks?status=active&limit=50')
      .then((r) => r.json())
      .then((res) => {
        const data = res.data || res.items || []
        setAvailableBlocks(
          data.map((b: any) => ({
            id: b.id,
            name: b.name,
            code: b.code,
            blockType: b.blockType || b.blocktype || b.block_type,
            category: b.category || 'other',
            description: b.description,
            defaultProps: b.defaultProps || b.defaultprops || b.default_props || {},
            schema: b.schema || {},
          }))
        )
      })
      .catch(() => {})
  }, [])

  // Initialize blocks from value
  useEffect(() => {
    if (loaded) return
    if (value && Array.isArray(value) && value.length > 0) {
      setBlocks(
        value.map((b: any, i: number) => ({
          id: b.id || crypto.randomUUID(),
          blockType: b.blockType || b.block_type || 'text',
          blockCode: b.blockCode || b.block_code || '',
          blockName: b.blockName || b.block_name || b.blockType || 'Block',
          props: b.props || {},
          order: b.order ?? i,
        }))
      )
    }
    setLoaded(true)
  }, [value, loaded])

  // Sync blocks to parent
  const syncToParent = useCallback(
    (updated: BlockInstance[]) => {
      setBlocks(updated)
      if (onChange) {
        onChange(
          updated.map((b, i) => ({
            id: b.id,
            blockType: b.blockType,
            blockCode: b.blockCode,
            blockName: b.blockName,
            props: b.props,
            order: i,
          }))
        )
      }
    },
    [onChange]
  )

  const addBlock = (template: AvailableBlock) => {
    if (readonly) return
    const newBlock: BlockInstance = {
      id: crypto.randomUUID(),
      blockType: template.blockType,
      blockCode: template.code,
      blockName: template.name,
      props: { ...(template.defaultProps || {}) },
      order: blocks.length,
    }
    const updated = [...blocks, newBlock]
    syncToParent(updated)
    setSelectedBlockId(newBlock.id)
  }

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination || readonly) return

    const { source, destination } = result

    // Dragging from palette to canvas
    if (source.droppableId === 'palette' && destination.droppableId === 'canvas') {
      const paletteId = result.draggableId.replace('palette-', '')
      const template = availableBlocks.find((b) => b.id === paletteId)
      if (!template) return

      const newBlock: BlockInstance = {
        id: crypto.randomUUID(),
        blockType: template.blockType,
        blockCode: template.code,
        blockName: template.name,
        props: { ...(template.defaultProps || {}) },
        order: destination.index,
      }

      const updated = [...blocks]
      updated.splice(destination.index, 0, newBlock)
      syncToParent(updated)
      setSelectedBlockId(newBlock.id)
      return
    }

    // Reordering within canvas
    if (source.droppableId === 'canvas' && destination.droppableId === 'canvas') {
      const updated = [...blocks]
      const [moved] = updated.splice(source.index, 1)
      updated.splice(destination.index, 0, moved)
      syncToParent(updated)
    }
  }

  const removeBlock = (id: string) => {
    if (readonly) return
    const updated = blocks.filter((b) => b.id !== id)
    syncToParent(updated)
    if (selectedBlockId === id) setSelectedBlockId(null)
  }

  const duplicateBlock = (id: string) => {
    if (readonly) return
    const block = blocks.find((b) => b.id === id)
    if (!block) return
    const idx = blocks.indexOf(block)
    const duplicate: BlockInstance = {
      ...block,
      id: crypto.randomUUID(),
      props: { ...block.props },
    }
    const updated = [...blocks]
    updated.splice(idx + 1, 0, duplicate)
    syncToParent(updated)
    setSelectedBlockId(duplicate.id)
  }

  const updateBlockProp = (blockId: string, key: string, val: any) => {
    if (readonly) return
    const updated = blocks.map((b) =>
      b.id === blockId ? { ...b, props: { ...b.props, [key]: val } } : b
    )
    syncToParent(updated)
  }

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId)
  const selectedTemplate = selectedBlock
    ? availableBlocks.find((t) => t.code === selectedBlock.blockCode)
    : null

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>

      <div className="rounded-lg border overflow-hidden" style={{ height: '650px', background: '#f8f9fa' }}>
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex h-full">
            {/* Left: Block Palette */}
            {!readonly && <BlockPalette blocks={availableBlocks} onAddBlock={addBlock} />}

            {/* Center: Visual Canvas */}
            <div className="flex-1 flex flex-col min-w-0" style={{ background: '#e8ecf1' }}>
              {/* Canvas toolbar */}
              <div className="px-4 py-2 border-b flex items-center justify-between bg-white">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-500">
                    {t('base.page_builder.elements', { count: String(blocks.length) })}
                  </span>
                </div>
                {selectedBlock && (
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <span className="font-medium text-gray-900">{selectedBlock.blockName}</span>
                    <span className="text-gray-300">|</span>
                    <span>{selectedBlock.blockType}</span>
                  </div>
                )}
              </div>

              {/* Canvas area */}
              <ScrollArea className="flex-1">
                <div className="p-6 flex justify-center">
                  <div className="w-full max-w-2xl">
                    <Droppable droppableId="canvas">
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`min-h-[400px] bg-white shadow-sm rounded-lg overflow-hidden transition-shadow ${
                            snapshot.isDraggingOver ? 'shadow-lg ring-2 ring-blue-400/50' : ''
                          }`}
                        >
                          {blocks.length === 0 && !snapshot.isDraggingOver && (
                            <div className="flex flex-col items-center justify-center h-80 text-gray-400">
                              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                                <Settings2 className="h-7 w-7 text-gray-300" />
                              </div>
                              <p className="text-sm font-medium">
                                {readonly ? t('base.page_builder.no_blocks') : t('base.page_builder.start_building')}
                              </p>
                              {!readonly && (
                                <p className="text-xs text-gray-400 mt-1">
                                  {t('base.page_builder.drag_hint')}
                                </p>
                              )}
                            </div>
                          )}

                          {blocks.map((block, idx) => (
                            <Draggable
                              key={block.id}
                              draggableId={block.id}
                              index={idx}
                              isDragDisabled={readonly}
                            >
                              {(dragProvided, dragSnapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  onClick={() => setSelectedBlockId(block.id)}
                                  className={`group relative transition-all ${
                                    dragSnapshot.isDragging
                                      ? 'shadow-2xl z-50 opacity-90'
                                      : ''
                                  }`}
                                >
                                  {/* Selection / hover outline */}
                                  <div className={`absolute inset-0 z-10 pointer-events-none transition-all ${
                                    selectedBlockId === block.id
                                      ? 'ring-2 ring-blue-500 ring-inset'
                                      : 'group-hover:ring-2 group-hover:ring-blue-300 group-hover:ring-inset'
                                  }`} />

                                  {/* Block type label (top-left) */}
                                  <div className={`absolute top-0 start-0 z-20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-opacity ${
                                    selectedBlockId === block.id
                                      ? 'bg-blue-500 text-white opacity-100'
                                      : 'bg-blue-500 text-white opacity-0 group-hover:opacity-100'
                                  }`}>
                                    {block.blockName}
                                  </div>

                                  {/* Action buttons (top-right) */}
                                  {!readonly && (
                                    <div className={`absolute top-0 end-0 z-20 flex transition-opacity ${
                                      selectedBlockId === block.id
                                        ? 'opacity-100'
                                        : 'opacity-0 group-hover:opacity-100'
                                    }`}>
                                      {/* Drag handle */}
                                      <div
                                        {...dragProvided.dragHandleProps}
                                        className="h-6 w-6 flex items-center justify-center bg-blue-500 text-white cursor-grab hover:bg-blue-600"
                                      >
                                        <GripVertical className="h-3 w-3" />
                                      </div>
                                      <button
                                        type="button"
                                        className="h-6 w-6 flex items-center justify-center bg-blue-500 text-white hover:bg-blue-600"
                                        onClick={(e) => { e.stopPropagation(); duplicateBlock(block.id) }}
                                        title="Duplicate"
                                      >
                                        <Copy className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        className="h-6 w-6 flex items-center justify-center bg-red-500 text-white hover:bg-red-600"
                                        onClick={(e) => { e.stopPropagation(); removeBlock(block.id) }}
                                        title="Delete"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  )}

                                  {/* Visual block preview */}
                                  <BlockPreview blockType={block.blockType} props={block.props} />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                </div>
              </ScrollArea>
            </div>

            {/* Right: Property Editor */}
            {selectedBlock && (
              <div className="w-[300px] border-l flex flex-col bg-white">
                <div className="px-4 py-3 border-b flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">{selectedBlock.blockName}</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{selectedBlock.blockType}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() => setSelectedBlockId(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <PropertyEditor
                  schema={selectedTemplate?.schema || {}}
                  props={selectedBlock.props}
                  onChange={(key, val) => updateBlockProp(selectedBlock.id, key, val)}
                  readonly={readonly}
                />
              </div>
            )}
          </div>
        </DragDropContext>
      </div>
    </div>
  )
}
