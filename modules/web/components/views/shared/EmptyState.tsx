import React from 'react'
import { Button } from '@/components/ui/button'
import {
  Inbox, Search, FileX, ShieldAlert, Filter, Database
} from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type EmptyStateType =
  | 'no_data'
  | 'no_results'
  | 'no_access'
  | 'error'
  | 'no_filter'
  | 'empty_folder'

interface EmptyStateProps {
  type?: EmptyStateType
  title?: string
  description?: string
  icon?: React.ReactNode
  action?: {
    label: string
    onClick: () => void
    icon?: React.ReactNode
  }
  secondaryAction?: {
    label: string
    onClick: () => void
  }
  className?: string
}

const FALLBACK_TEXTS: Record<EmptyStateType, { title: string; desc: string }> = {
  no_data: {
    title: 'No records yet',
    desc: 'Get started by creating your first record.',
  },
  no_results: {
    title: 'No results found',
    desc: 'Try adjusting your search or filters.',
  },
  no_access: {
    title: 'Access restricted',
    desc: "You don't have permission to view this content.",
  },
  error: {
    title: 'Something went wrong',
    desc: "We couldn't load the data. Please try again.",
  },
  no_filter: {
    title: 'No matching records',
    desc: 'All records were filtered out. Try changing your filters.',
  },
  empty_folder: {
    title: 'This section is empty',
    desc: 'No items in this folder yet.',
  },
}

const DEFAULTS: Record<EmptyStateType, { icon: React.ReactNode; titleKey: string; descKey: string }> = {
  no_data: {
    icon: <Inbox />,
    titleKey: 'base.empty.no_data_title',
    descKey: 'base.empty.no_data_desc',
  },
  no_results: {
    icon: <Search />,
    titleKey: 'base.empty.no_results_title',
    descKey: 'base.empty.no_results_desc',
  },
  no_access: {
    icon: <ShieldAlert />,
    titleKey: 'base.empty.no_access_title',
    descKey: 'base.empty.no_access_desc',
  },
  error: {
    icon: <FileX />,
    titleKey: 'base.empty.error_title',
    descKey: 'base.empty.error_desc',
  },
  no_filter: {
    icon: <Filter />,
    titleKey: 'base.empty.no_filter_title',
    descKey: 'base.empty.no_filter_desc',
  },
  empty_folder: {
    icon: <Database />,
    titleKey: 'base.empty.empty_folder_title',
    descKey: 'base.empty.empty_folder_desc',
  },
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  type = 'no_data',
  title,
  description,
  icon,
  action,
  secondaryAction,
  className,
}) => {
  const { t } = useTranslation()
  const defaults = DEFAULTS[type]
  const fallback = FALLBACK_TEXTS[type]

  const resolvedTitle = title ?? t(defaults.titleKey) ?? fallback.title
  const resolvedDesc = description ?? t(defaults.descKey) ?? fallback.desc

  const resolvedIcon = icon ?? defaults.icon

  return (
    <div className={cn('flex flex-1 min-h-0 flex-col items-center justify-center gap-5 py-16 animate-fade-in-up', className)}>
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/40 text-muted-foreground/50 border border-border/40 animate-float">
        {React.isValidElement(resolvedIcon)
          ? React.cloneElement(resolvedIcon as React.ReactElement, {
              className: 'h-7 w-7',
              strokeWidth: 1.5,
            } as any)
          : resolvedIcon}
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <h3 className="text-base font-semibold text-foreground">{resolvedTitle}</h3>
        <p className="max-w-sm text-center text-sm text-muted-foreground leading-relaxed">
          {resolvedDesc}
        </p>
      </div>

      {(action || secondaryAction) && (
        <div className="flex flex-col items-center gap-2 pt-1">
          {action && (
            <Button onClick={action.onClick} size="default">
              {action.icon ?? null}
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button variant="ghost" size="sm" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
