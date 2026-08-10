/**
 * Mobile Soft views. The module ships views for its OWN models
 * (IMEI units, invoices + lines, vouchers, trips) and a handful of
 * pre-filtered "tile" views over the STANDARD `contacts` table so the
 * Customers / Suppliers / Salesmen menu leaves open straight onto the
 * right subset — without duplicating the contact book.
 *
 * Menu leaves for the other inherited master data (Items → products,
 * Chart of Accounts → acc_accounts, Branches → branches, General
 * Ledger → acc_ledger_entries) point at those modules' own default
 * views, so there's nothing to define here for them.
 */

type ViewFieldMap = Record<string, any>
type FormLayout = { header?: any[]; tabs?: Array<{ name: string; groups: any[] }> }
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const MODULE = 'mobile_soft'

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
  cols: ViewFieldMap,
  opts?: {
    orderBy?: string[]
    filters?: any[]
    formLayout?: FormLayout
    smartButtons?: SmartButton[]
    actions?: string[]
    kanban?: KanbanOpts
  },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: MODULE, is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.name ? ['name'] : cols.number ? ['-number'] : cols.code ? ['code'] : ['-createdAt']),
        fields: cols,
        filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: MODULE, is_default: true,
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
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: MODULE, is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 40, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

/** A pre-filtered "tile" list view: new id, one default filter, is_default=false so it never overrides the owning module's canonical view. */
const tile = (viewId: string, model: string, cols: ViewFieldMap, filterName: string, domain: any[], orderBy: string[]) => ({
  id: viewId, name: viewId, model, type: 'list', module: MODULE, is_default: false,
  definition: {
    id: viewId, name: viewId, type: 'list', model,
    search: true, create: true, edit: true, delete: true,
    orderBy, fields: cols,
    filters: [{ id: 'tile', name: filterName, domain, default: true }],
  },
})

// ═══════════════════════════════════════════════════════════════════
// Field maps — own models
// ═══════════════════════════════════════════════════════════════════

const imeiFields: ViewFieldMap = {
  imei:              { type: 'string',   string: 'mobile_soft.field.imei' },
  imei2:             { type: 'string',   string: 'mobile_soft.field.imei2' },
  serialNumber:      { type: 'string',   string: 'mobile_soft.field.serial_number' },
  productId:         { type: 'many2one', string: 'mobile_soft.field.item',   reference: 'products' },
  status:            { type: 'enum',     string: 'mobile_soft.field.status' },
  color:             { type: 'string',   string: 'mobile_soft.field.color' },
  condition:         { type: 'enum',     string: 'mobile_soft.field.condition' },
  branchId:          { type: 'many2one', string: 'mobile_soft.field.branch',   reference: 'branches' },
  purchaseCost:      { type: 'decimal',  string: 'mobile_soft.field.purchase_cost' },
  salePrice:         { type: 'decimal',  string: 'mobile_soft.field.sale_price' },
  supplierId:        { type: 'many2one', string: 'mobile_soft.field.supplier', reference: 'contacts' },
  customerId:        { type: 'many2one', string: 'mobile_soft.field.customer', reference: 'contacts' },
  purchaseInvoiceId: { type: 'many2one', string: 'mobile_soft.field.purchase_invoice', reference: 'mobile_soft_invoices' },
  saleInvoiceId:     { type: 'many2one', string: 'mobile_soft.field.sale_invoice',     reference: 'mobile_soft_invoices' },
  warrantyMonths:    { type: 'integer',  string: 'mobile_soft.field.warranty_months' },
  purchaseDate:      { type: 'date',     string: 'mobile_soft.field.purchase_date' },
  saleDate:          { type: 'date',     string: 'mobile_soft.field.sale_date' },
  warrantyExpiresAt: { type: 'date',     string: 'mobile_soft.field.warranty_expires_at' },
  notes:             { type: 'text',     string: 'mobile_soft.field.notes' },
}

