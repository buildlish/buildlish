import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

// ── Status Dot ─────────────────────────────────────────────────────

const statusDotVariants = cva(
  'inline-block rounded-full shrink-0',
  {
    variants: {
      size: {
        xs: 'h-1.5 w-1.5',
        sm: 'h-2 w-2',
        md: 'h-2.5 w-2.5',
        lg: 'h-3 w-3',
      },
      color: {
        gray: 'bg-gray-400 dark:bg-gray-500',
        blue: 'bg-blue-500 dark:bg-blue-400',
        green: 'bg-green-500 dark:bg-green-400',
        red: 'bg-red-500 dark:bg-red-400',
        orange: 'bg-orange-500 dark:bg-orange-400',
        amber: 'bg-amber-500 dark:bg-amber-400',
        yellow: 'bg-yellow-500 dark:bg-yellow-400',
        cyan: 'bg-cyan-500 dark:bg-cyan-400',
        teal: 'bg-teal-500 dark:bg-teal-400',
        violet: 'bg-violet-500 dark:bg-violet-400',
        pink: 'bg-pink-500 dark:bg-pink-400',
        purple: 'bg-purple-500 dark:bg-purple-400',
      },
      pulse: {
        true: 'animate-pulse',
        false: '',
      },
    },
    defaultVariants: {
      size: 'sm',
      color: 'gray',
      pulse: false,
    },
  }
)

export interface StatusDotProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'>,
    VariantProps<typeof statusDotVariants> {}

function StatusDot({ className, size, color, pulse, ...props }: StatusDotProps) {
  return <span className={cn(statusDotVariants({ size, color, pulse }), className)} {...props} />
}

// ── Status Pill ────────────────────────────────────────────────────

const statusPillVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      color: {
        gray: 'border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-400',
        blue: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
        green: 'border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-900/30 dark:text-green-400',
        red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-400',
        orange: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
        amber: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
        yellow: 'border-yellow-200 bg-yellow-50 text-yellow-700 dark:border-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
        cyan: 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400',
        teal: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-900/30 dark:text-teal-400',
        violet: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-900/30 dark:text-violet-400',
        pink: 'border-pink-200 bg-pink-50 text-pink-700 dark:border-pink-800 dark:bg-pink-900/30 dark:text-pink-400',
        purple: 'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
      },
    },
    defaultVariants: {
      color: 'gray',
    },
  }
)

export interface StatusPillProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'>,
    VariantProps<typeof statusPillVariants> {
  dot?: boolean
  pulse?: boolean
}

function StatusPill({ className, color, dot = true, pulse = false, children, ...props }: StatusPillProps) {
  return (
    <span className={cn(statusPillVariants({ color }), className)} {...props}>
      {dot && <StatusDot size="xs" color={color} pulse={pulse} />}
      {children}
    </span>
  )
}

// ── Auto Status Color ──────────────────────────────────────────────

type StatusColor = NonNullable<VariantProps<typeof statusDotVariants>['color']>

const STATUS_COLOR_MAP: Record<string, StatusColor> = {
  // Success / active
  active: 'green',
  approved: 'green',
  done: 'green',
  completed: 'green',
  paid: 'green',
  won: 'green',
  installed: 'green',
  published: 'green',
  resolved: 'green',
  verified: 'green',
  online: 'green',
  open: 'green',

  // Info / in-progress
  confirmed: 'blue',
  in_progress: 'blue',
  processing: 'blue',
  sent: 'blue',
  running: 'blue',
  syncing: 'blue',
  reviewing: 'blue',

  // Warning / pending
  pending: 'amber',
  waiting: 'amber',
  updating: 'amber',
  on_hold: 'amber',
  paused: 'amber',
  scheduled: 'amber',
  overdue: 'orange',
  expiring: 'orange',

  // Neutral / draft
  draft: 'gray',
  inactive: 'gray',
  available: 'gray',
  new: 'gray',
  unknown: 'gray',
  offline: 'gray',
  archived: 'gray',

  // Danger / error
  suspended: 'red',
  blocked: 'red',
  cancelled: 'red',
  rejected: 'red',
  disabled: 'red',
  lost: 'red',
  failed: 'red',
  error: 'red',
  expired: 'red',
  deleted: 'red',

  // Special
  urgent: 'pink',
  critical: 'pink',
  high: 'orange',
  medium: 'amber',
  low: 'blue',
  info: 'cyan',
}

/**
 * Resolve a status string to a color. Handles snake_case, camelCase, and spaces.
 */
function resolveStatusColor(status: string | null | undefined): StatusColor {
  if (!status) return 'gray'
  const normalized = status.toLowerCase().replace(/[\s-]/g, '_')
  return STATUS_COLOR_MAP[normalized] || 'gray'
}

// ── Auto Status Pill ───────────────────────────────────────────────

interface AutoStatusPillProps extends Omit<StatusPillProps, 'color'> {
  status: string
}

function AutoStatusPill({ status, ...props }: AutoStatusPillProps) {
  const color = resolveStatusColor(status)
  const displayText = status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  return (
    <StatusPill color={color} {...props}>
      {displayText}
    </StatusPill>
  )
}

export {
  StatusDot,
  StatusPill,
  AutoStatusPill,
  statusDotVariants,
  statusPillVariants,
  resolveStatusColor,
  STATUS_COLOR_MAP,
  type StatusColor,
}
