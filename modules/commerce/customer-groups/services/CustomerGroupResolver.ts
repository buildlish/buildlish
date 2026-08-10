import { ModelRegistry } from '@buildlish/core'
import { CustomerGroup } from '../models/CustomerGroup.model'
import { CustomerGroupMembership } from '../models/CustomerGroupMembership.model'

/**
 * CustomerGroupResolver — pick the active group for a customer.
 *
 * A customer can be in multiple groups; we pick the highest-
 * priority active one. Expired memberships are ignored.
 *
 * Used by:
 *   • CartEngine on cart creation: set cart.customerGroupId
 *   • PriceEngine when looking up pricelist tier
 *   • PromotionEngine when evaluating customer_group_in rules
 */
export class CustomerGroupResolver {
  /** Resolve the active group for a customer. Null when none. */
  static async resolveForCustomer(customerId: string): Promise<any | null> {
    const memberships: any[] = await (CustomerGroupMembership as any).findAll({
      where: { customerId }, limit: 50,
    } as any).catch(() => [])
    const now = new Date().toISOString()
    const live = memberships.filter((m) => !m.expiresAt || m.expiresAt > now)
    if (live.length === 0) return null

    const groups: any[] = await Promise.all(live.map(async (m) =>
      await (CustomerGroup as any).findById(m.groupId).catch(() => null),
    ))
    const active = groups.filter((g) => g && g.isActive)
    if (active.length === 0) return null
    active.sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0))
    return active[0]
  }

  /**
   * Apply group economics to a freshly-loaded cart row. Called by
   * the cart engine's resolveOrCreate when the cart was created
   * with a customerId. Sets cart.customerGroupId + the synthetic
   * promotions array so the totals reflect the group discount.
   */
  static async syncGroupOntoCart(cartId: string, customerId: string | null): Promise<void> {
    const Cart: any = ModelRegistry.get('commerce_carts')
    if (!Cart || !customerId) return
    const cart = await Cart.findById(cartId).catch(() => null)
    if (!cart) return

    const group = await this.resolveForCustomer(customerId)
    const patch: Record<string, any> = { customerGroupId: group?.id ?? null }

    if (group?.defaultDiscount && Number(group.defaultDiscount) > 0) {
      // Append a synthetic discount entry that the cart-promo
      // pipeline already understands. PromotionEngine.apply* won't
      // double-count because we tag it with a known code.
      const existingPromos = Array.isArray(cart.promotions) ? cart.promotions : []
      const groupPromoCode = `__group_${group.code}`
      if (!existingPromos.some((p: any) => p.code === groupPromoCode)) {
        patch.promotions = [
          ...existingPromos.filter((p: any) => !String(p.code || '').startsWith('__group_')),
          {
            code: groupPromoCode,
            discountType: 'percent',
            value: Number(group.defaultDiscount),
            synthetic: true,
            label: `${group.name} discount`,
          },
        ]
      }
    }

    if (Object.keys(patch).length > 0) {
      await Cart.update(cart.id, patch)
    }
  }
}
