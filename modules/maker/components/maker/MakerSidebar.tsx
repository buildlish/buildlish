import React from 'react'
import {
  Database, Columns3, LayoutTemplate, List, GitBranch, Menu, Zap,
  LayoutGrid, Plus, ChevronRight, Wrench, Component,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useMakerStore, createNewModel, type MakerTab } from '../../hooks/useMakerStore'

interface SidebarItem {
  id: MakerTab
  label: string
  icon: React.ElementType
}

const designItems: SidebarItem[] = [
  { id: 'form-designer', label: 'Form Builder', icon: LayoutTemplate },
  { id: 'list-designer', label: 'List Builder', icon: List },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
]

const logicItems: SidebarItem[] = [
  { id: 'workflow', label: 'Workflow', icon: GitBranch },
  { id: 'automations', label: 'Automations', icon: Zap },
]

const customizeItems: SidebarItem[] = [
  { id: 'fields', label: 'Custom Fields', icon: Columns3 },
  { id: 'menus', label: 'Menu Editor', icon: Menu },
  { id: 'components', label: 'Components', icon: Component },
]

export function MakerSidebar() {
  const activeTab = useMakerStore((s) => s.activeTab)
  const setActiveTab = useMakerStore((s) => s.setActiveTab)
  const models = useMakerStore((s) => s.models)
  const setCurrentModel = useMakerStore((s) => s.setCurrentModel)
  const currentModel = useMakerStore((s) => s.currentModel)

  const handleNewModel = () => {
    setCurrentModel(createNewModel())
    setActiveTab('model-editor')
  }

  const handleSelectModel = (model: any) => {
    setCurrentModel(model)
    setActiveTab('model-editor')
  }

  const renderSection = (title: string, items: SidebarItem[]) => (
    <div className="px-2 mb-1">
      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-2">{title}</span>
      <div className="mt-1 space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors',
                activeTab === item.id
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'hover:bg-muted text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="w-[220px] border-r bg-muted/20 flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b flex items-center gap-2">
        <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center">
          <Wrench className="h-3.5 w-3.5 text-primary" />
        </div>
        <span className="font-semibold text-sm">Maker</span>
      </div>

      <ScrollArea className="flex-1">
        <div className="py-2 space-y-3">
          {/* Models Section */}
          <div className="px-2">
            <div className="flex items-center justify-between px-2 mb-1">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Models</span>
              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={handleNewModel} title="New Model">
                <Plus className="h-3 w-3" />
              </Button>
            </div>

            {/* All Models button */}
            <button
              onClick={() => setActiveTab('models')}
              className={cn(
                'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors mb-0.5',
                activeTab === 'models'
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'hover:bg-muted text-foreground'
              )}
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>All Models</span>
              <Badge variant="secondary" className="text-[9px] h-4 px-1 ml-auto">
                {models.length}
              </Badge>
            </button>

            {/* Recent models */}
            {models.filter((m) => m.status !== 'inactive').slice(0, 5).map((model) => (
              <button
                key={model.id}
                onClick={() => handleSelectModel(model)}
                className={cn(
                  'w-full flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-left transition-colors',
                  currentModel?.id === model.id && activeTab === 'model-editor'
                    ? 'bg-muted font-medium'
                    : 'hover:bg-muted/50 text-muted-foreground'
                )}
              >
                <ChevronRight className="h-3 w-3 shrink-0" />
                <span className="truncate flex-1">{model.name || model.tableName}</span>
                <span className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  model.status === 'active' ? 'bg-green-500' : 'bg-muted-foreground/30'
                )} />
              </button>
            ))}
          </div>

          <Separator className="mx-4" />

          {/* Design */}
          {renderSection('Design', designItems)}

          <Separator className="mx-4" />

          {/* Logic */}
          {renderSection('Logic', logicItems)}

          <Separator className="mx-4" />

          {/* Customize */}
          {renderSection('Customize', customizeItems)}
        </div>
      </ScrollArea>
    </div>
  )
}
