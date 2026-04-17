import { useQuery } from '@tanstack/react-query'

/**
 * Parameters for checking a specific permission.
 */
interface CanParams {
  /** Model or resource name, e.g. 'CrmLead' */
  resource: string
  /** The action to check — standard CRUD plus custom actions */
  action: 'create' | 'read' | 'update' | 'delete' | 'export' | 'import' | string
  /** Optional additional context for the permission check */
  params?: {
    /** Record ID when checking record-level access */
    id?: string
    /** Field name when checking field-level access */
    field?: string
    [key: string]: any
  }
}

/**
 * Result of a permission check.
 */
interface CanResult {
  /** Whether access is granted */
  can: boolean
  /** Human-readable reason when access is denied */
  reason?: string
}

/**
 * Shape of the cached permission data returned by {@link usePermissions}.
 */
interface PermissionData {
  permissions: string[]
  groups: string[]
  roles: string[]
  isAdmin: boolean
}

/**
 * Converts a PascalCase model name to snake_case.
 *
 * @example
 * toSnakeCase('CrmLead') // => 'crm_lead'
 * toSnakeCase('SalesOrderLine') // => 'sales_order_line'
 */
function toSnakeCase(name: string): string {
  return name
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/^_/, '')
}

/**
 * Fetches and caches the current user's permissions, groups, and roles.
 *
 * The result is cached for 5 minutes (`staleTime`) so repeated renders
 * and multiple `useCan` calls do not trigger extra network requests.
 *
 * @param token - Bearer token for the authenticated user.
 * @returns A React Query result containing {@link PermissionData}.
 */
export function usePermissions(token: string) {
  return useQuery<PermissionData>({
    queryKey: ['auth', 'permissions'],
    queryFn: async () => {
      const res = await fetch('/api/auth/profile', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Failed to fetch permissions')
      const json = await res.json()
      const profile = json.data || json

      const groups: string[] = profile.groups || []
      const roles: string[] = profile.roles || []

      return {
        permissions: (profile.permissions || []) as string[],
        groups,
        roles,
        isAdmin: groups.includes('admin') || roles.includes('admin'),
      }
    },
    staleTime: 5 * 60_000,
    enabled: !!token,
  })
}

/**
 * Checks whether the current user can perform a given action on a resource.
 *
 * Permission strings follow the pattern `"Resource.action"` or use wildcards:
 * - `"*"` — grants all permissions
 * - `"CrmLead.*"` — grants every action on CrmLead
 * - `"CrmLead.create"` — grants only create on CrmLead
 * - `"crm_lead.create"` — snake_case variant is also accepted
 *
 * Admin users (determined by membership in the `admin` group or role)
 * are granted access unconditionally.
 *
 * @param token - Bearer token for the authenticated user.
 * @param params - The resource, action, and optional context to check.
 * @returns The permission result together with a loading flag.
 */
export function useCan(
  token: string,
  params: CanParams,
): CanResult & { isLoading: boolean } {
  const { data, isLoading } = usePermissions(token)

  if (isLoading || !data) {
    return { can: false, isLoading: true }
  }

  // Admin bypasses all checks
  if (data.isAdmin) {
    return { can: true, isLoading: false }
  }

  const { resource, action } = params
  const snake = toSnakeCase(resource)
  const perms = data.permissions

  const can = perms.some((p: string) => {
    if (p === '*') return true
    if (p === `${resource}.*` || p === `${resource}.${action}`) return true
    if (p === `${snake}.*` || p === `${snake}.${action}`) return true
    return false
  })

  return {
    can,
    isLoading: false,
    reason: can ? undefined : `No permission: ${resource}.${action}`,
  }
}

/** Shorthand for checking create access on a resource. */
export function useCanCreate(token: string, resource: string) {
  return useCan(token, { resource, action: 'create' })
}

/** Shorthand for checking read access on a resource. */
export function useCanRead(token: string, resource: string) {
  return useCan(token, { resource, action: 'read' })
}

/** Shorthand for checking update access on a resource. */
export function useCanUpdate(token: string, resource: string) {
  return useCan(token, { resource, action: 'update' })
}

/** Shorthand for checking delete access on a resource. */
export function useCanDelete(token: string, resource: string) {
  return useCan(token, { resource, action: 'delete' })
}
