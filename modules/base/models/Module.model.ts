import { BaseModel, FieldDefinition, ModuleLoader, Model } from '@buildlish/core'

export interface ModuleInterface {
  id?: string
  name: string
  code: string
  description?: string
  version: string
  type: 'system' | 'application' | 'addon'
  status: 'available' | 'installed' | 'disabled' | 'updating' | 'missing'
  /** Odoo-style: true when this module is a top-level App (shows in App Launcher). */
  application: boolean
  isActive: boolean
  isSystem: boolean
  path: string
  dependencies: string[]
  /** Tables this module owns, captured at install time. Used by the
   *  uninstaller to tear down even when the module's code has been
   *  removed from disk. Populated from manifest.models on every sync. */
  installedTables?: string[]
  /** App codes this module extends (inheritance/extension). When
   *  populated the module is an extension — it injects into other apps'
   *  menu trees rather than rendering its own launcher tile. */
  extends?: string[]
  author?: string
  category?: string
  icon?: string
  color?: string
  sequence?: number
  iconUrl?: string
  screenshots?: string[]
  license?: string
  homepage?: string
  repository?: string
  keywords?: string[]
  installDate?: Date
  updateDate?: Date
  /** Last time this module was seen on disk during discovery. Used to
   *  distinguish freshly-missing modules from long-disabled ones. */
  lastSeenAt?: Date
  config?: Record<string, any>
  metadata?: Record<string, any>
  createdAt?: Date
  updatedAt?: Date
  createdBy?: string
  updatedBy?: string
}

@Model({
  tableName: 'modules',
  timestamps: true,
  softDelete: false,
  audit: false,
  acl: false,
  multiTenant: false,
})
export class ModuleModel extends BaseModel implements ModuleInterface {
  public name!: string
  public code!: string
  public description?: string
  public version!: string
  public type!: 'system' | 'application' | 'addon'
  public status!: 'available' | 'installed' | 'disabled' | 'updating' | 'missing'
  public application!: boolean
  public isActive!: boolean
  public isSystem!: boolean
  public path!: string
  public dependencies!: string[]
  public installedTables?: string[]
  public extends?: string[]
  public author?: string
  public category?: string
  public icon?: string
  public color?: string
  public sequence?: number
  public iconUrl?: string
  public screenshots?: string[]
  public license?: string
  public homepage?: string
  public repository?: string
  public keywords?: string[]
  public installDate?: Date
  public updateDate?: Date
  public lastSeenAt?: Date
  public config?: Record<string, any>
  public metadata?: Record<string, any>

  static getTableName(): string {
    return 'modules'
  }

  // ── Server Action Methods ──
  // Action definitions are seeded from actions/index.ts into the DB.
  // These static methods are called dynamically by the action handler.

  static async actionInstall(ids: string[]) {
    const loader = ModuleLoader.getInstance()
    if (!loader) throw new Error('ModuleLoader not initialized')

    const results = []
    for (const id of ids) {
      const record = await ModuleModel.findById<ModuleInterface>(id)
      if (!record) continue

      const result = await loader.installModule(record.code)
      if (result.success) {
        await ModuleModel.update(id, {
          status: 'installed',
          isActive: true,
          installDate: new Date(),
        })
      }
      results.push({ code: record.code, ...result })
    }
    return results
  }

  static async actionUpgrade(ids: string[]) {
    const loader = ModuleLoader.getInstance()
    if (!loader) throw new Error('ModuleLoader not initialized')

    let upgraded = 0
    const failures: string[] = []
    for (const id of ids) {
      const record = await ModuleModel.findById<ModuleInterface>(id)
      if (!record) continue

      const result = await loader.upgradeModule(record.code)
      if (result.success) {
        await ModuleModel.update(id, { updateDate: new Date() })
        upgraded++
      } else {
        failures.push(`${record.code}: ${result.message}`)
      }
    }

    if (failures.length > 0) {
      return {
        effect: 'notification' as const,
        message: `Upgraded ${upgraded}, failed: ${failures.join('; ')}`,
        type: 'warning' as const,
      }
    }
    return {
      effect: 'notification' as const,
      message: `${upgraded} module(s) upgraded — views, menus, and actions reloaded`,
      type: 'success' as const,
    }
  }

  /**
   * Uninstall a module — works for both healthy (status='installed') and
   * `status='missing'` rows. Missing rows are torn down using
   * `installedTables` persisted at install time, so the action remains
   * useful even after the module's code has been deleted from disk.
   */
  static async actionUninstall(ids: string[]) {
    const loader = ModuleLoader.getInstance()
    if (!loader) throw new Error('ModuleLoader not initialized')

    const results = []
    for (const id of ids) {
      const record = await ModuleModel.findById<ModuleInterface>(id)
      if (!record) continue

      const result = await loader.uninstallModule(record.code)
      results.push({ code: record.code, ...result })
    }
    return results
  }

  static async actionReloadAll(_ids: string[]) {
    const loader = ModuleLoader.getInstance()
    if (!loader) throw new Error('ModuleLoader not initialized')

    const result = await loader.reloadModules()
    return {
      effect: 'notification' as const,
      message: `Reload complete: ${result.installed.length} installed, ${result.upgraded.length} upgraded, ${result.failed.length} failed`,
      type: result.failed.length > 0 ? 'warning' as const : 'success' as const,
    }
  }

  static schema: Record<string, FieldDefinition> = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', length: 100, required: true },
    code: { type: 'string', length: 50, required: true, unique: true },
    description: { type: 'text' },
    version: { type: 'string', length: 20, required: true },
    type: { type: 'enum', enumName: 'module_type_enum', enum: ['system', 'application', 'addon'], default: 'application' },
    status: { type: 'enum', enumName: 'module_status_enum', enum: ['available', 'installed', 'disabled', 'updating', 'missing'], default: 'available' },
    application: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    isSystem: { type: 'boolean', default: false },
    path: { type: 'string', length: 500, required: true },
    dependencies: { type: 'jsonb', default: '[]' },
    installedTables: { type: 'jsonb', default: '[]' },
    extends: { type: 'jsonb', default: '[]' },
    author: { type: 'string', length: 100 },
    category: { type: 'string', length: 50 },
    icon: { type: 'string', length: 50 },
    color: { type: 'string', length: 20 },
    sequence: { type: 'integer', default: 10 },
    iconUrl: { type: 'text' },
    screenshots: { type: 'jsonb' },
    license: { type: 'string', length: 50 },
    homepage: { type: 'text' },
    repository: { type: 'text' },
    keywords: { type: 'jsonb' },
    installDate: { type: 'datetime' },
    updateDate: { type: 'datetime' },
    lastSeenAt: { type: 'datetime' },
    config: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
    /** Admin override — hide this module from the app launcher even if
     *  it has an icon. Useful for marking installed-but-infrastructure
     *  modules ("base", "queue", "cron") so they don't clutter the
     *  workspace. Defaults to false — backwards-compatible with the
     *  pre-existing icon-as-proxy behaviour. */
    hidden: { type: 'boolean', default: false },
  }

  static options = {
    timestamps: true,
    acl: false,
    indexes: [
      { name: 'modules_code_unique', fields: ['code'], unique: true },
      { name: 'modules_status_idx', fields: ['status'] },
      { name: 'modules_type_idx', fields: ['type'] },
      { name: 'modules_active_idx', fields: ['isActive'] },
      { name: 'modules_application_idx', fields: ['application'] },
      { name: 'modules_sequence_idx', fields: ['sequence'] },
    ],
  }
}