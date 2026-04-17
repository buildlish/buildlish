import React, { useState, useRef, useCallback } from 'react'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Slider } from '@/components/ui/slider'
import { Upload, Crop, RotateCw, ZoomIn, X, Image as ImageIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface ImageCropperFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  help?: string
  /** Aspect ratio: 1 (square), 16/9, 4/3, or 0 for free crop */
  aspectRatio?: number
  /** Max output width in pixels */
  maxWidth?: number
  /** Max output height in pixels */
  maxHeight?: number
  /** Accept file types */
  accept?: string
}

export const ImageCropperField: React.FC<ImageCropperFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
  aspectRatio = 0,
  maxWidth = 800,
  maxHeight = 800,
  accept = 'image/*',
}) => {
  const { t } = useTranslation()
  const [showCropper, setShowCropper] = useState(false)
  const [rawImage, setRawImage] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (ev) => {
      setRawImage(ev.target?.result as string)
      setShowCropper(true)
      setZoom(1)
      setRotation(0)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const drawPreview = useCallback(() => {
    if (!canvasRef.current || !imageRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = imageRef.current
    const size = Math.min(canvas.width, canvas.height)

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate((rotation * Math.PI) / 180)
    ctx.scale(zoom, zoom)

    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight)
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
  }, [zoom, rotation])

  const handleImageLoad = () => {
    drawPreview()
  }

  React.useEffect(() => {
    drawPreview()
  }, [zoom, rotation, drawPreview])

  const handleApply = () => {
    if (!canvasRef.current) return
    const dataUrl = canvasRef.current.toDataURL('image/png')
    onChange?.(dataUrl)
    setShowCropper(false)
    setRawImage(null)
  }

  const handleRemove = () => {
    onChange?.('')
  }

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="py-2">
          {value ? (
            <img src={value} alt={label} className="max-h-32 rounded-md border object-contain" />
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />

      {value ? (
        <div className="relative group inline-block">
          <img src={value} alt={label} className="max-h-32 rounded-md border object-contain" />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-md flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3 w-3" />
              Replace
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-7 text-xs"
              onClick={handleRemove}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed bg-muted/30 p-6 text-sm text-muted-foreground hover:bg-muted/50 hover:border-primary/30 transition-colors w-full"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageIcon className="h-8 w-8" />
          <span>{t('base.field.upload_image') || 'Click to upload image'}</span>
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Cropper Dialog */}
      <Dialog open={showCropper} onOpenChange={setShowCropper}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crop className="h-4 w-4" />
              {t('base.field.crop_image') || 'Crop Image'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Preview canvas */}
            <div className="relative bg-muted rounded-md overflow-hidden flex items-center justify-center" style={{ height: 300 }}>
              <canvas
                ref={canvasRef}
                width={maxWidth}
                height={maxHeight}
                className="max-w-full max-h-full"
                style={{ maxHeight: 300 }}
              />
              {rawImage && (
                <img
                  ref={imageRef}
                  src={rawImage}
                  alt="Preview"
                  className="hidden"
                  onLoad={handleImageLoad}
                />
              )}
            </div>

            {/* Controls */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-xs w-10">{Math.round(zoom * 100)}%</span>
                <Slider
                  value={[zoom]}
                  onValueChange={([v]) => setZoom(v)}
                  min={0.5}
                  max={3}
                  step={0.1}
                  className="flex-1"
                />
              </div>
              <div className="flex items-center gap-3">
                <RotateCw className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-xs w-10">{rotation}°</span>
                <Slider
                  value={[rotation]}
                  onValueChange={([v]) => setRotation(v)}
                  min={0}
                  max={360}
                  step={90}
                  className="flex-1"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCropper(false)}>
              {t('base.action.cancel')}
            </Button>
            <Button onClick={handleApply}>
              <Crop className="h-4 w-4" />
              {t('base.action.apply') || 'Apply'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
