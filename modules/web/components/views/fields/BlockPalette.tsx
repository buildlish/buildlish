import React from 'react'
import { Draggable, Droppable } from '@hello-pangea/dnd'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Layout, Type, Image, MessageSquare, Star, HelpCircle,
  Phone, Megaphone, BarChart3, Users, Video, Code, Grid3X3, Zap, Plus
} from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

const BLOCK_ICONS: Record<string, React.ElementType> = {
  hero: Megaphone,
  features: Grid3X3,
  pricing: BarChart3,
  cta: Zap,
  gallery: Image,
  testimonials: Star,
  contact: Phone,
  header: Layout,
  footer: Layout,
  text: Type,
  html: Code,
  form: MessageSquare,
  stats: BarChart3,
  team: Users,
  faq: HelpCircle,
  video: Video,
}

export interface AvailableBlock {
  id: string
  name: string
  code: string
  blockType: string
  category: string
  description?: string
  defaultProps?: Record<string, any>
  schema?: Record<string, any>
}

interface BlockPaletteProps {
  blocks: AvailableBlock[]
  onAddBlock: (block: AvailableBlock) => void
}

export const BlockPalette: React.FC<BlockPaletteProps> = ({ blocks, onAddBlock }) => {
  const { t } = useTranslation()
  const grouped = blocks.reduce<Record<string, AvailableBlock[]>>((acc, b) => {
    const cat = b.category || 'other'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(b)
    return acc
  }, {})

  const categories = Object.keys(grouped).sort()

  return (
    <div className="w-[240px] border-r flex flex-col" style={{ background: '#1e1e2e' }}>
      <div className="px-4 py-3 border-b border-white/10">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-white/60">{t('base.page_builder.add_elements')}</h3>
      </div>
      <ScrollArea className="flex-1">
        <Droppable droppableId="palette" isDropDisabled={true}>
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="p-3 space-y-4">
              {categories.map((cat) => (
                <div key={cat}>
                  <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest px-1 mb-2">
                    {cat}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {grouped[cat].map((block) => {
                      const globalIdx = blocks.indexOf(block)
                      const Icon = BLOCK_ICONS[block.blockType] || Layout
                      return (
                        <Draggable key={block.id} draggableId={`palette-${block.id}`} index={globalIdx}>
                          {(dragProvided, snapshot) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className={`group relative flex flex-col items-center gap-1.5 rounded-lg p-2.5 text-center cursor-grab transition-all ${
                                snapshot.isDragging
                                  ? 'bg-blue-500/20 ring-1 ring-blue-400 shadow-lg shadow-blue-500/20'
                                  : 'hover:bg-white/8 bg-white/[0.03]'
                              }`}
                            >
                              <div className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                                snapshot.isDragging ? 'bg-blue-500/30 text-blue-300' : 'bg-white/10 text-white/50 group-hover:text-white/80'
                              }`}>
                                <Icon className="h-4 w-4" />
                              </div>
                              <span className="text-[10px] font-medium text-white/60 group-hover:text-white/90 leading-tight truncate w-full">
                                {block.name}
                              </span>
                              {/* Quick add button on hover */}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onAddBlock(block) }}
                                className="absolute -top-1 -end-1 h-4 w-4 rounded-full bg-blue-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-400"
                              >
                                <Plus className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          )}
                        </Draggable>
                      )
                    })}
                  </div>
                </div>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </ScrollArea>
    </div>
  )
}
