import type { MenuDefinition } from '@buildlish/core'

/**
 * Sales menu — the complete CPQ → CRM → Order → Delivery → Invoice →
 * Commission flow, surfaced inside one app. Each leaf points at a real
 * view (no dead leaves, so the empty-leaf filter passes everything).
 *
 *   Pipeline    → Opportunities kanban + touchpoint trail
 *   Quotations  → draft + sent quotes (SalesOrder state ∈ draft|sent)
 *   Orders     → confirmed orders + lines + to-invoice queue
 *   Deliveries  → outbound shipments + tracking events
 *   Billing    → AR invoices + credit notes + payments
 *   Returns    → reverse flow
 *   Commission  → plans, tiers, accruals, splits, payouts
 *   Marketing   → UTM Sources / Mediums / Campaigns / Content / Terms
 *   Reports    → win/loss, velocity, channel mix, attribution path
 *   Setup      → teams, pricelists, payment terms, delivery
 */
export const menus: MenuDefinition[] = [
  // ─── Pipeline (CRM phase) ───────────────────────────────────────
  {
    name: 'sales.menu.pipeline',
    code: 'sales_pipeline',
    icon: 'kanban-square',
    sequence: 10,
    children: [
      { name: 'sales.menu.opportunities_board', code: 'sales_opps_board',  model: 'SalesOrder',      view_id: 'salesorder.kanban', view_type: 'kanban', icon: 'columns',       sequence: 10 },
      { name: 'sales.menu.opportunities_list',  code: 'sales_opps_list',   model: 'SalesOrder',      view_type: 'list',                                  icon: 'list',          sequence: 12 },
      { name: 'sales.menu.my_open',             code: 'sales_my_open',     model: 'SalesOrder',      view_type: 'list',                                  icon: 'user-check',    sequence: 14 },
      { name: 'sales.menu.touchpoints',         code: 'sales_touchpoints', model: 'SalesTouchpoint', view_type: 'list',                                  icon: 'mouse-pointer', sequence: 20 },
    ],
  },

  // ─── Quotations (CPQ phase) ─────────────────────────────────────
  {
    name: 'sales.menu.quotations',
    code: 'sales_quotations',
    icon: 'file-text',
    sequence: 20,
    children: [
      { name: 'sales.menu.draft_quotes',    code: 'sales_quotes_draft',  model: 'SalesOrder',     view_type: 'list', icon: 'file-edit',   sequence: 10 },
      { name: 'sales.menu.sent_quotes',     code: 'sales_quotes_sent',   model: 'SalesOrder',     view_type: 'list', icon: 'send',        sequence: 20 },
      { name: 'sales.menu.expiring_quotes', code: 'sales_quotes_expire', model: 'SalesOrder',     view_type: 'list', icon: 'clock-alert', sequence: 30 },
      { name: 'sales.menu.quote_lines',     code: 'sales_quote_lines',   model: 'SalesOrderLine', view_type: 'list', icon: 'list-tree',   sequence: 40 },
    ],
  },

  // ─── Confirmed orders ───────────────────────────────────────────
  {
    name: 'sales.menu.orders',
    code: 'sales_orders_group',
    icon: 'shopping-cart',
    sequence: 30,
    children: [
      { name: 'sales.menu.all_orders',         code: 'sales_orders_all',     model: 'SalesOrder',     view_type: 'list', icon: 'receipt',          sequence: 10 },
      { name: 'sales.menu.confirmed_orders',   code: 'sales_orders_conf',    model: 'SalesOrder',     view_type: 'list', icon: 'check-circle-2',   sequence: 20 },
      { name: 'sales.menu.to_invoice',         code: 'sales_orders_toinv',   model: 'SalesOrder',     view_type: 'list', icon: 'file-plus',        sequence: 30 },
      { name: 'sales.menu.partially_invoiced', code: 'sales_orders_partinv', model: 'SalesOrder',     view_type: 'list', icon: 'file-minus',       sequence: 40 },
      { name: 'sales.menu.order_lines',        code: 'sales_orders_lines',   model: 'SalesOrderLine', view_type: 'list', icon: 'list',             sequence: 50 },
    ],
  },

  // ─── Delivery (shipping module hooks) ───────────────────────────
  {
    name: 'sales.menu.deliveries',
    code: 'sales_deliveries',
    icon: 'truck',
    sequence: 40,
    children: [
      { name: 'sales.menu.pending_delivery', code: 'sales_deliv_pending', model: 'SalesOrder',    view_type: 'list', icon: 'package', sequence: 10 },
      { name: 'sales.menu.shipments',        code: 'sales_shipments',     model: 'Shipment',      view_type: 'list', icon: 'truck',   sequence: 20 },
      { name: 'sales.menu.tracking_events',  code: 'sales_tracking',      model: 'TrackingEvent', view_type: 'list', icon: 'route',   sequence: 30 },
    ],
  },

  // ─── AR side: invoices linked back to sales ─────────────────────
  {
    name: 'sales.menu.billing',
    code: 'sales_billing',
    icon: 'file-spreadsheet',
    sequence: 50,
    children: [
      { name: 'sales.menu.customer_invoices', code: 'sales_inv_cust',     model: 'Invoice', view_type: 'list', icon: 'receipt-text',     sequence: 10 },
      { name: 'sales.menu.credit_notes',      code: 'sales_credit_notes', model: 'Invoice', view_type: 'list', icon: 'rotate-ccw',       sequence: 20 },
      { name: 'sales.menu.payments_received', code: 'sales_payments',     model: 'Payment', view_type: 'list', icon: 'arrow-down-circle', sequence: 30 },
    ],
  },

  // ─── Returns (reverse flow) ─────────────────────────────────────
  {
    name: 'sales.menu.returns',
    code: 'sales_returns',
    icon: 'undo-2',
    sequence: 60,
    children: [
      { name: 'sales.menu.return_orders',       code: 'sales_returns_orders', model: 'SalesOrder', view_type: 'list', icon: 'undo',       sequence: 10 },
      { name: 'sales.menu.return_credit_notes', code: 'sales_returns_cn',     model: 'Invoice',    view_type: 'list', icon: 'rotate-ccw', sequence: 20 },
    ],
  },

  // ─── Commission (sales-commission module) ───────────────────────
  {
    name: 'sales.menu.commission',
    code: 'sales_commission',
    icon: 'badge-dollar-sign',
    sequence: 70,
    children: [
      { name: 'sales.menu.commission_plans',       code: 'sales_comm_plans',    model: 'CommissionPlan',       view_type: 'list', icon: 'file-cog',    sequence: 10 },
      { name: 'sales.menu.commission_tiers',       code: 'sales_comm_tiers',    model: 'CommissionTier',       view_type: 'list', icon: 'bar-chart-3', sequence: 20 },
      { name: 'sales.menu.commission_assignments', code: 'sales_comm_assign',   model: 'CommissionAssignment', view_type: 'list', icon: 'user-cog',    sequence: 30 },
      { name: 'sales.menu.commission_accruals',    code: 'sales_comm_accruals', model: 'CommissionAccrual',    view_type: 'list', icon: 'piggy-bank',  sequence: 40 },
      { name: 'sales.menu.commission_splits',      code: 'sales_comm_splits',   model: 'CommissionSplit',      view_type: 'list', icon: 'split',       sequence: 50 },
      { name: 'sales.menu.commission_payouts',     code: 'sales_comm_payouts',  model: 'CommissionPayout',     view_type: 'list', icon: 'banknote',    sequence: 60 },
    ],
  },

  // ─── Marketing attribution (UTM module) ─────────────────────────
  {
    name: 'sales.menu.marketing',
    code: 'sales_marketing',
    icon: 'megaphone',
    sequence: 80,
    children: [
      { name: 'sales.menu.utm_campaigns', code: 'sales_utm_campaigns', model: 'UtmCampaign', view_type: 'list', icon: 'sparkles', sequence: 10 },
      { name: 'sales.menu.utm_sources',   code: 'sales_utm_sources',   model: 'UtmSource',   view_type: 'list', icon: 'globe',    sequence: 20 },
      { name: 'sales.menu.utm_mediums',   code: 'sales_utm_mediums',   model: 'UtmMedium',   view_type: 'list', icon: 'antenna',  sequence: 30 },
      { name: 'sales.menu.utm_content',   code: 'sales_utm_content',   model: 'UtmContent',  view_type: 'list', icon: 'image',    sequence: 40 },
      { name: 'sales.menu.utm_terms',     code: 'sales_utm_terms',     model: 'UtmTerm',     view_type: 'list', icon: 'hash',     sequence: 50 },
    ],
  },

  // ─── Reports & analytics ────────────────────────────────────────
  {
    name: 'sales.menu.reports',
    code: 'sales_reports',
    icon: 'bar-chart-2',
    sequence: 90,
    children: [
      { name: 'sales.menu.pipeline_by_team',  code: 'sales_rep_pipeline_team', model: 'SalesOrder',      view_id: 'salesorder.pivot_team',     view_type: 'pivot', icon: 'columns',     sequence: 10 },
      { name: 'sales.menu.revenue_by_team',   code: 'sales_rep_rev_team',      model: 'SalesOrder',      view_id: 'salesorder.pivot_revenue',  view_type: 'pivot', icon: 'trending-up', sequence: 20 },
      { name: 'sales.menu.win_loss',          code: 'sales_rep_win_loss',      model: 'SalesOrder',      view_id: 'salesorder.pivot_winloss',  view_type: 'pivot', icon: 'pie-chart',   sequence: 30 },
      { name: 'sales.menu.sales_velocity',    code: 'sales_rep_velocity',      model: 'SalesOrder',      view_id: 'salesorder.graph_velocity', view_type: 'graph', icon: 'gauge',       sequence: 40 },
      { name: 'sales.menu.channel_mix',       code: 'sales_rep_channel',       model: 'SalesOrder',      view_id: 'salesorder.pivot_channel',  view_type: 'pivot', icon: 'router',      sequence: 50 },
      { name: 'sales.menu.attribution_path',  code: 'sales_rep_attr',          model: 'SalesTouchpoint', view_id: 'salestouchpoint.pivot',     view_type: 'pivot', icon: 'route',       sequence: 60 },
    ],
  },

  // ─── Setup / configuration ──────────────────────────────────────
  {
    name: 'sales.menu.setup',
    code: 'sales_setup',
    icon: 'settings-2',
    sequence: 100,
    children: [
      { name: 'sales.menu.teams',            code: 'sales_setup_teams',     model: 'SalesTeam',      view_type: 'list', icon: 'users',           sequence: 10 },
      { name: 'sales.menu.team_pipelines',   code: 'sales_setup_pipeline',  model: 'SalesTeam',      view_id: 'salesteam.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'sales.menu.pricelists',       code: 'sales_setup_pricelist', model: 'Pricelist',      view_type: 'list', icon: 'tags',            sequence: 20 },
      { name: 'sales.menu.payment_terms',    code: 'sales_setup_pt',        model: 'PaymentTerm',    view_type: 'list', icon: 'clock',           sequence: 30 },
      { name: 'sales.menu.delivery_methods', code: 'sales_setup_delv',      model: 'DeliveryMethod', view_type: 'list', icon: 'truck',           sequence: 40 },
      { name: 'sales.menu.carriers',         code: 'sales_setup_carriers',  model: 'Carrier',        view_type: 'list', icon: 'warehouse',       sequence: 50 },
    ],
  },
]
