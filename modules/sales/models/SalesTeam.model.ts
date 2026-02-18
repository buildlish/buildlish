import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'sales_teams',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class SalesTeam extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 50 },

    // Team leader
    leaderId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Company
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Targets
    invoicedTarget: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    quotationTarget: { type: 'integer', default: 0 },

    // Settings
    color: { type: 'string', length: 20 },
    description: { type: 'text' },
    is_active: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['leaderId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    leader: { type: 'belongsTo', model: 'User', foreignKey: 'leaderId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    members: { type: 'hasMany', model: 'SalesTeamMember', foreignKey: 'teamId' },
    quotations: { type: 'hasMany', model: 'SalesQuotation', foreignKey: 'teamId' },
    orders: { type: 'hasMany', model: 'SalesOrder', foreignKey: 'teamId' },
  }
}
