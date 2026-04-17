import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'report_deliveries',
  timestamps: true,
  softDelete: false,
  audit: false,
  acl: false,
  multiTenant: false
})
export class ReportDelivery extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Which schedule triggered this
    reportScheduleId: { type: 'uuid', required: true, reference: { table: 'report_schedules', field: 'id', onDelete: 'CASCADE' } },
    reportTemplateId: { type: 'uuid', reference: { table: 'report_templates', field: 'id', onDelete: 'SET NULL' } },

    // What was generated
    format: { type: 'string', length: 10 },
    fileName: { type: 'string', length: 500 },
    fileSize: { type: 'integer' },

    // How it was delivered
    deliveryMethod: { type: 'string', length: 50 },
    recipients: { type: 'json' },

    // Status
    status: {
      type: 'enum',
      enumName: 'report_delivery_status_enum',
      enum: ['pending', 'generating', 'delivering', 'success', 'failed'],
      default: 'pending',
      required: true,
    },
    error: { type: 'text' },
    duration: { type: 'integer' },  // ms

    // If stored, the attachment ID
    attachmentId: { type: 'uuid', reference: { table: 'attachments', field: 'id', onDelete: 'SET NULL' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['reportScheduleId'] },
    { columns: ['status'] },
    { columns: ['createdAt'] },
  ]
}
