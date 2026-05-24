import { BaseModel, Model } from '@buildlish/core'

/**
 * PersonaDomain — a fully-qualified custom domain bound to a persona.
 *
 * Lets a tenant serve a persona on their own domain
 * (e.g. dealer-portal.acmemotors.com → tenant=acme, persona=dealer)
 * instead of (or in addition to) the auto subdomain
 * (dealers.acme.buildlish.com).
 *
 * DNS / TLS provisioning lifecycle:
 *   pending   → operator added the row but DNS records aren't published yet
 *   verifying → we're checking that the TXT/CNAME records resolve
 *   active    → records verified, TLS issued, requests are routed
 *   failed    → verification or cert provisioning failed; see lastError
 *
 * `tlsManagedBy` lets operators terminate TLS at their own edge
 * (Cloudflare, Fastly, their own NGINX) when policy requires.
 */
@Model({
  tableName: 'persona_domains',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PersonaDomain extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    personaId: {
      type: 'uuid', required: true,
      reference: { table: 'personas', field: 'id', onDelete: 'CASCADE' },
    },

    domain: {
      type: 'string', required: true, unique: true, length: 253,
      help: 'Fully-qualified host name. e.g. dealer-portal.acmemotors.com',
    },

    status: {
      type: 'enum',
      enumName: 'persona_domain_status_enum',
      enum: ['pending', 'verifying', 'active', 'failed'],
      default: 'pending',
      required: true,
    },

    verificationToken: {
      type: 'string', length: 120,
      help: 'TXT record value the operator must publish at _buildlish-verify.<domain>.',
    },
    verifiedAt: { type: 'timestamptz' },

    tlsManagedBy: {
      type: 'enum',
      enumName: 'persona_domain_tls_enum',
      enum: ['platform', 'external'],
      default: 'platform',
      required: true,
      help: "platform = we provision and renew TLS via ACME. external = the operator terminates TLS at their own edge and points it at us.",
    },

    redirectApex: {
      type: 'boolean', default: false,
      help: 'If true and the operator has also pointed their bare apex (acmemotors.com) at us, we 301 the apex to this host.',
    },

    lastError: { type: 'text' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['personaId'] },
    { columns: ['domain'] },
    { columns: ['status'] },
  ]
}
