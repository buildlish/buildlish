import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'crm_stages',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class CrmStage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    sequence: { type: 'integer', default: 10 },

    isFolded: { type: 'boolean', default: false },
    isWon: { type: 'boolean', default: false },

    probability: { type: 'decimal', precision: 5, scale: 2, default: 0 },

    description: { type: 'text' },
    color: { type: 'string', length: 20 },

    is_active: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['sequence'] },
  ]

  static relations = {
    leads: { type: 'hasMany', model: 'CrmLead', foreignKey: 'stageId' },
  }
}
