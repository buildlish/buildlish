import React from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Printer,
  MoreHorizontal,
  Download,
  Upload,
  Play,
  Trash2,
  Copy,
  Archive,
  Mail,
  Send,
  Check,
  X,
  RefreshCw,
  FileText,
  Settings,
  Eye,
  Edit,
  Plus,
  Zap,
  ChevronDown,
  Star,
  Lock,
  Unlock,
  Share2,
  Bell,
  type LucideIcon,
} from 'lucide-react'
import { RecordActions } from './RecordActions'
import type { RecordAction } from '@/hooks/useRecordActions'
import { useTranslation } from '@/lib/i18n'

/** Map icon string names (from view definitions or DB) to Lucide components */
const ICON_MAP: Record<string, LucideIcon> = {
  printer: Printer,
  print: Printer,
  download: Download,
  upload: Upload,
  play: Play,
  trash: Trash2,
  delete: Trash2,
  copy: Copy,
  duplicate: Copy,
  archive: Archive,
  mail: Mail,
  send: Send,
  check: Check,
  close: X,
  x: X,
  refresh: RefreshCw,
  file: FileText,
  'file-text': FileText,
  settings: Settings,
  eye: Eye,
  edit: Edit,
  plus: Plus,
  zap: Zap,
  star: Star,
  lock: Lock,
  unlock: Unlock,
  share: Share2,
  bell: Bell,
  'more-horizontal': MoreHorizontal,
}

export function getActionIcon(iconName?: string): LucideIcon | null {
  if (!iconName) return null
  return ICON_MAP[iconName.toLowerCase()] || null
}

/** A custom action defined in view definitions (toolbar.actions or definition.actions) */
export interface ToolbarAction {
  id: string
  name: string
  type: 'object' | 'action' | 'url' | 'print' | 'export'
  icon?: string
  method?: string
  action?: string
  url?: string
  target?: '_self' | '_blank'
  confirm?: string
  variant?: 'default' | 'outline' | 'secondary' | 'destructive' | 'ghost'
  /** If true, renders as an individual button; otherwise goes in the dropdown */
  primary?: boolean
  /** Domain conditions for visibility: [['status','=','draft']] */
  domain?: any[]
}

/** Evaluate a single domain condition [field, op, value] against a record */
function checkCondition(record: any, condition: any[]): boolean {
  if (!Array.isArray(condition) || condition.length < 3) return true
  const [field, operator, value] = condition
  const fieldValue = record?.[field]
  switch (String(operator).toLowerCase()) {
    case '=': return fieldValue === value
    case '!=': return fieldValue !== value
    case 'in': return Array.isArray(value) && value.includes(fieldValue)
    case 'not in': return Array.isArray(value) && !value.includes(fieldValue)
    case '>': return fieldValue > value
    case '<': return fieldValue < value
    case '>=': return fieldValue >= value
    case '<=': return fieldValue <= value
    default: return true
  }
}

/** Check if a toolbar action is visible for the current record based on its domain */
function isToolbarActionVisible(record: any, action: ToolbarAction): boolean {
  if (!action.domain || !Array.isArray(action.domain) || action.domain.length === 0) return true
  return action.domain.every((cond) => checkCondition(record, cond))
}

interface ActionToolbarProps {
  /** DB-driven bound actions */
  boundActions?: RecordAction[]
  record?: any
  onExecuteAction?: (record: any, action: RecordAction) => void
  isActionLoading?: (recordId: string, actionCode: string) => boolean

  /** Built-in print handler */
  onPrint?: () => void
  showPrint?: boolean

  /** Custom actions from view definition (definition.toolbar?.actions or definition.actions) */
  actions?: ToolbarAction[]
  onAction?: (action: ToolbarAction) => void

  className?: string
  size?: 'sm' | 'default' | 'lg'
}

/**
 * Reusable toolbar that combines:
 * 1. DB-driven bound actions (inline buttons via RecordActions)
 * 2. Built-in print button
 * 3. View-defined custom actions — primary ones as buttons, rest in "More" dropdown
 *
 * Can be placed anywhere: form header, list toolbar, dialogs, etc.
 */
export const ActionToolbar: React.FC<ActionToolbarProps> = ({
  boundActions = [],
  record,
  onExecuteAction,
  isActionLoading,
  onPrint,
  showPrint = false,
  actions = [],
  onAction,
  className,
  size = 'sm',
}) => {
  const { t } = useTranslation()

  // Filter by domain visibility, then split into primary (buttons) and secondary (dropdown)
  const visibleActions = actions.filter((a) => isToolbarActionVisible(record, a))
  const primaryActions = visibleActions.filter((a) => a.primary !== false)
  const secondaryActions = visibleActions.filter((a) => a.primary === false)

  const handleAction = (action: ToolbarAction) => {
    if (action.confirm && !window.confirm(action.confirm)) return

    if (action.type === 'print' && onPrint) {
      onPrint()
      return
    }

    if (action.type === 'url' && action.url) {
      window.open(action.url, action.target || '_self')
      return
    }

    onAction?.(action)
  }

  // If nothing to render, bail
  const hasBound = boundActions.length > 0 && record && onExecuteAction && isActionLoading
  const hasCustom = visibleActions.length > 0
  if (!showPrint && !hasBound && !hasCustom) return null

  return (
    <div className={`flex items-center gap-2 ${className || ''}`}>
      {/* DB-driven bound actions */}
      {hasBound && (
        <RecordActions
          record={record}
          actions={boundActions}
          onExecute={onExecuteAction!}
          isLoading={isActionLoading!}
          size={size}
        />
      )}

      {/* Print button */}
      {showPrint && onPrint && (
        <Button type="button" variant="outline" size={size} onClick={onPrint}>
          <Printer className="h-4 w-4" />
          {t('base.action.print') || 'Print'}
        </Button>
      )}

      {/* Primary custom actions — rendered as buttons (max 3 inline, rest go to overflow) */}
      {primaryActions.slice(0, 3).map((action) => {
        const Icon = getActionIcon(action.icon)
        return (
          <Button
            key={action.id}
            type="button"
            variant={(action.variant as any) || 'outline'}
            size={size}
            onClick={() => handleAction(action)}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {action.name}
          </Button>
        )
      })}

      {/* Overflow dropdown for secondary + extra primary actions */}
      {(secondaryActions.length > 0 || primaryActions.length > 3) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size={size}>
              <ChevronDown className="h-4 w-4" />
              {t('base.action.more') || 'More'}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* Overflowed primary actions (4th+) */}
            {primaryActions.slice(3).map((action) => {
              const Icon = getActionIcon(action.icon)
              return (
                <DropdownMenuItem key={action.id} onClick={() => handleAction(action)}>
                  {Icon && <Icon className="h-4 w-4 me-2" />}
                  {action.name}
                </DropdownMenuItem>
              )
            })}
            {primaryActions.length > 3 && secondaryActions.length > 0 && <DropdownMenuSeparator />}
            {/* Secondary actions */}
            {secondaryActions.map((action) => {
              const Icon = getActionIcon(action.icon)
              return (
                <DropdownMenuItem key={action.id} onClick={() => handleAction(action)}>
                  {Icon && <Icon className="h-4 w-4 me-2" />}
                  {action.name}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
