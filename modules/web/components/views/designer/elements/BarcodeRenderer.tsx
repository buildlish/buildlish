import { BarcodeIcon, QrCodeIcon } from 'lucide-react'
import type { VisualElement } from '../hooks/useDesignerStore'

interface BarcodeRendererProps {
  element: VisualElement
  scale: number
}

export function BarcodeRenderer({ element, scale }: BarcodeRendererProps) {
  const isQR = element.type === 'qrcode'
  const Icon = isQR ? QrCodeIcon : BarcodeIcon
  const label = isQR ? 'QR Code' : `Barcode (${element.barcodeType || 'code128'})`

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-muted/20 border border-dashed border-muted-foreground/30 rounded select-none pointer-events-none">
      <Icon className="text-muted-foreground/60" style={{ width: 24 * scale, height: 24 * scale }} />
      <span className="text-muted-foreground/50 mt-1" style={{ fontSize: 8 * scale }}>
        {label}
      </span>
      {element.binding && (
        <span className="text-blue-500/60" style={{ fontSize: 7 * scale }}>
          {`{{${element.binding}}}`}
        </span>
      )}
    </div>
  )
}
