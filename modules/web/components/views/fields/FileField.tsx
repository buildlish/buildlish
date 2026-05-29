import React, { useCallback, useState, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { FileUploader, type FileItem } from '@/components/ui/file-uploader'
import { Download, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

interface FileFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  accept?: string
  token?: string
  help?: string
}

interface AttachmentMeta {
  id: string
  name: string
  fileName: string
  mimeType: string
  fileSize: number
  /** Time-limited signed URL the browser can open directly. */
  downloadUrl?: string
  downloadUrlExpiresAt?: number
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isAttachmentId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export const FileField: React.FC<FileFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  accept,
  token,
  help,
}) => {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const [meta, setMeta] = useState<AttachmentMeta | null>(null)

  // Fetch attachment metadata when value is an attachment UUID
  useEffect(() => {
    if (!value || !isAttachmentId(value) || !token) {
      setMeta(null)
      return
    }

    let cancelled = false
    const fetchMeta = async () => {
      try {
        const res = await fetch(`/api/v1/attachments/${value}/meta`, {
          headers: { 'Authorization': `Bearer ${token}` },
        })
        if (res.ok && !cancelled) {
          const result = await res.json()
          setMeta(result.data)
        }
      } catch {
        // Metadata fetch failed — show ID as fallback
      }
    }
    fetchMeta()
    return () => { cancelled = true }
  }, [value, token])

  const handleUpload = useCallback(async (items: FileItem[]) => {
    if (items.length === 0) {
      onChange?.('')
      return
    }

    const lastItem = items[items.length - 1]
    if (!lastItem || lastItem.file.size === 0) {
      onChange?.('')
      return
    }

    // If no token, fall back to base64 (backward compat)
    if (!token) {
      const reader = new FileReader()
      reader.onload = () => onChange?.(reader.result as string)
      reader.readAsDataURL(lastItem.file)
      return
    }

    // Upload via attachment API
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', lastItem.file)

      const res = await fetch('/api/v1/attachments/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      })

      if (res.ok) {
        const result = await res.json()
        setMeta(result.data)
        onChange?.(result.data.id)
      } else {
        const err = await res.json()
        toast.error(err.error || t('base.field.upload_failed'))
      }
    } catch (error) {
      console.error('File upload failed:', error)
      toast.error(t('base.field.upload_failed'))
    } finally {
      setUploading(false)
    }
  }, [token, onChange])

  const handleDelete = useCallback(async () => {
    if (!value || !token || !isAttachmentId(value)) {
      onChange?.('')
      return
    }

    try {
      await fetch(`/api/v1/attachments/${value}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      })
    } catch {
      // Best effort — still clear the field
    }
    setMeta(null)
    onChange?.('')
  }, [value, token, onChange])

  // Use the server-signed URL embedded in /meta — no JWT in the URL.
  const downloadUrl = meta?.downloadUrl ?? null

  // Display name for the current file
  const displayName = meta?.fileName
    || (value && !isAttachmentId(value)
      ? (value.startsWith('data:') ? 'Uploaded file' : (value.split('/').pop() || 'File'))
      : null)

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          {displayName ? (
            <>
              <span className="truncate">{displayName}</span>
              {meta?.fileSize != null && (
                <span className="text-xs text-muted-foreground">({formatSize(meta.fileSize)})</span>
              )}
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  <Download className="h-4 w-4" />
                </a>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      </div>
    )
  }

  // If there's already a file, show it with download/delete
  if (value && (meta || !isAttachmentId(value))) {
    return (
      <div className="space-y-1.5">
        <FieldLabel htmlFor={name} label={label} required={required} help={help} />
        <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
          <div className="flex-1 min-w-0">
            <p className="truncate font-medium">{displayName}</p>
            {meta?.fileSize != null && (
              <p className="text-xs text-muted-foreground">{formatSize(meta.fileSize)}</p>
            )}
          </div>
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={handleDelete}
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      {uploading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">{t('base.field.uploading')}</span>
        </div>
      ) : (
        <FileUploader
          accept={accept}
          multiple={false}
          maxFiles={1}
          disabled={readonly}
          files={[]}
          onFilesChange={handleUpload}
        />
      )}
    </div>
  )
}
