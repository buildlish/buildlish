import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'branches',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true
})
export class Branch extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 20 },
    name: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id' } },
    parentBranchId: { type: 'uuid', reference: { table: 'branches', field: 'id' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    type: {
      type: 'enum',
      enumName: 'branch_type_enum',
      enum: ['headquarters', 'branch', 'office', 'warehouse', 'store', 'factory'],
      default: 'branch'
    },

    status: {
      type: 'enum',
      enumName: 'branch_status_enum',
      enum: ['active', 'inactive', 'closing', 'closed'],
      default: 'active'
    },

    address: { type: 'jsonb' },
    location: { type: 'point' },

    email: { type: 'email' },
    phone: { type: 'phone' },
    fax: { type: 'string', length: 20 },

    timezone: { type: 'string', length: 50 },
    currency: { type: 'string', length: 3 },
    language: { type: 'string', length: 5 },

    openingHours: { type: 'jsonb' },
    holidays: { type: 'jsonb' },

    employeeCount: { type: 'integer' },
    capacity: { type: 'integer' },

    metadata: { type: 'jsonb' },

    openedAt: { type: 'date' },
    closedAt: { type: 'date' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['code', 'companyId'], unique: true },
    { columns: ['parentBranchId'] },
    { columns: ['managerId'] },
    { columns: ['type'] }
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    parentBranch: { type: 'belongsTo', model: 'Branch', foreignKey: 'parentBranchId' },
    subBranches: { type: 'hasMany', model: 'Branch', foreignKey: 'parentBranchId' },
    manager: { type: 'belongsTo', model: 'User', foreignKey: 'managerId' },
    employees: { type: 'hasMany', model: 'User', foreignKey: 'branchId' }
  }
}