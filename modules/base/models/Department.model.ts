import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'departments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true
})
export class Department extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 20 },
    name: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id' } },
    parentDepartmentId: { type: 'uuid', reference: { table: 'departments', field: 'id' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    level: { type: 'integer', default: 1 },
    path: { type: 'text' },

    budget: { type: 'decimal', precision: 15, scale: 2 },
    headcount: { type: 'integer' },

    costCenter: { type: 'string', length: 50 },
    profitCenter: { type: 'string', length: 50 },

    status: {
      type: 'enum',
      enumName: 'department_status_enum',
      enum: ['active', 'inactive', 'reorganizing'],
      default: 'active'
    },

    location: { type: 'string', length: 200 },
    email: { type: 'email' },
    phone: { type: 'phone' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['code', 'companyId'], unique: true },
    { columns: ['parentDepartmentId'] },
    { columns: ['managerId'] }
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    parentDepartment: { type: 'belongsTo', model: 'Department', foreignKey: 'parentDepartmentId' },
    subDepartments: { type: 'hasMany', model: 'Department', foreignKey: 'parentDepartmentId' },
    manager: { type: 'belongsTo', model: 'User', foreignKey: 'managerId' },
    employees: { type: 'hasMany', model: 'User', foreignKey: 'departmentId' }
  }
}