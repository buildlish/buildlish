import type { VisualElement } from '../hooks/useDesignerStore'

interface DataFieldRendererProps {
  element: VisualElement
  scale: number
}

export function DataFieldRenderer({ element, scale }: DataFieldRendererProps) {
  const style = element.style || {}
  const fontSize = (style.fontSize || 10) * scale
  const binding = element.binding || 'record.field'
  const prefix = element.prefix || ''
  const suffix = element.suffix || ''

  // In designer, show binding placeholder
  const displayText = `${prefix}{{${binding}}}${suffix}`

  return (
    <div
      className="w-full h-full overflow-hidden select-none pointer-events-none"
      style={{
        fontFamily: style.fontFamily || 'Helvetica, Arial, sans-serif',
        fontSize,
        fontWeight: style.fontWeight || 'normal',
        fontStyle: style.fontStyle || 'normal',
        color: style.color || '#000',
        backgroundColor: style.backgroundColor || 'transparent',
        textAlign: (style.textAlign as any) || 'left',
        display: 'flex',
        alignItems: style.verticalAlign === 'middle' ? 'center'
          : style.verticalAlign === 'bottom' ? 'flex-end' : 'flex-start',
        padding: style.padding
          ? `${style.padding.top * scale}px ${style.padding.right * scale}px ${style.padding.bottom * scale}px ${style.padding.left * scale}px`
          : '1px 2px',
        opacity: style.opacity ?? 1,
        borderWidth: style.borderWidth ? style.borderWidth * scale : 0,
        borderColor: style.borderColor || 'transparent',
        borderStyle: style.borderStyle || 'solid',
        borderRadius: style.borderRadius ? style.borderRadius * scale : 0,
      }}
    >
      <span className="text-blue-600 bg-blue-50 px-1 rounded text-xs truncate"
        style={{ fontSize: Math.max(9, fontSize * 0.85) }}>
        {displayText}
      </span>
    </div>
  )
}