const invoiceFields: ViewFieldMap = {
  number:         { type: 'string',   string: 'mobile_soft.field.number' },
  invoiceType:    { type: 'enum',     string: 'mobile_soft.field.invoice_type' },
  date:           { type: 'date',     string: 'mobile_soft.field.date' },
  dueDate:        { type: 'date',     string: 'mobile_soft.field.due_date' },
  referenceNo:    { type: 'string',   string: 'mobile_soft.field.reference_no' },
  branchId:       { type: 'many2one', string: 'mobile_soft.field.branch',    reference: 'branches' },
  toBranchId:     { type: 'many2one', string: 'mobile_soft.field.to_branch', reference: 'branches' },
  partyId:        { type: 'many2one', string: 'mobile_soft.field.party',     reference: 'contacts' },
  salesmanId:     { type: 'many2one', string: 'mobile_soft.field.salesman',  reference: 'contacts' },
  subtotal:       { type: 'decimal',  string: 'mobile_soft.field.subtotal' },
  discountAmount: { type: 'decimal',  string: 'mobile_soft.field.discount_amount' },
  taxAmount:      { type: 'decimal',  string: 'mobile_soft.field.tax_amount' },
  shippingAmount: { type: 'decimal',  string: 'mobile_soft.field.shipping_amount' },
  total:          { type: 'decimal',  string: 'mobile_soft.field.total' },
  paidAmount:     { type: 'decimal',  string: 'mobile_soft.field.paid_amount' },
  dueAmount:      { type: 'decimal',  string: 'mobile_soft.field.due_amount', readonly: true },
  costTotal:      { type: 'decimal',  string: 'mobile_soft.field.cost_total', readonly: true },
  profitTotal:    { type: 'decimal',  string: 'mobile_soft.field.profit_total', readonly: true },
  paymentMethod:  { type: 'enum',     string: 'mobile_soft.field.payment_method' },
  paymentStatus:  { type: 'enum',     string: 'mobile_soft.field.payment_status' },
  state:          { type: 'enum',     string: 'mobile_soft.field.state' },
  itemCount:      { type: 'integer',  string: 'mobile_soft.field.item_count',  readonly: true },
  imeiCount:      { type: 'integer',  string: 'mobile_soft.field.imei_count',  readonly: true },
  notes:          { type: 'text',     string: 'mobile_soft.field.notes' },
}

const invoiceLineFields: ViewFieldMap = {
  invoiceId:       { type: 'many2one', string: 'mobile_soft.field.invoice',  reference: 'mobile_soft_invoices' },
  productId:       { type: 'many2one', string: 'mobile_soft.field.item',     reference: 'products' },
  imeiUnitId:      { type: 'many2one', string: 'mobile_soft.field.imei_unit', reference: 'mobile_soft_imei_units' },
  description:     { type: 'string',   string: 'mobile_soft.field.description' },
  quantity:        { type: 'integer',  string: 'mobile_soft.field.quantity' },
  unitPrice:       { type: 'decimal',  string: 'mobile_soft.field.unit_price' },
  discountPercent: { type: 'decimal',  string: 'mobile_soft.field.discount_percent' },
  discountAmount:  { type: 'decimal',  string: 'mobile_soft.field.discount_amount' },
  taxRate:         { type: 'decimal',  string: 'mobile_soft.field.tax_rate' },
  taxAmount:       { type: 'decimal',  string: 'mobile_soft.field.tax_amount' },
  unitCost:        { type: 'decimal',  string: 'mobile_soft.field.unit_cost' },
  lineTotal:       { type: 'decimal',  string: 'mobile_soft.field.line_total' },
  lineProfit:      { type: 'decimal',  string: 'mobile_soft.field.line_profit', readonly: true },
  sequence:        { type: 'integer',  string: 'mobile_soft.field.sequence' },
}

const voucherFields: ViewFieldMap = {
  number:          { type: 'string',   string: 'mobile_soft.field.number' },
  voucherType:     { type: 'enum',     string: 'mobile_soft.field.voucher_type' },
  date:            { type: 'date',     string: 'mobile_soft.field.date' },
  branchId:        { type: 'many2one', string: 'mobile_soft.field.branch',         reference: 'branches' },
  debitAccountId:  { type: 'many2one', string: 'mobile_soft.field.debit_account',  reference: 'acc_accounts' },
  creditAccountId: { type: 'many2one', string: 'mobile_soft.field.credit_account', reference: 'acc_accounts' },
  partyId:         { type: 'many2one', string: 'mobile_soft.field.party',          reference: 'contacts' },
  amount:          { type: 'decimal',  string: 'mobile_soft.field.amount' },
  paymentMode:     { type: 'enum',     string: 'mobile_soft.field.payment_mode' },
  chequeNo:        { type: 'string',   string: 'mobile_soft.field.cheque_no' },
  chequeDate:      { type: 'date',     string: 'mobile_soft.field.cheque_date' },
  bankName:        { type: 'string',   string: 'mobile_soft.field.bank_name' },
  referenceNo:     { type: 'string',   string: 'mobile_soft.field.reference_no' },
  narration:       { type: 'text',     string: 'mobile_soft.field.narration' },
  state:           { type: 'enum',     string: 'mobile_soft.field.state' },
}

