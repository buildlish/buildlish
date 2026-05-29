import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { GripVertical, Plus, Pencil, Trash2, ChevronRight, ChevronDown, Menu as MenuIcon, Eye, EyeOff, FolderOpen, FileText } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useMakerStore } from '../../hooks/useMakerStore'
import { MakerToolbar } from './MakerToolbar'
import { toast } from 'sonner'

interface MenuItem {
  id: string
  name: string
  code: string
  icon?: string
  type?: string
  model?: string
  view_type?: string
  view_id?: string
  action_type?: string
  url?: string
  target?: string
  sequence: number
  parent_id?: string | null
  app_id?: string
  is_active?: boolean
  is_visible?: boolean
  description?: string
  metadata?: Record<string, any>
  children?: MenuItem[]
}

interface AppItem {
  id: string
  name: string
  code: string
  icon?: string
  color?: string
}

interface MenuBuilderProps {
  token: string
}

function getIcon(iconName?: string): React.ElementType {
  if (!iconName) return MenuIcon
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || MenuIcon
}

// Build tree from flat list
function buildTree(items: MenuItem[]): MenuItem[] {
  const map = new Map<string, MenuItem>()
  const roots: MenuItem[] = []

  items.forEach((item) => {
    map.set(item.id, { ...item, children: [] })
  })

  map.forEach((item) => {
    if (item.parent_id && map.has(item.parent_id)) {
      const parent = map.get(item.parent_id)!
      parent.children!.push(item)
      parent.children!.sort((a, b) => a.sequence - b.sequence)
    } else {
      roots.push(item)
    }
  })

  roots.sort((a, b) => a.sequence - b.sequence)
  return roots
}

// Flatten tree back to flat list with updated sequences and parent_ids
function flattenTree(items: MenuItem[], parentId?: string | null): Array<{ id: string; sequence: number; parent_id: string | null }> {
  const result: Array<{ id: string; sequence: number; parent_id: string | null }> = []
  items.forEach((item, i) => {
    result.push({ id: item.id, sequence: (i + 1) * 10, parent_id: parentId || null })
    if (item.children && item.children.length > 0) {
      result.push(...flattenTree(item.children, item.id))
    }
  })
  return result
}

// Collect all flat menu items for parent dropdown (excluding self and descendants)
function collectFlatItems(items: MenuItem[], excludeId?: string): Array<{ id: string; name: string; depth: number }> {
  const result: Array<{ id: string; name: string; depth: number }> = []
  const walk = (list: MenuItem[], depth: number) => {
    for (const item of list) {
      if (item.id === excludeId) continue
      result.push({ id: item.id, name: item.name, depth })
      if (item.children && item.children.length > 0) {
        walk(item.children, depth + 1)
      }
    }
  }
  walk(items, 0)
  return result
}

