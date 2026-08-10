import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../shared/EmptyState'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Plus,
  Pencil,
  Trash2,
  GripVertical,
  Check,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import type { SearchParams } from '@/lib/searchApi'
import { toast } from 'sonner'
import { renderField as renderFieldShared } from '../fields'
import { useModelSearch } from '@/hooks/useModelQuery'
import { useCreateRecord, useDeleteRecord, useUpdateRecord } from '@/hooks/useModelMutations'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TreeViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

interface TreeNode {
  record: any
  children: TreeNode[]
  depth: number
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SYSTEM_FIELDS = [
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId',
]

const INDENT_PX = 24
const FETCH_LIMIT = 1000

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve the parent-field name from definition or fall back to conventions. */
function resolveParentField(definition: any): string {
  if (definition.parentField) return definition.parentField
  return 'parent_id'
}

/** Resolve a display title field — the first text-like field in the definition. */
function resolveTitleField(definition: any): string {
  if (definition.titleField) return definition.titleField
  const fields = definition.fields || {}
  // Prefer 'name', then 'title', then first string-ish field
  if (fields.name) return 'name'
  if (fields.title) return 'title'
  for (const [key, def] of Object.entries<any>(fields)) {
    if (SYSTEM_FIELDS.includes(key)) continue
    if (['char', 'string', 'varchar', 'text'].includes(def.type)) return key
  }
  return 'name'
}

/** Get a record's display value for a given field. */
function getDisplayValue(record: any, field: string): string {
  const val = record?.[field]
  if (val === null || val === undefined) return ''
  if (typeof val === 'object' && val.name) return val.name
  return String(val)
}

/** Collect all descendant IDs of a node (used to prevent dropping on self or children). */
function collectDescendantIds(node: TreeNode): Set<string> {
  const ids = new Set<string>()
  const stack = [...node.children]
  while (stack.length) {
    const child = stack.pop()!
    ids.add(String(child.record.id))
    stack.push(...child.children)
  }
  return ids
}

// ---------------------------------------------------------------------------
// Tree building
// ---------------------------------------------------------------------------

function buildTree(
  records: any[],
  parentField: string,
  orderField: string,
): TreeNode[] {
  const map = new Map<string, TreeNode>()
  const roots: TreeNode[] = []

  // Create node map
  for (const rec of records) {
    map.set(String(rec.id), { record: rec, children: [], depth: 0 })
  }

  // Build hierarchy
  for (const rec of records) {
    const node = map.get(String(rec.id))!
    const parentVal = rec[parentField]
    const parentId = typeof parentVal === 'object' && parentVal !== null
      ? parentVal.id
      : parentVal

    if (parentId && map.has(String(parentId))) {
      map.get(String(parentId))!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  // Sort children recursively & assign depths
  const sortFn = (a: TreeNode, b: TreeNode) => {
    const aVal = a.record[orderField]
    const bVal = b.record[orderField]
    if (aVal == null && bVal == null) return 0
    if (aVal == null) return 1
    if (bVal == null) return -1
    if (typeof aVal === 'number' && typeof bVal === 'number') return aVal - bVal
    return String(aVal).localeCompare(String(bVal))
  }

  function assignDepths(nodes: TreeNode[], depth: number) {
    nodes.sort(sortFn)
    for (const node of nodes) {
      node.depth = depth
      assignDepths(node.children, depth + 1)
    }
  }

  assignDepths(roots, 0)
  return roots
}

/** Flatten the tree for table rendering (depth-first). */
function flattenTree(
  nodes: TreeNode[],
  expandedKeys: Set<string>,
): TreeNode[] {
  const result: TreeNode[] = []
  const stack = [...nodes].reverse()
  while (stack.length) {
    const node = stack.pop()!
    result.push(node)
    if (expandedKeys.has(String(node.record.id)) && node.children.length > 0) {
      // Push children in reverse so they come out in correct order
      for (let i = node.children.length - 1; i >= 0; i--) {
        const child = node.children[i]
        if (child) stack.push(child)
      }
    }
  }
  return result
}

/** Collect all node IDs at depth <= maxDepth. */
function collectIdsAtDepth(nodes: TreeNode[], maxDepth: number): Set<string> {
  const ids = new Set<string>()
  const stack = [...nodes]
  while (stack.length) {
    const node = stack.pop()!
    if (node.depth < maxDepth && node.children.length > 0) {
      ids.add(String(node.record.id))
      stack.push(...node.children)
    }
  }
  return ids
}

/** Collect ALL node IDs that have children. */
function collectAllParentIds(nodes: TreeNode[]): Set<string> {
  const ids = new Set<string>()
  const stack = [...nodes]
  while (stack.length) {
    const node = stack.pop()!
    if (node.children.length > 0) {
      ids.add(String(node.record.id))
      stack.push(...node.children)
    }
  }
  return ids
}

/**
 * Filter tree by search term, keeping parent chains visible.
 * Returns { filteredTree, matchedParentIds }.
 */
function filterTree(
  nodes: TreeNode[],
  term: string,
  titleField: string,
): { filtered: TreeNode[]; expandIds: Set<string> } {
  const lower = term.toLowerCase()
  const expandIds = new Set<string>()

  function matches(node: TreeNode): boolean {
    const display = getDisplayValue(node.record, titleField)
    return display.toLowerCase().includes(lower)
  }

  function filterNodes(nodes: TreeNode[]): TreeNode[] {
    const result: TreeNode[] = []
    for (const node of nodes) {
      const selfMatch = matches(node)
      const filteredChildren = filterNodes(node.children)

      if (selfMatch || filteredChildren.length > 0) {
        const cloned: TreeNode = {
          record: node.record,
          children: filteredChildren,
          depth: node.depth,
        }
        result.push(cloned)
        if (filteredChildren.length > 0) {
          expandIds.add(String(node.record.id))
        }
      }
    }
    return result
  }

  return { filtered: filterNodes(nodes), expandIds }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const TreeView: React.FC<TreeViewProps> = ({
  definition,
  token,
  onNavigate,
  searchParams,
}) => {
  const { t } = useTranslation()

  // React-query data fetching
  const { data: queryResult, isLoading: loading } = useModelSearch({
    model: definition.model,
    token,
    searchParams,
    limit: FETCH_LIMIT,
  })
  const records = queryResult?.data || []

  // Mutation hooks
  const createMutation = useCreateRecord({ model: definition.model, token })
  const deleteMutation = useDeleteRecord({ model: definition.model, token })
  const updateMutation = useUpdateRecord({ model: definition.model, token })

  // State
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [createParentId, setCreateParentId] = useState<string | null>(null)
  const [createFormState, setCreateFormState] = useState<Record<string, any>>({})
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

  const parentField = useMemo(() => resolveParentField(definition), [definition])
  const titleField = useMemo(() => resolveTitleField(definition), [definition])
  const orderField = useMemo(
    () => (definition.orderBy && definition.orderBy[0]) || titleField,
    [definition, titleField],
  )

  // Build a stable reference to the full node map (for drag-drop descendant checks)
  const nodeMapRef = useRef<Map<string, TreeNode>>(new Map())

  // ---------------------------------------------------------------------------
  // Tree computation
  // ---------------------------------------------------------------------------

  const tree = useMemo(
    () => buildTree(records, parentField, orderField),
    [records, parentField, orderField],
  )

  // Populate nodeMapRef
  useEffect(() => {
    const map = new Map<string, TreeNode>()
    const stack = [...tree]
    while (stack.length) {
      const node = stack.pop()!
      map.set(String(node.record.id), node)
      stack.push(...node.children)
    }
    nodeMapRef.current = map
  }, [tree])

  // Initially expand first 2 levels
  useEffect(() => {
    if (tree.length > 0) {
      setExpandedKeys(collectIdsAtDepth(tree, 2))
    }
  }, [tree])

  // Apply search filter
  const { displayTree, effectiveExpanded } = useMemo(() => {
    const searchTerm = searchParams?.search
    if (!searchTerm?.trim()) {
      return { displayTree: tree, effectiveExpanded: expandedKeys }
    }
    const { filtered, expandIds } = filterTree(tree, searchTerm.trim(), titleField)
    // Merge user expanded + search forced
    const merged = new Set(expandedKeys)
    for (const id of expandIds) merged.add(id)
    return { displayTree: filtered, effectiveExpanded: merged }
  }, [tree, searchParams?.search, titleField, expandedKeys])

  const flatNodes = useMemo(
    () => flattenTree(displayTree, effectiveExpanded),
    [displayTree, effectiveExpanded],
  )

  // ---------------------------------------------------------------------------
  // Expand / Collapse
  // ---------------------------------------------------------------------------

  const toggleExpand = useCallback((id: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const expandAll = useCallback(() => {
    setExpandedKeys(collectAllParentIds(displayTree))
  }, [displayTree])

  const collapseAll = useCallback(() => {
    setExpandedKeys(new Set())
  }, [])

  // ---------------------------------------------------------------------------
  // Delete
  // ---------------------------------------------------------------------------

  const handleDelete = useCallback((record: any) => {
    setDeleteTarget(record)
    setShowDeleteConfirm(true)
  }, [])

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      toast.success(t('base.msg.record_deleted'))
    } catch {
      // mutation hook shows toast on error
    } finally {
      setShowDeleteConfirm(false)
      setDeleteTarget(null)
    }
  }, [deleteTarget, deleteMutation, t])

  // ---------------------------------------------------------------------------
  // Create child dialog
  // ---------------------------------------------------------------------------

  const openCreateDialog = useCallback((parentId?: string | null) => {
    const initial: Record<string, any> = {}
    if (parentId) initial[parentField] = parentId
    setCreateParentId(parentId ?? null)
    setCreateFormState(initial)
    setShowCreateDialog(true)
  }, [parentField])

  const handleCreateSubmit = useCallback(async () => {
    const submitData: Record<string, any> = {}
    const fields = definition.fields || {}

    for (const [fieldName, fieldDef] of Object.entries<any>(fields)) {
      if (SYSTEM_FIELDS.includes(fieldName)) continue
      const value = createFormState[fieldName]
      if (value !== undefined && value !== null && value !== '') {
        submitData[fieldName] = value
      } else if (fieldDef.type === 'boolean') {
        submitData[fieldName] = !!value
      }
    }

    // Ensure parent field is set
    if (createParentId) {
      submitData[parentField] = createParentId
    }

    try {
      await createMutation.mutateAsync(submitData)
      toast.success(t('base.msg.record_created'))
      setShowCreateDialog(false)
      setCreateFormState({})
      setCreateParentId(null)
    } catch {
      // mutation hook shows toast on error
    }
  }, [createFormState, createParentId, parentField, definition, createMutation, t])

  const handleCreateFieldChange = useCallback((fieldName: string, value: any) => {
    setCreateFormState((prev) => ({ ...prev, [fieldName]: value }))
  }, [])

  // ---------------------------------------------------------------------------
  // Drag & drop reparent
  // ---------------------------------------------------------------------------

  const dragEnabled = definition.dragReparent !== false

  const handleDragStart = useCallback(
    (e: React.DragEvent, id: string) => {
      if (!dragEnabled) return
      setDraggedId(id)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', id)
    },
    [dragEnabled],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent, targetId: string) => {
      if (!dragEnabled || !draggedId) return
      if (draggedId === targetId) return

      // Prevent dropping on self or descendants
      const draggedNode = nodeMapRef.current.get(draggedId)
      if (draggedNode) {
        const descendants = collectDescendantIds(draggedNode)
        if (descendants.has(targetId)) return
      }

      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      setDropTargetId(targetId)
    },
    [dragEnabled, draggedId],
  )

  const handleDragLeave = useCallback(() => {
    setDropTargetId(null)
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent, targetId: string) => {
      e.preventDefault()
      if (!dragEnabled || !draggedId || draggedId === targetId) {
        setDraggedId(null)
        setDropTargetId(null)
        return
      }

      // Verify not dropping on descendant
      const draggedNode = nodeMapRef.current.get(draggedId)
      if (draggedNode) {
        const descendants = collectDescendantIds(draggedNode)
        if (descendants.has(targetId)) {
          setDraggedId(null)
          setDropTargetId(null)
          return
        }
      }

      try {
        await updateMutation.mutateAsync({ id: draggedId, data: { [parentField]: targetId } })
        toast.success(t('base.msg.record_updated'))
        // Expand the target so the moved node is visible
        setExpandedKeys((prev) => {
          const next = new Set(prev)
          next.add(targetId)
          return next
        })
      } catch {
        // mutation hook shows toast on error
      } finally {
        setDraggedId(null)
        setDropTargetId(null)
      }
    },
    [dragEnabled, draggedId, parentField, definition.model, token, t],
  )

  const handleDragEnd = useCallback(() => {
    setDraggedId(null)
    setDropTargetId(null)
  }, [])

  // ---------------------------------------------------------------------------
  // Field rendering helpers
  // ---------------------------------------------------------------------------

  const fieldEntries = useMemo(() => {
    const fields = definition.fields || {}
    return Object.entries<any>(fields).filter(
      ([key]) => !SYSTEM_FIELDS.includes(key) && key !== titleField && key !== parentField,
    )
  }, [definition.fields, titleField, parentField])

  const renderCellValue = useCallback(
    (record: any, fieldName: string, fieldDef: any) => {
      const value = fieldName.includes('.')
        ? fieldName.split('.').reduce((obj: any, key: string) => obj?.[key], record)
        : record[fieldName]

      if (value === null || value === undefined) return <span className="text-muted-foreground">-</span>

      // Image widget
      if (fieldDef.widget === 'image' && value) {
        return <img src={value} alt="" className="h-6 w-6 rounded object-cover" />
      }

      switch (fieldDef.type) {
        case 'boolean':
          return value ? (
            <Check className="h-4 w-4 text-green-600" />
          ) : (
            <X className="h-4 w-4 text-muted-foreground" />
          )

        case 'selection':
        case 'enum': {
          const options = fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])
          const option = options.find((s: any[]) => s[0] === value)
          const label = option?.[1] || value
          return <Badge variant={getBadgeVariant(value)}>{label}</Badge>
        }

        case 'datetime':
          return new Date(value).toLocaleString()

        case 'date':
          return new Date(value).toLocaleDateString()

        case 'many2one':
        case 'relation':
          if (typeof value === 'object' && value !== null && value.name) return value.name
          return String(value)

        default:
          if (typeof value === 'object' && value !== null && value.name) return value.name
          return String(value)
      }
    },
    [],
  )

