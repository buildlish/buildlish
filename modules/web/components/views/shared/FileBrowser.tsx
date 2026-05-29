import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  File,
  FileText,
  FileCode,
  Image as ImageIcon,
  Table2,
  Upload,
  Download,
  Trash2,
  MoreHorizontal,
  FolderOpen,
  Grid3x3,
  List,
  Search,
  Copy,
  Pencil,
  ChevronRight,
  Plus,
} from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

// ── Types ──

export interface FileItem {
  id: string
  name: string
  filename: string
  mimeType: string
  size: number
  folder?: string
  createdAt: string
  createdBy?: { name: string }
  url?: string
  /** Time-limited signed URL issued by the server. No JWT in the URL. */
  downloadUrl?: string
  /** Unix-seconds expiry for `downloadUrl`. */
  downloadUrlExpiresAt?: number
}

interface FileBrowserProps {
  model?: string
  recordId?: string
  token: string
  onSelect?: (file: FileItem) => void
  /** Allow multiple selection */
  multi?: boolean
  /** Accept filter (e.g., 'image/*', '.pdf') */
  accept?: string
}

// ── Helpers ──

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return ImageIcon
  if (mimeType === 'application/pdf') return FileText
  if (
    mimeType.includes('spreadsheet') ||
    mimeType.includes('excel') ||
    mimeType === 'text/csv'
  ) return Table2
  if (mimeType.startsWith('text/')) return FileCode
  return File
}

function getFileTypeLabel(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'Image'
  if (mimeType === 'application/pdf') return 'PDF'
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'Spreadsheet'
  if (mimeType === 'text/csv') return 'CSV'
  if (mimeType.startsWith('text/')) return 'Text'
  if (mimeType.includes('zip') || mimeType.includes('archive')) return 'Archive'
  if (mimeType.includes('word') || mimeType.includes('document')) return 'Document'
  const ext = mimeType.split('/').pop()?.toUpperCase()
  return ext || 'File'
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return iso
  }
}

// ── Component ──

