import { BaseModel, Model } from '@tedred/core'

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

    companyId: {
      type: 'uuid',
      required: true,
      reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' }
    },

    homepageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'SET NULL' }
    },

    themeId: {
      type: 'uuid',
      reference: { table: 'web_themes', field: 'id', onDelete: 'SET NULL' }
    },

    sslEnabled: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    isPrimary: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    homepage: { type: 'belongsTo', model: 'WebPage', foreignKey: 'homepageId' },
    theme: { type: 'belongsTo', model: 'WebTheme', foreignKey: 'themeId' }
  }

  static indexes = [
    { columns: ['domain'], unique: true },
    { columns: ['companyId'] },
    { columns: ['isActive'] }
  ]
}
