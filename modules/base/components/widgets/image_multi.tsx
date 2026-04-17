import React, { useCallback, useRef, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { ImagePlus, X, Loader2, ChevronLeft, ChevronRight, GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'

function isAttachmentId(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
}

function toImageSrc(v: string) {
  return isAttachmentId(v) ? `/api/v1/attachments/${v}/download?inline=true` : v
}

interface ImageMultiWidgetProps {
  name: string
  label: string
  required?: boolean
  value?: string[] | string
  onChange?: (value: string[]) => void
  readonly?: boolean
  token?: string
  fieldDef?: Record<string, any>
  formData?: Record<string, any>
}

const ImageMultiWidget: React.FC<ImageMultiWidgetProps> = ({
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
  const [uploadProgress, setUploadProgress] = useState<string>('')
  const [lightboxIndex, setLightboxIndex] = useState(-1)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [dropZoneActive, setDropZoneActive] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const maxImages = fieldDef?.maxImages || 10
  const columns = fieldDef?.columns || 4

  // Normalize value to array
  const images: string[] = Array.isArray(value) ? value : (typeof value === 'string' && value ? (() => { try { return JSON.parse(value) } catch { return [] } })() : [])

  const handleUpload = useCallback(async (files: FileList) => {
    const remaining = maxImages - images.length
    if (remaining <= 0) return

    const toUpload = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, remaining)
    if (!toUpload.length) return

    setUploading(true)
    setUploadProgress(`Uploading ${toUpload.length} image${toUpload.length > 1 ? 's' : ''}...`)
    try {
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      const newIds: string[] = []
      for (const file of toUpload) {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch('/api/v1/attachments/upload', { method: 'POST', headers, body: formData })
        if (!res.ok) throw new Error('Upload failed')
        const result = await res.json()
        newIds.push(result.data.id)
      }
      onChange?.([...images, ...newIds])
    } catch (err) {
      console.error('Image upload failed:', err)
    } finally {
      setUploading(false)
      setUploadProgress('')
    }
  }, [images, maxImages, token, onChange])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) handleUpload(e.target.files)
    e.target.value = ''
  }, [handleUpload])

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDropZoneActive(false)
    // Only handle file drops (not reorder drops)
    if (e.dataTransfer.files?.length && e.dataTransfer.types.includes('Files')) {
      handleUpload(e.dataTransfer.files)
    }
  }, [handleUpload])

  const handleRemove = useCallback(async (index: number) => {
    const id = images[index]
    if (id && isAttachmentId(id) && token) {
      try {
        await fetch(`/api/v1/attachments/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        })
      } catch { /* best effort */ }
    }
    const updated = images.filter((_, i) => i !== index)
    onChange?.(updated)
  }, [images, token, onChange])

  // Drag-and-drop reordering
  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(index))
    // Slightly transparent drag image
    if (e.currentTarget instanceof HTMLElement) {
      e.dataTransfer.setDragImage(e.currentTarget, 40, 40)
    }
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

    const reordered = [...images]
    const [moved] = reordered.splice(dragIndex, 1)
    reordered.splice(dropIndex, 0, moved!)
    onChange?.(reordered)
    setDragIndex(null)
    setDragOverIndex(null)
  }, [dragIndex, images, onChange])

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDragOverIndex(null)
  }, [])

  const gridCols = columns === 2 ? 'grid-cols-2' : columns === 3 ? 'grid-cols-3' : 'grid-cols-4'

  // Readonly
  if (readonly) {
    if (!images.length) {
      return (
        <div className="space-y-2">
          <Label>{label}</Label>
          <p className="text-sm text-muted-foreground">No images</p>
        </div>
      )
    }
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div className={cn('grid gap-2', gridCols)}>
          {images.map((url, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="aspect-square overflow-hidden rounded-lg border cursor-pointer"
            >
              <img src={toImageSrc(url)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
        <Lightbox images={images} index={lightboxIndex} onClose={() => setLightboxIndex(-1)} onNavigate={setLightboxIndex} />
      </div>
    )
  }

  // Editable
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
        <span className="text-muted-foreground ms-2 text-xs font-normal">
          {images.length}/{maxImages}
        </span>
      </Label>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <div className={cn('grid gap-2', gridCols)}>
        {images.map((url, i) => (
          <div
            key={`${url}-${i}`}
            draggable
            onDragStart={e => handleDragStart(e, i)}
            onDragOver={e => handleDragOver(e, i)}
            onDrop={e => handleDragDrop(e, i)}
            onDragEnd={handleDragEnd}
            className={cn(
              'relative group aspect-square overflow-hidden rounded-lg border transition-all',
              dragIndex === i && 'opacity-40 scale-95',
              dragOverIndex === i && dragIndex !== i && 'ring-2 ring-primary ring-offset-1',
            )}
          >
            <img src={toImageSrc(url)} alt="" className="h-full w-full object-cover" />
            {/* Hover overlay with actions */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all">
              {/* Drag handle */}
              <div className="absolute top-1 start-1 rounded bg-black/50 p-0.5 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
                <GripVertical className="h-3.5 w-3.5" />
              </div>
              {/* View button */}
              <button
                type="button"
                onClick={() => setLightboxIndex(i)}
                className="absolute inset-0 w-full h-full"
              />
              {/* Remove button */}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleRemove(i) }}
                className="absolute top-1 end-1 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}

        {images.length < maxImages && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => !uploading && inputRef.current?.click()}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
            onDragOver={e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) setDropZoneActive(true) }}
            onDragLeave={() => setDropZoneActive(false)}
            onDrop={handleFileDrop}
            className={cn(
              'flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed cursor-pointer transition-colors',
              dropZoneActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-muted-foreground/50'
            )}
          >
            {uploading ? (
              <div className="flex flex-col items-center gap-1">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                {uploadProgress && <span className="text-[10px] text-muted-foreground text-center px-1">{uploadProgress}</span>}
              </div>
            ) : (
              <>
                <ImagePlus className="h-6 w-6 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Add</span>
                <span className="text-[10px] text-muted-foreground">or drop images</span>
              </>
            )}
          </div>
        )}
      </div>

      <Lightbox images={images} index={lightboxIndex} onClose={() => setLightboxIndex(-1)} onNavigate={setLightboxIndex} />
    </div>
  )
}

// Lightbox component for full-size preview with navigation
function Lightbox({ images, index, onClose, onNavigate }: {
  images: string[]
  index: number
  onClose: () => void
  onNavigate: (i: number) => void
}) {
  if (index < 0 || index >= images.length) return null

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-3xl p-2">
        <div className="relative flex items-center justify-center min-h-[300px]">
          <img src={toImageSrc(images[index]!)} alt="" className="max-h-[70vh] w-auto rounded-lg" />
          {images.length > 1 && (
            <>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute start-2 top-1/2 -translate-y-1/2 h-8 w-8"
                onClick={() => onNavigate((index - 1 + images.length) % images.length)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute end-2 top-1/2 -translate-y-1/2 h-8 w-8"
                onClick={() => onNavigate((index + 1) % images.length)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
        <p className="text-center text-sm text-muted-foreground">
          {index + 1} / {images.length}
        </p>
      </DialogContent>
    </Dialog>
  )
}

export default ImageMultiWidget
