import React from 'react'
import { Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useViewData } from '../shared/useViewData'

/**
 * BoxView — Notion-style large detail cards. Different from Gallery in
 * that text content dominates; cover image is optional. Three columns
 * on desktop, one on mobile.
 *
 *   definition.headerField      — card title
 *   definition.descriptionField — secondary text
 *   definition.coverField       — image URL (optional)
 *   definition.metaFields       — array of small fields shown as badges
 */
interface Props { definition: any; token: string; onNavigate?: (target: 'list' | 'form', id?: string) => void }

export const BoxView: React.FC<Props> = ({ definition, token, onNavigate }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>

  const headerField = definition?.headerField || 'name'
  const descriptionField = definition?.descriptionField || 'description'
  const coverField = definition?.coverField || 'primaryPhotoUrl'
  const metaFields: string[] = definition?.metaFields || []

  return (
    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-auto">
      {rows.length === 0 && <div className="col-span-full text-center py-12 text-sm text-muted-foreground">No items</div>}
      {rows.map((r) => (
        <Card
          key={r.id || JSON.stringify(r).slice(0, 32)}
          className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => onNavigate?.('form', r.id)}
        >
          {r[coverField] && <img src={r[coverField]} alt="" className="h-32 w-full object-cover" />}
          <div className="p-4 space-y-2">
            <div className="font-medium text-sm leading-snug">{r[headerField] || '—'}</div>
            {r[descriptionField] && <p className="text-xs text-muted-foreground line-clamp-3">{r[descriptionField]}</p>}
            {metaFields.length > 0 && (
              <div className="flex gap-1 flex-wrap pt-1">
                {metaFields.map((f) => r[f] != null && <Badge key={f} variant="secondary" className="text-[10px]">{String(r[f])}</Badge>)}
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
