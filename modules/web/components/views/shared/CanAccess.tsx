import React from 'react'
import { useCan } from '@/hooks/useAccessControl'

/**
 * Props for the {@link CanAccess} component.
 */
interface CanAccessProps {
  /** Bearer token for the authenticated user. */
  token: string
  /** Model or resource name, e.g. 'CrmLead'. */
  resource: string
  /** The action to check — standard CRUD plus custom actions. */
  action: 'create' | 'read' | 'update' | 'delete' | 'export' | 'import' | string
  /** Optional additional context for the permission check. */
  params?: { id?: string; field?: string; [key: string]: any }
  /** Content rendered when the user has the required permission. */
  children: React.ReactNode
  /** Content rendered when access is denied. Renders nothing by default. */
  fallback?: React.ReactNode
  /** Content rendered while the permission check is in progress. Renders nothing by default. */
  loading?: React.ReactNode
}

/**
 * Conditionally renders its children based on the current user's permissions.
 *
 * @example
 * ```tsx
 * <CanAccess token={token} resource="CrmLead" action="delete">
 *   <button onClick={handleDelete}>Delete Lead</button>
 * </CanAccess>
 * ```
 *
 * @example With a fallback for denied access
 * ```tsx
 * <CanAccess
 *   token={token}
 *   resource="SalesOrder"
 *   action="export"
 *   fallback={<span className="text-muted-foreground">Export unavailable</span>}
 * >
 *   <ExportButton />
 * </CanAccess>
 * ```
 */
export function CanAccess({
  token,
  resource,
  action,
  params,
  children,
  fallback,
  loading,
}: CanAccessProps) {
  const { can, isLoading } = useCan(token, { resource, action, params })

  if (isLoading) return loading ? <>{loading}</> : null
  if (!can) return fallback ? <>{fallback}</> : null
  return <>{children}</>
}
