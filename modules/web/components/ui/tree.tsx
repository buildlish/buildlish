import * as React from "react"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export interface TreeNode {
  id: string
  label: string
  icon?: React.ReactNode
  children?: TreeNode[]
}

export interface TreeProps {
  data: TreeNode[]
  selectedKey?: string
  expandedKeys?: string[]
  onSelect?: (id: string) => void
  onExpandedChange?: (keys: string[]) => void
  className?: string
}

function Tree({
  data,
  selectedKey,
  expandedKeys: controlledExpanded,
  onSelect,
  onExpandedChange,
  className,
}: TreeProps) {
  const [internalExpanded, setInternalExpanded] = React.useState<string[]>([])
  const expanded = controlledExpanded ?? internalExpanded

  const toggleExpand = (id: string) => {
    const next = expanded.includes(id)
      ? expanded.filter((k) => k !== id)
      : [...expanded, id]
    if (onExpandedChange) {
      onExpandedChange(next)
    } else {
      setInternalExpanded(next)
    }
  }

  return (
    <div className={cn("text-sm", className)} role="tree">
      {data.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          depth={0}
          selectedKey={selectedKey}
          expandedKeys={expanded}
          onSelect={onSelect}
          onToggle={toggleExpand}
        />
      ))}
    </div>
  )
}
Tree.displayName = "Tree"

interface TreeItemProps {
  node: TreeNode
  depth: number
  selectedKey?: string
  expandedKeys: string[]
  onSelect?: (id: string) => void
  onToggle: (id: string) => void
}

function TreeItem({
  node,
  depth,
  selectedKey,
  expandedKeys,
  onSelect,
  onToggle,
}: TreeItemProps) {
  const hasChildren = node.children && node.children.length > 0
  const isExpanded = expandedKeys.includes(node.id)
  const isSelected = selectedKey === node.id

  return (
    <div role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div
        className={cn(
          "flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer transition-colors duration-150 hover:bg-accent",
          isSelected && "bg-primary/5 text-primary font-medium"
        )}
        style={{ paddingInlineStart: `${depth * 16 + 8}px` }}
        onClick={() => onSelect?.(node.id)}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggle(node.id)
            }}
            className="shrink-0 rounded p-0.5 hover:bg-accent"
          >
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                isExpanded && "rotate-90"
              )}
            />
          </button>
        ) : (
          <span className="w-[18px] shrink-0" />
        )}
        {node.icon && <span className="shrink-0">{node.icon}</span>}
        <span className="truncate">{node.label}</span>
      </div>
      {hasChildren && isExpanded && (
        <div role="group">
          {node.children!.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedKey={selectedKey}
              expandedKeys={expandedKeys}
              onSelect={onSelect}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export { Tree }
