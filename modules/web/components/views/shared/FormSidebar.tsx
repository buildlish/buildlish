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
}) => {
  const { t } = useTranslation()
  const [tags, setTags] = useState<string[]>([])
  const [newTag, setNewTag] = useState('')
  const [showTagInput, setShowTagInput] = useState(false)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [assignees, setAssignees] = useState<any[]>([])
  const [notes, setNotes] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [noteEditing, setNoteEditing] = useState(false)
  const [noteSaving, setNoteSaving] = useState(false)
  const [sectionsOpen, setSectionsOpen] = useState({
    details: true,
    assignees: true,
    tags: true,
    notes: true,
    attachments: true,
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
    // audit_logs table is created by AuditLogger via raw SQL (snake_case
    // columns) without a corresponding BaseModel class, so the auto-API
    // route doesn't exist and /api/data/audit_logs 404s every time.
    // Skip the fetch entirely until a proper AuditLog model + endpoint
    // ships — empty activities is the same UX as "no entries yet".
    setActivities([])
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
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[380px] sm:w-[420px] overflow-y-auto p-0">
        <SheetHeader className="px-4 pt-4 pb-2">
          <SheetTitle className="text-sm font-semibold">
            {t('base.sidebar.record_details') || 'Record Details'}
          </SheetTitle>
        </SheetHeader>

        <div className="divide-y">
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
      </SheetContent>
    </Sheet>
  )
}
