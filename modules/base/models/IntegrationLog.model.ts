import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'integration_logs',
  timestamps: true,
  softDelete: false,
  audit: false,
  acl: false,
  multiTenant: false
})
export class IntegrationLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    integrationId: { type: 'uuid', reference: { table: 'integrations', field: 'id', onDelete: 'CASCADE' }, required: true },

    operation: {
      type: 'selection',
      required: true,
      enum: ['sync_inbound', 'sync_outbound', 'test_connection', 'webhook_received', 'api_call', 'error']
    },

    status: {
      type: 'selection',
      required: true,
      enum: ['success', 'partial', 'failed'],
    },

    recordsProcessed: { type: 'integer', default: 0 },
    recordsCreated: { type: 'integer', default: 0 },
    recordsUpdated: { type: 'integer', default: 0 },
    recordsFailed: { type: 'integer', default: 0 },

    duration: { type: 'integer' },  // milliseconds

    request: { type: 'json' },
    response: { type: 'json' },

    errorMessage: { type: 'text' },
    metadata: { type: 'json', default: '{}' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['integrationId'] },
    { columns: ['operation'] },
    { columns: ['status'] },
    { columns: ['createdAt'] },
  ]
}
