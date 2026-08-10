import { BaseModel, Model } from '@buildlish/core'

/**
 * ProviderConfig — per-region credentials for a registered provider.
 *
 * Keeps secrets OUT of the Region row (cleaner audit boundary +
 * easier credential rotation). A region picks providers by code;
 * this table holds the actual API keys / webhook secrets for
 * each provider in each region.
 *
 * Multi-tenant + audited: every secret change leaves an audit
 * log entry. The `config` column is the right place for `secret`
 * type when that field lands.
 */
@Model({
  tableName: 'commerce_provider_configs',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ProviderConfig extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    kind: {
      type: 'enum',
      enumName: 'commerce_provider_kind',
      enum: ['payment', 'shipping', 'tax', 'notification'],
      required: true,
    },
    providerCode: { type: 'string', length: 100, required: true },

    /** Optional per-region scope. null = workspace-default. */
    regionId: {
      type: 'uuid',
      reference: { table: 'commerce_regions', onDelete: 'CASCADE' },
    },

    /** Provider-specific credentials + behaviour flags. Should
     *  be encrypted-at-rest in production. */
    config: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['kind', 'providerCode'] },
    { columns: ['regionId'] },
    { columns: ['kind', 'providerCode', 'regionId'], unique: true },
  ]
}
