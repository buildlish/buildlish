import React, { useCallback, useRef, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Upload, X, Loader2, Download, GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'

function isAttachmentId(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
}

interface FileInfo {
  url: string
  name: string
  size: number
  mimetype: string
  attachmentId?: string
}

interface FileWidgetProps {
  name: string
  label: string
  required?: boolean
  value?: string | FileInfo | FileInfo[]
  onChange?: (value: any) => void
  readonly?: boolean
  token?: string
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileIcon(mimetype?: string) {
  if (mimetype?.startsWith('image/')) return '🖼️'
  if (mimetype?.includes('pdf')) return '📄'
  if (mimetype?.includes('spreadsheet') || mimetype?.includes('excel')) return '📊'
  if (mimetype?.includes('word') || mimetype?.includes('document')) return '📝'
  return '📎'
}

function normalizeValue(value: any, multiple: boolean): FileInfo[] {
  if (!value) return []
  if (typeof value === 'string') {
    if (!value) return []
    // Simple URL string (single file mode)
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed
      if (typeof parsed === 'object' && parsed.url) return [parsed]
    } catch {
      // Plain URL string
      return [{ url: value, name: value.split('/').pop() || 'File', size: 0, mimetype: '' }]
    }
  }
  if (Array.isArray(value)) return value
  if (typeof value === 'object' && value.url) return [value]
  return []
}

const FileWidget: React.FC<FileWidgetProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  token,
  fieldDef,
}) => {
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const multiple = fieldDef?.multiple === true
  const accept = fieldDef?.accept || undefined
  const maxSize = fieldDef?.maxSize || 20 * 1024 * 1024
  const maxFiles = fieldDef?.maxFiles || 10

  const files = normalizeValue(value, multiple)

  const emitChange = useCallback((newFiles: FileInfo[]) => {
    if (multiple) {
      onChange?.(newFiles)
    } else {
      onChange?.(newFiles.length > 0 ? newFiles[0]!.url : '')
    }
  }, [multiple, onChange])

  const handleUpload = useCallback(async (fileList: FileList) => {
    const arr = Array.from(fileList).filter(f => f.size <= maxSize)
    if (!arr.length) return

    const remaining = multiple ? maxFiles - files.length : 1
    const toUpload = arr.slice(0, remaining)

    setUploading(true)
    setUploadProgress(`Uploading ${toUpload.length} file${toUpload.length > 1 ? 's' : ''}...`)
    try {
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      const results: FileInfo[] = []
      for (const file of toUpload) {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch('/api/v1/attachments/upload', { method: 'POST', headers, body: formData })
        if (!res.ok) throw new Error('Upload failed')
        const result = await res.json()
        const att = result.data
        results.push({
          url: `/api/v1/attachments/${att.id}/download`,
          name: att.fileName || att.name,
          size: att.fileSize || 0,
          mimetype: att.mimeType || '',
          attachmentId: att.id,
        })
      }
      if (multiple) {
        emitChange([...files, ...results])
      } else {
        emitChange(results)
      }
    } catch (err) {
      console.error('File upload failed:', err)
    } finally {
      setUploading(false)
      setUploadProgress('')
    }
  }, [files, maxSize, maxFiles, multiple, token, emitChange])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) handleUpload(e.target.files)
    e.target.value = ''
  }, [handleUpload])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files?.length && e.dataTransfer.types.includes('Files')) {
      handleUpload(e.dataTransfer.files)
    }
  }, [handleUpload])

  const handleRemove = useCallback(async (index: number) => {
    const file = files[index]
    if (file && token) {
      const attId = file.attachmentId || (isAttachmentId(file.url) ? file.url : null)
      if (attId) {
        try {
          await fetch(`/api/v1/attachments/${attId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
          })
        } catch { /* best effort */ }
      }
    }
    const updated = files.filter((_, i) => i !== index)
    emitChange(updated)
  }, [files, token, emitChange])

  // Drag-and-drop reordering
  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(index))
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragIndex !== null && dragIndex !== index) {
      setDragOverIndex(index)
    }
  }, [dragIndex])

  const handleDragDrop = useCallback((e: React.DragEvent, dropIndex: number) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === dropIndex) {
      setDragIndex(null)
      setDragOverIndex(null)
      return
    }

    const reordered = [...files]
    const [moved] = reordered.splice(dragIndex, 1)
    reordered.splice(dropIndex, 0, moved!)
    emitChange(reordered)
    setDragIndex(null)
    setDragOverIndex(null)
  }, [dragIndex, files, emitChange])

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDragOverIndex(null)
  }, [])

  // Readonly
  if (readonly) {
    if (!files.length) {
      return (
        <div className="space-y-2">
          <Label>{label}</Label>
          <p className="text-sm text-muted-foreground">No files</p>
        </div>
      )
    }
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <ul className="space-y-1.5">
          {files.map((file, i) => (
            <li key={i} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
              <span className="text-base">{getFileIcon(file.mimetype)}</span>
              <span className="flex-1 truncate font-medium">{file.name}</span>
              {file.size > 0 && <span className="text-xs text-muted-foreground">{formatSize(file.size)}</span>}
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" asChild>
                <a href={file.url} download={file.name} target="_blank" rel="noopener noreferrer">
                  <Download className="h-3.5 w-3.5" />
                </a>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  // Editable
  const canAdd = multiple ? files.length < maxFiles : files.length === 0

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
        {multiple && (
          <span className="text-muted-foreground ms-2 text-xs font-normal">
            {files.length}/{maxFiles}
          </span>
        )}
      </Label>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={handleFileChange}
      />

      {/* File list with drag-and-drop reordering */}
      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((file, i) => (
            <li
              key={`${file.url}-${i}`}
              draggable={multiple}
              onDragStart={e => handleDragStart(e, i)}
              onDragOver={e => handleDragOver(e, i)}
              onDrop={e => handleDragDrop(e, i)}
              onDragEnd={handleDragEnd}
              className={cn(
                'flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-all',
                dragIndex === i && 'opacity-40 scale-[0.98]',
                dragOverIndex === i && dragIndex !== i && 'ring-2 ring-primary ring-offset-1',
              )}
            >
              {multiple && (
                <div className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground shrink-0">
                  <GripVertical className="h-4 w-4" />
                </div>
              )}
              <span className="text-base shrink-0">{getFileIcon(file.mimetype)}</span>
              <div className="flex-1 min-w-0">
                <p className="truncate font-medium">{file.name}</p>
                {file.size > 0 && <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>}
              </div>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" asChild>
                <a href={file.url} download={file.name} target="_blank" rel="noopener noreferrer">
                  <Download className="h-3.5 w-3.5" />
                </a>
              </Button>
              <button
                type="button"
                onClick={() => handleRemove(i)}
                className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-destructive transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Drop zone */}
      {canAdd && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && inputRef.current?.click()}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
          onDragOver={e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-center cursor-pointer transition-colors',
            dragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-muted-foreground/50'
          )}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-1">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              {uploadProgress && <p className="text-sm text-muted-foreground">{uploadProgress}</p>}
            </div>
          ) : (
            <>
              <Upload className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Drop files here or click to browse
              </p>
              {accept && <p className="text-xs text-muted-foreground">Accepted: {accept}</p>}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default FileWidget
