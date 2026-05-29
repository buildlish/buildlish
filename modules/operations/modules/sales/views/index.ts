/**
 * operations.sales views — quotations, sales orders, teams, touchpoints.
 * First-class UTM attribution and multi-touch trails.
 */
type FieldMap = Record<string, any>
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const buildHeader = (smartButtons?: SmartButton[], actions?: string[]) => {
  if (!smartButtons && !actions) return undefined
  const h: any = {}
  if (smartButtons) h.smartButtons = smartButtons
  if (actions) h.actions = actions
  return h
}

const auto = (
  id: string,
  model: string,
  cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.sales', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols,
        filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.sales', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.sales', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30,
        fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const salesOrderFields: FieldMap = {
  name:                { type: 'string',   string: 'Number' },
  reference:           { type: 'string',   string: 'Reference' },
  partnerId:           { type: 'many2one', string: 'Customer',    reference: 'contacts' },
  partnerInvoiceId:    { type: 'string',   string: 'Invoice addr' },
  partnerShippingId:   { type: 'string',   string: 'Shipping addr' },
  contactId:           { type: 'string',   string: 'Contact' },
  salespersonId:       { type: 'string',   string: 'Salesperson' },
  salesTeamId:         { type: 'many2one', string: 'Team',        reference: 'ops_sales_teams' },
  warehouseId:         { type: 'many2one', string: 'Warehouse',   reference: 'ops_warehouses' },
  pricelistId:         { type: 'many2one', string: 'Pricelist',   reference: 'ops_pricelists' },
  currencyCode:        { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  state:               { type: 'enum',     string: 'Status' },
  invoiceStatus:       { type: 'enum',     string: 'Invoice status' },
  deliveryStatus:      { type: 'enum',     string: 'Delivery status' },
  orderDate:           { type: 'datetime', string: 'Order date' },
  confirmedAt:         { type: 'datetime', string: 'Confirmed at',  readonly: true },
  validityDate:        { type: 'date',     string: 'Valid until' },
  commitmentDate:      { type: 'date',     string: 'Commitment' },
  deliveredAt:         { type: 'datetime', string: 'Delivered at',  readonly: true },
  untaxedAmount:       { type: 'decimal',  string: 'Untaxed' },
  taxAmount:           { type: 'decimal',  string: 'Tax' },
  totalAmount:         { type: 'decimal',  string: 'Total' },
  paidAmount:          { type: 'decimal',  string: 'Paid',   readonly: true },
  dueAmount:           { type: 'decimal',  string: 'Due',    readonly: true },
  paymentTermId:       { type: 'string',   string: 'Payment term' },
  incoterm:            { type: 'string',   string: 'Incoterm' },
  deliveryMethodId:    { type: 'many2one', string: 'Delivery method', reference: 'ops_delivery_methods' },
  deliveryCarrierId:   { type: 'many2one', string: 'Carrier',         reference: 'ops_carriers' },
  utmSource:           { type: 'string',   string: 'UTM source' },
  utmMedium:           { type: 'string',   string: 'UTM medium' },
  utmCampaign:         { type: 'string',   string: 'UTM campaign' },
  utmTerm:             { type: 'string',   string: 'UTM term' },
  utmContent:          { type: 'string',   string: 'UTM content' },
  utmReferrer:         { type: 'string',   string: 'Referrer' },
  landingPage:         { type: 'string',   string: 'Landing page' },
  deviceType:          { type: 'string',   string: 'Device' },
  touchCount:          { type: 'integer',  string: 'Touches', readonly: true },
  lostReasonCode:      { type: 'string',   string: 'Lost reason' },
  aiScore:             { type: 'integer',  string: 'AI score',         readonly: true },
  aiSuggestedDiscount: { type: 'decimal',  string: 'AI suggested disc', readonly: true },
  tags:                { type: 'tags',     string: 'Tags' },
  description:         { type: 'text',     string: 'Description' },
  notes:               { type: 'text',     string: 'Notes' },
}

const salesOrderLineFields: FieldMap = {
  orderId:         { type: 'many2one', string: 'Order',   reference: 'ops_sales_orders' },
  sequence:        { type: 'integer',  string: 'Seq' },
  lineType:        { type: 'enum',     string: 'Type' },
  variantId:       { type: 'many2one', string: 'Variant', reference: 'ops_product_variants' },
  instanceId:      { type: 'many2one', string: 'Instance',reference: 'ops_product_instances' },
  description:     { type: 'text',     string: 'Description' },
  qty:             { type: 'decimal',  string: 'Qty' },
  uomCode:         { type: 'string',   string: 'UoM' },
  qtyDelivered:    { type: 'decimal',  string: 'Delivered',  readonly: true },
  qtyInvoiced:     { type: 'decimal',  string: 'Invoiced',   readonly: true },
  qtyReserved:     { type: 'decimal',  string: 'Reserved',   readonly: true },
  unitPrice:       { type: 'decimal',  string: 'Unit price' },
  discountPercent: { type: 'decimal',  string: 'Disc %' },
  discountAmount:  { type: 'decimal',  string: 'Disc $' },
  taxAmount:       { type: 'decimal',  string: 'Tax' },
  untaxedAmount:   { type: 'decimal',  string: 'Untaxed' },
  totalAmount:     { type: 'decimal',  string: 'Total' },
  unitCost:        { type: 'decimal',  string: 'Cost' },
  marginAmount:    { type: 'decimal',  string: 'Margin' },
  marginPercent:   { type: 'decimal',  string: 'Margin %' },
  scheduledAt:     { type: 'datetime', string: 'Scheduled' },
  warehouseId:     { type: 'string',   string: 'Warehouse' },
}

const salesTeamFields: FieldMap = {
  code:         { type: 'string',   string: 'Code' },
  name:         { type: 'string',   string: 'Name' },
  leaderId:     { type: 'string',   string: 'Leader' },
  quotaAmount:  { type: 'decimal',  string: 'Quota' },
  currencyCode: { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  color:        { type: 'color',    string: 'Color' },
  isActive:     { type: 'boolean',  string: 'Active' },
  description:  { type: 'text',     string: 'Description' },
}

const salesTouchpointFields: FieldMap = {
  timestamp:    { type: 'datetime', string: 'When' },
  partnerId:    { type: 'string',   string: 'Partner' },
  visitorId:    { type: 'string',   string: 'Visitor' },
  channel:      { type: 'string',   string: 'Channel' },
  deviceType:   { type: 'string',   string: 'Device' },
  utmSource:    { type: 'string',   string: 'Source' },
  utmMedium:    { type: 'string',   string: 'Medium' },
  utmCampaign:  { type: 'string',   string: 'Campaign' },
  utmTerm:      { type: 'string',   string: 'Term' },
  utmContent:   { type: 'string',   string: 'Content' },
  utmReferrer:  { type: 'string',   string: 'Referrer' },
  landingPage:  { type: 'string',   string: 'Landing page' },
  salesOrderId: { type: 'many2one', string: 'Sales order', reference: 'ops_sales_orders' },
  sessionId:    { type: 'string',   string: 'Session' },
}

export const allViews = [
  ...auto('opsso',    'SalesOrder',      salesOrderFields,      {
    orderBy: ['-orderDate'],
    filters: [
      { id: 'draft',     name: 'Quotations', domain: [['state', 'in', ['draft', 'sent']]] },
      { id: 'sent',      name: 'Sent',       domain: [['state', '=', 'sent']] },
      { id: 'confirmed', name: 'Confirmed',  domain: [['state', '=', 'confirmed']] },
      { id: 'done',      name: 'Done',       domain: [['state', '=', 'done']] },
      { id: 'invoiced',  name: 'Invoiced',   domain: [['state', '=', 'invoiced']] },
      { id: 'cancelled', name: 'Cancelled',  domain: [['state', '=', 'cancelled']] },
      { id: 'to_invoice',name: 'To invoice', domain: [['invoiceStatus', 'in', ['to_invoice', 'partially_invoiced']]] },
      { id: 'to_deliver',name: 'To deliver', domain: [['deliveryStatus', 'in', ['pending', 'partially_delivered']]] },
    ],
    smartButtons: [
      { label: 'Lines',       icon: 'list',          model: 'ops_sales_order_lines', domain: [['orderId', '=', '{id}']] },
      { label: 'Touchpoints', icon: 'mouse-pointer', model: 'ops_sales_touchpoints', domain: [['salesOrderId', '=', '{id}']] },
    ],
    actions: ['sales_send', 'sales_confirm', 'sales_deliver', 'sales_invoice', 'sales_cancel', 'sales_reset'],
    listActions: ['sales_confirm', 'sales_deliver', 'sales_invoice'],
    kanban: { groupBy: 'state', cardFields: ['name', 'partnerId', 'totalAmount', 'orderDate', 'salespersonId'], subtitle: 'partnerId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'partnerId', 'orderDate', 'state'] }],
      tabs: [
        { name: 'Order',      groups: [
          { columns: 2, fields: ['reference', 'partnerInvoiceId', 'partnerShippingId', 'salespersonId', 'salesTeamId'] },
          { columns: 2, fields: ['warehouseId', 'pricelistId', 'currencyCode', 'paymentTermId', 'incoterm'] },
          { columns: 2, fields: ['validityDate', 'commitmentDate'] },
        ]},
        { name: 'Delivery',   groups: [{ columns: 2, fields: ['deliveryMethodId', 'deliveryCarrierId', 'deliveryStatus', 'deliveredAt'] }] },
        { name: 'Totals',     groups: [{ columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount', 'paidAmount', 'dueAmount'] }] },
        { name: 'Attribution',groups: [
          { columns: 2, fields: ['utmSource', 'utmMedium', 'utmCampaign', 'utmTerm', 'utmContent'] },
          { columns: 2, fields: ['utmReferrer', 'landingPage', 'deviceType', 'touchCount'] },
        ]},
        { name: 'AI',         groups: [{ columns: 2, fields: ['aiScore', 'aiSuggestedDiscount'] }] },
        { name: 'Notes',      groups: [{ columns: 1, fields: ['description', 'notes', 'tags'] }] },
      ],
    },
  }),
  ...auto('opssol',   'SalesOrderLine',  salesOrderLineFields,  { orderBy: ['orderId', 'sequence'] }),
  ...auto('opsteam',  'SalesTeam',       salesTeamFields,       {
    orderBy: ['code'],
    smartButtons: [
      { label: 'Orders', icon: 'shopping-cart', model: 'ops_sales_orders', domain: [['salesTeamId', '=', '{id}']] },
    ],
  }),
  ...auto('opstp',    'SalesTouchpoint', salesTouchpointFields, { orderBy: ['-timestamp'] }),
]
