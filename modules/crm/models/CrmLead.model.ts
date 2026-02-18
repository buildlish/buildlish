import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'crm_leads',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class CrmLead extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Lead info
    name: { type: 'string', required: true, length: 200 },
    type: {
      type: 'enum',
      enumName: 'crm_lead_type_enum',
      enum: ['lead', 'opportunity'],
      default: 'lead'
    },

    // Contact info
    contactName: { type: 'string', length: 200 },
    email: { type: 'email' },
    phone: { type: 'phone' },
    mobile: { type: 'phone' },
    website: { type: 'url' },
    jobTitle: { type: 'string', length: 100 },

    // Company
    companyName: { type: 'string', length: 200 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Address
    street: { type: 'string', length: 200 },
    city: { type: 'string', length: 100 },
    state: { type: 'string', length: 100 },
    zip: { type: 'string', length: 20 },
    country: { type: 'string', length: 100 },

    // Pipeline
    stageId: { type: 'uuid', reference: { table: 'crm_stages', field: 'id', onDelete: 'SET NULL' } },
    priority: {
      type: 'enum',
      enumName: 'crm_lead_priority_enum',
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    probability: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    expectedRevenue: { type: 'decimal', precision: 15, scale: 2 },
    expectedCloseDate: { type: 'date' },

    // Assignment
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    teamId: { type: 'uuid' },

    // Source & Campaign
    source: {
      type: 'enum',
      enumName: 'crm_lead_source_enum',
      enum: ['website', 'email', 'phone', 'referral', 'social_media', 'advertisement', 'trade_show', 'cold_call', 'other'],
      default: 'other'
    },
    medium: { type: 'string', length: 100 },
    campaign: { type: 'string', length: 200 },

    // Status
    active: { type: 'boolean', default: true },
    lostReason: { type: 'text' },
    wonDate: { type: 'timestamptz' },
    lostDate: { type: 'timestamptz' },

    // Description & Notes
    description: { type: 'text' },
    internalNotes: { type: 'text' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['stageId'] },
    { columns: ['userId'] },
    { columns: ['companyId'] },
    { columns: ['type'] },
    { columns: ['source'] },
    { columns: ['priority'] },
    { columns: ['expectedCloseDate'] },
  ]

  static relations = {
    stage: { type: 'belongsTo', model: 'CrmStage', foreignKey: 'stageId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    tags: { type: 'hasMany', model: 'CrmLeadTag', foreignKey: 'leadId' },
    activities: { type: 'hasMany', model: 'CrmActivity', foreignKey: 'leadId' },
  }
}
