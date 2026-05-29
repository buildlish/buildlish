import { BaseModel, Model } from '@buildlish/core'

/**
 * Department — organisational tree (Company → Division → Department → Team).
 * Self-referencing parent FK with materialised `path` for fast subtree queries
 * (head-count rollups, leave approval chain walking, payroll cost-centre rollups).
 */
@Model({
  tableName: 'hr_departments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Department extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    parentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    path: { type: 'string', length: 500 },                                // materialised path: /root/eng/web
    level: { type: 'integer', default: 0 },

    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    costCenter: { type: 'string', length: 60 },                           // accounting analytic key

    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['path'] },
    { columns: ['managerId'] },
  ]
}
