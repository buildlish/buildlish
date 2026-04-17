import { ImageIcon } from 'lucide-react'
import type { VisualElement } from '../hooks/useDesignerStore'

interface ImageRendererProps {
  element: VisualElement
  scale: number
}

export function ImageRenderer({ element, scale }: ImageRendererProps) {
  const hasImage = element.source === 'static' && element.staticUrl

  if (hasImage) {
    return (
      <img
        src={element.staticUrl}
        alt="Template image"
        className="w-full h-full pointer-events-none select-none"
        style={{
          objectFit: element.fit === 'contain' ? 'contain' : 'cover',
          borderRadius: element.style?.borderRadius ? element.style.borderRadius * scale : 0,
          opacity: element.style?.opacity ?? 1,
        }}
        draggable={false}
      />
    )
  }

  // Placeholder for data-bound images
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-muted/30 border border-dashed border-muted-foreground/30 rounded select-none pointer-events-none">
      <ImageIcon className="text-muted-foreground/50" style={{ width: 24 * scale, height: 24 * scale }} />
      <span className="text-muted-foreground/50 mt-1" style={{ fontSize: 9 * scale }}>
        {element.binding ? `{{${element.binding}}}` : 'Image'}
      </span>
    </div>
  )
}
