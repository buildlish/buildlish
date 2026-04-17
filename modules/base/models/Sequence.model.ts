import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'sequences',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true
})
export class Sequence extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },

    prefix: { type: 'string', length: 20 },
    suffix: { type: 'string', length: 20 },
    separator: { type: 'string', length: 5, default: '-' },

    currentValue: { type: 'bigint', default: 0 },
    minValue: { type: 'bigint', default: 1 },
    maxValue: { type: 'bigint', default: 9999999999 },
    increment: { type: 'integer', default: 1 },

    paddingLength: { type: 'integer', default: 6 },
    paddingChar: { type: 'string', length: 1, default: '0' },

    resetPeriod: {
      type: 'enum',
      enumName: 'sequence_resetperiod_enum',
      enum: ['never', 'daily', 'monthly', 'yearly'],
      default: 'never'
    },
    lastResetAt: { type: 'timestamptz' },

    format: { type: 'string', length: 100 },

    isActive: { type: 'boolean', default: true },
    isLocked: { type: 'boolean', default: false },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id' } },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['companyId'] },
    { columns: ['branchId'] },
    { columns: ['isActive'] }
  ]
}