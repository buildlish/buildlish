import { useCallback } from 'react'
import { useStudioStore } from '@/stores/studio'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TooltipProvider } from '@/components/ui/tooltip'
import { X, EyeOff, Copy, ArrowUp, ArrowDown, RotateCcw, Trash2 } from 'lucide-react'
import { QuickAction } from './primitives'
import { getElementIcon } from './lib/constants'
import { useDomActions } from './lib/useDomActions'
import { FieldProperties, GroupProperties, TabProperties, ViewProperties, SlotProperties, ActionProperties, ElementProperties, StyleEditor, AdvancedEditor } from './properties'

export function StudioPropertyPanel() {
  const selection = useStudioStore(s => s.selection)
  const setSelection = useStudioStore(s => s.setSelection)
  const addChange = useStudioStore(s => s.addChange)

  if (!selection) return null

  const config = selection.config || {}
  const type = selection.elementType
  const { applyStyle, editText, setDomAttribute, performAction } = useDomActions(selection)

  const addFieldChange = useCallback((field: string | undefined, changes: Record<string, any>) => {
    if (!field) return
    addChange({ type: 'view', target: selection.viewId || '', operation: { op: 'modify_field', field, changes } })
  }, [addChange, selection?.viewId])

  const Icon = getElementIcon(type, config.type || config.tag)

  return (
    <TooltipProvider delayDuration={200}>
      <div data-studio-ui className="fixed right-3 top-14 bottom-3 w-80 z-[9999] bg-background border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/30">
          <div className="w-7 h-7 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
            <Icon size={14} className="text-violet-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-foreground capitalize truncate">{type}</div>
            <div className="text-[10px] text-muted-foreground font-mono truncate">
              {selection.fieldName || selection.slotKey || selection.componentKey || selection.elementId}
            </div>
          </div>
          {selection.model && <Badge variant="secondary" className="text-[9px] h-4 shrink-0">{selection.model}</Badge>}
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setSelection(null)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-0.5 px-2 py-1.5 border-b bg-muted/10">
          <QuickAction icon={EyeOff} label="Hide / Show" onClick={() => performAction('hide')} />
          <QuickAction icon={Copy} label="Duplicate" onClick={() => performAction('duplicate')} />
          <QuickAction icon={ArrowUp} label="Move Up" onClick={() => performAction('move_up')} />
          <QuickAction icon={ArrowDown} label="Move Down" onClick={() => performAction('move_down')} />
          <QuickAction icon={RotateCcw} label="Reset Styles" onClick={() => performAction('reset')} />
          <div className="flex-1" />
          <QuickAction icon={Trash2} label="Remove" onClick={() => performAction('remove')} destructive />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="properties" className="flex-1 flex flex-col min-h-0">
          <TabsList className="w-full justify-start px-2 pt-1 bg-transparent border-b rounded-none h-8">
            <TabsTrigger value="properties" className="text-[11px] h-6 px-2">Properties</TabsTrigger>
            <TabsTrigger value="style" className="text-[11px] h-6 px-2">Style</TabsTrigger>
            <TabsTrigger value="advanced" className="text-[11px] h-6 px-2">Advanced</TabsTrigger>
          </TabsList>

          <TabsContent value="properties" className="flex-1 m-0">
            <ScrollArea className="h-full">
              <div className="p-3 space-y-3">
                {type === 'field' && <FieldProperties config={config} selection={selection} onFieldChange={addFieldChange} />}
                {type === 'group' && <GroupProperties config={config} elementId={selection.elementId} viewId={selection.viewId} addChange={addChange} />}
                {type === 'tab' && <TabProperties config={config} elementId={selection.elementId} viewId={selection.viewId} addChange={addChange} />}
                {type === 'view' && <ViewProperties config={config} viewId={selection.viewId} addChange={addChange} />}
                {type === 'slot' && <SlotProperties slotKey={selection.slotKey} />}
                {type === 'action' && <ActionProperties config={config} onEditText={editText} onSetAttribute={setDomAttribute} />}
                {(type === 'element' || type === 'widget' || type === 'component' || type === 'layout') && (
                  <ElementProperties config={config} onEditText={editText} onSetAttribute={setDomAttribute} />
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="style" className="flex-1 m-0">
            <ScrollArea className="h-full">
              <div className="p-3">
                <StyleEditor applyStyle={applyStyle} />
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="advanced" className="flex-1 m-0">
            <ScrollArea className="h-full">
              <div className="p-3">
                <AdvancedEditor config={config} selection={selection} applyStyle={applyStyle} />
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  )
}
