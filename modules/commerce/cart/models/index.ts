import { ModelRegistry } from '@buildlish/core'
import { Cart } from './Cart.model'
import { CartLine } from './CartLine.model'
import { CartAddress } from './CartAddress.model'
import { CartReservation } from './CartReservation.model'

export { Cart, CartLine, CartAddress, CartReservation }

export async function registerCartModels(): Promise<void> {
  ModelRegistry.register('commerce_carts',             Cart)
  ModelRegistry.register('commerce_cart_lines',        CartLine)
  ModelRegistry.register('commerce_cart_addresses',    CartAddress)
  ModelRegistry.register('commerce_cart_reservations', CartReservation)
}
