import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Rocket, Loader2, ChevronRight, AlertCircle, Check, Copy,
  Code2, Eye, FolderCode,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getArtifactIcon, getArtifactColor, getArtifactBg } from '../../lib/helpers'
import type { BuilderChatState } from '../../hooks/useBuilderChat'

export function CodePanel(chat: BuilderChatState) {
  const {
    artifacts, activeArtifactIndex, setActiveArtifactIndex,
    rightTab, setRightTab, artifactTypeCounts,
    isDeploying, deployStatus, deployModule,
    copiedIndex, copyToClipboard,
  } = chat

  if (artifacts.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center h-full">
        <div className="text-center space-y-3">
          <div className="h-16 w-16 rounded-2xl bg-muted/30 flex items-center justify-center mx-auto">
            <Code2 className="h-8 w-8 text-muted-foreground/20" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground/60">No code generated yet</p>
            <p className="text-xs text-muted-foreground/40 mt-1">
              Chat with the AI to generate module files
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Tabs value={rightTab} onValueChange={(v) => setRightTab(v as 'preview' | 'code')} className="flex flex-col h-full">
      {/* Header */}
      <div className="h-11 border-b flex items-center justify-between px-3 shrink-0 bg-background/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <TabsList className="h-8 p-0.5 bg-muted/50 border">
            <TabsTrigger value="code" className="h-7 px-3 text-xs gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-md">
              <Code2 className="h-3.5 w-3.5" />
              Code
            </TabsTrigger>
            <TabsTrigger value="preview" className="h-7 px-3 text-xs gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-md">
              <Eye className="h-3.5 w-3.5" />
              Preview
            </TabsTrigger>
          </TabsList>

          {/* Artifact type summary badges */}
          <div className="flex items-center gap-1.5">
            {Object.entries(artifactTypeCounts).map(([type, count]) => (
              <span key={type} className={cn(
                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium border',
                getArtifactBg(type)
              )}>
                {getArtifactIcon(type)}
                <span className="opacity-70">{count}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="default"
            size="sm"
            className="h-7 text-xs gap-1.5 rounded-lg"
            onClick={deployModule}
            disabled={isDeploying}
          >
            {isDeploying ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
            {isDeploying ? 'Deploying...' : 'Deploy'}
          </Button>
        </div>
      </div>

      {/* Deploy status */}
      {deployStatus && (
        <div className={cn(
          'mx-3 mt-2 p-2.5 rounded-lg text-xs flex items-start gap-2 border',
          deployStatus.type === 'success'
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : 'bg-red-500/10 text-red-400 border-red-500/20'
        )}>
          {deployStatus.type === 'success'
            ? <Check className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            : <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          }
          <span>{deployStatus.message}</span>
        </div>
      )}

      {/* Code tab */}
      <TabsContent value="code" className="flex-1 min-h-0 m-0 mt-0 data-[state=active]:flex">
        {/* File tree sidebar */}
        <div className="w-52 border-r flex flex-col min-h-0 bg-muted/10 shrink-0">
          <div className="px-3 py-2 border-b">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 flex items-center gap-1.5">
              <FolderCode className="h-3 w-3" />
              Files ({artifacts.length})
            </span>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-1.5 space-y-0.5">
              {artifacts.map((artifact, i) => (
                <button
                  key={i}
                  onClick={() => setActiveArtifactIndex(i)}
                  className={cn(
                    'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors',
                    activeArtifactIndex === i
                      ? 'bg-primary/10 text-foreground'
                      : 'hover:bg-muted/50 text-foreground/70'
                  )}
                >
                  <span className={getArtifactColor(artifact.type)}>
                    {getArtifactIcon(artifact.type)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium truncate">{artifact.name}</div>
                    <div className="text-[9px] text-muted-foreground/50 font-mono truncate">{artifact.filePath}</div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Code view */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {artifacts[activeArtifactIndex] && (
            <>
              {/* File header breadcrumb */}
              <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/20">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={getArtifactColor(artifacts[activeArtifactIndex].type)}>
                    {getArtifactIcon(artifacts[activeArtifactIndex].type)}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground truncate">
                    {artifacts[activeArtifactIndex].filePath}
                  </span>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => copyToClipboard(artifacts[activeArtifactIndex].content, activeArtifactIndex)}
                    >
                      {copiedIndex === activeArtifactIndex
                        ? <Check className="h-3 w-3 text-emerald-400" />
                        : <Copy className="h-3 w-3 text-muted-foreground" />
                      }
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Copy code</TooltipContent>
                </Tooltip>
              </div>
              {/* Code content */}
              <ScrollArea className="flex-1">
                <pre className="p-4 text-[12px] leading-5 font-mono text-zinc-200">
                  <code>{artifacts[activeArtifactIndex].content}</code>
                </pre>
              </ScrollArea>
            </>
          )}
        </div>
      </TabsContent>

      {/* Preview tab */}
      <TabsContent value="preview" className="flex-1 min-h-0 m-0 mt-0 overflow-auto">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(artifactTypeCounts).map(([type, count]) => (
              <div key={type} className={cn(
                'rounded-xl border p-4 flex items-center gap-3',
                getArtifactBg(type)
              )}>
                <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center', getArtifactBg(type))}>
                  <span className={getArtifactColor(type)}>
                    {getArtifactIcon(type)}
                  </span>
                </div>
                <div>
                  <div className="text-2xl font-bold">{count}</div>
                  <div className="text-xs text-muted-foreground capitalize">{type}{(count as number) > 1 ? 's' : ''}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Artifact summary list */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">All Files</h3>
            {artifacts.map((artifact, i) => (
              <button
                key={i}
                onClick={() => { setActiveArtifactIndex(i); setRightTab('code') }}
                className={cn(
                  'w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors hover:bg-muted/40',
                  getArtifactBg(artifact.type)
                )}
              >
                <span className={getArtifactColor(artifact.type)}>
                  {getArtifactIcon(artifact.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{artifact.name}</div>
                  <div className="text-[11px] text-muted-foreground font-mono truncate">{artifact.filePath}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground/40 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
