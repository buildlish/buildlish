import React from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { MoreHorizontal, Pencil, Trash2, Copy, Eye, Archive, ExternalLink } from 'lucide-react'

interface ActionButtonsProps {
  record: any
  onEdit: (record: any) => void
  onDelete: (record: any) => void
  onOpen?: (record: any) => void
  onDuplicate?: (record: any) => void
  onArchive?: (record: any) => void
  onView?: (record: any) => void
  showEdit?: boolean
  showDelete?: boolean
  showOpen?: boolean
  showDuplicate?: boolean
  showArchive?: boolean
  showView?: boolean
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  record,
  onEdit,
  onDelete,
  onOpen,
  onDuplicate,
  onArchive,
  onView,
  showEdit = true,
  showDelete = true,
  showOpen = true,
  showDuplicate = false,
  showArchive = false,
  showView = false
}) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {showOpen && onOpen && (
          <DropdownMenuItem onClick={() => onOpen(record)}>
            <ExternalLink className="h-4 w-4" />
            Open
          </DropdownMenuItem>
        )}
        {showView && onView && (
          <DropdownMenuItem onClick={() => onView(record)}>
            <Eye className="h-4 w-4" />
            View
          </DropdownMenuItem>
        )}
        {showEdit && (
          <DropdownMenuItem onClick={() => onEdit(record)}>
            <Pencil className="h-4 w-4" />
            Quick Edit
          </DropdownMenuItem>
        )}
        {showDuplicate && (
          <DropdownMenuItem onClick={() => onDuplicate?.(record)}>
            <Copy className="h-4 w-4" />
            Duplicate
          </DropdownMenuItem>
        )}
        {showArchive && (
          <DropdownMenuItem onClick={() => onArchive?.(record)}>
            <Archive className="h-4 w-4" />
            Archive
          </DropdownMenuItem>
        )}
        {showDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete(record)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
