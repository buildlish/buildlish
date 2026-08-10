import { POSConfig } from '../models/POSConfig.model'
import { POSOrder } from '../models/POSOrder.model'
import { POSOrderLine } from '../models/POSOrderLine.model'
import { POSPayment } from '../models/POSPayment.model'
import { POSPaymentMethod } from '../models/POSPaymentMethod.model'
import { POSReceipt } from '../models/POSReceipt.model'

/**
 * ReceiptGenerator — renders a printable receipt for an order.
 *
 * Two formats produced together:
 *   • `body`     — plain text (40-column thermal printer compatible)
 *   • `bodyHtml` — semantic HTML for digital delivery (email, SMS,
 *                  WhatsApp link)
 *
 * Persists a POSReceipt row so reprints + delivery tracking work.
 * The first generation per order is kind='original'; subsequent
 * are kind='reprint' with the reprint reason captured.
 *
 * Locale-naive for now — currency rendered from config.currency,
 * dates ISO. Localization layer can come later.
 */
export class ReceiptGenerator {
  static async generate(input: {
    orderId: string
    kind?: 'original' | 'reprint' | 'kitchen' | 'gift' | 'tax_invoice'
    reprintReason?: string
    printedBy?: string
  }): Promise<any> {
    const order: any = await (POSOrder as any).findById(input.orderId).catch(() => null)
    if (!order) throw new Error('Order not found')
    const config: any = await (POSConfig as any).findById(order.configId).catch(() => null)

    const lines: any[] = await (POSOrderLine as any).findAll({
      where: { orderId: order.id }, limit: 200,
    } as any).catch(() => [])
    lines.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))

    const payments: any[] = await (POSPayment as any).findAll({
      where: { orderId: order.id, status: 'captured' }, limit: 50,
    } as any).catch(() => [])
    const methods: any[] = await (POSPaymentMethod as any).findAll({ limit: 50 } as any).catch(() => [])
    const methodById = new Map(methods.map((m) => [m.id, m]))

    const currency = config?.currency || 'SAR'

    const body = this.renderPlain({ order, config, lines, payments, methodById, currency })
    const bodyHtml = this.renderHtml({ order, config, lines, payments, methodById, currency })

    return await (POSReceipt as any).create({
      orderId: order.id,
      kind: input.kind ?? 'original',
      body,
      bodyHtml,
      printedBy: input.printedBy,
      reprintReason: input.reprintReason,
    })
  }

  // ── Plain text rendering ─────────────────────────────────────

  private static renderPlain(ctx: {
    order: any; config: any; lines: any[]; payments: any[];
    methodById: Map<string, any>; currency: string;
  }): string {
    const { order, config, lines, payments, methodById, currency } = ctx
    const width = 40
    const center = (s: string) => s.padStart((width + s.length) / 2).padEnd(width)
    const line = '-'.repeat(width)
    const rows: string[] = []

    if (config?.receiptHeader) {
      for (const r of String(config.receiptHeader).split('\n')) rows.push(center(r))
    } else if (config?.name) {
      rows.push(center(config.name))
    }
    rows.push(line)
    rows.push(`Order: ${order.orderNumber ?? order.id.slice(0, 8)}`)
    rows.push(`When : ${new Date(order.paidAt || order.createdAt).toLocaleString()}`)
    rows.push(`Till : ${config?.code || ''}`)
    rows.push(line)

    for (const l of lines) {
      const qty = `${Number(l.qty)}× `
      const name = l.productName || l.productCode
      const total = this.money(Number(l.totalAmount), currency)
      rows.push(this.formatLine(qty + name, total, width))
      if (l.note) rows.push(`  ${l.note}`)
    }
    rows.push(line)
    rows.push(this.formatLine('Subtotal', this.money(Number(order.subtotalAmount), currency), width))
    if (Number(order.discountAmount) > 0) {
      rows.push(this.formatLine('Discount', `-${this.money(Number(order.discountAmount), currency)}`, width))
    }
    if (Number(order.taxAmount) > 0) {
      rows.push(this.formatLine('Tax', this.money(Number(order.taxAmount), currency), width))
    }
    rows.push(this.formatLine('TOTAL', this.money(Number(order.totalAmount), currency), width))
    rows.push(line)

    for (const p of payments) {
      const method = methodById.get(p.methodId)
      rows.push(this.formatLine(method?.name || method?.code || 'payment', this.money(Number(p.amount), currency), width))
    }
    if (Number(order.changeAmount) > 0) {
      rows.push(this.formatLine('Change', this.money(Number(order.changeAmount), currency), width))
    }
    rows.push(line)

    if (config?.receiptFooter) {
      for (const r of String(config.receiptFooter).split('\n')) rows.push(center(r))
    } else {
      rows.push(center('Thank you'))
    }
    return rows.join('\n')
  }

  // ── HTML rendering ───────────────────────────────────────────

  private static renderHtml(ctx: {
    order: any; config: any; lines: any[]; payments: any[];
    methodById: Map<string, any>; currency: string;
  }): string {
    const { order, config, lines, payments, methodById, currency } = ctx
    const linesHtml = lines.map((l) => `
      <tr>
        <td style="padding:4px 6px;">${escape(l.productName)}${l.note ? `<br><small style="color:#888">${escape(l.note)}</small>` : ''}</td>
        <td style="padding:4px 6px;text-align:right;">${Number(l.qty)}</td>
        <td style="padding:4px 6px;text-align:right;">${this.money(Number(l.totalAmount), currency)}</td>
      </tr>`).join('')
    const paymentsHtml = payments.map((p) => `
      <tr>
        <td style="padding:2px 0;">${escape(methodById.get(p.methodId)?.name || 'Payment')}</td>
        <td style="padding:2px 0;text-align:right;">${this.money(Number(p.amount), currency)}</td>
      </tr>`).join('')

    return `<!doctype html>
<html><head><meta charset="utf-8"><title>Receipt ${escape(order.orderNumber || '')}</title></head>
<body style="font-family:-apple-system,system-ui,sans-serif;max-width:380px;margin:0 auto;padding:16px;color:#0F172A">
  ${config?.receiptHeader ? `<div style="text-align:center;font-weight:600;">${escape(config.receiptHeader).replace(/\n/g, '<br>')}</div>` : ''}
  <div style="text-align:center;font-size:13px;color:#475569;margin:8px 0">
    Order ${escape(order.orderNumber || '')}<br>
    ${new Date(order.paidAt || order.createdAt).toLocaleString()}
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;">${linesHtml}</table>
  <hr style="border:none;border-top:1px dashed #cbd5e1;margin:8px 0">
  <table style="width:100%;font-size:13px;">
    <tr><td>Subtotal</td><td style="text-align:right;">${this.money(Number(order.subtotalAmount), currency)}</td></tr>
    ${Number(order.discountAmount) > 0 ? `<tr><td>Discount</td><td style="text-align:right;">-${this.money(Number(order.discountAmount), currency)}</td></tr>` : ''}
    ${Number(order.taxAmount) > 0 ? `<tr><td>Tax</td><td style="text-align:right;">${this.money(Number(order.taxAmount), currency)}</td></tr>` : ''}
    <tr><td style="font-weight:600;padding-top:4px;">Total</td><td style="text-align:right;font-weight:600;padding-top:4px;">${this.money(Number(order.totalAmount), currency)}</td></tr>
  </table>
  <hr style="border:none;border-top:1px dashed #cbd5e1;margin:8px 0">
  <table style="width:100%;font-size:13px;">${paymentsHtml}</table>
  ${Number(order.changeAmount) > 0 ? `<div style="font-size:13px;text-align:right;margin-top:4px;">Change: ${this.money(Number(order.changeAmount), currency)}</div>` : ''}
  <div style="text-align:center;margin-top:12px;font-size:12px;color:#64748B">${escape(config?.receiptFooter || 'Thank you')}</div>
</body></html>`
  }

  // ── helpers ───────────────────────────────────────────────────

  private static formatLine(left: string, right: string, width: number): string {
    const gap = width - left.length - right.length
    return gap > 0 ? `${left}${' '.repeat(gap)}${right}` : `${left}\n${' '.repeat(width - right.length)}${right}`
  }

  private static money(n: number, currency: string): string {
    return `${currency} ${n.toFixed(2)}`
  }
}

function escape(s: string): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
}
