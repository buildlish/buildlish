import { BaseModel, Model } from '@buildlish/core'

/**
 * PromotionRule — one filter for a Promotion. Multiple rules on
 * the same promotion are AND-ed.
 *
 * Examples:
 *   • `subtotal_gte` 100        — minimum cart subtotal
 *   • `product_id_in` [...]     — only on specific products
 *   • `category_id_in` [...]    — only on specific categories
 *   • `customer_group_in` [...] — only for specific groups
 *   • `qty_gte` 5               — volume promotion threshold
 *   • `first_order` true        — new-customer-only
 *
 * Rule-based instead of code-based so merchants compose their own
 * promos in the admin UI. Engine evaluates rules at apply time.
 */
@Model({
  tableName: 'commerce_promotion_rules',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class PromotionRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    promotionId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_promotions', onDelete: 'CASCADE' },
    },

    field: {
      type: 'enum',
      enumName: 'commerce_promotion_rule_field',
      enum: [
        'subtotal_gte', 'subtotal_lte',
        'qty_gte', 'qty_lte',
        'product_id_in', 'category_id_in',
        'customer_group_in', 'customer_id_in',
        'channel_code_in', 'region_code_in',
        'first_order', 'email_match',
      ],
      required: true,
    },

    /** Operand value — encoded as JSON to handle scalar or array. */
    value: { type: 'jsonb' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['promotionId'] },
    { columns: ['field'] },
  ]
}