const tripFields: ViewFieldMap = {
  number:           { type: 'string',   string: 'mobile_soft.field.number' },
  date:             { type: 'date',     string: 'mobile_soft.field.date' },
  branchId:         { type: 'many2one', string: 'mobile_soft.field.branch',   reference: 'branches' },
  salesmanId:       { type: 'many2one', string: 'mobile_soft.field.salesman', reference: 'contacts' },
  vehicleNo:        { type: 'string',   string: 'mobile_soft.field.vehicle_no' },
  driverName:       { type: 'string',   string: 'mobile_soft.field.driver_name' },
  fromLocation:     { type: 'string',   string: 'mobile_soft.field.from_location' },
  toLocation:       { type: 'string',   string: 'mobile_soft.field.to_location' },
  purpose:          { type: 'string',   string: 'mobile_soft.field.purpose' },
  startTime:        { type: 'datetime', string: 'mobile_soft.field.start_time' },
  endTime:          { type: 'datetime', string: 'mobile_soft.field.end_time' },
  distanceKm:       { type: 'decimal',  string: 'mobile_soft.field.distance_km' },
  fuelCost:         { type: 'decimal',  string: 'mobile_soft.field.fuel_cost' },
  otherExpense:     { type: 'decimal',  string: 'mobile_soft.field.other_expense' },
  totalExpense:     { type: 'decimal',  string: 'mobile_soft.field.total_expense' },
  collectionAmount: { type: 'decimal',  string: 'mobile_soft.field.collection_amount' },
  state:            { type: 'enum',     string: 'mobile_soft.field.state' },
  notes:            { type: 'text',     string: 'mobile_soft.field.notes' },
}

// Field map for the inherited `contacts` table (used only by tile views).
const contactFields: ViewFieldMap = {
  name:        { type: 'string',   string: 'mobile_soft.field.name' },
  code:        { type: 'string',   string: 'mobile_soft.field.code' },
  mobile:      { type: 'string',   string: 'mobile_soft.field.mobile' },
  phone:       { type: 'string',   string: 'mobile_soft.field.phone' },
  email:       { type: 'string',   string: 'mobile_soft.field.email' },
  city:        { type: 'string',   string: 'mobile_soft.field.city' },
  isCustomer:  { type: 'boolean',  string: 'mobile_soft.field.is_customer' },
  isVendor:    { type: 'boolean',  string: 'mobile_soft.field.is_vendor' },
  creditLimit: { type: 'decimal',  string: 'mobile_soft.field.credit_limit' },
}

// ═══════════════════════════════════════════════════════════════════
// View assembly
// ═══════════════════════════════════════════════════════════════════

const imeiViews = auto('msimeiunit', 'MsImeiUnit', imeiFields, {
  orderBy: ['-createdAt'],
  filters: [
    { id: 'in_stock', name: 'mobile_soft.filter.in_stock', domain: [['status', '=', 'in_stock']], default: true },
    { id: 'sold',     name: 'mobile_soft.filter.sold',     domain: [['status', '=', 'sold']] },
    { id: 'returned', name: 'mobile_soft.filter.returned', domain: [['status', 'in', ['returned_by_customer', 'returned_to_supplier']]] },
    { id: 'transit',  name: 'mobile_soft.filter.in_transit', domain: [['status', 'in', ['in_transit', 'transferred_out']]] },
  ],
  formLayout: {
    tabs: [
      { name: 'mobile_soft.tab.identity',  groups: [{ columns: 2, fields: ['imei', 'imei2', 'serialNumber', 'productId', 'color', 'condition', 'branchId', 'status'] }] },
      { name: 'mobile_soft.tab.pricing',   groups: [{ columns: 2, fields: ['purchaseCost', 'salePrice', 'supplierId', 'customerId', 'purchaseInvoiceId', 'saleInvoiceId'] }] },
      { name: 'mobile_soft.tab.warranty',  groups: [{ columns: 2, fields: ['warrantyMonths', 'purchaseDate', 'saleDate', 'warrantyExpiresAt', 'notes'] }] },
    ],
  },
  kanban: { groupBy: 'status', cardFields: ['imei', 'productId', 'status', 'salePrice', 'branchId'] },
})

