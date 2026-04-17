import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Sparkles, Plus, ChevronDown, Check, MessageSquare,
  MoreVertical, Pencil, Trash2, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ProviderIcon } from '../../lib/helpers'
import type { BuilderChatState } from '../../hooks/useBuilderChat'

export function ChatHeader(chat: BuilderChatState) {
  const {
    activeConv, conversations, activeConvId, showConvPicker, setShowConvPicker,
    providers, selectedProviderId, selectedProvider, showProviderPicker, setShowProviderPicker,
    setSelectedProviderId, createConversation, selectConversation,
    editingConvId, editingTitle, setEditingTitle, menuOpenId, setMenuOpenId,
    renameConversation, startRename, deleteConversation, setEditingConvId,
  } = chat

  return (
    <div className="h-11 border-b flex items-center justify-between px-3 shrink-0 bg-background/80 backdrop-blur-sm">
      <Popover open={showConvPicker} onOpenChange={setShowConvPicker}>
        <PopoverTrigger asChild>
          <button className="flex items-center gap-2 min-w-0 hover:bg-muted/50 rounded-lg px-2 py-1 transition-colors">
            <div className="h-6 w-6 rounded-md bg-gradient-to-br from-violet-500/20 to-purple-500/10 flex items-center justify-center shrink-0">
              <Sparkles className="h-3 w-3 text-violet-400" />
            </div>
            <span className="font-semibold text-sm truncate max-w-[180px]">
              {activeConv ? activeConv.title : 'AI Builder'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start" sideOffset={4}>
          <div className="p-2 border-b">
            <Button onClick={() => { createConversation(); setShowConvPicker(false) }} className="w-full" size="sm">
              <Plus className="h-3.5 w-3.5" />
              New Chat
            </Button>
          </div>
          <ScrollArea className="max-h-64">
            <div className="p-1">
              {conversations.map(conv => (
                <div
                  key={conv.id}
                  className={cn(
                    'group relative flex items-center rounded-md transition-colors',
                    activeConvId === conv.id ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/60 text-foreground/80'
                  )}
                >
                  {editingConvId === conv.id ? (
                    <div className="flex items-center gap-1 w-full p-1.5">
                      <input
                        autoFocus
                        value={editingTitle}
                        onChange={e => setEditingTitle(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') renameConversation(conv.id)
                          if (e.key === 'Escape') setEditingConvId(null)
                        }}
                        onBlur={() => renameConversation(conv.id)}
                        className="flex-1 px-2 py-1 text-xs rounded-md border bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => selectConversation(conv)}
                        className="flex-1 text-left py-2 px-2.5 text-xs flex items-center gap-2 min-w-0"
                      >
                        <MessageSquare className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          activeConvId === conv.id ? 'text-primary' : 'text-muted-foreground/50'
                        )} />
                        <div className="flex-1 min-w-0">
                          <span className="truncate block font-medium text-[13px]">{conv.title}</span>
                          {conv.agentContext?.projectCode && (
                            <span className="text-[10px] text-muted-foreground/70 truncate block mt-0.5">
                              {conv.agentContext.projectCode}
                              {conv.agentContext.models?.length ? ` · ${conv.agentContext.models.length} models` : ''}
                            </span>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                        {menuOpenId === conv.id ? (
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => startRename(conv)} className="p-1 rounded-md hover:bg-background/80 transition-colors" title="Rename">
                              <Pencil className="h-3 w-3 text-muted-foreground" />
                            </button>
                            <button onClick={() => deleteConversation(conv.id)} className="p-1 rounded-md hover:bg-destructive/10 transition-colors" title="Delete">
                              <Trash2 className="h-3 w-3 text-destructive" />
                            </button>
                            <button onClick={() => setMenuOpenId(null)} className="p-1 rounded-md hover:bg-background/80 transition-colors">
                              <X className="h-3 w-3 text-muted-foreground" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={e => { e.stopPropagation(); setMenuOpenId(conv.id) }}
                            className="p-1 rounded-md hover:bg-background/80 transition-colors"
                          >
                            <MoreVertical className="h-3 w-3 text-muted-foreground" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>

      <div className="flex items-center gap-1.5">
        <Popover open={showProviderPicker} onOpenChange={setShowProviderPicker}>
          <PopoverTrigger asChild>
            <button className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border bg-muted/30 hover:bg-muted/50 transition-colors text-[11px] text-muted-foreground">
              <ProviderIcon provider={selectedProvider?.provider || ''} className="h-3 w-3" />
              <span className="max-w-[80px] truncate">{selectedProvider?.model || 'Select'}</span>
              <ChevronDown className="h-2.5 w-2.5 opacity-60" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-1" align="end">
            {providers.map(p => (
              <button
                key={p.id}
                onClick={() => { setSelectedProviderId(p.id); setShowProviderPicker(false) }}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left transition-colors',
                  p.id === selectedProviderId ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
                )}
              >
                <ProviderIcon provider={p.provider} className="h-4 w-4 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{p.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{p.model}</div>
                </div>
                {p.id === selectedProviderId && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            ))}
          </PopoverContent>
        </Popover>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={createConversation}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>New chat</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