export function MenuBuilder({ token }: MenuBuilderProps) {
  const [flatMenus, setFlatMenus] = useState<MenuItem[]>([])
  const [editDialog, setEditDialog] = useState(false)
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null)
  const [saving, setSaving] = useState(false)
  const [selectedAppId, setSelectedAppId] = useState<string>('')
  const [apps, setApps] = useState<AppItem[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const registeredModels = useMakerStore((s) => s.registeredModels)

  const menuTree = useMemo(() => buildTree(flatMenus), [flatMenus])

  // Load apps on mount
  useEffect(() => {
    const loadApps = async () => {
      try {
        const domain = encodeURIComponent(JSON.stringify([['status','=','installed'],['isActive','=',true],['application','=',true],['hidden','=',false]]))
        const res = await fetch(`/api/data/modules?limit=100&domain=${domain}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        const appList = (data.data || []).map((a: any) => ({
          id: a.id,
          name: a.name,
          code: a.code,
          icon: a.icon,
          color: a.color,
        }))
        setApps(appList)
        // Auto-select first app
        if (appList.length > 0 && !selectedAppId) {
          setSelectedAppId(appList[0].id)
        }
      } catch {
        toast.error('Failed to load apps')
      }
    }
    loadApps()
  }, [token])

  // Load menus when app changes
  useEffect(() => {
    if (selectedAppId) loadMenus()
  }, [selectedAppId])

  const loadMenus = async () => {
    try {
      const res = await fetch(`/api/maker/menus?appId=${selectedAppId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setFlatMenus(data.data || [])
        // Expand all parents by default
        const parentIds = new Set<string>()
        ;(data.data || []).forEach((m: any) => {
          if (m.parent_id) parentIds.add(m.parent_id)
        })
        setExpanded(parentIds)
      }
    } catch {
      toast.error('Failed to load menus')
    }
  }

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSaveItem = async () => {
    if (!editingItem || !editingItem.name || !editingItem.code) {
      toast.error('Name and Code are required')
      return
    }
    setSaving(true)
    try {
      const isNew = !editingItem.id
      const url = isNew ? '/api/maker/menus' : `/api/maker/menus/${editingItem.id}`
      const method = isNew ? 'POST' : 'PUT'

      const payload: any = {
        name: editingItem.name,
        code: editingItem.code,
        icon: editingItem.icon || null,
        type: editingItem.type || 'menu',
        model: editingItem.model || null,
        view_type: editingItem.view_type || null,
        view_id: editingItem.view_id || null,
        action_type: editingItem.action_type || null,
        url: editingItem.url || null,
        target: editingItem.target || null,
        sequence: editingItem.sequence || 10,
        parent_id: editingItem.parent_id || null,
        is_active: editingItem.is_active !== false,
        is_visible: editingItem.is_visible !== false,
        description: editingItem.description || null,
        metadata: editingItem.metadata || null,
      }

      if (isNew) {
        payload.app_id = selectedAppId
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isNew ? 'Menu item created' : 'Menu item updated')
        setEditDialog(false)
        setEditingItem(null)
        loadMenus()
      } else {
        toast.error(data.error || 'Failed to save')
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/maker/menus/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Menu item deleted')
        loadMenus()
      }
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleSaveOrder = async () => {
    try {
      const items = flattenTree(menuTree)
      const res = await fetch('/api/maker/menus/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ items }),
      })
      const data = await res.json()
      if (data.success) toast.success('Order saved')
    } catch {
      toast.error('Failed to save order')
    }
  }

  const handleToggleVisibility = async (item: MenuItem) => {
    try {
      await fetch(`/api/maker/menus/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_visible: !(item.is_visible !== false) }),
      })
      loadMenus()
    } catch {
      toast.error('Failed to update')
    }
  }

  const openNewItem = (parentId?: string) => {
    setEditingItem({
      name: '',
      code: '',
      icon: '',
      type: 'menu',
      sequence: (flatMenus.length + 1) * 10,
      parent_id: parentId || null,
      is_active: true,
      is_visible: true,
    })
    setEditDialog(true)
  }

  const selectedApp = apps.find((a) => a.id === selectedAppId)
  const flatParents = useMemo(() => collectFlatItems(menuTree, editingItem?.id), [menuTree, editingItem?.id])

  // ── Render tree item ──────────────────────────────────────────
  const renderTreeItem = (item: MenuItem, depth: number = 0) => {
    const hasChildren = item.children && item.children.length > 0
    const isExpanded = expanded.has(item.id)
    const isVisible = item.is_visible !== false
    const Icon = getIcon(item.icon)
    const isGroup = item.type === 'group'

    return (
      <div key={item.id}>
        <div
          className={cn(
            'flex items-center gap-2 px-3 py-2 border-b hover:bg-muted/50 group',
            !isVisible && 'opacity-50',
          )}
          style={{ paddingLeft: `${depth * 24 + 12}px` }}
        >
          {/* Expand/collapse toggle */}
          <button
            className="h-5 w-5 flex items-center justify-center shrink-0"
            onClick={() => hasChildren && toggleExpand(item.id)}
          >
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              )
            ) : (
              <span className="w-3.5" />
            )}
          </button>

          {/* Icon */}
          <div className={cn(
            'h-6 w-6 flex items-center justify-center rounded shrink-0',
            isGroup ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-muted',
          )}>
            {isGroup ? <FolderOpen className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
          </div>

          {/* Name & meta */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium truncate">{item.name}</span>
              {isGroup && <Badge variant="outline" className="text-[10px] px-1.5 py-0">Group</Badge>}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">{item.code}</span>
              {item.model && (
                <span className="flex items-center gap-0.5">
                  <FileText className="h-3 w-3" />
                  {item.model}
                </span>
              )}
              {item.action_type === 'url' && item.url && (
                <span className="truncate max-w-[160px]">{item.url}</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              title="Add child"
              onClick={() => openNewItem(item.id)}
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              title={isVisible ? 'Hide' : 'Show'}
              onClick={() => handleToggleVisibility(item)}
            >
              {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => { setEditingItem(item); setEditDialog(true) }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => handleDelete(item.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        </div>

        {/* Children */}
        {hasChildren && isExpanded && item.children!.map((child) => renderTreeItem(child, depth + 1))}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <MakerToolbar title="Menu Builder" onSave={handleSaveOrder} />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* App selector */}
        <div className="flex items-center gap-3">
          <Label className="shrink-0">App:</Label>
          <Select value={selectedAppId} onValueChange={setSelectedAppId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select an app" />
            </SelectTrigger>
            <SelectContent>
              {apps.map((app) => {
                const AppIcon = getIcon(app.icon)
                return (
                  <SelectItem key={app.id} value={app.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded text-white"
                        style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
                      >
                        <AppIcon className="h-2.5 w-2.5" />
                      </span>
                      {app.name}
                    </span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>

          <div className="flex-1" />

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const all = new Set(flatMenus.map((m) => m.id))
              setExpanded((prev) => (prev.size === all.size ? new Set() : all))
            }}
          >
            {expanded.size > 0 ? 'Collapse All' : 'Expand All'}
          </Button>

          <Button size="sm" onClick={() => openNewItem()} disabled={!selectedAppId}>
            <Plus className="h-4 w-4 mr-1" />
            Add Menu Item
          </Button>
        </div>

        {/* Menu tree */}
        <Card>
          <CardContent className="p-0">
            {menuTree.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">
                {selectedAppId ? 'No menu items found for this app.' : 'Select an app to load its menus.'}
              </p>
            ) : (
              menuTree.map((item) => renderTreeItem(item))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit / Create Dialog */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItem?.id ? 'Edit Menu Item' : 'New Menu Item'}</DialogTitle>
          </DialogHeader>
          {editingItem && (
            <div className="space-y-4">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Name <span className="text-destructive">*</span></Label>
                  <Input
                    value={editingItem.name || ''}
                    onChange={(e) => {
                      const name = e.target.value
                      const autoCode = !editingItem.id && (!editingItem.code || editingItem.code === editingItem.name?.toLowerCase().replace(/\s+/g, '_'))
                      setEditingItem((p) => ({
                        ...p!,
                        name,
                        ...(autoCode ? { code: name.toLowerCase().replace(/\s+/g, '_') } : {}),
                      }))
                    }}
                  />
                </div>
                <div>
                  <Label>Code <span className="text-destructive">*</span></Label>
                  <Input
                    value={editingItem.code || ''}
                    onChange={(e) => setEditingItem((p) => ({ ...p!, code: e.target.value }))}
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Type</Label>
                  <Select
                    value={editingItem.type || 'menu'}
                    onValueChange={(v) => setEditingItem((p) => ({ ...p!, type: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="menu">Menu Item</SelectItem>
                      <SelectItem value="group">Group (Section Header)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Icon</Label>
                  <Input
                    value={editingItem.icon || ''}
                    onChange={(e) => setEditingItem((p) => ({ ...p!, icon: e.target.value }))}
                    placeholder="e.g., database"
                  />
                </div>
                <div>
                  <Label>Sequence</Label>
                  <Input
                    type="number"
                    value={editingItem.sequence || 10}
                    onChange={(e) => setEditingItem((p) => ({ ...p!, sequence: parseInt(e.target.value) || 10 }))}
                  />
                </div>
              </div>

              {/* Parent */}
              <div>
                <Label>Parent Menu</Label>
                <Select
                  value={editingItem.parent_id || '_none'}
                  onValueChange={(v) => setEditingItem((p) => ({ ...p!, parent_id: v === '_none' ? null : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="(root level)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">(Root Level)</SelectItem>
                    {flatParents.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {'—'.repeat(p.depth)} {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Description</Label>
                <Input
                  value={editingItem.description || ''}
                  onChange={(e) => setEditingItem((p) => ({ ...p!, description: e.target.value }))}
                  placeholder="Optional description"
                />
              </div>

              <Separator />

              {/* Action config */}
              <div>
                <Label className="text-xs uppercase text-muted-foreground tracking-wider">Action</Label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Action Type</Label>
                  <Select
                    value={editingItem.action_type || 'view'}
                    onValueChange={(v) => setEditingItem((p) => ({ ...p!, action_type: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="view">View (Model)</SelectItem>
                      <SelectItem value="url">URL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(editingItem.action_type || 'view') === 'view' && (
                  <div>
                    <Label>Model</Label>
                    <Select
                      value={editingItem.model || '_none'}
                      onValueChange={(v) => setEditingItem((p) => ({ ...p!, model: v === '_none' ? undefined : v }))}
                    >
                      <SelectTrigger><SelectValue placeholder="(none)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">(none)</SelectItem>
                        {registeredModels.map((m) => (
                          <SelectItem key={m.tableName} value={m.className}>{m.className}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {(editingItem.action_type || 'view') === 'view' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>View Type</Label>
                    <Select
                      value={editingItem.view_type || '_none'}
                      onValueChange={(v) => setEditingItem((p) => ({ ...p!, view_type: v === '_none' ? undefined : v }))}
                    >
                      <SelectTrigger><SelectValue placeholder="(default)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">(default)</SelectItem>
                        <SelectItem value="list">List</SelectItem>
                        <SelectItem value="form">Form</SelectItem>
                        <SelectItem value="kanban">Kanban</SelectItem>
                        <SelectItem value="calendar">Calendar</SelectItem>
                        <SelectItem value="dashboard">Dashboard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>View ID</Label>
                    <Input
                      value={editingItem.view_id || ''}
                      onChange={(e) => setEditingItem((p) => ({ ...p!, view_id: e.target.value }))}
                      placeholder="e.g., company.list"
                      className="font-mono"
                    />
                  </div>
                </div>
              )}

              {editingItem.action_type === 'url' && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <Label>URL</Label>
                    <Input
                      value={editingItem.url || ''}
                      onChange={(e) => setEditingItem((p) => ({ ...p!, url: e.target.value }))}
                      placeholder="https://..."
                    />
                  </div>
                  <div>
                    <Label>Target</Label>
                    <Select
                      value={editingItem.target || '_blank'}
                      onValueChange={(v) => setEditingItem((p) => ({ ...p!, target: v }))}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_blank">New Tab</SelectItem>
                        <SelectItem value="_self">Same Window</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <Separator />

              {/* Visibility */}
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editingItem.is_active !== false}
                    onCheckedChange={(v) => setEditingItem((p) => ({ ...p!, is_active: v }))}
                  />
                  <Label className="text-sm">Active</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editingItem.is_visible !== false}
                    onCheckedChange={(v) => setEditingItem((p) => ({ ...p!, is_visible: v }))}
                  />
                  <Label className="text-sm">Visible</Label>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveItem} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
