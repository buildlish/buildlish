import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Hash, Send, Plus, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface Channel {
  id: string
  name: string
  description?: string
  type: string
  is_active: boolean
}

interface Message {
  id: string
  body: string
  subject?: string
  author_id: string
  author_name?: string
  author_display_name?: string
  created_at: string
}

interface DiscussPageProps {
  token: string
}

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return new Date(dateStr).toLocaleDateString()
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?'
}

export const DiscussPage: React.FC<DiscussPageProps> = ({ token }) => {
  const [channels, setChannels] = useState<Channel[]>([])
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [messageText, setMessageText] = useState('')
  const [loadingChannels, setLoadingChannels] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { t } = useTranslation()

  const selectedChannel = channels.find(c => c.id === selectedChannelId)

  // Fetch channels
  useEffect(() => {
    const fetchChannels = async () => {
      setLoadingChannels(true)
      try {
        const res = await fetch('http://localhost:3000/api/data/mail_channels?limit=100&filter=' + encodeURIComponent(JSON.stringify({ is_active: true })), {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        const list = data.data || []
        setChannels(list)
        if (list.length > 0 && !selectedChannelId) {
          setSelectedChannelId(list[0].id)
        }
      } catch {
        // Silent fail
      } finally {
        setLoadingChannels(false)
      }
    }
    fetchChannels()
  }, [token])

  // Fetch messages when channel changes
  const fetchMessages = useCallback(async () => {
    if (!selectedChannelId) return
    setLoadingMessages(true)
    try {
      const res = await fetch(`http://localhost:3000/api/channels/${selectedChannelId}/messages?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setMessages(data.data || [])
    } catch {
      // Silent fail
    } finally {
      setLoadingMessages(false)
    }
  }, [selectedChannelId, token])

  useEffect(() => {
    fetchMessages()
  }, [fetchMessages])

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!messageText.trim() || !selectedChannelId) return
    setSending(true)
    try {
      const res = await fetch(`http://localhost:3000/api/channels/${selectedChannelId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: messageText.trim() }),
      })
      const data = await res.json()
      if (data.success) {
        setMessageText('')
        await fetchMessages()
      }
    } catch {
      // Silent fail
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] rounded-lg border bg-background overflow-hidden">
      {/* Channel sidebar */}
      <div className="w-64 border-e flex flex-col shrink-0">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="font-semibold text-sm">{t('base.discuss.channels')}</h3>
        </div>
        <ScrollArea className="flex-1">
          {loadingChannels ? (
            <div className="p-4 text-sm text-muted-foreground text-center">{t('base.msg.loading')}</div>
          ) : channels.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground text-center">{t('base.discuss.no_channels')}</div>
          ) : (
            <div className="py-1">
              {channels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setSelectedChannelId(ch.id)}
                  className={cn(
                    'flex items-center gap-2 w-full px-4 py-2 text-sm text-start hover:bg-muted/50 transition-colors',
                    selectedChannelId === ch.id && 'bg-muted font-medium',
                  )}
                >
                  <Hash className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{ch.name}</span>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Message area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Channel header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b shrink-0">
          <Hash className="h-4 w-4 text-muted-foreground" />
          <span className="font-semibold text-sm">
            {selectedChannel?.name || t('base.discuss.select_channel')}
          </span>
          {selectedChannel?.description && (
            <>
              <Separator orientation="vertical" className="h-4 mx-1" />
              <span className="text-xs text-muted-foreground truncate">
                {selectedChannel.description}
              </span>
            </>
          )}
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 px-4">
          {loadingMessages ? (
            <div className="py-8 text-center text-sm text-muted-foreground">{t('base.discuss.loading_messages')}</div>
          ) : !selectedChannelId ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t('base.discuss.select_start')}
            </div>
          ) : messages.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t('base.discuss.no_messages')}
            </div>
          ) : (
            <div className="py-4 space-y-4">
              {messages.map((msg) => {
                const authorName = msg.author_display_name || msg.author_name || 'Unknown'
                return (
                  <div key={msg.id} className="flex gap-3 group">
                    <Avatar className="h-8 w-8 shrink-0 mt-0.5">
                      <AvatarFallback className="text-xs">
                        {getInitials(authorName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold">{authorName}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {timeAgo(msg.created_at)}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap mt-0.5">{msg.body}</p>
                    </div>
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input */}
        {selectedChannelId && (
          <div className="p-4 border-t shrink-0">
            <div className="flex gap-2">
              <Input
                placeholder={t('base.discuss.message_placeholder', { channel: selectedChannel?.name || 'channel' })}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                disabled={sending}
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!messageText.trim() || sending}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
