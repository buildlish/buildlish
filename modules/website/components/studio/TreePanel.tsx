'use client'

import { useMemo } from 'react'
import type { WebNodeData } from '@/lib/api'

interface TreePanelProps {
  nodes: WebNodeData[]
  rootNodeId: string | null
  selectedNodeId: string | null
  onSelect: (id: string) => void
}

interface TreeItem extends WebNodeData {
  children: TreeItem[]
}

export function TreePanel({ nodes, rootNodeId, selectedNodeId, onSelect }: TreePanelProps) {
  const { roots, byId } = useMemo(() => {
    const byId = new Map<string, TreeItem>()
    for (const n of nodes) byId.set(n.id, { ...n, children: [] })
    const roots: TreeItem[] = []
    for (const n of byId.values()) {
      if (n.parentId && byId.has(n.parentId)) byId.get(n.parentId)!.children.push(n)
      else roots.push(n)
    }
    const sortFn = (a: TreeItem, b: TreeItem) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    for (const n of byId.values()) n.children.sort(sortFn)
    roots.sort(sortFn)
    return { roots, byId }
  }, [nodes])

  const root = rootNodeId ? byId.get(rootNodeId) : roots[0]

  return (
    <div style={{ padding: 12 }}>
      <h3 style={{ margin: 0, marginBottom: 12, fontSize: 11, textTransform: 'uppercase', color: '#64748b', letterSpacing: 1 }}>
        Tree
      </h3>
      {root ? (
        <TreeNode node={root} depth={0} selectedNodeId={selectedNodeId} onSelect={onSelect} />
      ) : (
        <p style={{ color: '#64748b', fontSize: 12 }}>No nodes on this page yet. Use the AI panel to generate one.</p>
      )}
    </div>
  )
}

function TreeNode({
  node,
  depth,
  selectedNodeId,
  onSelect,
}: {
  node: TreeItem
  depth: number
  selectedNodeId: string | null
  onSelect: (id: string) => void
}) {
  const isSelected = node.id === selectedNodeId
  const label = node.name || node.tag || node.nodeType
  const icon = iconFor(node.nodeType)
  return (
    <div>
      <div
        onClick={() => onSelect(node.id)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          paddingLeft: 8 + depth * 14,
          borderRadius: 4,
          cursor: 'pointer',
          background: isSelected ? '#1e40af33' : 'transparent',
          color: isSelected ? '#dbeafe' : '#cbd5e1',
          fontSize: 12,
          fontWeight: isSelected ? 600 : 400,
        }}
      >
        <span style={{ width: 16, color: '#64748b' }}>{icon}</span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        {node.hidden && <span style={{ color: '#64748b', fontSize: 10 }}>hidden</span>}
      </div>
      {node.children.map((child) => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedNodeId={selectedNodeId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function iconFor(t: string): string {
  switch (t) {
    case 'element': return '▢'
    case 'component': return '◆'
    case 'slot': return '◇'
    case 'text': return 'T'
    case 'block': return '▦'
    case 'collection': return '⛁'
    case 'code': return '<>'
    default: return '·'
  }
}
