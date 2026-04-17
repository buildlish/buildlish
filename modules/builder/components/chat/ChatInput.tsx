import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem,
} from '@/components/ui/command'
import {
  Database, Boxes, Package, X, AtSign, Loader2, ArrowUp, Search, Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { BuilderChatState } from '../../hooks/useBuilderChat'

const CONTEXT_LIMIT = 20

export function ChatInput(chat: BuilderChatState) {
  const {
    input, setInput, isStreaming, selectedContext, showContextPicker,
    setShowContextPicker, contextSearch, setContextSearch, contextTab, setContextTab,
    filteredContextItems, tabCounts, textareaRef,
    addContextItem, removeContextItem, sendMessage, handleKeyDown,
  } = chat

  return (
    <div className="border-t bg-background/80 backdrop-blur-sm px-3 pt-2 pb-2">

      {/* Context chips */}
      {selectedContext.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selectedContext.map((ctx, i) => (
            <span
              key={`${ctx.type}-${ctx.name}-${i}`}
              className={cn(
                'inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full text-[11px] font-medium border',
                ctx.type === 'model' && 'bg-blue-500/10 text-blue-400 border-blue-500/20',
                ctx.type === 'module' && 'bg-purple-500/10 text-purple-400 border-purple-500/20',
                ctx.type === 'app' && 'bg-amber-500/10 text-amber-400 border-amber-500/20',
              )}
            >
              {ctx.type === 'model' && <Database className="h-3 w-3" />}
              {ctx.type === 'module' && <Boxes className="h-3 w-3" />}
              {ctx.type === 'app' && <Package className="h-3 w-3" />}
              {ctx.name}
              <button onClick={() => removeContextItem(ctx.type, ctx.name)} className="hover:bg-white/10 rounded-full p-0.5 ml-0.5">
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative flex items-end gap-2 rounded-xl border bg-muted/30 shadow-sm focus-within:ring-2 focus-within:ring-ring/30 focus-within:border-ring/50 transition-all">
        {/* @ button */}
        <div className="p-1.5 pb-1">
          <Popover open={showContextPicker} onOpenChange={(open) => { setShowContextPicker(open); if (!open) setContextSearch('') }}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button
                    variant={showContextPicker ? 'secondary' : 'ghost'}
                    size="icon"
                    className="h-7 w-7 rounded-lg"
                    disabled={isStreaming}
                  >
                    <AtSign className="h-3.5 w-3.5" />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Attach context</TooltipContent>
            </Tooltip>
            <PopoverContent className="w-80 p-0" side="top" align="start" sideOffset={8}>
              <div className="flex items-center border-b bg-muted/30">
                {(['models', 'modules', 'apps'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => { setContextTab(tab); setContextSearch('') }}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium capitalize transition-colors border-b-2',
                      contextTab === tab
                        ? 'border-primary text-primary bg-background'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tab === 'models' && <Database className="h-3 w-3" />}
                    {tab === 'modules' && <Boxes className="h-3 w-3" />}
                    {tab === 'apps' && <Package className="h-3 w-3" />}
                    {tab}
                    <span className={cn(
                      'ml-0.5 text-[10px] px-1.5 rounded-full font-normal',
                      contextTab === tab ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                    )}>
                      {tabCounts[tab]}
                    </span>
                  </button>
                ))}
              </div>
              <Command shouldFilter={false}>
                <CommandInput
                  placeholder={`Search ${contextTab}...`}
                  value={contextSearch}
                  onValueChange={setContextSearch}
                />
                <CommandList>
                  <CommandEmpty>
                    <div className="text-center py-4 space-y-1">
                      <Search className="h-5 w-5 mx-auto text-muted-foreground/30" />
                      <p className="text-xs text-muted-foreground/60">No {contextTab} found</p>
                    </div>
                  </CommandEmpty>
                  <CommandGroup heading={
                    filteredContextItems.total > CONTEXT_LIMIT
                      ? `Showing ${CONTEXT_LIMIT} of ${filteredContextItems.total}`
                      : `${filteredContextItems.total} ${contextTab}`
                  }>
                    {filteredContextItems.items.map((item: any, i: number) => {
                      const name = item.className || item.name
                      const sub = item.tableName || item.code || ''
                      const desc = item.description || ''
                      const itemType = contextTab === 'models' ? 'model' as const : contextTab === 'modules' ? 'module' as const : 'app' as const
                      const isSelected = selectedContext.some(c => c.type === itemType && c.name === name)

                      return (
                        <CommandItem
                          key={`${sub}-${i}`}
                          value={`${name}-${sub}`}
                          onSelect={() => addContextItem(itemType, name, item)}
                          disabled={isSelected}
                          className="flex items-center gap-2.5 px-2 py-1.5"
                        >
                          <div className={cn(
                            'h-6 w-6 rounded-md flex items-center justify-center shrink-0',
                            contextTab === 'models' && 'bg-blue-500/10 text-blue-400',
                            contextTab === 'modules' && 'bg-purple-500/10 text-purple-400',
                            contextTab === 'apps' && 'bg-amber-500/10 text-amber-400',
                          )}>
                            {contextTab === 'models' && <Database className="h-3 w-3" />}
                            {contextTab === 'modules' && <Boxes className="h-3 w-3" />}
                            {contextTab === 'apps' && <Package className="h-3 w-3" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-medium truncate">{name}</div>
                            <div className="text-[10px] text-muted-foreground truncate">
                              {sub}{desc && sub ? ' — ' : ''}{desc}
                            </div>
                          </div>
                          {contextTab === 'models' && item.fields && (
                            <Badge variant="secondary" className="text-[10px] h-4 px-1.5 shrink-0">
                              {item.fields.length}
                            </Badge>
                          )}
                          {isSelected && <Check className="h-3 w-3 text-primary shrink-0" />}
                        </CommandItem>
                      )
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe what you want to build..."
          disabled={isStreaming}
          className="flex-1 min-h-[40px] max-h-[160px] resize-none bg-transparent px-0 py-2.5 text-sm placeholder:text-muted-foreground/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          rows={1}
        />
        <div className="p-1.5 pb-1">
          <Button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isStreaming}
            size="icon"
            className="h-7 w-7 rounded-lg"
          >
            {isStreaming ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground/50 text-center mt-1">
        Enter to send · Shift+Enter for new line · <span className="font-medium">@</span> to attach context
      </p>
    </div>
  )
}
