import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'crm_activities',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class CrmActivity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    activityType: {
      type: 'enum',
      enumName: 'crm_activity_type_enum',
      enum: ['call', 'meeting', 'email', 'task', 'note', 'follow_up'],
      default: 'task'
    },

    leadId: { type: 'uuid', reference: { table: 'crm_leads', field: 'id', onDelete: 'CASCADE' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    dueDate: { type: 'timestamptz' },
    duration: { type: 'decimal', precision: 5, scale: 2 },

    status: {
      type: 'enum',
      enumName: 'crm_activity_status_enum',
      enum: ['planned', 'in_progress', 'done', 'cancelled', 'overdue'],
      default: 'planned'
    },

    priority: {
      type: 'enum',
      enumName: 'crm_activity_priority_enum',
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },

    summary: { type: 'text' },
    description: { type: 'text' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['leadId'] },
    { columns: ['userId'] },
    { columns: ['dueDate'] },
    { columns: ['status'] },
    { columns: ['activityType'] },
  ]

  static relations = {
    lead: { type: 'belongsTo', model: 'CrmLead', foreignKey: 'leadId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
  }
}
