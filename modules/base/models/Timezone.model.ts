import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'timezones',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class Timezone extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, unique: true, length: 100 },   // e.g. "America/New_York"
    label: { type: 'string', required: true, length: 200 },                 // e.g. "(UTC-05:00) Eastern Time"
    utcOffset: { type: 'string', required: true, length: 10 },               // e.g. "-05:00"
    offsetMinutes: { type: 'integer', default: 0 },                          // e.g. -300

    region: { type: 'string', length: 50 },                                  // e.g. "Americas", "Europe"
    countryCode: { type: 'string', length: 2 },                              // e.g. "US", "GB"

    status: {
      type: 'enum',
      enumName: 'timezone_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    isDefault: { type: 'boolean', default: false },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['name'] },
    { columns: ['utcOffset'] },
    { columns: ['status'] },
    { columns: ['isDefault'] }
  ]
}
