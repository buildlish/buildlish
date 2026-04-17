import { BaseModel, Model, ModelRegistry } from '@buildlish/core'

@Model({
  tableName: 'web_domains',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebDomain extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    domain: { type: 'string', required: true, unique: true, length: 255 },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      required: true,
      reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' }
    },

    sslEnabled: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    isPrimary: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['domain'], unique: true },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['isActive'] }
  ]

  // ── Business Methods ──

  /** Find which project a domain maps to */
  static async resolveProject(domain: string): Promise<any | null> {
    const domains = await this.findAll({
      where: { domain, isActive: true },
      limit: 1
    })
    if (!domains.length) return null
    const ProjectModel = ModelRegistry.getAllModels().get('web_projects')
    if (!ProjectModel) return null
    return (ProjectModel as any).findById((domains[0] as any).projectId)
  }

  /** Check if a domain name is already taken */
  static async isDomainAvailable(domain: string): Promise<boolean> {
    const existing = await this.findAll({
      where: { domain },
      limit: 1
    })
    return existing.length === 0
  }
}
