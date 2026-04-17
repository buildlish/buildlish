import { BaseModel, FieldDefinition, ModuleLoader, Model } from '@buildlish/core'

export interface ModuleInterface {
  id?: string
  name: string
  code: string
  description?: string
  version: string
  type: 'system' | 'application' | 'addon'
  status: 'available' | 'installed' | 'disabled' | 'updating'
  isActive: boolean
  isSystem: boolean
  path: string
  dependencies: string[]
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
  public status!: 'available' | 'installed' | 'disabled' | 'updating'
  public isActive!: boolean
  public isSystem!: boolean
  public path!: string
  public dependencies!: string[]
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
    status: { type: 'enum', enumName: 'module_status_enum', enum: ['available', 'installed', 'disabled', 'updating'], default: 'available' },
    isActive: { type: 'boolean', default: true },
    isSystem: { type: 'boolean', default: false },
    path: { type: 'string', length: 500, required: true },
    dependencies: { type: 'jsonb', default: '[]' },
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
    config: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static options = {
    timestamps: true,
    acl: false,
    indexes: [
      { name: 'modules_code_unique', fields: ['code'], unique: true },
      { name: 'modules_status_idx', fields: ['status'] },
      { name: 'modules_type_idx', fields: ['type'] },
      { name: 'modules_active_idx', fields: ['isActive'] },
      { name: 'modules_sequence_idx', fields: ['sequence'] },
    ],
  }
}