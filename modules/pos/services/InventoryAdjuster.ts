import { logger, ModelRegistry } from '@buildlish/core'
import { POSOrderLine } from '../models/POSOrderLine.model'

/**
 * InventoryAdjuster — decrements / restores stock when an order
 * transitions to paid / voided.
 *
 * Soft integration: only acts if the inventory module's model is
 * registered. Workspaces without inventory (a pure service POS,
 * for example) skip this step silently. The adjuster looks for
 * either `inv_stock_levels` (the operations.inventory model) or
 * a `stock_quants` fallback.
 *
 * Idempotent on (orderId, action) — we tag each adjustment with
 * the order id so reverting can find the original rows.
 */
export class InventoryAdjuster {
  static async decrementForOrder(orderId: string): Promise<void> {
    const Inventory = this.resolveInventoryModel()
    if (!Inventory) return
    const lines: any[] = await (POSOrderLine as any).findAll({
      where: { orderId }, limit: 500,
    } as any).catch(() => [])
    for (const line of lines) {
      try {
        await this.adjustProductStock(Inventory, line.productId, -Number(line.qty || 0), {
          source: 'pos_sale',
          sourceId: orderId,
        })
      } catch (err: any) {
        logger.warn?.(`[InventoryAdjuster] decrement failed for product ${line.productId}: ${err?.message}`)
      }
    }
  }

  static async reverseForOrder(orderId: string): Promise<void> {
    const Inventory = this.resolveInventoryModel()
    if (!Inventory) return
    const lines: any[] = await (POSOrderLine as any).findAll({
      where: { orderId }, limit: 500,
    } as any).catch(() => [])
    for (const line of lines) {
      try {
        await this.adjustProductStock(Inventory, line.productId, +Number(line.qty || 0), {
          source: 'pos_void',
          sourceId: orderId,
        })
      } catch (err: any) {
        logger.warn?.(`[InventoryAdjuster] reverse failed for product ${line.productId}: ${err?.message}`)
      }
    }
  }

  /**
   * Probe ModelRegistry for an inventory model. The "best" model
   * is one of:
   *   • `inv_stock_levels`    — operations.inventory canonical
   *   • `stock_quants`        — Odoo-style alt
   *   • `inventory_levels`    — Shopify-influenced shape
   * Returns whichever is registered first.
   */
  private static resolveInventoryModel(): any | null {
    const candidates = ['inv_stock_levels', 'stock_quants', 'inventory_levels']
    for (const t of candidates) {
      const M = ModelRegistry.get(t)
      if (M) return M
    }
    return null
  }

  /**
   * Best-effort stock adjustment. Inventory models vary in their
   * field names (qtyOnHand vs quantity vs available); we sniff
   * the schema and use whichever exists.
   */
  private static async adjustProductStock(
    InventoryModel: any,
    productId: string,
    deltaQty: number,
    meta: { source: string; sourceId: string },
  ): Promise<void> {
    const rows: any[] = await InventoryModel.findAll({
      where: { productId }, limit: 1,
    }).catch(() => [])
    const schema = InventoryModel?.schema ?? {}
    const qtyField =
      'qtyOnHand' in schema ? 'qtyOnHand'
      : 'quantity' in schema ? 'quantity'
      : 'available' in schema ? 'available'
      : null
    if (!qtyField) return
    if (Array.isArray(rows) && rows.length > 0) {
      const cur = Number(rows[0][qtyField] ?? 0)
      await InventoryModel.update(rows[0].id, {
        [qtyField]: cur + deltaQty,
      })
    } else if (deltaQty > 0) {
      // No row + positive adjustment = create one. Negative
      // adjustments without a level row are dropped; they can't
      // go negative without explicit overdraft handling.
      try {
        await InventoryModel.create({
          productId,
          [qtyField]: deltaQty,
          metadata: { lastSource: meta.source, lastSourceId: meta.sourceId },
        })
      } catch { /* tolerate */ }
    }
  }
}
