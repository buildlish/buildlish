import { logger, Express } from '@tedred/core'

// Export all models
export * from './models'

// Export services
export * from './src/services'
export * from './src/routes'
export * from './src/middleware'

// Module initialization
export class BaseModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🚀 Initializing Base module...')

      const { registerBaseModels } = await import('./models/index.js')
      await registerBaseModels()

      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      if (process.env.ENABLE_AUDIT_LOG === 'true') {
        const { AuditLog } = await import('@tedred/core')
        await AuditLog.createAuditTable()
      }

      this.initialized = true
      logger.info('✅ Base module initialized successfully with automatic table creation')
    } catch (error) {
      logger.error('❌ Failed to initialize Base module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) {
      return
    }

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('🚀 Generating automatic APIs for all models...')

      const { ApiRouter } = await import('@tedred/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      this.apisGenerated = true
      logger.info('✅ Automatic APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding base module data...')

    // Bulk reference data (not suitable for data files)
    await this.seedLanguages()
    await this.seedCountries()
    await this.seedTimezones()
    await this.seedCurrencies()

    // Remove deprecated menus from older versions
    await this.cleanupDeprecatedMenus()

    // Dynamic CRUD permissions for ALL registered models
    await this.seedPermissions()

    // App, menus, views, and actions are seeded by ModuleLoader from manifest.json + data/
    logger.info('Base module data seeded successfully')
  }

  private static async cleanupDeprecatedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    if (!MenuModel) return

    try {
      const deprecated = ['dashboard', 'settings', 'settings_group']
      for (const code of deprecated) {
        const old = await MenuModel.findAll({ where: { code }, limit: 1 })
        if (old.length > 0) await MenuModel.delete((old[0] as any).id)
      }
    } catch {}

    // Clean up old app codes that were replaced by manifest-driven codes
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) return

    try {
      const oldAppCodes = ['settings', 'discuss'] // replaced by 'base' and 'mail'
      for (const code of oldAppCodes) {
        const old = await AppModel.findAll({ where: { code }, limit: 1 })
        if (old.length > 0) {
          const oldId = (old[0] as any).id
          // Reassign any menus still pointing to the old app
          if (MenuModel) {
            const orphanMenus: any[] = await MenuModel.findAll({ where: { app_id: oldId }, limit: 100 })
            if (orphanMenus.length > 0) {
              // Find the correct new app
              const newCode = code === 'settings' ? 'base' : 'mail'
              const newApps = await AppModel.findAll({ where: { code: newCode }, limit: 1 })
              const newAppId = (newApps[0] as any)?.id
              if (newAppId) {
                for (const menu of orphanMenus) {
                  await MenuModel.update(menu.id, { app_id: newAppId })
                }
              }
            }
          }
          await AppModel.delete(oldId)
        }
      }
    } catch {}
  }

  private static async seedLanguages(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const LanguageModel = ModelRegistry.getAllModels().get('languages')
    if (!LanguageModel) {
      logger.warn('Language model not found in registry, skipping language seed')
      return
    }

    const { languages } = await import('./data/languages.js')

    for (const lang of languages) {
      try {
        const existing = await LanguageModel.findAll({ where: { code: lang.code }, limit: 1 })
        if (existing.length === 0) {
          await LanguageModel.create({
            ...lang,
            status: 'active',
            isDefault: lang.isDefault || false,
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${languages.length} languages`)
  }

  private static async seedCountries(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const CountryModel = ModelRegistry.getAllModels().get('countries')
    if (!CountryModel) {
      logger.warn('Country model not found in registry, skipping country seed')
      return
    }

    const { countries } = await import('./data/countries.js')

    for (const country of countries) {
      try {
        const existing = await CountryModel.findAll({ where: { code: country.code }, limit: 1 })
        if (existing.length === 0) {
          await CountryModel.create({
            ...country,
            status: 'active',
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${countries.length} countries`)
  }

  private static async seedTimezones(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const TimezoneModel = ModelRegistry.getAllModels().get('timezones')
    if (!TimezoneModel) {
      logger.warn('Timezone model not found in registry, skipping timezone seed')
      return
    }

    const { timezones } = await import('./data/timezones.js')

    for (const tz of timezones) {
      try {
        const existing = await TimezoneModel.findAll({ where: { name: tz.name }, limit: 1 })
        if (existing.length === 0) {
          await TimezoneModel.create({
            ...tz,
            status: 'active',
            isDefault: tz.isDefault || false,
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${timezones.length} timezones`)
  }

  private static async seedCurrencies(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const CurrencyModel = ModelRegistry.getAllModels().get('currencies')
    if (!CurrencyModel) {
      logger.warn('Currency model not found in registry, skipping currency seed')
      return
    }

    const { currencies } = await import('./data/currencies.js')

    for (const cur of currencies) {
      try {
        const existing = await CurrencyModel.findAll({ where: { code: cur.code }, limit: 1 })
        if (existing.length === 0) {
          await CurrencyModel.create({
            ...cur,
            status: 'active',
            isDefault: cur.isDefault || false,
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${currencies.length} currencies`)
  }

  private static async seedPermissions(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const PermissionModel = ModelRegistry.getAllModels().get('permissions')
    const RoleModel = ModelRegistry.getAllModels().get('roles')
    const GroupModel = ModelRegistry.getAllModels().get('groups')
    const RolePermissionModel = ModelRegistry.getAllModels().get('role_permissions')
    const GroupRoleModel = ModelRegistry.getAllModels().get('group_roles')
    const UserGroupModel = ModelRegistry.getAllModels().get('user_groups')

    if (!PermissionModel || !RoleModel || !GroupModel || !RolePermissionModel || !GroupRoleModel || !UserGroupModel) {
      logger.warn('Permission models not found, skipping permission seed')
      return
    }

    // 1. Generate CRUD permissions for ALL registered models
    const allModels = ModelRegistry.getAllModels()
    const actions = ['create', 'read', 'update', 'delete', 'list', 'export', 'import']
    const permissionIds: Record<string, string> = {}

    for (const [tableName] of allModels) {
      for (const action of actions) {
        const code = `${tableName}:${action}`
        const name = `${action.charAt(0).toUpperCase() + action.slice(1)} ${tableName}`
        try {
          const existing = await PermissionModel.findAll({ where: { code }, limit: 1 })
          let perm: any
          if (existing.length === 0) {
            perm = await PermissionModel.create({ name, code, resource: tableName, action, module: 'base', is_active: true })
          } else {
            perm = existing[0]
          }
          permissionIds[code] = perm.id
        } catch {
          // Skip duplicates
        }
      }
    }

    // 2. Seed default roles
    const defaultRoles = [
      { name: 'Super Admin', code: 'super_admin', description: 'Full system access', sequence: 1 },
      { name: 'Admin', code: 'admin', description: 'Administrative access', sequence: 2 },
      { name: 'Manager', code: 'manager', description: 'Manager level access', sequence: 3 },
      { name: 'User', code: 'user', description: 'Basic user access', sequence: 4 },
      { name: 'Guest', code: 'guest', description: 'Read-only access', sequence: 5 },
    ]

    const roleIds: Record<string, string> = {}
    for (const roleData of defaultRoles) {
      try {
        const existing = await RoleModel.findAll({ where: { code: roleData.code }, limit: 1 })
        let role: any
        if (existing.length === 0) {
          role = await RoleModel.create({ ...roleData, is_active: true })
        } else {
          role = existing[0]
        }
        roleIds[roleData.code] = role.id
      } catch {
        // Skip
      }
    }

    // 3. Assign permissions to roles
    const assignPermToRole = async (roleCode: string, permCode: string) => {
      if (!roleIds[roleCode] || !permissionIds[permCode]) return
      try {
        const exists = await RolePermissionModel.findAll({
          where: { role_id: roleIds[roleCode], permission_id: permissionIds[permCode] }, limit: 1
        })
        if (exists.length === 0) {
          await RolePermissionModel.create({ role_id: roleIds[roleCode], permission_id: permissionIds[permCode] })
        }
      } catch {
        // Skip duplicates
      }
    }

    // super_admin gets ALL permissions
    for (const code of Object.keys(permissionIds)) {
      await assignPermToRole('super_admin', code)
    }

    // admin gets permissions for admin-relevant resources
    const adminResources = ['users', 'roles', 'permissions', 'groups', 'user_groups', 'group_roles', 'role_permissions',
      'settings', 'menus', 'views', 'configs', 'activities', 'sessions', 'apps', 'actions', 'log_messages',
      'companies', 'departments', 'branches']
    for (const resource of adminResources) {
      for (const action of actions) {
        await assignPermToRole('admin', `${resource}:${action}`)
      }
    }

    // manager gets all CRUD on data resources
    const managerResources = ['companies', 'departments', 'branches', 'users', 'currencies', 'languages', 'countries', 'states', 'cities', 'sequences']
    for (const resource of managerResources) {
      for (const action of actions) {
        await assignPermToRole('manager', `${resource}:${action}`)
      }
    }

    // user gets read/list on most resources
    for (const [tableName] of allModels) {
      await assignPermToRole('user', `${tableName}:read`)
      await assignPermToRole('user', `${tableName}:list`)
    }

    // 4. Seed default groups
    const defaultGroups = [
      { name: 'Administration / Settings', code: 'admin_settings', category: 'Administration', description: 'Full administrative access', sequence: 1 },
      { name: 'Administration / Access Rights', code: 'admin_access', category: 'Administration', description: 'Manage users, groups, and permissions', sequence: 2 },
      { name: 'Internal User', code: 'internal_user', category: 'General', description: 'Basic internal user access', sequence: 3 },
      { name: 'Portal User', code: 'portal_user', category: 'General', description: 'External portal access', sequence: 4 },
    ]

    const groupIds: Record<string, string> = {}
    for (const groupData of defaultGroups) {
      try {
        const existing = await GroupModel.findAll({ where: { code: groupData.code }, limit: 1 })
        let group: any
        if (existing.length === 0) {
          group = await GroupModel.create({ ...groupData, is_active: true })
        } else {
          group = existing[0]
        }
        groupIds[groupData.code] = group.id
      } catch {
        // Skip
      }
    }

    // 5. Assign roles to groups
    const assignRoleToGroup = async (groupCode: string, roleCode: string) => {
      if (!groupIds[groupCode] || !roleIds[roleCode]) return
      try {
        const exists = await GroupRoleModel.findAll({
          where: { group_id: groupIds[groupCode], role_id: roleIds[roleCode] }, limit: 1
        })
        if (exists.length === 0) {
          await GroupRoleModel.create({ group_id: groupIds[groupCode], role_id: roleIds[roleCode] })
        }
      } catch {
        // Skip
      }
    }

    await assignRoleToGroup('admin_settings', 'super_admin')
    await assignRoleToGroup('admin_access', 'admin')
    await assignRoleToGroup('internal_user', 'user')
    await assignRoleToGroup('portal_user', 'guest')

    // 6. Migrate existing users: assign all users to internal_user, admins to admin_settings
    const UserModel = ModelRegistry.getAllModels().get('users')
    if (UserModel) {
      try {
        const allUsers = await UserModel.findAll({ limit: 1000 })
        for (const user of allUsers as any[]) {
          if (groupIds['internal_user']) {
            try {
              const exists = await UserGroupModel.findAll({
                where: { user_id: user.id, group_id: groupIds['internal_user'] }, limit: 1
              })
              if (exists.length === 0) {
                await UserGroupModel.create({ user_id: user.id, group_id: groupIds['internal_user'] })
              }
            } catch { /* skip */ }
          }

          const legacyRoles = user.roles || []
          if (legacyRoles.includes('super_admin') || legacyRoles.includes('admin') || user.type === 'admin') {
            if (groupIds['admin_settings']) {
              try {
                const exists = await UserGroupModel.findAll({
                  where: { user_id: user.id, group_id: groupIds['admin_settings'] }, limit: 1
                })
                if (exists.length === 0) {
                  await UserGroupModel.create({ user_id: user.id, group_id: groupIds['admin_settings'] })
                }
              } catch { /* skip */ }
            }
          }
        }
      } catch {
        // Skip migration errors
      }
    }

    const permCount = Object.keys(permissionIds).length
    logger.info(`Seeded ${permCount} permissions, ${defaultRoles.length} roles, ${defaultGroups.length} groups`)
  }
}
