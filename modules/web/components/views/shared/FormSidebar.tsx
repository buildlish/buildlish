import React, { useState, useEffect } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Users,
  Tag,
  Paperclip,
  Clock,
  ChevronDown,
  Plus,
  X,
  Activity,
  FileText,
  CalendarDays,
  User,
  ExternalLink,
  Image as ImageIcon,
  File as FileIcon,
  StickyNote,
  Check,
  Link2,
  Share2,
  Star,
  Heart,
  ArrowRight,
} from 'lucide-react'
import { cn, modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'

interface FormSidebarProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  model: string
  recordId: string
  record: any
  token: string
  definition?: any
  /**
   * Related-doc links shown in the Links section at the top of the
   * sidebar. Each entry becomes a clickable row that navigates to
   * that record. Optional — omit to hide the section.
   */
  links?: Array<{ label: string; href: string; icon?: React.ReactNode }>
  /**
   * Human display title of the record (used in the sidebar header,
   * e.g. "Client Portal" in the ERPNext screenshot). Falls back to
   * the model name if omitted.
   */
  title?: string
}

interface Attachment {
  id: string
  name: string
  filename: string
  size: number
  mimeType: string
  createdAt: string
  createdBy?: any
  /** Time-limited signed URL — no JWT in the URL. */
  downloadUrl?: string
  downloadUrlExpiresAt?: number
}

interface ActivityItem {
  id: string
  type: 'create' | 'update' | 'delete' | 'comment' | 'assign' | 'status'
  description: string
  user?: string
  timestamp: string
  changes?: Record<string, { from: any; to: any }>
}

// ── Tag Colors ──────────────────────────────────────────────────────

const TAG_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
]

