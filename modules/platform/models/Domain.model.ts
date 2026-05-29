import { BaseModel, Model } from '@buildlish/core'

/**
 * Domain — a custom hostname pointed at an environment.
 *
 * Sister model to persona_domains (modules/personas). The personas one
 * binds a hostname to a persona inside an already-running tenant runtime.
 * This one is upstream of that: it tells the platform router which
 * environment to send traffic for a given host to in the first place.
 *
 * Verification + ACM issuance mirror the persona_domains flow so the UX
 * is identical in both tables — operators only learn one pattern.
 */
@Model({
  tableName: 'platform_domains',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Domain extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    environmentId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_environments', field: 'id', onDelete: 'CASCADE' },
    },

    hostname: {
      type: 'string', required: true, unique: true, length: 253,
      help: 'Fully-qualified host name (e.g. app.acmemotors.com).',
    },

    isPrimary: {
      type: 'boolean', default: false,
      help: 'Only one primary per environment. The platform serves redirects from non-primaries to the primary.',
    },

    status: {
      type: 'enum',
      enumName: 'platform_domain_status_enum',
      enum: ['pending', 'verifying', 'active', 'failed', 'revoked'],
      default: 'pending',
      required: true,
    },

    verificationToken: { type: 'string', length: 120 },
    verifiedAt: { type: 'timestamptz' },

    tlsManagedBy: {
      type: 'enum',
      enumName: 'platform_domain_tls_enum',
      enum: ['platform', 'external'],
      default: 'platform',
      required: true,
    },
    tlsCertExpiresAt: { type: 'timestamptz' },

    lastError: { type: 'text' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['hostname'] },
    { columns: ['status'] },
  ]
}
