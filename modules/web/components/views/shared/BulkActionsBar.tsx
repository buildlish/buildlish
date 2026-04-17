import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  Trash2,
  Download,
  MoreHorizontal,
  Copy,
  X,
  CheckSquare,
} from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { toast } from 'sonner'
import { modelToEndpoint } from '@/lib/utils'

interface BulkActionsBarProps {
  selectedCount: number
  selectedIds: string[]
  model: string
  token: string
  onClearSelection: () => void
  onRefresh: () => void
  onExport?: (format: 'csv' | 'xlsx' | 'pdf') => void
  /** Custom server actions available for bulk operations */
  serverActions?: Record<string, { label: string; code?: string; method?: string; confirm?: string; icon?: string; multi?: boolean }>
  onExecuteServerAction?: (method: string, ids: string[]) => void
}

export const BulkActionsBar: React.FC<BulkActionsBarProps> = ({
  selectedCount,
  selectedIds,
  model,
  token,
  onClearSelection,
  onRefresh,
  onExport,
  serverActions = {},
  onExecuteServerAction,
}) => {
  const { t } = useTranslation()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (selectedCount === 0) return null

  const handleBulkDelete = async () => {
    setDeleting(true)
    const endpoint = modelToEndpoint(model)
    let deleted = 0
    for (const id of selectedIds) {
      try {
        const res = await fetch(`/api/data/${endpoint}/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) deleted++
      } catch {}
    }
    setDeleting(false)
    setShowDeleteConfirm(false)
    if (deleted > 0) {
      toast.success(t('base.msg.records_deleted', { count: String(deleted) }))
      onClearSelection()
      onRefresh()
    } else {
      toast.error(t('base.msg.delete_failed'))
    }
  }

  const handleDuplicate = async () => {
    const endpoint = modelToEndpoint(model)
    let created = 0
    for (const id of selectedIds) {
      try {
        // Fetch the record
        const getRes = await fetch(`/api/data/${endpoint}/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!getRes.ok) continue
        const { data } = await getRes.json()

        // Strip system fields
        const { id: _id, createdAt, updatedAt, createdBy, updatedBy, deletedAt, created_at, updated_at, ...rest } = data

        const createRes = await fetch(`/api/data/${endpoint}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(rest),
        })
        if (createRes.ok) created++
      } catch {}
    }
    if (created > 0) {
      toast.success(t('base.msg.records_duplicated', { count: String(created) }) || `${created} records duplicated`)
      onClearSelection()
      onRefresh()
    }
  }

  const bulkServerActions = Object.entries(serverActions).filter(([, a]) => a)

  return (
    <>
      <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 shadow-sm animate-in slide-in-from-bottom-2 duration-200">
        <div className="flex items-center gap-1.5">
          <CheckSquare className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">
            {selectedCount}
          </span>
          <span className="text-sm text-muted-foreground">
            {t('base.msg.selected_count') || 'selected'}
          </span>
        </div>

        <div className="h-4 w-px bg-border mx-1" />

        {/* Primary bulk actions */}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
          onClick={() => setShowDeleteConfirm(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t('base.action.delete')}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={handleDuplicate}
        >
          <Copy className="h-3.5 w-3.5" />
          {t('base.action.duplicate') || 'Duplicate'}
        </Button>

        {/* More actions dropdown */}
        {(onExport || bulkServerActions.length > 0) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onExport && (
                <>
                  <DropdownMenuItem onClick={() => onExport('csv')}>
                    <Download className="h-3.5 w-3.5 me-2" />
                    {t('base.export.csv') || 'Export CSV'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onExport('xlsx')}>
                    <Download className="h-3.5 w-3.5 me-2" />
                    {t('base.export.excel') || 'Export Excel'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              {bulkServerActions.map(([key, action]) => (
                <DropdownMenuItem
                  key={key}
                  onClick={() => onExecuteServerAction?.(action.code || action.method || key, selectedIds)}
                >
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <div className="h-4 w-px bg-border mx-1" />

        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1 text-muted-foreground"
          onClick={onClearSelection}
        >
          <X className="h-3.5 w-3.5" />
          {t('base.action.clear') || 'Clear'}
        </Button>
      </div>

      {/* Delete confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('base.dialog.delete_bulk_title', { count: String(selectedCount) })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('base.msg.confirm_bulk_delete', { count: String(selectedCount) })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t('base.action.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? t('base.msg.deleting') || 'Deleting...' : t('base.action.delete_all')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
