import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { useViewData } from '../shared/useViewData'

/**
 * OrgChartView — vertical hierarchy of cards with avatars + titles.
 *
 *   managerField   — self-FK pointing to parent record
 *   labelField     — node's primary label (name)
 *   subtitleField  — secondary text (job title / department)
 *   avatarField    — image URL (optional)
 */
interface Props { definition: any; token: string; onNavigate?: (target: 'list' | 'form', id?: string) => void }

interface Node { id: string; row: any; children: Node[] }

export const OrgChartView: React.FC<Props> = ({ definition, token, onNavigate }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const managerField = definition?.managerField || 'managerId'
  const labelField = definition?.labelField || 'name'
  const subtitleField = definition?.subtitleField || 'jobTitle'
  const avatarField = definition?.avatarField || 'avatarUrl'

  const roots = useMemo(() => buildTree(rows, managerField), [rows, managerField])

  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>
  if (roots.length === 0) return <C className="text-muted-foreground">No records</C>

  return (
    <div className="overflow-auto p-6">
      <div className="flex gap-8 justify-center min-w-fit">
        {roots.map((r) => (
          <NodeView key={r.id} node={r} labelField={labelField} subtitleField={subtitleField} avatarField={avatarField} onClick={(id) => onNavigate?.('form', id)} />
        ))}
      </div>
    </div>
  )
}

const NodeView: React.FC<{
  node: Node
  labelField: string
  subtitleField: string
  avatarField: string
  onClick: (id: string) => void
}> = ({ node, labelField, subtitleField, avatarField, onClick }) => {
  return (
    <div className="flex flex-col items-center gap-4">
      <Card
        className="px-4 py-3 cursor-pointer hover:shadow-md transition-shadow min-w-[180px]"
        onClick={() => onClick(node.id)}
      >
        <div className="flex flex-col items-center text-center gap-2">
          <Avatar className="h-12 w-12">
            {node.row[avatarField] && <AvatarImage src={node.row[avatarField]} />}
            <AvatarFallback>{String(node.row[labelField] || '?').slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="text-sm font-medium">{node.row[labelField] || '—'}</div>
          {node.row[subtitleField] && <div className="text-xs text-muted-foreground">{node.row[subtitleField]}</div>}
        </div>
      </Card>
      {node.children.length > 0 && (
        <>
          <div className="w-px h-6 bg-border" />
          <div className="flex gap-8 relative">
            <div className="absolute top-0 left-[10%] right-[10%] h-px bg-border" />
            {node.children.map((c) => (
              <NodeView key={c.id} node={c} labelField={labelField} subtitleField={subtitleField} avatarField={avatarField} onClick={onClick} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function buildTree(rows: any[], parentField: string): Node[] {
  const byId = new Map<string, Node>()
  for (const r of rows) {
    if (r?.id) byId.set(r.id, { id: r.id, row: r, children: [] })
  }
  const roots: Node[] = []
  for (const node of byId.values()) {
    const parentId = node.row[parentField]
    if (parentId && byId.has(parentId)) byId.get(parentId)!.children.push(node)
    else roots.push(node)
  }
  return roots
}
function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
