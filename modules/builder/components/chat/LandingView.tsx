import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Sparkles, Plus, ChevronDown, Check, AlertCircle, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SUGGESTIONS } from '../../types/builder'
import { ProviderIcon } from '../../lib/helpers'
import type { BuilderChatState } from '../../hooks/useBuilderChat'

export function LandingView(chat: BuilderChatState) {
  const {
    providers, selectedProviderId, selectedProvider, conversations,
    showProviderPicker, setShowProviderPicker, setSelectedProviderId,
    createConversation, selectConversation, setInput, textareaRef,
  } = chat

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center justify-center h-full bg-background">
        <div className="text-center max-w-lg w-full space-y-6 px-6">
          {/* Hero */}
          <div className="space-y-3">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500/20 via-purple-500/15 to-fuchsia-500/20 border border-violet-500/10 flex items-center justify-center">
              <Sparkles className="h-8 w-8 text-violet-400" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">AI Module Builder</h2>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-sm mx-auto">
              Describe what you want to build in natural language. The AI generates models, views, menus, and a complete module — ready to deploy.
            </p>
          </div>

          {/* Suggestion cards */}
          <div className="grid grid-cols-2 gap-3">
            {SUGGESTIONS.map((s, i) => {
              const Icon = s.icon
              return (
                <button
                  key={i}
                  onClick={async () => {
                    await createConversation()
                    setInput(s.prompt + ' ')
                    setTimeout(() => textareaRef.current?.focus(), 100)
                  }}
                  className={cn(
                    'group/card relative overflow-hidden flex flex-col gap-2.5 p-4 rounded-xl border',
                    'bg-card hover:border-primary/30 transition-all duration-200',
                    'hover:shadow-md hover:shadow-primary/5 text-left'
                  )}
                >
                  <div className={cn('absolute inset-0 opacity-0 group-hover/card:opacity-100 transition-opacity bg-gradient-to-br', s.gradient)} />
                  <div className={cn('relative', s.iconColor)}><Icon className="h-5 w-5" /></div>
                  <div className="relative space-y-1">
                    <div className="text-sm font-medium">{s.title}</div>
                    <div className="text-xs text-muted-foreground leading-relaxed">{s.description}</div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Provider + Start */}
          {providers.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/20 bg-amber-500/5 text-amber-400 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>No AI providers configured. Go to <strong>Configuration &rarr; AI Providers</strong> to add an API key.</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Popover open={showProviderPicker} onOpenChange={setShowProviderPicker}>
                <PopoverTrigger asChild>
                  <button className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border bg-muted/40 hover:bg-muted/60 transition-colors text-xs text-muted-foreground">
                    <ProviderIcon provider={selectedProvider?.provider || ''} className="h-3.5 w-3.5" />
                    <span>{selectedProvider ? selectedProvider.name : 'Select provider'}</span>
                    <ChevronDown className="h-3 w-3 opacity-60" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-1" align="center">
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
                      {p.isDefault && <Badge variant="secondary" className="text-[9px] h-4 px-1">Default</Badge>}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>

              <Button onClick={createConversation} size="lg" className="rounded-full">
                <Plus className="h-4 w-4" />
                <span>Start Building</span>
              </Button>
            </div>
          )}

          {/* Recent conversations */}
          {conversations.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">Recent conversations</p>
              <div className="flex flex-wrap justify-center gap-2">
                {conversations.slice(0, 5).map(conv => (
                  <button
                    key={conv.id}
                    onClick={() => selectConversation(conv)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border bg-muted/30 hover:bg-muted/60 transition-colors text-xs"
                  >
                    <MessageSquare className="h-3 w-3 text-muted-foreground/60" />
                    <span className="max-w-[140px] truncate">{conv.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}
