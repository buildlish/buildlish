import type { WebNodeData } from '@/lib/api'

export interface NodeTreeNode extends WebNodeData {
  children: NodeTreeNode[]
}

/**
 * Convert a flat list of WebNodes into a tree keyed on parentId.
 * Returns the root nodes (parentId === null/undefined) and a lookup by id.
 */
export function buildNodeTree(flat: WebNodeData[]): {
  roots: NodeTreeNode[]
  byId: Map<string, NodeTreeNode>
} {
  const byId = new Map<string, NodeTreeNode>()
  for (const n of flat) {
    byId.set(n.id, { ...n, children: [] })
  }

  const roots: NodeTreeNode[] = []
  for (const n of byId.values()) {
    if (n.parentId && byId.has(n.parentId)) {
      byId.get(n.parentId)!.children.push(n)
    } else {
      roots.push(n)
    }
  }

  // Stable sort children by sortOrder
  const sortFn = (a: NodeTreeNode, b: NodeTreeNode) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  roots.sort(sortFn)
  for (const n of byId.values()) n.children.sort(sortFn)

  return { roots, byId }
}

/** Find a specific node by id from the assembled tree (or return null). */
export function getNode(byId: Map<string, NodeTreeNode>, id: string | null | undefined): NodeTreeNode | null {
  if (!id) return null
  return byId.get(id) ?? null
}
