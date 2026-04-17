import type { VisualElement } from '../hooks/useDesignerStore'

interface TextRendererProps {
  element: VisualElement
  scale: number
}

export function TextRenderer({ element, scale }: TextRendererProps) {
  const style = element.style || {}
  const fontSize = (style.fontSize || 10) * scale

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
        lineHeight: 1.3,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      <span>{element.content || 'Text'}</span>
    </div>
  )
}
