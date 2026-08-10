import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry } from '@buildlish/core'

/**
 * Storefront customer portal — /store/account/*.
 *
 * Public + cookie-auth: the storefront issues a `customer_token`
 * cookie after login; this router reads it to scope queries.
 *
 *   GET    /store/account/me                       profile + addresses
 *   PATCH  /store/account/me                       update profile
 *   GET    /store/account/orders                   list (paginated)
 *   GET    /store/account/orders/:id               one order detail
 *   POST   /store/account/orders/:id/return        request return
 *   GET    /store/account/returns                  list my RMAs
 *   GET    /store/account/returns/:id              one RMA
 *   GET    /store/account/gift-cards/:code         lookup balance (public)
 *
 * Customer resolution: the cookie carries a customerId.
 * Workspaces with a custom auth scheme override this middleware
 * via storefrontGate-style customisation.
 */
export function createCustomerPortalRouter(): RouterType {
  const router = Router()

  // ── helpers ──
  const resolveCustomer = async (req: Request): Promise<any | null> => {
    const id = (req as any).user?.id || req.cookies?.customer_token
    if (!id) return null
    const Contact: any = ModelRegistry.get('contacts')
    if (!Contact) return null
    return await Contact.findById(String(id)).catch(() => null)
  }

  router.get('/account/me', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    // Strip internal-only fields.
    res.json({
      id: customer.id,
      email: customer.email,
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      createdAt: customer.createdAt,
    })
  })

  router.patch('/account/me', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    const Contact: any = ModelRegistry.get('contacts')
    if (!Contact) return res.status(503).json({ ok: false, error: 'contacts module not loaded' })
    const allowed = ['firstName', 'lastName', 'phone', 'email']
    const patch: Record<string, any> = {}
    for (const k of allowed) if (k in (req.body ?? {})) patch[k] = req.body[k]
    await Contact.update(customer.id, patch)
    res.json({ ok: true })
  })

  router.get('/account/orders', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    const SalesOrder: any = ModelRegistry.get('ops_sales_orders') ?? ModelRegistry.get('sales_orders')
    if (!SalesOrder) return res.json({ data: [], count: 0 })
    const rows: any[] = await SalesOrder.findAll({
      where: { customerId: customer.id }, limit: 50,
    }).catch(() => [])
    res.json({ data: rows, count: rows.length })
  })

  router.get('/account/orders/:id', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    const SalesOrder: any = ModelRegistry.get('ops_sales_orders') ?? ModelRegistry.get('sales_orders')
    if (!SalesOrder) return res.status(404).json({ ok: false, error: 'Not found' })
    const order: any = await SalesOrder.findById(req.params.id).catch(() => null)
    // Only return if the order belongs to this customer.
    if (!order || order.customerId !== customer.id) {
      return res.status(404).json({ ok: false, error: 'Not found' })
    }
    const SalesOrderLine: any = ModelRegistry.get('ops_sales_order_lines') ?? ModelRegistry.get('sales_order_lines')
    const lines: any[] = SalesOrderLine
      ? await SalesOrderLine.findAll({ where: { orderId: order.id }, limit: 200 }).catch(() => [])
      : []
    res.json({ order, lines })
  })

  router.post('/account/orders/:id/return', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    try {
      // @ts-ignore — optional dep
      const returnsMod = await import('@buildlish/module-commerce-returns').catch(() => null)
      const { ReturnEngine } = (returnsMod as any) || {}
      if (!ReturnEngine) return res.status(503).json({ ok: false, error: 'returns module not loaded' })
      const result = await ReturnEngine.request({
        salesOrderId: req.params.id,
        customerId: customer.id,
        customerEmail: customer.email,
        customerNote: req.body?.customerNote,
        lines: Array.isArray(req.body?.lines) ? req.body.lines : [],
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/account/returns', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    const Return: any = ModelRegistry.get('commerce_returns')
    if (!Return) return res.json({ data: [] })
    const rows: any[] = await Return.findAll({ where: { customerId: customer.id }, limit: 50 }).catch(() => [])
    res.json({ data: rows, count: rows.length })
  })

  router.get('/account/returns/:id', async (req: Request, res: Response) => {
    const customer = await resolveCustomer(req)
    if (!customer) return res.status(401).json({ ok: false, error: 'Not signed in' })
    const Return: any = ModelRegistry.get('commerce_returns')
    if (!Return) return res.status(404).json({ ok: false, error: 'Not found' })
    const rma: any = await Return.findById(req.params.id).catch(() => null)
    if (!rma || rma.customerId !== customer.id) return res.status(404).json({ ok: false, error: 'Not found' })
    const ReturnLine: any = ModelRegistry.get('commerce_return_lines')
    const lines: any[] = ReturnLine
      ? await ReturnLine.findAll({ where: { returnId: rma.id }, limit: 50 }).catch(() => [])
      : []
    res.json({ rma, lines })
  })

  // Gift-card balance — INTENTIONALLY public; the code is the
  // bearer credential. No auth required.
  router.get('/account/gift-cards/:code', async (req: Request, res: Response) => {
    try {
      // @ts-ignore — optional dep
      const gc = await import('@buildlish/module-commerce-gift-cards').catch(() => null)
      const { GiftCardEngine } = (gc as any) || {}
      if (!GiftCardEngine) return res.status(503).json({ ok: false, error: 'gift-cards module not loaded' })
      const balance = await GiftCardEngine.balance(req.params.code)
      if (!balance) return res.status(404).json({ ok: false, error: 'Not found' })
      res.json(balance)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