  // ---------------------------------------------------------------------------
  // Create form field rendering
  // ---------------------------------------------------------------------------

  const renderCreateFormFields = useCallback(() => {
    const fields = definition.fields || {}
    const editableFields = Object.entries<any>(fields).filter(
      ([key, def]) =>
        !SYSTEM_FIELDS.includes(key) &&
        key !== 'id' &&
        !def.readonly &&
        !def.compute,
    )

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto px-1">
        {editableFields.map(([fieldName, fieldDef]) => {
          // For parent field, show as read-only when pre-filled
          if (fieldName === parentField && createParentId) {
            const parentRecord = records.find((r) => String(r.id) === createParentId)
            return (
              <div key={fieldName} className="space-y-2">
                <Label>{fieldDef.string || fieldName}</Label>
                <Input
                  value={parentRecord ? getDisplayValue(parentRecord, titleField) : createParentId}
                  disabled
                />
              </div>
            )
          }

          return (
            <div key={fieldName}>
              {renderFieldShared({
                fieldName,
                fieldDef,
                value: createFormState[fieldName],
                onChange: (val: any) => handleCreateFieldChange(fieldName, val),
                token,
                formData: createFormState,
              })}
            </div>
          )
        })}
      </div>
    )
  }, [
    definition.fields,
    parentField,
    createParentId,
    createFormState,
    handleCreateFieldChange,
    records,
    titleField,
    token,
  ])

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-3">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Skeleton className="h-4 w-32" /></TableHead>
                {fieldEntries.slice(0, 3).map(([key]) => (
                  <TableHead key={key}><Skeleton className="h-4 w-24" /></TableHead>
                ))}
                <TableHead><Skeleton className="h-4 w-20" /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <div className="flex items-center gap-2" style={{ paddingLeft: (i % 3) * INDENT_PX }}>
                      <Skeleton className="h-4 w-4" />
                      <Skeleton className="h-4 w-36" />
                    </div>
                  </TableCell>
                  {fieldEntries.slice(0, 3).map(([key]) => (
                    <TableCell key={key}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2 mb-3">
        <Button variant="outline" size="sm" onClick={expandAll}>
          <ChevronsDown className="h-4 w-4 me-1" />
          {t('base.tree.expand_all')}
        </Button>
        <Button variant="outline" size="sm" onClick={collapseAll}>
          <ChevronsUp className="h-4 w-4 me-1" />
          {t('base.tree.collapse_all')}
        </Button>
        {definition.create !== false && (
          <Button size="sm" onClick={() => openCreateDialog()}>
            <Plus className="h-4 w-4 me-1" />
            {t('base.action.create')}
          </Button>
        )}
        <span className="text-sm text-muted-foreground ms-auto">
          {t('base.tree.record_count', { count: String(records.length) })}
        </span>
      </div>

      {/* Table */}
      <div className="rounded-lg border overflow-x-auto">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow>
              {dragEnabled && <TableHead className="w-8" />}
              <TableHead>
                {definition.fields?.[titleField]?.string || titleField}
              </TableHead>
              {fieldEntries.map(([fieldName, fieldDef]) => (
                <TableHead key={fieldName}>{fieldDef.string || fieldName}</TableHead>
              ))}
              {(definition.edit !== false || definition.delete !== false) && (
                <TableHead className="text-end w-32">
                  {t('base.view.actions')}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {flatNodes.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={
                    (dragEnabled ? 1 : 0) +
                    1 +
                    fieldEntries.length +
                    (definition.edit !== false || definition.delete !== false ? 1 : 0)
                  }
                  className="p-0"
                >
                  <EmptyState
                    type={searchParams?.search?.trim() ? 'no_filter' : 'no_data'}
                    className="py-12"
                    action={!searchParams?.search?.trim() && definition.create !== false ? {
                      label: t('base.action.create'),
                      onClick: () => openCreateDialog(),
                      icon: <Plus className="h-4 w-4" />,
                    } : undefined}
                  />
                </TableCell>
              </TableRow>
            ) : (
              flatNodes.map((node) => {
                const record = node.record
                const id = String(record.id)
                const hasChildren = node.children.length > 0
                const isExpanded = effectiveExpanded.has(id)
                const isDragTarget = dropTargetId === id
                const isDragged = draggedId === id

                return (
                  <TableRow
                    key={id}
                    className={cn(
                      onNavigate && 'cursor-pointer',
                      isDragTarget && 'bg-primary/10 outline outline-2 outline-primary/40',
                      isDragged && 'opacity-40',
                    )}
                    draggable={dragEnabled}
                    onDragStart={(e) => handleDragStart(e, id)}
                    onDragOver={(e) => handleDragOver(e, id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => onNavigate?.('form', id)}
                  >
                    {/* Drag handle */}
                    {dragEnabled && (
                      <TableCell
                        className="w-8 px-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                      </TableCell>
                    )}

                    {/* Title column with indent + chevron */}
                    <TableCell>
                      <div
                        className="flex items-center gap-1"
                        style={{ paddingInlineStart: node.depth * INDENT_PX }}
                      >
                        <button
                          type="button"
                          className={cn(
                            'flex items-center justify-center h-6 w-6 rounded-sm hover:bg-muted transition-colors shrink-0',
                            !hasChildren && 'invisible',
                          )}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleExpand(id)
                          }}
                          tabIndex={-1}
                        >
                          <ChevronRight
                            className={cn(
                              'h-4 w-4 transition-transform duration-150',
                              isExpanded && 'rotate-90',
                            )}
                          />
                        </button>
                        <span className="truncate font-medium">
                          {getDisplayValue(record, titleField) || (
                            <span className="text-muted-foreground italic">
                              {t('base.field.untitled')}
                            </span>
                          )}
                        </span>
                      </div>
                    </TableCell>

                    {/* Other field columns */}
                    {fieldEntries.map(([fieldName, fieldDef]) => (
                      <TableCell key={fieldName}>
                        {renderCellValue(record, fieldName, fieldDef)}
                      </TableCell>
                    ))}

                    {/* Action buttons */}
                    {(definition.edit !== false || definition.delete !== false) && (
                      <TableCell>
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {definition.edit !== false && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => onNavigate?.('form', id)}
                              title={t('base.action.edit')}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {definition.create !== false && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => openCreateDialog(id)}
                              title={t('base.tree.add_child')}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {definition.delete !== false && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => handleDelete(record)}
                              title={t('base.action.delete')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('base.dialog.delete_title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_delete')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setShowDeleteConfirm(false)
                setDeleteTarget(null)
              }}
            >
              {t('base.action.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('base.action.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create / Add Child Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent
          className="sm:max-w-2xl"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>
              {createParentId
                ? (t('base.tree.add_child_to', {
                    parent: (() => {
                      const parentRec = records.find((r) => String(r.id) === createParentId)
                      return parentRec ? getDisplayValue(parentRec, titleField) : ''
                    })(),
                  }))
                : t('base.dialog.create_new', { name: definition.name || '' })}
            </DialogTitle>
          </DialogHeader>
          {renderCreateFormFields()}
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false)
                setCreateFormState({})
                setCreateParentId(null)
              }}
            >
              {t('base.action.cancel')}
            </Button>
            <Button type="button" onClick={handleCreateSubmit}>
              {t('base.action.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Badge variant helper (matches ListView convention)
// ---------------------------------------------------------------------------

function getBadgeVariant(
  status: string,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'active':
    case 'approved':
    case 'done':
    case 'installed':
      return 'default'
    case 'inactive':
    case 'draft':
    case 'available':
      return 'secondary'
    case 'suspended':
    case 'blocked':
    case 'cancelled':
    case 'rejected':
    case 'disabled':
      return 'destructive'
    case 'updating':
      return 'outline'
    default:
      return 'outline'
  }
}
