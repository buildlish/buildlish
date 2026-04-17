import { TableIcon } from 'lucide-react'
import type { VisualElement, DataTableColumn } from '../hooks/useDesignerStore'

interface DataTableRendererProps {
  element: VisualElement
  scale: number
}

export function DataTableRenderer({ element, scale }: DataTableRendererProps) {
  const columns: DataTableColumn[] = element.columns || []
  const fontSize = (element.style?.fontSize || 9) * scale
  const headerBg = element.headerStyle?.backgroundColor || '#f3f4f6'

  if (columns.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-muted/20 border border-dashed border-muted-foreground/30 rounded select-none pointer-events-none">
        <TableIcon className="text-muted-foreground/50" style={{ width: 20 * scale, height: 20 * scale }} />
        <span className="text-muted-foreground/50 mt-1" style={{ fontSize: 9 * scale }}>
          Data Table — {element.source || 'no source'}
        </span>
      </div>
    )
  }

  // Render a preview table with columns
  const sampleRows = 3

  return (
    <div className="w-full h-full overflow-hidden select-none pointer-events-none" style={{ fontSize }}>
      <table className="w-full border-collapse" style={{ tableLayout: 'fixed' }}>
        <thead>
          <tr>
            {element.showRowNumbers && (
              <th style={{ width: 24 * scale, backgroundColor: headerBg, padding: `${2 * scale}px`, fontWeight: 'bold', textAlign: 'center', borderBottom: '1px solid #d1d5db' }}>
                #
              </th>
            )}
            {columns.map((col, i) => (
              <th key={i} style={{
                width: `${col.width}%`,
                backgroundColor: headerBg,
                padding: `${2 * scale}px ${4 * scale}px`,
                fontWeight: 'bold',
                textAlign: col.align || 'left',
                borderBottom: '1px solid #d1d5db',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: sampleRows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {element.showRowNumbers && (
                <td style={{
                  padding: `${2 * scale}px`,
                  textAlign: 'center',
                  color: '#9ca3af',
                  borderBottom: '1px solid #e5e7eb',
                  backgroundColor: element.alternateRowColor && rowIdx % 2 === 1 ? element.alternateRowColor : undefined,
                }}>
                  {rowIdx + 1}
                </td>
              )}
              {columns.map((col, colIdx) => (
                <td key={colIdx} style={{
                  padding: `${2 * scale}px ${4 * scale}px`,
                  textAlign: col.align || (col.format === 'currency' || col.format === 'number' ? 'right' : 'left'),
                  borderBottom: '1px solid #e5e7eb',
                  color: '#9ca3af',
                  backgroundColor: element.alternateRowColor && rowIdx % 2 === 1 ? element.alternateRowColor : undefined,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {col.format === 'currency' ? '0.00' : col.format === 'number' ? '0' : 'xxx'}
                </td>
              ))}
            </tr>
          ))}
          {/* Aggregate row */}
          {columns.some(c => c.aggregate) && (
            <tr>
              {element.showRowNumbers && <td style={{ borderTop: '2px solid #d1d5db' }} />}
              {columns.map((col, i) => (
                <td key={i} style={{
                  padding: `${2 * scale}px ${4 * scale}px`,
                  fontWeight: 'bold',
                  textAlign: 'right',
                  borderTop: '2px solid #d1d5db',
                  color: col.aggregate ? '#000' : 'transparent',
                }}>
                  {col.aggregate ? `[${col.aggregate}]` : ''}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