function getTagColor(index: number): string {
  return TAG_COLORS[index % TAG_COLORS.length] ?? TAG_COLORS[0]!
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(w => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = now - then
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString()
}

export const FormSidebar: React.FC<FormSidebarProps> = ({
  open,
  onOpenChange,
  model,
  recordId,
  record,
  token,
  definition: _definition,
  links,
  title,
}) => {
  const { t } = useTranslation()
  const [tags, setTags] = useState<string[]>([])
  const [newTag, setNewTag] = useState('')
  const [showTagInput, setShowTagInput] = useState(false)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [assignees, setAssignees] = useState<any[]>([])
  const [shares, setShares] = useState<any[]>([])
  const [shareEmail, setShareEmail] = useState('')
  const [showShareInput, setShowShareInput] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [notes, setNotes] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [noteEditing, setNoteEditing] = useState(false)
  const [noteSaving, setNoteSaving] = useState(false)
  // Reactions — favourite (star) and follow (heart). Server-backed via
  // /api/data/record_favourites and /api/data/mail_followers. We store
  // the current row id (or null) so the toggle can DELETE by id
  // without a second lookup.
  const [favouriteId, setFavouriteId] = useState<string | null>(null)
  const [followerId, setFollowerId] = useState<string | null>(null)
  const isFavourite = favouriteId !== null
  const isFollowing = followerId !== null
  const [sectionsOpen, setSectionsOpen] = useState({
    details: true,
    links: true,
    assignees: true,
    tags: true,
    notes: true,
    attachments: true,
    shares: false,
    activity: true,
  })

  const toggleSection = (section: keyof typeof sectionsOpen) => {
    setSectionsOpen(prev => ({ ...prev, [section]: !prev[section] }))
  }

  // Load sidebar data
  useEffect(() => {
    if (!open || !recordId) return
    fetchAttachments()
    fetchActivities()
    // Extract tags from record if present
    if (record?.tags) {
      setTags(Array.isArray(record.tags) ? record.tags : [])
    }
    if (record?.assignees) {
      setAssignees(Array.isArray(record.assignees) ? record.assignees : [])
    }
    // Reactions + share list — all query on the polymorphic
    // (model, record_id) tuple against the new record_favourites /
    // mail_followers / record_shares tables. Kept parallel so a slow
    // one doesn't block the others; each swallows its own error so a
    // 404 on a not-yet-migrated side table doesn't take out the sidebar.
    fetchFavourite()
    fetchFollower()
    fetchShares()
    // Notes — model may name the column "notes", "note", or "description"
    const raw = record?.notes ?? record?.note ?? ''
    const initial = typeof raw === 'string' ? raw : ''
    setNotes(initial)
    setNoteDraft(initial)
    setNoteEditing(false)
  }, [open, recordId, record])

  const handleSaveNote = async () => {
    setNoteSaving(true)
    try {
      const endpoint = modelToEndpoint(model)
      const res = await fetch(`/api/data/${endpoint}/${recordId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: noteDraft }),
      })
      if (res.ok) {
        setNotes(noteDraft)
        setNoteEditing(false)
        toast.success(t('base.sidebar.save_note') || 'Saved')
      } else {
        toast.error('Failed to save note')
      }
    } catch {
      toast.error('Failed to save note')
    } finally {
      setNoteSaving(false)
    }
  }

  const fetchAttachments = async () => {
    try {
      const endpoint = modelToEndpoint(model)
      // Attachment.model.ts uses Odoo-style `resModel` / `resId` for
      // the polymorphic owner, not `model` / `recordId`. Sending the
      // wrong column names made every form 500 on this call.
      const res = await fetch(`/api/data/attachments?domain=${encodeURIComponent(JSON.stringify([['resModel', '=', endpoint], ['resId', '=', recordId]]))}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const result = await res.json()
        // Map API row shape (fileSize/fileName/created_at) onto the
        // sidebar's Attachment interface so size / filename render
        // instead of showing "NaN MB".
        const rows: any[] = result.data || []
        const items: Attachment[] = rows.map((r) => ({
          id: r.id,
          name: r.name ?? r.fileName ?? '',
          filename: r.fileName ?? r.filename ?? '',
          size: Number(r.fileSize ?? r.size ?? 0),
          mimeType: r.mimeType ?? '',
          createdAt: r.created_at ?? r.createdAt ?? '',
          createdBy: r.created_by,
          downloadUrl: r.downloadUrl,
          downloadUrlExpiresAt: r.downloadUrlExpiresAt,
        }))
        setAttachments(items)
      }
    } catch {}
  }

  const fetchActivities = async () => {
    // audit_trails is a proper BaseModel (modules/audit/models/
    // AuditTrail.model.ts) with the auto-CRUD /api/data/audit_trails
    // route exposed. Domain-filter by (model, recordId) and pull the
    // most-recent 20; the timeline UI truncates to 10 rows and lets
    // the user scroll if the audit module renders a full log elsewhere.
    try {
      const endpoint = modelToEndpoint(model)
      const dom = encodeURIComponent(JSON.stringify([['model', '=', endpoint], ['recordId', '=', recordId]]))
      const res = await fetch(`/api/data/audit_trails?domain=${dom}&orderBy=${encodeURIComponent(JSON.stringify({ createdAt: 'desc' }))}&limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) { setActivities([]); return }
      const body = await res.json()
      const rows: any[] = body?.data || []
      // Normalise into ActivityItem shape the timeline expects. AuditTrail
      // schema fields are camelCase (action / changes / actorName) —
      // if the audit module isn't installed we just get an empty array
      // back and the section renders "No activity yet".
      setActivities(rows.map((r: any) => ({
        id: r.id,
        type: (r.action === 'create' || r.action === 'delete' || r.action === 'update') ? r.action : 'update',
        description: r.summary || `${r.actorName || 'Someone'} ${r.action}d this record`,
        user: r.actorName,
        timestamp: r.createdAt || r.created_at,
        changes: r.changes && typeof r.changes === 'object' ? r.changes : undefined,
      })))
    } catch {
      setActivities([])
    }
  }

  const handleAddTag = () => {
    const trimmed = newTag.trim()
    if (!trimmed || tags.includes(trimmed)) return
    const updated = [...tags, trimmed]
    setTags(updated)
    setNewTag('')
    setShowTagInput(false)
    // Persist tag to record
    const endpoint = modelToEndpoint(model)
    fetch(`/api/data/${endpoint}/${recordId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags: updated }),
    }).catch(() => {})
  }

  const handleRemoveTag = (tag: string) => {
    const updated = tags.filter(t => t !== tag)
    setTags(updated)
    const endpoint = modelToEndpoint(model)
    fetch(`/api/data/${endpoint}/${recordId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags: updated }),
    }).catch(() => {})
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    for (const file of Array.from(files)) {
      const formData = new FormData()
      formData.append('file', file)
      // Match upload handler's expected field names (resModel/resId);
      // sending `model`/`recordId` saved attachments with null owner refs,
      // so they never appeared in the sidebar list afterward.
      formData.append('resModel', modelToEndpoint(model))
      formData.append('resId', recordId)

      try {
        const res = await fetch('/api/v1/attachments/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        })
        if (res.ok) {
          toast.success(t('base.msg.file_uploaded'))
          fetchAttachments()
        } else {
          toast.error(t('base.msg.upload_failed'))
        }
      } catch {
        toast.error(t('base.msg.upload_failed'))
      }
    }
    e.target.value = ''
  }

  // Extract metadata from record
  const createdAt = record?.createdAt || record?.created_at
  const updatedAt = record?.updatedAt || record?.updated_at
  const createdBy = record?.createdBy || record?.created_by
  const updatedBy = record?.updatedBy || record?.updated_by

  // Toggle a polymorphic reaction row (favourite / follower) against the
  // /api/data/<table> auto-generated CRUD endpoints. Idempotent-ish:
  // if the local state says "on", we DELETE the known id; if "off",
  // we POST a new row and cache its id. Errors surface as toasts —
  // reactions ARE data now, silent failures would mislead the user.
  const toggleReaction = async (
    table: 'record_favourites' | 'mail_followers',
    currentId: string | null,
    setId: (id: string | null) => void,
    label: string,
  ) => {
    try {
      if (currentId) {
        const res = await fetch(`/api/data/${table}/${currentId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error(`DELETE ${table} → ${res.status}`)
        setId(null)
      } else {
        const endpoint = modelToEndpoint(model)
        const res = await fetch(`/api/data/${table}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          // user_id is inferred server-side from the JWT — the auto-CRUD
          // handler fills it in from `req.user.id`, so we don't send it.
          body: JSON.stringify({ model: endpoint, record_id: recordId }),
        })
        if (!res.ok) throw new Error(`POST ${table} → ${res.status}`)
        const body = await res.json()
        setId(body?.data?.id ?? body?.id ?? null)
      }
    } catch (e: any) {
      toast.error(`${label}: ${e.message || 'failed'}`)
    }
  }

  const fetchFavourite = async () => {
    try {
      const endpoint = modelToEndpoint(model)
      const dom = encodeURIComponent(JSON.stringify([['model', '=', endpoint], ['record_id', '=', recordId]]))
      const res = await fetch(`/api/data/record_favourites?domain=${dom}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const body = await res.json()
      // The row is created with user_id defaulted to the current user
      // by the auto-CRUD handler; the domain filter therefore returns
      // AT MOST one match per user (tenant-scoped) — first row wins.
      const row = (body?.data || [])[0]
      setFavouriteId(row?.id ?? null)
    } catch { /* silent — table may not exist yet */ }
  }

  const fetchFollower = async () => {
    try {
      const endpoint = modelToEndpoint(model)
      const dom = encodeURIComponent(JSON.stringify([['model', '=', endpoint], ['record_id', '=', recordId]]))
      const res = await fetch(`/api/data/mail_followers?domain=${dom}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const body = await res.json()
      const row = (body?.data || [])[0]
      setFollowerId(row?.id ?? null)
    } catch { /* silent */ }
  }

  const fetchShares = async () => {
    try {
      const endpoint = modelToEndpoint(model)
      const dom = encodeURIComponent(JSON.stringify([['model', '=', endpoint], ['record_id', '=', recordId]]))
      const res = await fetch(`/api/data/record_shares?domain=${dom}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const body = await res.json()
      setShares(body?.data || [])
    } catch { /* silent */ }
  }

  // Share the current record with a user identified by email. Two-step:
  // resolve email → user id, then insert the record_shares row. Kept
  // as email-in / id-out because a full user search-picker is heavier
  // UI than this sidebar warrants — matches the ERPNext "type an email"
  // pattern shown in the screenshot.
  const handleAddShare = async () => {
    const email = shareEmail.trim().toLowerCase()
    if (!email) return
    setSharing(true)
    try {
      const dom = encodeURIComponent(JSON.stringify([['email', '=', email]]))
      const userRes = await fetch(`/api/data/users?domain=${dom}&limit=1`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!userRes.ok) throw new Error('User lookup failed')
      const userBody = await userRes.json()
      const target = (userBody?.data || [])[0]
      if (!target?.id) {
        toast.error(t('base.sidebar.user_not_found') || 'User not found')
        return
      }
      const endpoint = modelToEndpoint(model)
      const res = await fetch(`/api/data/record_shares`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: endpoint,
          record_id: recordId,
          shared_with_user_id: target.id,
          permission: 'view',
        }),
      })
      if (!res.ok) throw new Error(`POST record_shares → ${res.status}`)
      setShareEmail('')
      setShowShareInput(false)
      fetchShares()
      toast.success(t('base.sidebar.share_added') || 'Shared')
    } catch (e: any) {
      toast.error(e.message || 'Share failed')
    } finally {
      setSharing(false)
    }
  }

  const handleRemoveShare = async (shareId: string) => {
    try {
      const res = await fetch(`/api/data/record_shares/${shareId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Revoke failed')
      setShares(prev => prev.filter(s => s.id !== shareId))
    } catch (e: any) {
      toast.error(e.message || 'Revoke failed')
    }
  }

  const displayTitle = title || record?.name || record?.title || record?.label || t('base.sidebar.record_details') || 'Record Details'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[380px] sm:w-[420px] overflow-y-auto p-0">
        <SheetHeader className="px-4 pt-4 pb-3 border-b">
          <div className="flex items-start justify-between gap-2">
            <SheetTitle className="text-sm font-semibold truncate flex-1 min-w-0">
              {displayTitle}
            </SheetTitle>
            <div className="flex items-center gap-1 shrink-0">
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => toggleReaction('record_favourites', favouriteId, setFavouriteId, 'Favourite')}
                      className={cn(
                        'h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors',
                        isFavourite ? 'text-red-500 hover:bg-red-500/10' : 'text-muted-foreground hover:bg-muted/60',
                      )}
                      aria-label="Favourite"
                    >
                      <Star className={cn('h-4 w-4', isFavourite && 'fill-current')} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{isFavourite ? 'Unfavourite' : 'Favourite'}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => toggleReaction('mail_followers', followerId, setFollowerId, 'Follow')}
                      className={cn(
                        'h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors',
                        isFollowing ? 'text-red-500 hover:bg-red-500/10' : 'text-muted-foreground hover:bg-muted/60',
                      )}
                      aria-label="Follow"
                    >
                      <Heart className={cn('h-4 w-4', isFollowing && 'fill-current')} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{isFollowing ? 'Unfollow' : 'Follow'}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </SheetHeader>

        <div className="divide-y">
          {/* ── Links ──────────────────────────────── */}
          {links && links.length > 0 && (
            <Collapsible open={sectionsOpen.links} onOpenChange={() => toggleSection('links')}>
              <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" />
                  {t('base.sidebar.links') || 'Links'}
                </span>
                <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.links && 'rotate-180')} />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="px-4 pb-3 space-y-1">
                  {links.map((lnk, i) => (
                    <a
                      key={i}
                      href={lnk.href}
                      className="flex items-center gap-2 py-1 text-xs text-primary hover:underline"
                    >
                      {lnk.icon}
                      <span className="truncate">{lnk.label}</span>
                      <ArrowRight className="h-3 w-3 ms-auto opacity-60" />
                    </a>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* ── Record Info ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.details} onOpenChange={() => toggleSection('details')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Activity className="h-3.5 w-3.5" />
                {t('base.sidebar.info') || 'Info'}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.details && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3 space-y-2.5">
                {createdAt && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <CalendarDays className="h-3 w-3" />
                      {t('base.field.created') || 'Created'}
                    </span>
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="font-medium">{timeAgo(createdAt)}</span>
                        </TooltipTrigger>
                        <TooltipContent>{new Date(createdAt).toLocaleString()}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                )}
                {updatedAt && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {t('base.field.modified') || 'Modified'}
                    </span>
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="font-medium">{timeAgo(updatedAt)}</span>
                        </TooltipTrigger>
                        <TooltipContent>{new Date(updatedAt).toLocaleString()}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                )}
                {createdBy && typeof createdBy === 'object' && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <User className="h-3 w-3" />
                      {t('base.field.created_by') || 'Created by'}
                    </span>
                    <span className="font-medium">{createdBy.displayName || createdBy.name || createdBy.email}</span>
                  </div>
                )}
                {/* Record id intentionally hidden from end users — it's
                    surfaced in the dev panel's record inspector for
                    debugging, not here. */}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Assignees ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.assignees} onOpenChange={() => toggleSection('assignees')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                {t('base.sidebar.assignees') || 'Assignees'}
                {assignees.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{assignees.length}</Badge>
                )}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.assignees && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3">
                {assignees.length > 0 ? (
                  <div className="space-y-1.5">
                    {assignees.map((user, i) => (
                      <div key={user.id || i} className="flex items-center gap-2 py-1">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-[10px]">
                            {getInitials(user.name || user.email || '?')}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs flex-1 truncate">{user.name || user.email}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground py-1">
                    {t('base.sidebar.no_assignees') || 'No assignees'}
                  </p>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Tags ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.tags} onOpenChange={() => toggleSection('tags')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Tag className="h-3.5 w-3.5" />
                {t('base.sidebar.tags') || 'Tags'}
                {tags.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{tags.length}</Badge>
                )}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.tags && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3">
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {tags.map((tag, i) => (
                    <span
                      key={tag}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                        getTagColor(i)
                      )}
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="hover:opacity-70 -mr-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                {showTagInput ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); handleAddTag() }
                        if (e.key === 'Escape') setShowTagInput(false)
                      }}
                      placeholder={t('base.sidebar.tag_name') || 'Tag name...'}
                      className="h-7 text-xs"
                      autoFocus
                    />
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={handleAddTag}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => setShowTagInput(true)}
                  >
                    <Plus className="h-3 w-3" />
                    {t('base.sidebar.add_tag') || 'Add tag'}
                  </Button>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Notes ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.notes} onOpenChange={() => toggleSection('notes')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <StickyNote className="h-3.5 w-3.5" />
                {t('base.sidebar.notes') || 'Notes'}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.notes && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3 space-y-2">
                {noteEditing ? (
                  <>
                    <Textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder={t('base.sidebar.add_note') || 'Add a note…'}
                      className="text-xs min-h-[80px] resize-y"
                      autoFocus
                    />
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        onClick={handleSaveNote}
                        disabled={noteSaving || noteDraft === notes}
                      >
                        <Check className="h-3 w-3 mr-1" />
                        {t('base.sidebar.save_note') || 'Save'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => { setNoteDraft(notes); setNoteEditing(false) }}
                      >
                        <X className="h-3 w-3 mr-1" />
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : notes ? (
                  <button
                    onClick={() => setNoteEditing(true)}
                    className="w-full text-start text-xs whitespace-pre-wrap rounded-md bg-muted/40 hover:bg-muted/60 p-2.5 transition-colors"
                  >
                    {notes}
                  </button>
                ) : (
                  <button
                    onClick={() => setNoteEditing(true)}
                    className="w-full text-start text-xs text-muted-foreground italic hover:text-foreground transition-colors py-1.5 flex items-center gap-1.5"
                  >
                    <Plus className="h-3 w-3" />
                    {t('base.sidebar.add_note') || 'Add a note…'}
                  </button>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Attachments ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.attachments} onOpenChange={() => toggleSection('attachments')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" />
                {t('base.sidebar.attachments') || 'Attachments'}
                {attachments.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{attachments.length}</Badge>
                )}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.attachments && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3 space-y-1.5">
                {attachments.map((att) => {
                  const isImage = att.mimeType?.startsWith('image/')
                  const Icon = isImage ? ImageIcon : att.mimeType?.includes('pdf') || att.mimeType?.includes('document') ? FileText : FileIcon
                  return (
                    <div key={att.id} className="flex items-center gap-2 py-1 group">
                      <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs truncate">{att.filename || att.name}</p>
                        <p className="text-[10px] text-muted-foreground">{formatFileSize(att.size)}</p>
                      </div>
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={async () => {
                          // Ask for a fresh signed URL — list-embedded ones
                          // may have expired by the time of click.
                          const res = await fetch(`/api/v1/attachments/${att.id}/url`, {
                            headers: { Authorization: `Bearer ${token}` },
                          })
                          if (!res.ok) return
                          const body = await res.json()
                          const target = body?.data?.downloadUrl
                          if (target) window.open(target, '_blank')
                        }}
                      >
                        <ExternalLink className="h-3 w-3 text-muted-foreground" />
                      </button>
                    </div>
                  )
                })}

                {/* Type-aware upload buttons — three labelled inputs so the
                    user sees what kinds of files they can attach instead of
                    a generic "+ Add attachment" prompt. accept= constrains
                    the native file picker; multiple lets people batch. */}
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" multiple accept="image/*" onChange={handleFileUpload} />
                    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border hover:border-primary hover:bg-primary/5 transition-colors py-2 text-muted-foreground hover:text-foreground">
                      <ImageIcon className="h-4 w-4" />
                      <span className="text-[10px]">{t('base.sidebar.upload_image') || 'Image'}</span>
                    </div>
                  </label>
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      className="hidden"
                      multiple
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,application/pdf,application/msword"
                      onChange={handleFileUpload}
                    />
                    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border hover:border-primary hover:bg-primary/5 transition-colors py-2 text-muted-foreground hover:text-foreground">
                      <FileText className="h-4 w-4" />
                      <span className="text-[10px]">{t('base.sidebar.upload_document') || 'Document'}</span>
                    </div>
                  </label>
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" multiple onChange={handleFileUpload} />
                    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border hover:border-primary hover:bg-primary/5 transition-colors py-2 text-muted-foreground hover:text-foreground">
                      <FileIcon className="h-4 w-4" />
                      <span className="text-[10px]">{t('base.sidebar.upload_any') || 'Any file'}</span>
                    </div>
                  </label>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Share ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.shares} onOpenChange={() => toggleSection('shares')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Share2 className="h-3.5 w-3.5" />
                {t('base.sidebar.share') || 'Share'}
                {shares.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{shares.length}</Badge>
                )}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.shares && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3">
                {shares.length > 0 ? (
                  <div className="space-y-1.5 mb-2">
                    {shares.map((share) => {
                      const u = share.sharedWith || share.shared_with || {}
                      const label = u.displayName || u.name || u.email || share.shared_with_user_id
                      return (
                        <div key={share.id} className="flex items-center gap-2 py-1 group">
                          <Avatar className="h-6 w-6">
                            <AvatarFallback className="text-[10px]">
                              {getInitials(label || '?')}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs flex-1 truncate">{label}</span>
                          <span className="text-[10px] text-muted-foreground uppercase">{share.permission}</span>
                          <button
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                            onClick={() => handleRemoveShare(share.id)}
                            aria-label="Revoke share"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground py-1">
                    {t('base.sidebar.no_shares') || 'Not shared with anyone'}
                  </p>
                )}
                {showShareInput ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="email"
                      value={shareEmail}
                      onChange={(e) => setShareEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); handleAddShare() }
                        if (e.key === 'Escape') { setShowShareInput(false); setShareEmail('') }
                      }}
                      placeholder={t('base.sidebar.user_email') || 'user@example.com'}
                      className="h-7 text-xs"
                      disabled={sharing}
                      autoFocus
                    />
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={handleAddShare} disabled={sharing}>
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => setShowShareInput(true)}
                  >
                    <Plus className="h-3 w-3 me-1" />
                    {t('base.sidebar.share_with') || 'Share with…'}
                  </Button>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* ── Activity Log ──────────────────────────────── */}
          <Collapsible open={sectionsOpen.activity} onOpenChange={() => toggleSection('activity')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {t('base.sidebar.activity') || 'Activity'}
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', sectionsOpen.activity && 'rotate-180')} />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-3">
                {activities.length > 0 ? (
                  <div className="relative">
                    {/* Timeline line */}
                    <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />
                    <div className="space-y-3">
                      {activities.slice(0, 10).map((item) => (
                        <div key={item.id} className="relative flex gap-3 ps-5">
                          {/* Timeline dot */}
                          <div className={cn(
                            'absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 bg-background',
                            item.type === 'create' ? 'border-green-500' :
                            item.type === 'delete' ? 'border-red-500' :
                            'border-blue-500'
                          )} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs">{item.description}</p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {timeAgo(item.timestamp)}
                            </p>
                            {item.changes && Object.keys(item.changes).length > 0 && (
                              <div className="mt-1 space-y-0.5">
                                {Object.entries(item.changes).slice(0, 3).map(([field, change]) => (
                                  <p key={field} className="text-[10px] text-muted-foreground">
                                    <span className="font-medium">{field}</span>:{' '}
                                    <span className="line-through opacity-60">{String(change.from || '—')}</span>
                                    {' → '}
                                    <span>{String(change.to || '—')}</span>
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground py-1">
                    {t('base.sidebar.no_activity') || 'No activity yet'}
                  </p>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* ── Metadata footer ────────────────────────────────
            The compact "Last Edited By" / "Created By" block
            ERPNext pins at the bottom of the sidebar. Rendered
            only when at least one datum exists so blank records
            don't ship an empty box. */}
        {(createdAt || updatedAt) && (
          <div className="px-4 py-3 border-t bg-muted/20 space-y-1.5">
            {updatedAt && (
              <div className="text-[11px] leading-tight">
                <div className="text-muted-foreground">
                  {t('base.sidebar.last_edited_by') || 'Last Edited By'}{' '}
                  <span className="text-foreground font-medium">
                    {typeof updatedBy === 'object' ? (updatedBy?.displayName || updatedBy?.name || updatedBy?.email || 'You') : (updatedBy || 'You')}
                  </span>
                </div>
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="text-muted-foreground">{timeAgo(updatedAt)}</span>
                    </TooltipTrigger>
                    <TooltipContent>{new Date(updatedAt).toLocaleString()}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}
            {createdAt && (
              <div className="text-[11px] leading-tight">
                <div className="text-muted-foreground">
                  {t('base.sidebar.created_by') || 'Created By'}{' '}
                  <span className="text-foreground font-medium">
                    {typeof createdBy === 'object' ? (createdBy?.displayName || createdBy?.name || createdBy?.email || 'You') : (createdBy || 'You')}
                  </span>
                </div>
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="text-muted-foreground">{timeAgo(createdAt)}</span>
                    </TooltipTrigger>
                    <TooltipContent>{new Date(createdAt).toLocaleString()}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