const invoiceFormLayout: FormLayout = {
  tabs: [
    { name: 'mobile_soft.tab.header',  groups: [{ columns: 2, fields: ['number', 'invoiceType', 'date', 'dueDate', 'referenceNo', 'branchId', 'toBranchId', 'partyId', 'salesmanId', 'state'] }] },
    { name: 'mobile_soft.tab.amounts', groups: [{ columns: 2, fields: ['subtotal', 'discountAmount', 'taxAmount', 'shippingAmount', 'total', 'paidAmount', 'dueAmount', 'paymentMethod', 'paymentStatus'] }] },
    { name: 'mobile_soft.tab.profit',  groups: [{ columns: 2, fields: ['costTotal', 'profitTotal', 'itemCount', 'imeiCount'] }] },
    { name: 'mobile_soft.tab.notes',   groups: [{ columns: 1, fields: ['notes'] }] },
  ],
}

const invoiceViews = auto('msinvoice', 'MsInvoice', invoiceFields, {
  orderBy: ['-date', '-number'],
  filters: [
    { id: 'draft',   name: 'mobile_soft.filter.draft',   domain: [['state', '=', 'draft']] },
    { id: 'unpaid',  name: 'mobile_soft.filter.unpaid',  domain: [['paymentStatus', 'in', ['unpaid', 'partial']]] },
    { id: 'today',   name: 'mobile_soft.filter.today',   domain: [['date', '=', '$today']] },
  ],
  formLayout: invoiceFormLayout,
  smartButtons: [
    { label: 'mobile_soft.smart.lines', icon: 'list', model: 'mobile_soft_invoice_lines', domain: [['invoiceId', '=', '$id']] },
    { label: 'mobile_soft.smart.units', icon: 'smartphone', model: 'mobile_soft_imei_units', domain: [['saleInvoiceId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['number', 'invoiceType', 'partyId', 'total', 'paymentStatus'] },
})

const invoiceOrder = ['-date', '-number']
const invoiceTiles = [
  tile('msinvoice.sale',            'MsInvoice', invoiceFields, 'mobile_soft.filter.sales',           [['invoiceType', '=', 'sale']],            invoiceOrder),
  tile('msinvoice.purchase',        'MsInvoice', invoiceFields, 'mobile_soft.filter.purchases',       [['invoiceType', '=', 'purchase']],        invoiceOrder),
  tile('msinvoice.sale_return',     'MsInvoice', invoiceFields, 'mobile_soft.filter.sale_returns',    [['invoiceType', '=', 'sale_return']],     invoiceOrder),
  tile('msinvoice.purchase_return', 'MsInvoice', invoiceFields, 'mobile_soft.filter.purchase_returns',[['invoiceType', '=', 'purchase_return']], invoiceOrder),
  tile('msinvoice.transfer_in',     'MsInvoice', invoiceFields, 'mobile_soft.filter.transfer_in',     [['invoiceType', '=', 'transfer_in']],     invoiceOrder),
  tile('msinvoice.transfer_out',    'MsInvoice', invoiceFields, 'mobile_soft.filter.transfer_out',    [['invoiceType', '=', 'transfer_out']],    invoiceOrder),
  tile('msinvoice.customer_order',  'MsInvoice', invoiceFields, 'mobile_soft.filter.customer_orders', [['invoiceType', '=', 'customer_order']],  invoiceOrder),
]

const invoiceLineViews = auto('msinvoiceline', 'MsInvoiceLine', invoiceLineFields, {
  orderBy: ['invoiceId', 'sequence'],
})

const voucherFormLayout: FormLayout = {
  tabs: [
    { name: 'mobile_soft.tab.header',  groups: [{ columns: 2, fields: ['number', 'voucherType', 'date', 'branchId', 'partyId', 'amount', 'state'] }] },
    { name: 'mobile_soft.tab.posting', groups: [{ columns: 2, fields: ['debitAccountId', 'creditAccountId', 'paymentMode', 'chequeNo', 'chequeDate', 'bankName', 'referenceNo'] }] },
    { name: 'mobile_soft.tab.notes',   groups: [{ columns: 1, fields: ['narration'] }] },
  ],
}

const voucherViews = auto('msvoucher', 'MsVoucher', voucherFields, {
  orderBy: ['-date', '-number'],
  filters: [
    { id: 'draft',  name: 'mobile_soft.filter.draft',  domain: [['state', '=', 'draft']] },
    { id: 'posted', name: 'mobile_soft.filter.posted', domain: [['state', '=', 'posted']] },
  ],
  formLayout: voucherFormLayout,
  kanban: { groupBy: 'voucherType', cardFields: ['number', 'voucherType', 'partyId', 'amount', 'state'] },
})

const voucherOrder = ['-date', '-number']
const voucherTiles = [
  tile('msvoucher.petty_cash',   'MsVoucher', voucherFields, 'mobile_soft.filter.petty_cash',   [['voucherType', '=', 'petty_cash']],   voucherOrder),
  tile('msvoucher.bank_payment', 'MsVoucher', voucherFields, 'mobile_soft.filter.bank_payment', [['voucherType', '=', 'bank_payment']], voucherOrder),
  tile('msvoucher.bank_receipt', 'MsVoucher', voucherFields, 'mobile_soft.filter.bank_receipt', [['voucherType', '=', 'bank_receipt']], voucherOrder),
  tile('msvoucher.journal',      'MsVoucher', voucherFields, 'mobile_soft.filter.journal',      [['voucherType', '=', 'journal']],      voucherOrder),
]

const tripViews = auto('mstrip', 'MsTrip', tripFields, {
  orderBy: ['-date', '-number'],
  filters: [
    { id: 'in_progress', name: 'mobile_soft.filter.in_progress', domain: [['state', '=', 'in_progress']] },
    { id: 'completed',   name: 'mobile_soft.filter.completed',   domain: [['state', '=', 'completed']] },
  ],
  formLayout: {
    tabs: [
      { name: 'mobile_soft.tab.header',   groups: [{ columns: 2, fields: ['number', 'date', 'branchId', 'salesmanId', 'vehicleNo', 'driverName', 'state'] }] },
      { name: 'mobile_soft.tab.route',    groups: [{ columns: 2, fields: ['fromLocation', 'toLocation', 'purpose', 'startTime', 'endTime', 'distanceKm'] }] },
      { name: 'mobile_soft.tab.expenses', groups: [{ columns: 2, fields: ['fuelCost', 'otherExpense', 'totalExpense', 'collectionAmount'] }] },
      { name: 'mobile_soft.tab.notes',    groups: [{ columns: 1, fields: ['notes'] }] },
    ],
  },
  kanban: { groupBy: 'state', cardFields: ['number', 'salesmanId', 'toLocation', 'collectionAmount', 'state'] },
})

// Pre-filtered tiles over the STANDARD contacts table.
const contactCols = ['name', 'code', 'mobile', 'phone', 'email', 'city', 'isCustomer', 'isVendor', 'creditLimit']
const contactTiles = [
  tile('mscontacts.customers', 'contacts', contactFields, 'mobile_soft.filter.customers', [['isCustomer', '=', true]], ['name']),
  tile('mscontacts.suppliers', 'contacts', contactFields, 'mobile_soft.filter.suppliers', [['isVendor', '=', true]],   ['name']),
]
void contactCols

// ═══════════════════════════════════════════════════════════════════
// Export
// ═══════════════════════════════════════════════════════════════════
export const allMobileSoftViews = [
  ...imeiViews,
  ...invoiceViews,
  ...invoiceTiles,
  ...invoiceLineViews,
  ...voucherViews,
  ...voucherTiles,
  ...tripViews,
  ...contactTiles,
]

export { allMobileSoftViews as allViews }
