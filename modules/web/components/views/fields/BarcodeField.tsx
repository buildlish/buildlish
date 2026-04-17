import React, { useState, useRef, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScanLine, Camera, X, Copy, Check } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { toast } from 'sonner'

interface BarcodeFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  help?: string
  /** Barcode format: 'any', 'qr', 'ean', 'code128', 'code39' */
  format?: string
}

export const BarcodeField: React.FC<BarcodeFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
  format = 'any',
}) => {
  const { t } = useTranslation()
  const [showScanner, setShowScanner] = useState(false)
  const [copied, setCopied] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const handleCopy = async () => {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Cleanup camera stream
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
      }
    }
  }, [])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
    } catch (err) {
      toast.error(t('base.msg.camera_denied') || 'Camera access denied')
      setShowScanner(false)
    }
  }

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }

  const handleScannerOpen = (open: boolean) => {
    setShowScanner(open)
    if (open) {
      setTimeout(startCamera, 100)
    } else {
      stopCamera()
    }
  }

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          {value ? (
            <>
              <ScanLine className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="font-mono text-xs">{value}</span>
              <button onClick={handleCopy} className="text-muted-foreground hover:text-foreground">
                {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <ScanLine className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id={name}
            value={value || ''}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={t('base.field.scan_or_enter') || 'Scan or enter barcode...'}
            className="ps-8 font-mono text-xs"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0"
          onClick={() => handleScannerOpen(true)}
        >
          <Camera className="h-4 w-4" />
        </Button>
      </div>

      {/* Camera Scanner Dialog */}
      <Dialog open={showScanner} onOpenChange={handleScannerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4" />
              {t('base.field.scan_barcode') || 'Scan Barcode'}
            </DialogTitle>
          </DialogHeader>
          <div className="relative aspect-video rounded-md overflow-hidden bg-black">
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              playsInline
              muted
            />
            {/* Scan guide overlay */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-64 h-40 border-2 border-white/50 rounded-lg relative">
                <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-primary rounded-tl" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-primary rounded-tr" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-primary rounded-bl" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-primary rounded-br" />
                {/* Scan line animation */}
                <div className="absolute left-2 right-2 h-0.5 bg-primary/70 animate-pulse top-1/2" />
              </div>
            </div>
          </div>
          <p className="text-xs text-center text-muted-foreground">
            {t('base.field.point_camera') || 'Point your camera at a barcode to scan'}
          </p>
          <div className="flex gap-2">
            <Input
              value={value || ''}
              onChange={(e) => onChange?.(e.target.value)}
              placeholder={t('base.field.manual_entry') || 'Or enter manually...'}
              className="font-mono text-xs"
            />
            <Button onClick={() => handleScannerOpen(false)}>
              {t('base.action.done') || 'Done'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
