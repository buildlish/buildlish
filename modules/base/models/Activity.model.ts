import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'activities',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true
})
export class Activity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id' } },
    sessionId: { type: 'uuid', reference: { table: 'sessions', field: 'id' } },

    type: {
      type: 'enum',
      enumName: 'activity_type_enum',
      enum: ['login', 'logout', 'create', 'read', 'update', 'delete', 'export', 'import', 'api_call', 'other'],
      required: true
    },

    resource: { type: 'string', length: 100 },
    resourceId: { type: 'string', length: 100 },
    action: { type: 'string', length: 100 },

    method: { type: 'string', length: 10 },
    path: { type: 'string', length: 500 },
    statusCode: { type: 'integer' },

    ipAddress: { type: 'inet' },
    userAgent: { type: 'text' },
    referer: { type: 'text' },

    requestData: { type: 'jsonb' },
    responseData: { type: 'jsonb' },
    metadata: { type: 'jsonb' },

    duration: { type: 'integer' },
    errorMessage: { type: 'text' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['userId'] },
    { columns: ['sessionId'] },
    { columns: ['type'] },
    { columns: ['resource'] },
    { columns: ['resourceId'] },
    { columns: ['createdAt'] }
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    session: { type: 'belongsTo', model: 'Session', foreignKey: 'sessionId' }
  }
}