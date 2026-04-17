import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { MessageSquare, Send, FileEdit, Plus, Trash2, UserPlus, UserMinus, Users, Mail, Reply, Clock } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { toast } from 'sonner'
import { modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface Follower {
  id: string
  user_id: string
  username?: string
  displayName?: string
}

interface TimelineEntry {
  id: string
  type: 'audit' | 'message'
  action?: string
  old_value?: any
  new_value?: any
  message_type?: string
  body?: string
  author_name: string
  user_id?: string
  parent_id?: string
  created_at: string
}

interface ChatterWidgetProps {
  model: string
  recordId: string
  token: string
}

const SKIP_FIELDS = new Set([
  'id', 'tenant_id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'password', 'tenantId', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'token', 'refreshToken', 'twoFactorSecret',
])

function relativeTime(dateStr: string, t: (key: string, params?: Record<string, string>) => string): string {
  const now = Date.now()
  const date = new Date(dateStr).getTime()
  const diff = now - date
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) return t('base.chatter.just_now')
  if (minutes < 60) return t('base.chatter.minutes_ago', { count: String(minutes) })
  if (hours < 24) return t('base.chatter.hours_ago', { count: String(hours) })
  if (days < 7) return t('base.chatter.days_ago', { count: String(days) })
  return new Date(dateStr).toLocaleDateString()
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?'
}

function formatFieldChanges(oldVal: any, newVal: any, t: (key: string) => string): Array<{ field: string; from: string; to: string }> {
  const changes: Array<{ field: string; from: string; to: string }> = []
  if (!oldVal && !newVal) return changes

  const old = typeof oldVal === 'string' ? tryParse(oldVal) : oldVal
  const nw = typeof newVal === 'string' ? tryParse(newVal) : newVal

  if (!old || !nw) return changes

  const allKeys = new Set([...Object.keys(old || {}), ...Object.keys(nw || {})])

  for (const key of allKeys) {
    if (SKIP_FIELDS.has(key)) continue
    const oldV = old?.[key]
    const newV = nw?.[key]
    if (JSON.stringify(oldV) !== JSON.stringify(newV)) {
      changes.push({
        field: key,
        from: formatValue(oldV, t),
        to: formatValue(newV, t),
      })
    }
  }

  return changes
}

function tryParse(val: any): any {
  if (typeof val === 'string') {
    try { return JSON.parse(val) } catch { return val }
  }
  return val
}

function formatValue(val: any, t: (key: string) => string): string {
  if (val === null || val === undefined) return t('base.chatter.empty_value')
  if (typeof val === 'boolean') return val ? t('base.field.yes') : t('base.field.no')
  if (typeof val === 'object') return JSON.stringify(val).substring(0, 80)
  const str = String(val)
  return str.length > 80 ? str.substring(0, 80) + '...' : str
}

