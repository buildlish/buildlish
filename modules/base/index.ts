import { logger, Express } from '@buildlish/core'
// Pull BaseModel & db at module-parse time via subpath exports. The
// dynamic `await import('@buildlish/core')` we used to do here was
// being rewritten by tsx/esbuild into a static-equivalent that then
// failed to resolve `BaseModel` through the `export * from './model'`
// re-export chain in core's root index, putting the gateway into
// degraded mode at boot. Static subpath imports hit the source file
// directly and bypass the analyzer issue.
import { BaseModel } from '@buildlish/core/model'
import { db } from '@buildlish/core/database'
import { registerBaseModels } from './models/index.js'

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

      // registerBaseModels comes via static import at the top of this
      // file. A dynamic `await import('./models/index.js')` here used
      // to create a second module URL (`.js` vs the static-import `.ts`)
      // that triggered a fresh ESM re-link of every transitive
      // `import { BaseModel } from '@buildlish/core'` and failed with
      // "does not provide an export named 'BaseModel'", crashing the
      // gateway into degraded mode at boot.
      await registerBaseModels()

      await BaseModel.createAllTables()

      // One-time migration — company_themes.companyId used to be NOT NULL
      // but is now optional (null = platform-default theme available to
      // every company under the tenant). createTable IF NOT EXISTS does
      // not alter existing columns, so drop the constraint defensively.
      // try/catch makes this safe to re-run on every boot.
      try {
        await db.query('ALTER TABLE company_themes ALTER COLUMN companyid DROP NOT NULL')
      } catch {
        // Column already nullable, or table not yet created.
      }

      // Migrate all app_id FKs from old 'apps' table to 'modules' table
      try {
        const fkCheck = await db.query(`
          SELECT tc.table_name, tc.constraint_name, ccu.table_name AS foreign_table
          FROM information_schema.table_constraints tc
          JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY'
          AND ccu.table_name = 'apps'
        `)
        const oldFKs = (fkCheck.rows || []).filter((r: any) => r.foreign_table === 'apps')
        if (oldFKs.length > 0) {
          logger.info(`Migrating ${oldFKs.length} FK constraint(s) from apps → modules...`)
          for (const fk of oldFKs) {
            await db.execute(`ALTER TABLE "${fk.table_name}" DROP CONSTRAINT IF EXISTS "${fk.constraint_name}"`)
            // Remap app_id values from apps IDs to modules IDs
            await db.execute(`
              UPDATE "${fk.table_name}" t SET app_id = mod.id
              FROM apps a, modules mod
              WHERE t.app_id = a.id AND a.code = mod.code
            `)
            await db.execute(`
              ALTER TABLE "${fk.table_name}" ADD CONSTRAINT "${fk.constraint_name}"
              FOREIGN KEY (app_id) REFERENCES modules(id) ON DELETE CASCADE ON UPDATE CASCADE
            `)
          }
          logger.info('✅ Migrated all app_id FKs to modules table')
        }
      } catch (e: any) {
        logger.warn('apps→modules FK migration skipped:', e.message)
      }

      // No dev auto-install sweep here. The Apps UI is the install
      // gate — users pick what they want and the install endpoint runs
      // the full lifecycle (deps cascade, table create, menus + views
      // seed). Auto-flipping every `application:true` row to installed
      // bypasses that gate, hides the install button, and seeds menus
      // for things the user never asked for. The matching change in
      // packages/core/src/module/ModuleLoader.ts disables the dev-mode
      // branch of autoInstallApps so a fresh boot honours whatever
      // status the row carries instead of overwriting it.

      if (process.env.ENABLE_AUDIT_LOG === 'true') {
        const { AuditLog } = await import('@buildlish/core')
        await AuditLog.createAuditTable()
      }

      // Start the webhook event listener
      const { WebhookService } = await import('./src/services/WebhookService.js')
      WebhookService.start()

      // Start periodic report schedule processor (every 60s)
      const { ReportScheduleService } = await import('./src/services/ReportScheduleService.js')
      setInterval(() => {
        ReportScheduleService.processDueSchedules().catch(err => {
          logger.error('ReportScheduleService tick error:', err)
        })
      }, 60_000)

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

      const { ApiRouter } = await import('@buildlish/core')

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
    const { ModelRegistry } = await import('@buildlish/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    if (!MenuModel) return

    try {
      const deprecated = ['dashboard', 'settings', 'settings_group']
      for (const code of deprecated) {
        const old = await MenuModel.findAll({ where: { code }, limit: 1 })
        if (old.length > 0) await MenuModel.delete((old[0] as any).id)
      }
    } catch {}

    // Clean up old app codes that were replaced by manifest-driven module codes
    const ModuleModel = ModelRegistry.getAllModels().get('modules')
    if (!ModuleModel) return

    try {
      const oldAppCodes = ['settings', 'discuss'] // replaced by 'base' and 'mail'
      for (const code of oldAppCodes) {
        const old = await ModuleModel.findAll({ where: { code }, limit: 1 })
        if (old.length > 0) {
          const oldId = (old[0] as any).id
          // Reassign any menus still pointing to the old module
          if (MenuModel) {
            const orphanMenus: any[] = await MenuModel.findAll({ where: { app_id: oldId }, limit: 100 })
            if (orphanMenus.length > 0) {
              const newCode = code === 'settings' ? 'base' : 'mail'
              const newModules = await ModuleModel.findAll({ where: { code: newCode }, limit: 1 })
              const newModuleId = (newModules[0] as any)?.id
              if (newModuleId) {
                for (const menu of orphanMenus) {
                  await MenuModel.update(menu.id, { app_id: newModuleId })
                }
              }
            }
          }
        }
      }
    } catch {}
  }

  private static async seedLanguages(): Promise<void> {
    const { db } = await import('@buildlish/core')

    // Skip if already seeded
    const count = await db.getOne<{ count: string }>('SELECT COUNT(*)::text as count FROM languages')
    if (count && parseInt(count.count) > 50) {
      logger.info(`Languages already seeded (${count.count} rows), skipping`)
      return
    }

    const { languages } = await import('./data/languages.js')

    // Batch insert with ON CONFLICT
    const chunkSize = 50
    for (let i = 0; i < languages.length; i += chunkSize) {
      const chunk = languages.slice(i, i + chunkSize)
      const values: string[] = []
      const params: any[] = []
      let idx = 1
      for (const lang of chunk) {
        values.push(`($${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, 'active')`)
        params.push(lang.code, lang.name, lang.nativeName || lang.name, lang.direction || 'ltr', lang.isDefault || false)
      }
      await db.query(`
        INSERT INTO languages (code, name, nativename, direction, isdefault, status)
        VALUES ${values.join(', ')}
        ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, nativename = EXCLUDED.nativename
      `, params)
    }

    logger.info(`Seeded ${languages.length} languages`)
  }

  private static async seedCountries(): Promise<void> {
    const { db } = await import('@buildlish/core')

    const count = await db.getOne<{ count: string }>('SELECT COUNT(*)::text as count FROM countries')
    if (count && parseInt(count.count) > 100) {
      logger.info(`Countries already seeded (${count.count} rows), skipping`)
      return
    }

    const { countries } = await import('./data/countries.js')

    const chunkSize = 50
    for (let i = 0; i < countries.length; i += chunkSize) {
      const chunk = countries.slice(i, i + chunkSize)
      const values: string[] = []
      const params: any[] = []
      let idx = 1
      for (const c of chunk) {
        values.push(`($${idx++}, $${idx++}, $${idx++}, 'active')`)
        params.push(c.code, c.name, c.phoneCode || '')
      }
      await db.query(`
        INSERT INTO countries (code, name, phonecode, status)
        VALUES ${values.join(', ')}
        ON CONFLICT (code) DO NOTHING
      `, params)
    }

    logger.info(`Seeded ${countries.length} countries`)
  }

  private static async seedTimezones(): Promise<void> {
    const { db } = await import('@buildlish/core')

    const count = await db.getOne<{ count: string }>('SELECT COUNT(*)::text as count FROM timezones')
    if (count && parseInt(count.count) > 30) {
      logger.info(`Timezones already seeded (${count.count} rows), skipping`)
      return
    }

    const { timezones } = await import('./data/timezones.js')

    const values: string[] = []
    const params: any[] = []
    let idx = 1
    for (const tz of timezones) {
      values.push(`($${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, 'active')`)
      params.push(tz.name, tz.label || '', tz.utcOffset || '', tz.offsetMinutes || 0, tz.countryCode || '', tz.isDefault || false)
    }

    await db.query(`
      INSERT INTO timezones (name, label, utcoffset, offsetminutes, countrycode, isdefault, status)
      VALUES ${values.join(', ')}
      ON CONFLICT (name) DO NOTHING
    `, params)

    logger.info(`Seeded ${timezones.length} timezones`)
  }

  private static async seedCurrencies(): Promise<void> {
    const { db } = await import('@buildlish/core')

    const count = await db.getOne<{ count: string }>('SELECT COUNT(*)::text as count FROM currencies')
    if (count && parseInt(count.count) > 30) {
      logger.info(`Currencies already seeded (${count.count} rows), skipping`)
      return
    }

    const { currencies } = await import('./data/currencies.js')

    const values: string[] = []
    const params: any[] = []
    let idx = 1
    for (const cur of currencies) {
      values.push(`($${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, 'active')`)
      params.push(cur.code, cur.name, cur.symbol || cur.code, cur.decimals ?? 2, cur.isDefault || false)
    }

    await db.query(`
      INSERT INTO currencies (code, name, symbol, decimals, isdefault, status)
      VALUES ${values.join(', ')}
      ON CONFLICT (code) DO NOTHING
    `, params)

    logger.info(`Seeded ${currencies.length} currencies`)
  }

  private static async seedPermissions(): Promise<void> {
    const { ModelRegistry, db } = await import('@buildlish/core')

    const allModels = ModelRegistry.getAllModels()
    const actions = ['create', 'read', 'update', 'delete', 'list', 'export', 'import']

    // 1. Bulk-upsert all CRUD permissions in a single query
    const permValues: string[] = []
    const permParams: any[] = []
    let paramIdx = 1

    for (const [tableName] of allModels) {
      for (const action of actions) {
        const code = `${tableName}:${action}`
        const name = `${action.charAt(0).toUpperCase() + action.slice(1)} ${tableName}`
        permValues.push(`($${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, true)`)
        permParams.push(name, code, tableName, action, 'base')
      }
    }

    if (permValues.length > 0) {
      await db.query(`
        INSERT INTO permissions (name, code, resource, action, module, is_active)
        VALUES ${permValues.join(', ')}
        ON CONFLICT (code) DO NOTHING
      `, permParams)
    }

    // Load all permissions into a map
    const allPerms = await db.getMany<{ id: string; code: string }>('SELECT id, code FROM permissions')
    const permissionIds: Record<string, string> = {}
    for (const p of allPerms) permissionIds[p.code] = p.id

    // 2. Bulk-upsert default roles
    const defaultRoles = [
      { name: 'Super Admin', code: 'super_admin', description: 'Full system access', sequence: 1 },
      { name: 'Admin', code: 'admin', description: 'Administrative access', sequence: 2 },
      { name: 'Manager', code: 'manager', description: 'Manager level access', sequence: 3 },
      { name: 'User', code: 'user', description: 'Basic user access', sequence: 4 },
      { name: 'Guest', code: 'guest', description: 'Read-only access', sequence: 5 },
    ]

    for (const r of defaultRoles) {
      await db.query(`
        INSERT INTO roles (name, code, description, sequence, is_active)
        VALUES ($1, $2, $3, $4, true)
        ON CONFLICT (code) DO NOTHING
      `, [r.name, r.code, r.description, r.sequence])
    }

    const allRoles = await db.getMany<{ id: string; code: string }>('SELECT id, code FROM roles')
    const roleIds: Record<string, string> = {}
    for (const r of allRoles) roleIds[r.code] = r.id

    // 3. Bulk-assign permissions to roles
    const buildRolePermPairs = (roleCode: string, permCodes: string[]): Array<[string, string]> => {
      const roleId = roleIds[roleCode]
      if (!roleId) return []
      return permCodes.filter(c => permissionIds[c]).map(c => [roleId, permissionIds[c]!])
    }

    // super_admin gets ALL permissions
    const allPermCodes = Object.keys(permissionIds)
    const superAdminPairs = buildRolePermPairs('super_admin', allPermCodes)

    // admin gets admin-relevant resources
    const adminResources = ['users', 'roles', 'permissions', 'groups', 'user_groups', 'group_roles', 'role_permissions',
      'settings', 'menus', 'views', 'configs', 'activities', 'sessions', 'modules', 'actions', 'log_messages',
      'companies', 'departments', 'branches']
    const adminPermCodes = adminResources.flatMap(r => actions.map(a => `${r}:${a}`))
    const adminPairs = buildRolePermPairs('admin', adminPermCodes)

    // manager gets data resources
    const managerResources = ['companies', 'departments', 'branches', 'users', 'currencies', 'languages', 'countries', 'states', 'cities', 'sequences']
    const managerPermCodes = managerResources.flatMap(r => actions.map(a => `${r}:${a}`))
    const managerPairs = buildRolePermPairs('manager', managerPermCodes)

    // user gets read/list on everything
    const userPermCodes = Array.from(allModels.keys()).flatMap(t => [`${t}:read`, `${t}:list`])
    const userPairs = buildRolePermPairs('user', userPermCodes)

    const allPairs = [...superAdminPairs, ...adminPairs, ...managerPairs, ...userPairs]

    if (allPairs.length > 0) {
      // Batch in chunks of 500 to avoid query size limits
      const chunkSize = 500
      for (let i = 0; i < allPairs.length; i += chunkSize) {
        const chunk = allPairs.slice(i, i + chunkSize)
        const rpValues: string[] = []
        const rpParams: any[] = []
        let idx = 1
        for (const [roleId, permId] of chunk) {
          rpValues.push(`($${idx++}, $${idx++})`)
          rpParams.push(roleId, permId)
        }
        await db.query(`
          INSERT INTO role_permissions (role_id, permission_id)
          VALUES ${rpValues.join(', ')}
          ON CONFLICT DO NOTHING
        `, rpParams)
      }
    }

    // 4. Bulk-upsert default groups
    const defaultGroups = [
      { name: 'Administration / Settings', code: 'admin_settings', category: 'Administration', description: 'Full administrative access', sequence: 1 },
      { name: 'Administration / Access Rights', code: 'admin_access', category: 'Administration', description: 'Manage users, groups, and permissions', sequence: 2 },
      { name: 'Internal User', code: 'internal_user', category: 'General', description: 'Basic internal user access', sequence: 3 },
      { name: 'Portal User', code: 'portal_user', category: 'General', description: 'External portal access', sequence: 4 },
      // The `developer` group gates technical / debug UI behind both
      // membership AND a session-scoped dev-mode toggle. Inspired by
      // Odoo's `base.group_no_one` ("see No One"), which reveals
      // technical fields, raw JSON, internal IDs, migration controls,
      // and version-history detail. Membership alone is not enough —
      // the user must also flip dev mode on, so admins can stay opted
      // in long-term without cluttering the day-to-day UI.
      { name: 'Developer', code: 'developer', category: 'Technical', description: 'Reveals technical UI, raw JSON, internal IDs, and version-history details when dev mode is on', sequence: 5 },
    ]

    for (const g of defaultGroups) {
      await db.query(`
        INSERT INTO groups (name, code, category, description, sequence, is_active)
        VALUES ($1, $2, $3, $4, $5, true)
        ON CONFLICT (code) DO NOTHING
      `, [g.name, g.code, g.category, g.description, g.sequence])
    }

    const allGroups = await db.getMany<{ id: string; code: string }>('SELECT id, code FROM groups')
    const groupIds: Record<string, string> = {}
    for (const g of allGroups) groupIds[g.code] = g.id

    // 5. Assign roles to groups
    const groupRoleAssignments = [
      ['admin_settings', 'super_admin'],
      ['admin_access', 'admin'],
      ['internal_user', 'user'],
      ['portal_user', 'guest'],
    ]

    for (const [groupCode, roleCode] of groupRoleAssignments) {
      const gId = groupIds[groupCode!]
      const rId = roleIds[roleCode!]
      if (gId && rId) {
        await db.query(`
          INSERT INTO group_roles (group_id, role_id)
          VALUES ($1, $2)
          ON CONFLICT DO NOTHING
        `, [gId, rId])
      }
    }

    // 6. Migrate existing users: assign to internal_user, admins to admin_settings
    if (groupIds['internal_user']) {
      await db.query(`
        INSERT INTO user_groups (user_id, group_id)
        SELECT id, $1 FROM users
        WHERE NOT EXISTS (
          SELECT 1 FROM user_groups WHERE user_id = users.id AND group_id = $1
        )
      `, [groupIds['internal_user']])
    }

    if (groupIds['admin_settings']) {
      await db.query(`
        INSERT INTO user_groups (user_id, group_id)
        SELECT id, $1 FROM users
        WHERE type = 'admin'
        AND NOT EXISTS (
          SELECT 1 FROM user_groups WHERE user_id = users.id AND group_id = $1
        )
      `, [groupIds['admin_settings']])
    }

    // Admins are auto-enrolled in `developer` so the dev-mode toggle
    // is actually usable on first boot. Other users join via the
    // groups UI or by an admin's grant.
    if (groupIds['developer']) {
      await db.query(`
        INSERT INTO user_groups (user_id, group_id)
        SELECT id, $1 FROM users
        WHERE type = 'admin'
        AND NOT EXISTS (
          SELECT 1 FROM user_groups WHERE user_id = users.id AND group_id = $1
        )
      `, [groupIds['developer']])
    }

    logger.info(`Seeded ${Object.keys(permissionIds).length} permissions, ${defaultRoles.length} roles, ${defaultGroups.length} groups`)
  }
}
