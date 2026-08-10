import { BaseModel, Model } from '@buildlish/core'

/**
 * CartReservation — inventory hold for a cart in checkout.
 *
 * Created when the cart transitions to `checkout`; released when
 * the cart converts (turns into actual stock movement) or
 * abandons/expires (returns the stock). Default TTL is 15 min;
 * the storefront refreshes on every checkout step so an active
 * shopper doesn't get evicted.
 *
 * Stock availability queries (storefront product pages) honour
 * unexpired reservations so the displayed `available` count is
 * accurate even before payment captures.
 */
@Model({
  tableName: 'commerce_cart_reservations',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class CartReservation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cartId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_carts', onDelete: 'CASCADE' },
    },
    cartLineId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_cart_lines', onDelete: 'CASCADE' },
    },

    productId: {
      type: 'uuid', required: true,
      reference: { table: 'products', onDelete: 'RESTRICT' },
    },

    /** Quantity held. */
    qty: { type: 'decimal', precision: 14, scale: 4, required: true },

    /** Optional stock-location pinning — when known. The
     *  ReservationManager fills this when inventory module is
     *  loaded; otherwise just records the qty without location. */
    stockLocationId: { type: 'uuid' },

    /** Hard expiry timestamp. After this the reservation is
     *  ignored by stock availability queries + GC'd. */
    expiresAt: { type: 'datetime', required: true },

    status: {
      type: 'enum',
      enumName: 'commerce_cart_reservation_status',
      enum: ['held', 'released', 'consumed', 'expired'],
      default: 'held',
    },

    /** When the reservation was released (cart abandoned) or
     *  consumed (cart converted). */
    settledAt: { type: 'datetime' },
    settledReason: { type: 'string', length: 100 },
  }

  static indexes = [
    { columns: ['cartId'] },
    { columns: ['productId'] },
    { columns: ['status'] },
    { columns: ['expiresAt'] },
    { columns: ['productId', 'status', 'expiresAt'] },
  ]
}
