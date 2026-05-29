import React, { useMemo, useRef, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * ChatView — threaded conversation. Records become message bubbles,
 * grouped per sender, sorted by timestamp.
 *
 *   senderField  — author FK
 *   bodyField    — message text
 *   timeField    — datetime
 *   threadField  — (optional) filters to one thread
 *
 * Works for activity logs, support tickets, internal mail — any
 * "messages over time" shape.
 */
interface Props { definition: any; token: string }

export const ChatView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const senderField = definition?.senderField || 'createdBy'
  const bodyField = definition?.bodyField || 'message'
  const timeField = definition?.timeField || 'createdAt'
  const scrollRef = useRef<HTMLDivElement>(null)

  const messages = useMemo(() => {
    return [...rows].sort((a, b) => new Date(a[timeField]).getTime() - new Date(b[timeField]).getTime())
  }, [rows, timeField])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages.length])

  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>

  let lastSender: string | null = null
  let lastDay: string | null = null

  return (
    <div ref={scrollRef} className="flex flex-col h-full overflow-y-auto p-4 space-y-1">
      {messages.length === 0 && <C className="text-muted-foreground">No messages yet</C>}
      {messages.map((m) => {
        const sender = String(m[senderField] || 'unknown')
        const time = new Date(m[timeField])
        const day = time.toDateString()
        const showHeader = sender !== lastSender || day !== lastDay
        const showDate = day !== lastDay
        lastSender = sender
        lastDay = day
        return (
          <React.Fragment key={m.id}>
            {showDate && (
              <div className="flex items-center gap-2 my-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                <div className="flex-1 h-px bg-border" />
                <span>{time.toLocaleDateString()}</span>
                <div className="flex-1 h-px bg-border" />
              </div>
            )}
            <div className="flex gap-3 items-start">
              <Avatar className={cn('h-7 w-7', !showHeader && 'invisible')}>
                <AvatarFallback className="text-[10px]">{sender.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                {showHeader && (
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-sm font-medium">{sender}</span>
                    <span className="text-[10px] text-muted-foreground">{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                )}
                <Card className="px-3 py-2 inline-block max-w-[80%] bg-muted/40">
                  <p className="text-sm whitespace-pre-wrap break-words">{m[bodyField]}</p>
                </Card>
              </div>
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
}
function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
