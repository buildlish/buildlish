import { BaseModel, Model } from '@buildlish/core'

/**
 * CustomerGroupMembership — a customer in a group.
 *
 * Many-to-many. A B2B buyer might be in Wholesale + VIP; the
 * highest-priority group's discount applies.
 *
 * `acceptedAt` distinguishes "merchant added the customer
 * silently" from "customer accepted terms via portal" for the
 * groups where consent matters (e.g. NDA-bound discount tiers).
 */
@Model({
  tableName: 'commerce_customer_group_memberships',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class CustomerGroupMembership extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    customerId: {
      type: 'uuid', required: true,
      reference: { table: 'contacts', onDelete: 'CASCADE' },
    },
    groupId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_customer_groups', onDelete: 'CASCADE' },
    },

    /** When the customer was added to the group. */
    joinedAt: { type: 'datetime', default: 'CURRENT_TIMESTAMP' },
    /** When the customer accepted the terms (if applicable). */
    acceptedAt: { type: 'datetime' },

    /** Optional expiry — for time-limited tiers ("Gold for 1 year"). */
    expiresAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['customerId', 'groupId'], unique: true },
    { columns: ['customerId'] },
    { columns: ['groupId'] },
    { columns: ['expiresAt'] },
  ]
}
