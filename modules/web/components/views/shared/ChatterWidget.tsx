import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { MessageSquare, Send, FileEdit, Plus, Trash2, UserPlus, UserMinus, Users } from 'lucide-react'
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

function relativeTime(dateStr: string): string {
  const now = Date.now()
  const date = new Date(dateStr).getTime()
  const diff = now - date
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString()
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?'
}

function formatFieldChanges(oldVal: any, newVal: any): Array<{ field: string; from: string; to: string }> {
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
        from: formatValue(oldV),
        to: formatValue(newV),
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

function formatValue(val: any): string {
  if (val === null || val === undefined) return '(empty)'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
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

  const endpoint = modelToEndpoint(model)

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
    }
  }, [recordId, fetchTimeline, fetchFollowers])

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
    const changes = formatFieldChanges(entry.old_value, entry.new_value)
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
              {relativeTime(entry.created_at)}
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
              {relativeTime(entry.created_at)}
            </span>
          </div>
          <p className="mt-1 text-sm whitespace-pre-wrap">{entry.body}</p>
        </div>
      </div>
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

        <Separator />

        {/* Timeline */}
        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">{t('base.msg.loading')}</div>
        ) : timeline.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">{t('base.chatter.no_activity')}</div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <div className="divide-y">
              {timeline.map((entry) =>
                entry.type === 'audit'
                  ? renderAuditEntry(entry)
                  : renderMessageEntry(entry)
              )}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
