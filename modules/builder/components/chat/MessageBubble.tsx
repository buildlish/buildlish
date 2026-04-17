import { Sparkles, User, Database, Boxes, Package } from 'lucide-react'
import { cn } from '@/lib/utils'
import { renderContent, getArtifactIcon, getArtifactBg } from '../../lib/helpers'
import type { Message, Artifact } from '../../types/builder'

interface MessageBubbleProps {
  msg: Message
  artifacts: Artifact[]
  setActiveArtifactIndex: (i: number) => void
}

export function MessageBubble({ msg, artifacts, setActiveArtifactIndex }: MessageBubbleProps) {
  return (
    <div className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
      {msg.role !== 'user' && (
        <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500/15 to-purple-500/10 border border-violet-500/10 flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="h-3.5 w-3.5 text-violet-400" />
        </div>
      )}
      <div className={cn(
        'rounded-2xl max-w-[85%] text-[13px]',
        msg.role === 'user'
          ? 'bg-primary text-primary-foreground px-3.5 py-2.5 rounded-br-lg'
          : 'bg-muted/40 px-3.5 py-3 rounded-bl-lg'
      )}>
        {/* Attached context badges */}
        {msg.role === 'user' && msg.attachedContext?.length ? (
          <div className="flex flex-wrap gap-1 mb-2">
            {msg.attachedContext.map((ctx, ci) => (
              <span key={ci} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-medium">
                {ctx.type === 'model' && <Database className="h-2.5 w-2.5" />}
                {ctx.type === 'module' && <Boxes className="h-2.5 w-2.5" />}
                {ctx.type === 'app' && <Package className="h-2.5 w-2.5" />}
                {ctx.name}
              </span>
            ))}
          </div>
        ) : null}

        <div className="leading-relaxed">
          {msg.role === 'user' ? msg.content : renderContent(msg.content)}
        </div>

        {/* Inline artifact badges */}
        {msg.artifacts?.length ? (
          <div className="mt-2 pt-2 border-t border-current/10 flex flex-wrap gap-1.5">
            {msg.artifacts.map((a, j) => {
              const artIdx = artifacts.findIndex(art => art.filePath === a.filePath)
              return (
                <button
                  key={j}
                  onClick={() => { if (artIdx >= 0) setActiveArtifactIndex(artIdx) }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors hover:opacity-80',
                    getArtifactBg(a.type)
                  )}
                >
                  {getArtifactIcon(a.type)}
                  <span className="font-mono">{a.name}</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
      {msg.role === 'user' && (
        <div className="h-7 w-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
          <User className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      )}
    </div>
  )
}
