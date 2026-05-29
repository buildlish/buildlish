import { BaseModel, Model } from '@buildlish/core'

/**
 * BillingAccount — the customer of record. One per workspace.
 *
 * Holds the link to the upstream billing provider (Stripe by default but
 * provider-agnostic so we can swap in Paddle / Stripe Tax variants per
 * region) and the canonical bill-to address used on invoices.
 *
 * Tax info is kept here, not on the user, because the workspace is the
 * business entity invoiced — not the individual who clicked "Subscribe".
 */
@Model({
  tableName: 'platform_billing_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class BillingAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true, unique: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },

    provider: {
      type: 'enum',
      enumName: 'platform_billing_provider_enum',
      enum: ['stripe', 'paddle', 'manual'],
      default: 'stripe',
      required: true,
    },
    providerCustomerId: { type: 'string', length: 120 },

    billingEmail: { type: 'string', required: true, length: 320 },
    companyName: { type: 'string', length: 200 },

    addressLine1:  { type: 'string', length: 200 },
    addressLine2:  { type: 'string', length: 200 },
    city:          { type: 'string', length: 120 },
    state:         { type: 'string', length: 120 },
    postalCode:    { type: 'string', length: 30 },
    country:       { type: 'string', length: 2, help: 'ISO 3166-1 alpha-2.' },

    taxIdKind: { type: 'string', length: 40, help: 'e.g. "eu_vat", "us_ein", "sa_vat", "gb_vat".' },
    taxIdValue: { type: 'string', length: 60 },

    currency: { type: 'string', length: 3, default: 'USD' },

    defaultPaymentMethodId: { type: 'string', length: 120, help: 'Provider payment method handle.' },
    delinquent: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['providerCustomerId'] },
  ]
}
