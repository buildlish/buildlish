import { BaseModel, Model } from '@buildlish/core'

/**
 * CartAddress — billing or shipping address attached to a cart.
 *
 * Separate from contacts.contact_addresses because guest carts
 * have no contact row. When the cart converts the engine
 * promotes these to permanent rows if the shopper saves them.
 *
 * Two kinds:
 *   • shipping — where the goods go
 *   • billing  — where the payment statement goes
 *
 * Tax engine reads the shipping address country/state to apply
 * the correct rate.
 */
@Model({
  tableName: 'commerce_cart_addresses',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class CartAddress extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cartId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_carts', onDelete: 'CASCADE' },
    },

    kind: {
      type: 'enum',
      enumName: 'commerce_cart_address_kind',
      enum: ['shipping', 'billing'],
      required: true,
    },

    firstName: { type: 'string', length: 100 },
    lastName: { type: 'string', length: 100 },
    company: { type: 'string', length: 200 },
    phone: { type: 'string', length: 40 },

    addressLine1: { type: 'string', length: 250 },
    addressLine2: { type: 'string', length: 250 },
    city: { type: 'string', length: 100 },
    stateCode: { type: 'string', length: 10 },
    stateName: { type: 'string', length: 100 },
    postalCode: { type: 'string', length: 30 },
    countryCode: { type: 'string', length: 2, required: true },

    /** Free-form delivery instructions. */
    instructions: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cartId'] },
    { columns: ['cartId', 'kind'] },
  ]
}