export const ChatterWidget: React.FC<ChatterWidgetProps> = ({ model, recordId, token }) => {
  const { t } = useTranslation()
  const [timeline, setTimeline] = useState<TimelineEntry[]>([])
  const [noteText, setNoteText] = useState('')
  const [loading, setLoading] = useState(false)
  const [posting, setPosting] = useState(false)
  const [followers, setFollowers] = useState<Follower[]>([])
  const [isFollowing, setIsFollowing] = useState(false)
  const [togglingFollow, setTogglingFollow] = useState(false)

  const [emails, setEmails] = useState<any[]>([])
  const [emailsLoading, setEmailsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'notes' | 'emails'>('all')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)

  const endpoint = modelToEndpoint(model)

  const fetchEmails = useCallback(async () => {
    setEmailsLoading(true)
    try {
      const domain = JSON.stringify([['model', '=', endpoint], ['recordId', '=', recordId]])
      const res = await fetch(`/api/data/mail_messages?domain=${encodeURIComponent(domain)}&limit=50`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setEmails(data.data || [])
      }
    } catch {
      // Mail module may not be installed — silent fail
    } finally {
      setEmailsLoading(false)
    }
  }, [endpoint, recordId, token])

  const handleSendReply = async (emailId: string) => {
    if (!replyText.trim()) return
    setSendingReply(true)
    try {
      const res = await fetch(`/api/data/mail_messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: endpoint,
          recordId,
          parentId: emailId,
          body: replyText.trim(),
          type: 'reply',
        }),
      })
      if (res.ok) {
        setReplyText('')
        setReplyTo(null)
        toast.success(t('base.chatter.reply_sent') || 'Reply sent')
        fetchEmails()
      }
    } catch {
      toast.error(t('base.chatter.reply_failed') || 'Failed to send reply')
    } finally {
      setSendingReply(false)
    }
  }

  const fetchTimeline = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/chatter/${endpoint}/${recordId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setTimeline(data.data || [])
      }
    } catch {
      // Silently fail — chatter is non-critical
    } finally {
      setLoading(false)
    }
  }, [endpoint, recordId, token])

  const fetchFollowers = useCallback(async () => {
    try {
      const res = await fetch(`/api/followers/${endpoint}/${recordId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setFollowers(data.data || [])
      }
    } catch {
      // Silent fail
    }
  }, [endpoint, recordId, token])

  const toggleFollow = async () => {
    setTogglingFollow(true)
    try {
      const method = isFollowing ? 'DELETE' : 'POST'
      const res = await fetch(`/api/followers/${endpoint}/${recordId}`, {
        method,
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isFollowing ? t('base.chatter.unfollowed') : t('base.chatter.following'))
        await fetchFollowers()
      }
    } catch {
      toast.error(t('base.chatter.follow_failed'))
    } finally {
      setTogglingFollow(false)
    }
  }

  useEffect(() => {
    if (recordId) {
      fetchTimeline()
      fetchFollowers()
      fetchEmails()
    }
  }, [recordId, fetchTimeline, fetchFollowers, fetchEmails])

  // Check if current user is following
  useEffect(() => {
    // Decode the JWT to get current user ID (simple base64 decode of payload)
    try {
      if (!token) {
        setIsFollowing(false)
        return
      }
      const parts = token.split('.')
      if (parts.length < 2 || !parts[1]) {
        setIsFollowing(false)
        return
      }
      const payload = JSON.parse(atob(parts[1]))
      setIsFollowing(followers.some(f => f.user_id === payload.userId))
    } catch {
      setIsFollowing(false)
    }
  }, [followers, token])

  const handlePostNote = async () => {
    if (!noteText.trim()) return
    setPosting(true)
    try {
      const res = await fetch(`/api/chatter/${endpoint}/${recordId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: noteText.trim(), type: 'note' }),
      })
      const data = await res.json()
      if (data.success) {
        setNoteText('')
        toast.success(t('base.chatter.note_added'))
        await fetchTimeline()
      } else {
        toast.error(data.error || t('base.chatter.note_failed'))
      }
    } catch {
      toast.error(t('base.chatter.note_failed'))
    } finally {
      setPosting(false)
    }
  }

  const renderAuditEntry = (entry: TimelineEntry) => {
    const changes = formatFieldChanges(entry.old_value, entry.new_value, t)
    let actionLabel = ''
    let ActionIcon = FileEdit

    switch (entry.action) {
      case 'CREATE':
        actionLabel = t('base.chatter.created_record')
        ActionIcon = Plus
        break
      case 'DELETE':
        actionLabel = t('base.chatter.deleted_record')
        ActionIcon = Trash2
        break
      default:
        actionLabel = changes.length > 0
          ? t('base.chatter.updated_fields', { count: String(changes.length) })
          : t('base.chatter.updated_fields', { count: '0' })
        ActionIcon = FileEdit
    }

    return (
      <div key={entry.id} className="flex gap-3 py-3">
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarFallback className="text-xs bg-muted">
            {getInitials(entry.author_name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">{entry.author_name}</span>
            <ActionIcon className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">{actionLabel}</span>
            <span className="text-xs text-muted-foreground ms-auto shrink-0">
              {relativeTime(entry.created_at, t)}
            </span>
          </div>
          {changes.length > 0 && (
            <div className="mt-1 space-y-0.5">
              {changes.map((c, i) => (
                <div key={i} className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{c.field}</span>
                  {': '}
                  <span className="line-through opacity-60">{c.from}</span>
                  {' → '}
                  <span>{c.to}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  const renderMessageEntry = (entry: TimelineEntry) => {
    return (
      <div key={entry.id} className="flex gap-3 py-3">
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarFallback className="text-xs bg-primary/10 text-primary">
            {getInitials(entry.author_name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">{entry.author_name}</span>
            <MessageSquare className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground ms-auto shrink-0">
              {relativeTime(entry.created_at, t)}
            </span>
          </div>
          <p className="mt-1 text-sm whitespace-pre-wrap">{entry.body}</p>
        </div>
      </div>
    )
  }

  const renderTimelineContent = (entries: TimelineEntry[], isLoading: boolean) => {
    if (isLoading) {
      return <div className="py-8 text-center text-sm text-muted-foreground">{t('base.msg.loading')}</div>
    }
    if (entries.length === 0) {
      return <div className="py-8 text-center text-sm text-muted-foreground">{t('base.chatter.no_activity')}</div>
    }
    return (
      <ScrollArea className="max-h-[400px]">
        <div className="divide-y">
          {entries.map((entry) =>
            entry.type === 'audit'
              ? renderAuditEntry(entry)
              : renderMessageEntry(entry)
          )}
        </div>
      </ScrollArea>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            {t('base.chatter.title')}
          </CardTitle>
          <div className="flex items-center gap-2">
            {/* Follower avatars */}
            {followers.length > 0 && (
              <TooltipProvider>
                <div className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                  <div className="flex -space-x-1.5">
                    {followers.slice(0, 5).map((f) => (
                      <Tooltip key={f.id}>
                        <TooltipTrigger asChild>
                          <Avatar className="h-6 w-6 border-2 border-background">
                            <AvatarFallback className="text-[10px]">
                              {getInitials(f.displayName || f.username || '?')}
                            </AvatarFallback>
                          </Avatar>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          <p className="text-xs">{f.displayName || f.username}</p>
                        </TooltipContent>
                      </Tooltip>
                    ))}
                    {followers.length > 5 && (
                      <span className="text-xs text-muted-foreground ms-1">+{followers.length - 5}</span>
                    )}
                  </div>
                </div>
              </TooltipProvider>
            )}
            {/* Follow/Unfollow button */}
            <Button
              variant={isFollowing ? 'secondary' : 'outline'}
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={toggleFollow}
              disabled={togglingFollow}
            >
              {isFollowing ? (
                <><UserMinus className="h-3 w-3" /> {t('base.chatter.unfollowed')}</>
              ) : (
                <><UserPlus className="h-3 w-3" /> {t('base.chatter.following')}</>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Note input */}
        <div className="flex gap-2 mb-4">
          <Textarea
            placeholder={t('base.chatter.log_note')}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            className="min-h-[60px] resize-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                handlePostNote()
              }
            }}
          />
          <Button
            size="sm"
            onClick={handlePostNote}
            disabled={!noteText.trim() || posting}
            className="self-end"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList className="mb-3">
            <TabsTrigger value="all" className="text-xs gap-1.5">
              <MessageSquare className="h-3 w-3" />
              {t('base.chatter.all') || 'All'}
            </TabsTrigger>
            <TabsTrigger value="notes" className="text-xs gap-1.5">
              <FileEdit className="h-3 w-3" />
              {t('base.chatter.notes') || 'Notes'}
            </TabsTrigger>
            <TabsTrigger value="emails" className="text-xs gap-1.5">
              <Mail className="h-3 w-3" />
              {t('base.chatter.emails') || 'Emails'}
              {emails.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1 py-0 ms-0.5">{emails.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* All / Notes tab — existing timeline */}
          <TabsContent value="all" className="mt-0">
            {renderTimelineContent(timeline, loading)}
          </TabsContent>
          <TabsContent value="notes" className="mt-0">
            {renderTimelineContent(
              timeline.filter(e => e.type === 'message'),
              loading,
            )}
          </TabsContent>

          {/* Emails tab */}
          <TabsContent value="emails" className="mt-0">
            {emailsLoading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">{t('base.msg.loading')}</div>
            ) : emails.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <Mail className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                {t('base.chatter.no_emails') || 'No email threads'}
              </div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <div className="divide-y">
                  {emails.map((email) => (
                    <div key={email.id} className="py-3">
                      <div className="flex items-start gap-3">
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarFallback className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                            <Mail className="h-3.5 w-3.5" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">
                              {email.from || email.authorName || 'Unknown'}
                            </span>
                            <span className="text-xs text-muted-foreground ms-auto shrink-0 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {relativeTime(email.createdAt || email.created_at, t)}
                            </span>
                          </div>
                          {email.subject && (
                            <p className="text-xs font-medium text-muted-foreground mt-0.5">{email.subject}</p>
                          )}
                          <p className="text-sm mt-1 whitespace-pre-wrap line-clamp-3">
                            {email.body?.replace(/<[^>]*>/g, '') || ''}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs gap-1 text-muted-foreground"
                              onClick={() => setReplyTo(replyTo === email.id ? null : email.id)}
                            >
                              <Reply className="h-3 w-3" />
                              {t('base.chatter.reply') || 'Reply'}
                            </Button>
                          </div>
                          {/* Inline reply */}
                          {replyTo === email.id && (
                            <div className="mt-2 flex gap-2">
                              <Textarea
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={t('base.chatter.type_reply') || 'Type your reply...'}
                                className="min-h-[50px] resize-none text-xs"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                    handleSendReply(email.id)
                                  }
                                }}
                              />
                              <Button
                                size="sm"
                                onClick={() => handleSendReply(email.id)}
                                disabled={!replyText.trim() || sendingReply}
                                className="self-end"
                              >
                                <Send className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
