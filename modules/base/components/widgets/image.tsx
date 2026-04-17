import React, { useCallback, useRef, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { ImagePlus, X, Loader2, Camera } from 'lucide-react'
import { cn } from '@/lib/utils'

function isAttachmentId(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
}

function toImageSrc(v?: string) {
  if (!v) return undefined
  return isAttachmentId(v) ? `/api/v1/attachments/${v}/download?inline=true` : v
}

interface ImageWidgetProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  token?: string
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
}

const sizeMap = {
  sm: { container: 'h-20 w-20', preview: 'h-20 w-20' },
  md: { container: 'h-32 w-32', preview: 'h-32 w-32' },
  lg: { container: 'h-48 w-48', preview: 'h-48 w-48' },
}

const ImageWidget: React.FC<ImageWidgetProps> = ({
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
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const shape = fieldDef?.shape || 'square'
  const size = (fieldDef?.size as keyof typeof sizeMap) || 'md'
  const accept = fieldDef?.accept || 'image/*'
  const dims = sizeMap[size] || sizeMap.md

  const isCircle = shape === 'circle'
  const hasImage = !!value

  const handleUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      const res = await fetch('/api/v1/attachments/upload', {
        method: 'POST',
        headers,
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      const result = await res.json()
      onChange?.(result.data.id)
    } catch (err) {
      console.error('Image upload failed:', err)
    } finally {
      setUploading(false)
    }
  }, [token, onChange])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleUpload(file)
    e.target.value = ''
  }, [handleUpload])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleUpload(file)
  }, [handleUpload])

  const handleRemove = useCallback(async () => {
    if (value && isAttachmentId(value) && token) {
      try {
        await fetch(`/api/v1/attachments/${value}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        })
      } catch { /* best effort */ }
    }
    onChange?.('')
  }, [value, token, onChange])

  // Readonly with image
  if (readonly && hasImage) {
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="block cursor-pointer">
              <img
                src={toImageSrc(value)}
                alt={label}
                className={cn(
                  dims.preview,
                  'object-cover border',
                  isCircle ? 'rounded-full' : 'rounded-lg'
                )}
              />
            </button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <img src={toImageSrc(value)} alt={label} className="w-full h-auto rounded-lg" />
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  // Readonly without image
  if (readonly) {
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div className={cn(
          dims.container,
          'flex items-center justify-center border border-dashed border-muted-foreground/30',
          isCircle ? 'rounded-full' : 'rounded-lg'
        )}>
          <Camera className="h-6 w-6 text-muted-foreground/40" />
        </div>
      </div>
    )
  }

  // Editable
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFileChange}
      />

      {hasImage ? (
        <div
          className="relative inline-block group"
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <img
            src={toImageSrc(value)}
            alt={label}
            className={cn(
              dims.preview,
              'object-cover border transition-all',
              isCircle ? 'rounded-full' : 'rounded-lg',
              dragOver && 'ring-2 ring-primary ring-offset-2'
            )}
          />
          <div className={cn(
            'absolute inset-0 flex items-center justify-center gap-2 transition-opacity',
            dragOver ? 'bg-primary/30 opacity-100' : 'bg-black/50 opacity-0 group-hover:opacity-100',
            isCircle ? 'rounded-full' : 'rounded-lg'
          )}>
            {dragOver ? (
              <ImagePlus className="h-8 w-8 text-white" />
            ) : (
              <>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8"
                  onClick={() => inputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8"
                  onClick={handleRemove}
                >
                  <X className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && inputRef.current?.click()}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            dims.container,
            'flex flex-col items-center justify-center gap-1 border-2 border-dashed cursor-pointer transition-all',
            dragOver ? 'border-primary bg-primary/5 scale-105' : 'border-muted-foreground/25 hover:border-muted-foreground/50',
            isCircle ? 'rounded-full' : 'rounded-lg'
          )}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : (
            <>
              <ImagePlus className="h-6 w-6 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                {dragOver ? 'Drop here' : 'Upload'}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default ImageWidget
