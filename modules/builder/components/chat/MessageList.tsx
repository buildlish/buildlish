import { Sparkles, Bot } from 'lucide-react'
import { renderContent } from '../../lib/helpers'
import { MessageBubble } from './MessageBubble'
import type { BuilderChatState } from '../../hooks/useBuilderChat'

export function MessageList(chat: BuilderChatState) {
  const {
    messages, isStreaming, streamContent, artifacts,
    setActiveArtifactIndex, scrollAreaRef, messagesEndRef,
  } = chat

  return (
    <div ref={scrollAreaRef} className="flex-1 min-h-0 overflow-y-auto">
      <div className="pt-3 pb-1 px-4 space-y-3">
        {messages.length === 0 && !isStreaming && (
          <div className="text-center py-16 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-muted/40 flex items-center justify-center mx-auto">
              <Bot className="h-6 w-6 text-muted-foreground/30" />
            </div>
            <p className="text-sm text-muted-foreground/60">
              Describe the module you want to build
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble
            key={i}
            msg={msg}
            artifacts={artifacts}
            setActiveArtifactIndex={setActiveArtifactIndex}
          />
        ))}

        {/* Streaming */}
        {isStreaming && (
          <div className="flex gap-3">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500/15 to-purple-500/10 border border-violet-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="h-3.5 w-3.5 text-violet-400 animate-pulse" />
            </div>
            <div className="rounded-2xl rounded-bl-lg px-3.5 py-3 bg-muted/40 max-w-[85%]">
              {streamContent ? (
                <div className="text-[13px] leading-relaxed">{renderContent(streamContent)}</div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <div className="flex gap-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-xs text-muted-foreground">Generating...</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  )
}