export const FileBrowser: React.FC<FileBrowserProps> = ({
  model,
  recordId,
  token,
  onSelect,
  multi = false,
  accept,
}) => {
  const { t } = useTranslation()

  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentFolder, setCurrentFolder] = useState<string[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  const folderPath = currentFolder.join('/')

  // ── Fetch files ──

  const fetchFiles = useCallback(async () => {
    setLoading(true)
    try {
      // Attachment.model.ts stores the polymorphic owner as `resModel` / `resId`
      // (Odoo-style). `folder` has no schema column yet — filter clientside if
      // a folder path is set.
      const domain: any[] = []
      if (model) domain.push(['resModel', '=', model])
      if (recordId) domain.push(['resId', '=', recordId])

      const params = new URLSearchParams()
      if (domain.length > 0) params.set('domain', JSON.stringify(domain))
      params.set('limit', '200')

      const res = await fetch(`/api/data/attachments?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.ok) {
        const result = await res.json()
        // API returns rows shaped like the Attachment schema (fileSize,
        // fileName) plus framework-managed snake_case timestamps
        // (created_at). Map them to FileItem's expected names so size /
        // filename / createdAt render instead of showing "NaN MB".
        const rows: any[] = result.data || []
        const items: FileItem[] = rows.map((r) => ({
          id: r.id,
          name: r.name ?? r.fileName ?? '',
          filename: r.fileName ?? r.filename ?? '',
          mimeType: r.mimeType ?? '',
          size: Number(r.fileSize ?? r.size ?? 0),
          createdAt: r.created_at ?? r.createdAt ?? '',
          createdBy: r.created_by ? { name: r.created_by } : undefined,
          url: r.url,
          downloadUrl: r.downloadUrl,
          downloadUrlExpiresAt: r.downloadUrlExpiresAt,
        }))
        setFiles(items)
      } else {
        toast.error(t('base.file_browser.fetch_error') || 'Failed to load files')
      }
    } catch {
      toast.error(t('base.file_browser.fetch_error') || 'Failed to load files')
    } finally {
      setLoading(false)
    }
  }, [token, model, recordId, folderPath, t])

  useEffect(() => {
    fetchFiles()
  }, [fetchFiles])

  // ── Filtered files ──

  const filteredFiles = useMemo(() => {
    if (!searchQuery.trim()) return files
    const q = searchQuery.toLowerCase()
    return files.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.filename.toLowerCase().includes(q)
    )
  }, [files, searchQuery])

  // ── Upload ──

  const uploadFiles = useCallback(
    async (fileList: globalThis.File[]) => {
      if (fileList.length === 0) return
      setUploading(true)
      try {
        for (const file of fileList) {
          const formData = new FormData()
          formData.append('file', file)
          // Upload handler reads `resModel` / `resId` (see
          // packages/core/src/api/handlers/attachment.ts); sending `model` /
          // `recordId` quietly stored attachments with null owner refs, which
          // is why uploaded files never appeared in the list afterward.
          if (model) formData.append('resModel', model)
          if (recordId) formData.append('resId', recordId)

          const res = await fetch('/api/v1/attachments/upload', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          })

          if (!res.ok) {
            const err = await res.json().catch(() => ({}))
            toast.error(err.error || `Failed to upload ${file.name}`)
          }
        }
        toast.success(
          t('base.file_browser.upload_success') || 'Files uploaded successfully'
        )
        await fetchFiles()
      } catch {
        toast.error(t('base.file_browser.upload_error') || 'Upload failed')
      } finally {
        setUploading(false)
      }
    },
    [token, model, recordId, folderPath, fetchFiles, t]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setDragging(false)
      const dropped = Array.from(e.dataTransfer.files)
      uploadFiles(dropped)
    },
    [uploadFiles]
  )

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files ? Array.from(e.target.files) : []
      uploadFiles(selected)
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
    [uploadFiles]
  )

  // ── Selection ──

  const toggleSelect = useCallback(
    (file: FileItem) => {
      if (!multi) {
        onSelect?.(file)
        return
      }
      setSelectedIds((prev) => {
        const next = new Set(prev)
        if (next.has(file.id)) {
          next.delete(file.id)
        } else {
          next.add(file.id)
        }
        return next
      })
      onSelect?.(file)
    },
    [multi, onSelect]
  )

  // ── Actions ──

  const handleDownload = useCallback(
    async (file: FileItem) => {
      // Always ask the server for a fresh signed URL on click — list-embedded
      // downloadUrls have a TTL, and the click may come well after the list
      // loaded. The URL has no JWT in it, so we can hand it to window.open.
      try {
        const res = await fetch(`/api/v1/attachments/${file.id}/url`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) {
          toast.error(t('base.file_browser.download_error') || 'Download failed')
          return
        }
        const body = await res.json()
        const target = body?.data?.downloadUrl
        if (target) window.open(target, '_blank')
      } catch {
        toast.error(t('base.file_browser.download_error') || 'Download failed')
      }
    },
    [token, t]
  )

  const handleCopyLink = useCallback(
    async (file: FileItem) => {
      // Request a longer-lived URL than the default for clipboard use, so
      // recipients don't paste a link that's already expired.
      try {
        const res = await fetch(`/api/v1/attachments/${file.id}/url?ttl=3600`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) {
          toast.error(t('base.file_browser.link_error') || 'Copy failed')
          return
        }
        const body = await res.json()
        const target = body?.data?.downloadUrl
        if (!target) {
          toast.error(t('base.file_browser.link_error') || 'Copy failed')
          return
        }
        const abs = target.startsWith('http')
          ? target
          : `${window.location.origin}${target}`
        await navigator.clipboard.writeText(abs)
        toast.success(t('base.file_browser.link_copied') || 'Link copied')
      } catch {
        toast.error(t('base.file_browser.link_error') || 'Copy failed')
      }
    },
    [token, t]
  )

  const startRename = useCallback((file: FileItem) => {
    setRenamingId(file.id)
    setRenameValue(file.name)
    setTimeout(() => renameInputRef.current?.focus(), 50)
  }, [])

  const confirmRename = useCallback(
    async (file: FileItem) => {
      const newName = renameValue.trim()
      if (!newName || newName === file.name) {
        setRenamingId(null)
        return
      }
      try {
        const res = await fetch(`/api/data/attachments/${file.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ name: newName }),
        })
        if (res.ok) {
          setFiles((prev) =>
            prev.map((f) => (f.id === file.id ? { ...f, name: newName } : f))
          )
          toast.success(t('base.file_browser.renamed') || 'File renamed')
        } else {
          toast.error(t('base.file_browser.rename_error') || 'Rename failed')
        }
      } catch {
        toast.error(t('base.file_browser.rename_error') || 'Rename failed')
      }
      setRenamingId(null)
    },
    [renameValue, token, t]
  )

  const handleDelete = useCallback(
    async (file: FileItem) => {
      try {
        const res = await fetch(`/api/data/attachments/${file.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          setFiles((prev) => prev.filter((f) => f.id !== file.id))
          setSelectedIds((prev) => {
            const next = new Set(prev)
            next.delete(file.id)
            return next
          })
          toast.success(t('base.file_browser.deleted') || 'File deleted')
        } else {
          toast.error(t('base.file_browser.delete_error') || 'Delete failed')
        }
      } catch {
        toast.error(t('base.file_browser.delete_error') || 'Delete failed')
      }
      setDeleteTarget(null)
    },
    [token, t]
  )

  // ── Breadcrumb ──

  const renderBreadcrumb = () => (
    <div className="flex items-center gap-1 text-sm text-muted-foreground overflow-x-auto">
      <button
        type="button"
        onClick={() => setCurrentFolder([])}
        className={cn(
          'shrink-0 hover:text-foreground transition-colors',
          currentFolder.length === 0 && 'text-foreground font-medium'
        )}
      >
        <FolderOpen className="h-4 w-4 inline-block ltr:mr-1 rtl:ml-1" />
        {t('base.file_browser.root') || 'Files'}
      </button>
      {currentFolder.map((segment, idx) => (
        <React.Fragment key={idx}>
          <ChevronRight className="h-3 w-3 shrink-0" />
          <button
            type="button"
            onClick={() => setCurrentFolder(currentFolder.slice(0, idx + 1))}
            className={cn(
              'shrink-0 hover:text-foreground transition-colors',
              idx === currentFolder.length - 1 && 'text-foreground font-medium'
            )}
          >
            {segment}
          </button>
        </React.Fragment>
      ))}
    </div>
  )

  // ── Context menu dropdown ──

  const renderContextMenu = (file: FileItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleDownload(file)}>
          <Download className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
          {t('base.file_browser.download') || 'Download'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleCopyLink(file)}>
          <Copy className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
          {t('base.file_browser.copy_link') || 'Copy link'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => startRename(file)}>
          <Pencil className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
          {t('base.file_browser.rename') || 'Rename'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => setDeleteTarget(file)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
          {t('base.file_browser.delete') || 'Delete'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // ── Grid view ──

  const renderGrid = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {filteredFiles.map((file) => {
        const Icon = getFileIcon(file.mimeType)
        const isSelected = selectedIds.has(file.id)
        return (
          <Card
            key={file.id}
            className={cn(
              'group cursor-pointer transition-colors hover:border-primary/50',
              isSelected && 'border-primary ring-1 ring-primary/30'
            )}
            onClick={() => toggleSelect(file)}
          >
            <CardContent className="p-3">
              <div className="flex items-start justify-between mb-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex items-center gap-1">
                  {multi && (
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(file)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4"
                    />
                  )}
                  <div onClick={(e) => e.stopPropagation()}>
                    {renderContextMenu(file)}
                  </div>
                </div>
              </div>
              {renamingId === file.id ? (
                <Input
                  ref={renameInputRef}
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => confirmRename(file)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmRename(file)
                    if (e.key === 'Escape') setRenamingId(null)
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="h-7 text-xs"
                />
              ) : (
                <p className="text-sm font-medium truncate" title={file.name}>
                  {file.name}
                </p>
              )}
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {getFileTypeLabel(file.mimeType)}
                </Badge>
                <span className="text-[10px] text-muted-foreground">
                  {formatFileSize(file.size)}
                </span>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )

  // ── List view ──

  const renderList = () => (
    <div className="rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            {multi && <th className="w-10 px-3 py-2" />}
            <th className="px-3 py-2 text-start font-medium">
              {t('base.file_browser.col_name') || 'Name'}
            </th>
            <th className="px-3 py-2 text-start font-medium hidden sm:table-cell">
              {t('base.file_browser.col_type') || 'Type'}
            </th>
            <th className="px-3 py-2 text-start font-medium hidden md:table-cell">
              {t('base.file_browser.col_size') || 'Size'}
            </th>
            <th className="px-3 py-2 text-start font-medium hidden lg:table-cell">
              {t('base.file_browser.col_date') || 'Date'}
            </th>
            <th className="w-12 px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {filteredFiles.map((file) => {
            const Icon = getFileIcon(file.mimeType)
            const isSelected = selectedIds.has(file.id)
            return (
              <tr
                key={file.id}
                onClick={() => toggleSelect(file)}
                className={cn(
                  'border-b cursor-pointer transition-colors hover:bg-muted/50 last:border-0',
                  isSelected && 'bg-primary/5'
                )}
              >
                {multi && (
                  <td className="px-3 py-2">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(file)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4"
                    />
                  </td>
                )}
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {renamingId === file.id ? (
                      <Input
                        ref={renameInputRef}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => confirmRename(file)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') confirmRename(file)
                          if (e.key === 'Escape') setRenamingId(null)
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 text-xs max-w-[200px]"
                      />
                    ) : (
                      <span className="truncate" title={file.name}>
                        {file.name}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2 hidden sm:table-cell">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {getFileTypeLabel(file.mimeType)}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-muted-foreground hidden md:table-cell">
                  {formatFileSize(file.size)}
                </td>
                <td className="px-3 py-2 text-muted-foreground hidden lg:table-cell">
                  {formatDate(file.createdAt)}
                </td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  {renderContextMenu(file)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  // ── Empty state ──

  const renderEmpty = () => (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-16 px-4 transition-colors',
        dragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Upload className="h-10 w-10 text-muted-foreground mb-3" />
      <p className="text-sm font-medium mb-1">
        {t('base.file_browser.empty_title') || 'No files yet'}
      </p>
      <p className="text-xs text-muted-foreground mb-4 text-center">
        {t('base.file_browser.empty_desc') ||
          'Drag and drop files here or click to upload'}
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
      >
        <Plus className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
        {t('base.file_browser.choose_files') || 'Choose files'}
      </Button>
    </div>
  )

  // ── Loading skeleton ──

  const renderSkeleton = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-3 space-y-2">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </CardContent>
        </Card>
      ))}
    </div>
  )

  // ── Main render ──

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        {renderBreadcrumb()}
        <div className="flex items-center gap-2 sm:ml-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('base.file_browser.search') || 'Search files...'}
              className="h-8 ps-8 w-full sm:w-48"
            />
          </div>
          <Separator orientation="vertical" className="h-6 hidden sm:block" />
          <div className="flex items-center border rounded-md">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 rounded-none rounded-s-md"
              onClick={() => setViewMode('grid')}
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 rounded-none rounded-e-md"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload className="h-4 w-4 ltr:mr-1 rtl:ml-1" />
            {t('base.file_browser.upload') || 'Upload'}
          </Button>
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={accept}
        onChange={handleFileInput}
        className="hidden"
      />

      {/* Content area */}
      <ScrollArea className="flex-1">
        {loading ? (
          renderSkeleton()
        ) : filteredFiles.length === 0 ? (
          renderEmpty()
        ) : (
          <div
            className="relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {viewMode === 'grid' ? renderGrid() : renderList()}

            {/* Drop overlay when dragging over populated area */}
            {dragging && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/5 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-8 w-8 text-primary" />
                  <p className="text-sm font-medium text-primary">
                    {t('base.file_browser.drop_here') || 'Drop files here'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Upload progress indicator */}
        {uploading && (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-primary">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            {t('base.file_browser.uploading') || 'Uploading...'}
          </div>
        )}
      </ScrollArea>

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('base.file_browser.delete_title') || 'Delete file'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.file_browser.delete_confirm') ||
                'Are you sure you want to delete this file? This action cannot be undone.'}
              {deleteTarget && (
                <span className="block mt-1 font-medium text-foreground">
                  {deleteTarget.name}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('base.file_browser.cancel') || 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.file_browser.delete') || 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
