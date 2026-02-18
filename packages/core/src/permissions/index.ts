import { TenantContext } from '../database/tenant'

export interface Permission {
  id: string
  name: string
  resource: string
  action: string
  description?: string
}

export interface Role {
  id: string
  name: string
  description?: string
  permissions: Permission[]
}

export class PermissionManager {
  private static permissions: Map<string, Permission> = new Map()
  private static roles: Map<string, Role> = new Map()

  static registerPermission(permission: Permission): void {
    const key = `${permission.resource}:${permission.action}`
    this.permissions.set(key, permission)
  }

  static registerPermissions(permissions: Permission[]): void {
    permissions.forEach(p => this.registerPermission(p))
  }

  static registerRole(role: Role): void {
    this.roles.set(role.id, role)
  }

  static registerRoles(roles: Role[]): void {
    roles.forEach(r => this.registerRole(r))
  }

  static getPermission(resource: string, action: string): Permission | undefined {
    const key = `${resource}:${action}`
    return this.permissions.get(key)
  }

  static getRole(roleId: string): Role | undefined {
    return this.roles.get(roleId)
  }

  static getAllPermissions(): Permission[] {
    return Array.from(this.permissions.values())
  }

  static getAllRoles(): Role[] {
    return Array.from(this.roles.values())
  }

  static hasPermission(resource: string, action: string): boolean {
    const permission = `${resource}:${action}`
    return TenantContext.hasPermission(permission)
  }

  static requirePermission(resource: string, action: string): void {
    if (!this.hasPermission(resource, action)) {
      throw new Error(`Permission denied: ${resource}:${action}`)
    }
  }

  static hasAnyPermission(permissions: Array<{ resource: string; action: string }>): boolean {
    return permissions.some(p => this.hasPermission(p.resource, p.action))
  }

  static hasAllPermissions(permissions: Array<{ resource: string; action: string }>): boolean {
    return permissions.every(p => this.hasPermission(p.resource, p.action))
  }

  static can(resource: string, action: string): boolean {
    return this.hasPermission(resource, action)
  }

  static cannot(resource: string, action: string): boolean {
    return !this.hasPermission(resource, action)
  }

  static generatePermissionString(resource: string, action: string): string {
    return `${resource}:${action}`
  }

  static parsePermissionString(permission: string): { resource: string; action: string } {
    const [resource = '', action = ''] = permission.split(':')
    return { resource, action }
  }
}

export const CRUD_ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  EXPORT: 'export',
  IMPORT: 'import'
}

export const SYSTEM_PERMISSIONS = {
  ADMIN: 'system:admin',
  MANAGE_USERS: 'users:manage',
  MANAGE_ROLES: 'roles:manage',
  MANAGE_PERMISSIONS: 'permissions:manage',
  MANAGE_TENANTS: 'tenants:manage',
  VIEW_AUDIT_LOGS: 'audit:view',
  MANAGE_SETTINGS: 'settings:manage',
  MANAGE_INTEGRATIONS: 'integrations:manage'
}

export class ResourcePermissions {
  private resource: string

  constructor(resource: string) {
    this.resource = resource
  }

  canCreate(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.CREATE)
  }

  canRead(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.READ)
  }

  canUpdate(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.UPDATE)
  }

  canDelete(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.DELETE)
  }

  canList(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.LIST)
  }

  canExport(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.EXPORT)
  }

  canImport(): boolean {
    return PermissionManager.hasPermission(this.resource, CRUD_ACTIONS.IMPORT)
  }

  requireCreate(): void {
    PermissionManager.requirePermission(this.resource, CRUD_ACTIONS.CREATE)
  }

  requireRead(): void {
    PermissionManager.requirePermission(this.resource, CRUD_ACTIONS.READ)
  }

  requireUpdate(): void {
    PermissionManager.requirePermission(this.resource, CRUD_ACTIONS.UPDATE)
  }

  requireDelete(): void {
    PermissionManager.requirePermission(this.resource, CRUD_ACTIONS.DELETE)
  }

  requireList(): void {
    PermissionManager.requirePermission(this.resource, CRUD_ACTIONS.LIST)
  }

  hasFullAccess(): boolean {
    return this.canCreate() && this.canRead() && this.canUpdate() && this.canDelete()
  }

  hasReadOnlyAccess(): boolean {
    return this.canRead() && this.canList() && !this.canCreate() && !this.canUpdate() && !this.canDelete()
  }

  generateCrudPermissions(): Permission[] {
    return Object.values(CRUD_ACTIONS).map(action => ({
      id: `${this.resource}_${action}`,
      name: `${action.charAt(0).toUpperCase() + action.slice(1)} ${this.resource}`,
      resource: this.resource,
      action,
      description: `Allow ${action} operations on ${this.resource}`
    }))
  }
}

export const createResourcePermissions = (resource: string): ResourcePermissions => {
  return new ResourcePermissions(resource)
}

export const generateCrudPermissions = (resources: string[]): Permission[] => {
  const permissions: Permission[] = []

  for (const resource of resources) {
    const rp = new ResourcePermissions(resource)
    permissions.push(...rp.generateCrudPermissions())
  }

  return permissions
}

export const generateRole = (
  id: string,
  name: string,
  resources: string[],
  actions: string[] = Object.values(CRUD_ACTIONS),
  description?: string
): Role => {
  const permissions: Permission[] = []

  for (const resource of resources) {
    for (const action of actions) {
      permissions.push({
        id: `${resource}_${action}`,
        name: `${action.charAt(0).toUpperCase() + action.slice(1)} ${resource}`,
        resource,
        action
      })
    }
  }

  return {
    id,
    name,
    description,
    permissions
  }
}

export const DEFAULT_ROLES = {
  SUPER_ADMIN: generateRole(
    'super_admin',
    'Super Admin',
    ['*'],
    ['*'],
    'Full system access'
  ),

  ADMIN: generateRole(
    'admin',
    'Admin',
    ['users', 'roles', 'permissions', 'settings', 'audit'],
    Object.values(CRUD_ACTIONS),
    'Administrative access'
  ),

  MANAGER: generateRole(
    'manager',
    'Manager',
    ['users', 'reports', 'settings'],
    [CRUD_ACTIONS.READ, CRUD_ACTIONS.UPDATE, CRUD_ACTIONS.LIST, CRUD_ACTIONS.EXPORT],
    'Manager level access'
  ),

  USER: generateRole(
    'user',
    'User',
    ['profile', 'reports'],
    [CRUD_ACTIONS.READ, CRUD_ACTIONS.UPDATE],
    'Basic user access'
  ),

  GUEST: generateRole(
    'guest',
    'Guest',
    ['public'],
    [CRUD_ACTIONS.READ],
    'Guest access'
  )
}