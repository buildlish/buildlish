import { BaseModel, Model } from '@buildlish/core'

/**
 * SecretAccessLog — append-only audit trail of every secret touch.
 *
 * One row per read / write / rotate / share / revoke / decrypt-fail. Indexed
 * for compliance queries ("show me every read of stripe.* in the last 90
 * days"). Never deleted by application code; retention is policy-driven.
 */
@Model({
  tableName: 'secret_access_logs',
  timestamps: false,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class SecretAccessLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    secretId: {
      type: 'uuid',
      reference: { table: 'secrets', field: 'id', onDelete: 'SET NULL' }
    },
    secretCode: { type: 'string', length: 200 },

    action: {
      type: 'enum',
      enumName: 'secret_access_action_enum',
      enum: ['read', 'write', 'create', 'update', 'rotate', 'share', 'revoke', 'delete', 'decrypt_failed', 'expired'],
      default: 'read'
    },

    // Who / what touched it
    actorType: {
      type: 'enum',
      enumName: 'secret_access_actor_enum',
      enum: ['user', 'module', 'system', 'webhook', 'api', 'anonymous'],
      default: 'user'
    },
    actorId: { type: 'string', length: 200 },
    actorName: { type: 'string', length: 200 },

    moduleCode: { type: 'string', length: 80 },

    // Request context
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    requestId: { type: 'string', length: 120 },
    surface: { type: 'string', length: 60 },

    // Resolution path — which scope hit
    resolvedScope: { type: 'string', length: 40 },

    success: { type: 'boolean', default: true },
    error: { type: 'text' },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    timestamp: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    metadata: { type: 'jsonb' }
  }

  static indexes = [
    { columns: ['secretId'] },
    { columns: ['secretCode'] },
    { columns: ['actorId'] },
    { columns: ['action'] },
    { columns: ['moduleCode'] },
    { columns: ['timestamp'] },
    { columns: ['companyId'] }
  ]
}
