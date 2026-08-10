import * as React from "react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { RotateCw, ZoomIn, RefreshCcw } from "lucide-react"
import { cn } from "@/lib/utils"

export interface ImageCropperProps {
  /** Image source — a data URL, blob URL, or remote URL. */
  src: string
  /** Aspect ratio: 1 for square, 16/9, 4/3, or 0 for free-form. */
  aspectRatio?: number
  /** Output dimensions cap. Result is scaled to fit within these. */
  maxWidth?: number
  maxHeight?: number
  /** Output MIME type. PNG keeps alpha; jpeg is smaller. */
  outputType?: "image/png" | "image/jpeg" | "image/webp"
  /** JPEG/WebP quality 0–1. Ignored for PNG. */
  quality?: number
  /** Canvas pixel size — the drawing surface, not the output. */
  canvasSize?: number
  /** Called with a data URL whenever zoom / rotation changes (debounced via rAF). */
  onPreview?: (dataUrl: string) => void
  /** External reset trigger — bumping this resets zoom/rotation. */
  resetKey?: number
  className?: string
  /** Hide the zoom + rotate controls (the canvas-only view). */
  hideControls?: boolean
}

export interface ImageCropperHandle {
  /** Synchronously read the current crop as a data URL. */
  toDataURL(): string | null
  /** Reset zoom and rotation to defaults. */
  reset(): void
}

/**
 * Standalone image cropper — the canvas + zoom + rotation primitive
 * that any avatar / logo / hero-image picker can drop in. No external
 * dependency — uses raw canvas like the field-level cropper, but no
 * dialog / file-input chrome so it composes inside drawers, wizards,
 * onboarding flows, etc.
 *
 * Imperative handle (`useImperativeHandle`) lets the parent grab the
 * final crop at submit time without subscribing to every zoom change.
 * Or pass `onPreview` for a live preview elsewhere in the UI.
 */
export const ImageCropper = React.forwardRef<ImageCropperHandle, ImageCropperProps>(
  function ImageCropper(
    {
      src,
      aspectRatio = 1,
      maxWidth = 800,
      maxHeight = 800,
      outputType = "image/png",
      quality = 0.92,
      canvasSize = 320,
      onPreview,
      resetKey,
      className,
      hideControls = false,
    },
    ref,
  ) {
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const imageRef = React.useRef<HTMLImageElement | null>(null)
    const [zoom, setZoom] = React.useState(1)
    const [rotation, setRotation] = React.useState(0)
    const previewRaf = React.useRef<number | null>(null)

    React.useEffect(() => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.onload = () => {
        imageRef.current = img
        draw()
      }
      img.src = src
      return () => {
        imageRef.current = null
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src])

    // Reset hook for parents that recycle the cropper across crops.
    React.useEffect(() => {
      setZoom(1)
      setRotation(0)
    }, [resetKey, src])

    const draw = React.useCallback(() => {
      if (!canvasRef.current || !imageRef.current) return
      const canvas = canvasRef.current
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      const img = imageRef.current

      // Compute frame from aspect ratio. ratio=0 ⇒ square canvas, free-form.
      const w = canvas.width
      const h = canvas.height

      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.rotate((rotation * Math.PI) / 180)
      ctx.scale(zoom, zoom)
      const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight)
      const dw = img.naturalWidth * fit
      const dh = img.naturalHeight * fit
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh)
      ctx.restore()

      // Live preview — coalesced to one per frame so dragging the
      // zoom slider doesn't generate dozens of data URLs.
      if (onPreview) {
        if (previewRaf.current != null) cancelAnimationFrame(previewRaf.current)
        previewRaf.current = requestAnimationFrame(() => {
          onPreview(canvas.toDataURL(outputType, quality))
        })
      }
    }, [zoom, rotation, onPreview, outputType, quality])

    React.useEffect(() => {
      draw()
    }, [zoom, rotation, draw])

    React.useImperativeHandle(
      ref,
      () => ({
        toDataURL() {
          const canvas = canvasRef.current
          if (!canvas) return null
          // Render once more in case the parent never observed
          // zoom/rotation effects (e.g. ssr → hydrate path).
          return canvas.toDataURL(outputType, quality)
        },
        reset() {
          setZoom(1)
          setRotation(0)
        },
      }),
      [outputType, quality],
    )

    // Canvas pixel dimensions respect aspect ratio so the cropped
    // pixels round-trip to maxWidth × maxHeight without skew.
    const ratio = aspectRatio || 1
    const cw = ratio >= 1 ? canvasSize : Math.round(canvasSize * ratio)
    const ch = ratio >= 1 ? Math.round(canvasSize / ratio) : canvasSize
    const outW = Math.min(maxWidth, cw * 2)
    const outH = Math.min(maxHeight, ch * 2)

    return (
      <div className={cn("flex flex-col gap-3 items-center", className)}>
        <div className="relative overflow-hidden rounded-lg border border-border bg-muted/30">
          <canvas
            ref={canvasRef}
            width={outW}
            height={outH}
            style={{ width: cw, height: ch }}
          />
        </div>
        {!hideControls && (
          <div className="w-full max-w-xs space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <ZoomIn className="h-3.5 w-3.5 text-muted-foreground" />
              <Slider
                value={[zoom]}
                onValueChange={(v) => setZoom(v[0] ?? 1)}
                min={0.5}
                max={3}
                step={0.05}
                className="flex-1"
                aria-label="Zoom"
              />
              <span className="tabular-nums text-muted-foreground w-8 text-end">{zoom.toFixed(1)}×</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setRotation((r) => (r + 90) % 360)}
              >
                <RotateCw className="h-3.5 w-3.5 me-1" />
                Rotate
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setZoom(1)
                  setRotation(0)
                }}
              >
                <RefreshCcw className="h-3.5 w-3.5 me-1" />
                Reset
              </Button>
            </div>
          </div>
        )}
      </div>
    )
  },
)

export default ImageCropper
