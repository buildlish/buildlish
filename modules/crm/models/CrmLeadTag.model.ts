import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'crm_lead_tags',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class CrmLeadTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    leadId: { type: 'uuid', required: true, reference: { table: 'crm_leads', field: 'id', onDelete: 'CASCADE' } },
    tagId: { type: 'uuid', required: true, reference: { table: 'crm_tags', field: 'id', onDelete: 'CASCADE' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['leadId', 'tagId'], unique: true },
  ]

  static relations = {
    lead: { type: 'belongsTo', model: 'CrmLead', foreignKey: 'leadId' },
    tag: { type: 'belongsTo', model: 'CrmTag', foreignKey: 'tagId' },
  }
}
