/**
 * operations.purchase views — RFQs, purchase orders, vendor pricelists.
 * State machine: draft → rfq → rfq_sent → confirmed → received → billed → done.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.purchase', is_default: true,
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
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.purchase', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.purchase', is_default: false,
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

const purchaseOrderFields: FieldMap = {
  name:           { type: 'string',   string: 'Number' },
  reference:      { type: 'string',   string: 'Reference' },
  vendorId:       { type: 'many2one', string: 'Vendor',    reference: 'contacts' },
  buyerId:        { type: 'string',   string: 'Buyer' },
  warehouseId:    { type: 'many2one', string: 'Warehouse', reference: 'ops_warehouses' },
  currencyCode:   { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  state:          { type: 'enum',     string: 'Status' },
  receiptStatus:  { type: 'enum',     string: 'Receipt status' },
  billStatus:     { type: 'enum',     string: 'Bill status' },
  orderDate:      { type: 'datetime', string: 'Order date' },
  confirmedAt:    { type: 'datetime', string: 'Confirmed at',  readonly: true },
  expectedDate:   { type: 'date',     string: 'Expected' },
  receivedAt:     { type: 'datetime', string: 'Received at',   readonly: true },
  untaxedAmount:  { type: 'decimal',  string: 'Untaxed' },
  taxAmount:      { type: 'decimal',  string: 'Tax' },
  totalAmount:    { type: 'decimal',  string: 'Total' },
  paymentTermId:  { type: 'string',   string: 'Payment term' },
  incoterm:       { type: 'string',   string: 'Incoterm' },
  tags:           { type: 'tags',     string: 'Tags' },
  description:    { type: 'text',     string: 'Description' },
  notes:          { type: 'text',     string: 'Notes' },
}

const purchaseOrderLineFields: FieldMap = {
  orderId:         { type: 'many2one', string: 'Order',   reference: 'ops_purchase_orders' },
  sequence:        { type: 'integer',  string: 'Seq' },
  lineType:        { type: 'enum',     string: 'Type' },
  variantId:       { type: 'many2one', string: 'Variant', reference: 'ops_product_variants' },
  description:     { type: 'text',     string: 'Description' },
  qty:             { type: 'decimal',  string: 'Qty' },
  uomCode:         { type: 'string',   string: 'UoM' },
  qtyReceived:     { type: 'decimal',  string: 'Received', readonly: true },
  qtyBilled:       { type: 'decimal',  string: 'Billed',   readonly: true },
  unitPrice:       { type: 'decimal',  string: 'Unit price' },
  discountPercent: { type: 'decimal',  string: 'Disc %' },
  taxAmount:       { type: 'decimal',  string: 'Tax' },
  untaxedAmount:   { type: 'decimal',  string: 'Untaxed' },
  totalAmount:     { type: 'decimal',  string: 'Total' },
  expectedDate:    { type: 'date',     string: 'Expected' },
}

const purchaseRequisitionFields: FieldMap = {
  name:             { type: 'string',   string: 'Number' },
  reference:        { type: 'string',   string: 'Reference' },
  requesterId:      { type: 'many2one', string: 'Requester',    reference: 'users' },
  departmentId:     { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  companyId:        { type: 'many2one', string: 'Company',      reference: 'companies' },
  requestDate:      { type: 'date',     string: 'Requested on' },
  requiredByDate:   { type: 'date',     string: 'Required by' },
  priority:         { type: 'enum',     string: 'Priority' },
  estimatedAmount:  { type: 'decimal',  string: 'Estimated' },
  currencyCode:     { type: 'string',   string: 'Currency' },
  currencyId:       { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  state:            { type: 'enum',     string: 'Status' },
  approverId:       { type: 'many2one', string: 'Approver',     reference: 'users' },
  approvedAt:       { type: 'datetime', string: 'Approved at' },
  rejectionReason:  { type: 'string',   string: 'Rejection reason' },
  rfqId:            { type: 'many2one', string: 'RFQ',          reference: 'ops_purchase_rfqs' },
  purchaseOrderId:  { type: 'many2one', string: 'PO',           reference: 'ops_purchase_orders' },
  description:      { type: 'text',     string: 'Description' },
  notes:            { type: 'text',     string: 'Notes' },
  tags:             { type: 'tags',     string: 'Tags' },
}

const rfqFields: FieldMap = {
  name:                 { type: 'string',   string: 'Number' },
  title:                { type: 'string',   string: 'Title' },
  reference:            { type: 'string',   string: 'Reference' },
  requisitionId:        { type: 'many2one', string: 'Requisition',    reference: 'ops_purchase_requisitions' },
  buyerId:              { type: 'many2one', string: 'Buyer',          reference: 'users' },
  departmentId:         { type: 'many2one', string: 'Department',     reference: 'hr_departments' },
  invitedCount:         { type: 'integer',  string: 'Invited',        readonly: true },
  respondedCount:       { type: 'integer',  string: 'Responses',      readonly: true },
  issueDate:            { type: 'date',     string: 'Issued' },
  closingDate:          { type: 'date',     string: 'Closes' },
  awardDate:            { type: 'date',     string: 'Awarded on' },
  deliveryDeadline:     { type: 'date',     string: 'Delivery by' },
  deliveryLocationId:   { type: 'many2one', string: 'Deliver to',     reference: 'ops_stock_locations' },
  incoterm:             { type: 'string',   string: 'Incoterm' },
  paymentTermId:        { type: 'many2one', string: 'Payment term',   reference: 'acc_payment_terms' },
  currencyCode:         { type: 'string',   string: 'Currency' },
  currencyId:           { type: 'many2one', string: 'Currency',       reference: 'currencies' },
  winningResponseId:    { type: 'many2one', string: 'Winning bid',    reference: 'ops_purchase_rfq_responses' },
  awardJustification:   { type: 'text',     string: 'Award reason' },
  state:                { type: 'enum',     string: 'Status' },
  sentAt:               { type: 'datetime', string: 'Sent at' },
  awardedAt:            { type: 'datetime', string: 'Awarded at' },
  isPublic:             { type: 'boolean',  string: 'Public' },
  portalToken:          { type: 'string',   string: 'Portal token' },
  description:          { type: 'text',     string: 'Description' },
  notes:                { type: 'text',     string: 'Notes' },
  tags:                 { type: 'tags',     string: 'Tags' },
}

const rfqLineFields: FieldMap = {
  rfqId:                  { type: 'many2one', string: 'RFQ',      reference: 'ops_purchase_rfqs' },
  sequence:               { type: 'integer',  string: 'Seq' },
  variantId:              { type: 'many2one', string: 'Variant',  reference: 'ops_product_variants' },
  productName:            { type: 'string',   string: 'Item' },
  sku:                    { type: 'string',   string: 'SKU' },
  qty:                    { type: 'decimal',  string: 'Qty' },
  uomCode:                { type: 'string',   string: 'UoM' },
  specification:          { type: 'text',     string: 'Spec' },
  requiredCertifications: { type: 'tags',     string: 'Certifications' },
  budgetUnitPrice:        { type: 'decimal',  string: 'Budget price' },
  deliveryDeadline:       { type: 'date',     string: 'Deadline' },
  deliveryLocationId:     { type: 'many2one', string: 'Deliver to', reference: 'ops_stock_locations' },
  description:            { type: 'text',     string: 'Description' },
  notes:                  { type: 'text',     string: 'Notes' },
}

const rfqResponseFields: FieldMap = {
  name:             { type: 'string',   string: 'Number' },
  rfqId:            { type: 'many2one', string: 'RFQ',          reference: 'ops_purchase_rfqs' },
  vendorId:         { type: 'many2one', string: 'Vendor',       reference: 'contacts' },
  untaxedAmount:    { type: 'decimal',  string: 'Untaxed' },
  taxAmount:        { type: 'decimal',  string: 'Tax' },
  totalAmount:      { type: 'decimal',  string: 'Total' },
  currencyCode:     { type: 'string',   string: 'Currency' },
  currencyId:       { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  leadTimeDays:     { type: 'integer',  string: 'Lead days' },
  paymentTermId:    { type: 'many2one', string: 'Payment term', reference: 'acc_payment_terms' },
  paymentTermsText: { type: 'string',   string: 'Payment terms' },
  incoterm:         { type: 'string',   string: 'Incoterm' },
  warrantyMonths:   { type: 'integer',  string: 'Warranty (mo)' },
  quoteValidUntil:  { type: 'date',     string: 'Valid until' },
  submittedAt:      { type: 'datetime', string: 'Submitted at' },
  state:            { type: 'enum',     string: 'Status' },
  evaluationScore:  { type: 'integer',  string: 'Score' },
  evaluationNotes:  { type: 'text',     string: 'Evaluation' },
  rejectionReason:  { type: 'string',   string: 'Rejection reason' },
  proposalUrl:      { type: 'string',   string: 'Proposal' },
  notes:            { type: 'text',     string: 'Notes' },
}

const goodsReceiptFields: FieldMap = {
  name:             { type: 'string',   string: 'Number' },
  reference:        { type: 'string',   string: 'Vendor DN' },
  purchaseOrderId:  { type: 'many2one', string: 'PO',           reference: 'ops_purchase_orders' },
  vendorId:         { type: 'many2one', string: 'Vendor',       reference: 'contacts' },
  warehouseId:      { type: 'many2one', string: 'Warehouse',    reference: 'ops_warehouses' },
  locationId:       { type: 'many2one', string: 'Location',     reference: 'ops_stock_locations' },
  companyId:        { type: 'many2one', string: 'Company',      reference: 'companies' },
  expectedDate:     { type: 'date',     string: 'Expected' },
  receivedAt:       { type: 'datetime', string: 'Received at' },
  receivedById:     { type: 'many2one', string: 'Received by',  reference: 'users' },
  carrierName:      { type: 'string',   string: 'Carrier' },
  trackingNumber:   { type: 'string',   string: 'Tracking #' },
  vehiclePlate:     { type: 'string',   string: 'Vehicle plate' },
  driverName:       { type: 'string',   string: 'Driver' },
  qcRequired:       { type: 'boolean',  string: 'QC required' },
  qcPassed:         { type: 'boolean',  string: 'QC passed' },
  qcNotes:          { type: 'text',     string: 'QC notes' },
  qcInspectorId:    { type: 'many2one', string: 'QC inspector', reference: 'users' },
  hasDiscrepancy:   { type: 'boolean',  string: 'Discrepancy' },
  discrepancyNotes: { type: 'text',     string: 'Discrepancy notes' },
  state:            { type: 'enum',     string: 'Status' },
  description:      { type: 'text',     string: 'Description' },
  notes:            { type: 'text',     string: 'Notes' },
}

const goodsReceiptLineFields: FieldMap = {
  receiptId:            { type: 'many2one', string: 'Receipt',  reference: 'ops_goods_receipts' },
  purchaseOrderLineId:  { type: 'many2one', string: 'PO line',  reference: 'ops_purchase_order_lines' },
  sequence:             { type: 'integer',  string: 'Seq' },
  variantId:            { type: 'many2one', string: 'Variant',  reference: 'ops_product_variants' },
  instanceId:           { type: 'many2one', string: 'Instance', reference: 'ops_product_instances' },
  qtyOrdered:           { type: 'decimal',  string: 'Ordered' },
  qtyReceived:          { type: 'decimal',  string: 'Received' },
  qtyAccepted:          { type: 'decimal',  string: 'Accepted' },
  qtyRejected:          { type: 'decimal',  string: 'Rejected' },
  qtyDamaged:           { type: 'decimal',  string: 'Damaged' },
  uomCode:              { type: 'string',   string: 'UoM' },
  unitCost:             { type: 'decimal',  string: 'Unit cost' },
  landedCost:           { type: 'decimal',  string: 'Landed cost' },
  currencyCode:         { type: 'string',   string: 'Currency' },
  locationId:           { type: 'many2one', string: 'Location', reference: 'ops_stock_locations' },
  lotId:                { type: 'many2one', string: 'Lot',      reference: 'ops_stock_lots' },
  expiryDate:           { type: 'date',     string: 'Expiry' },
  qcStatus:             { type: 'enum',     string: 'QC' },
  qcNotes:              { type: 'text',     string: 'QC notes' },
  discrepancyReason:    { type: 'string',   string: 'Discrepancy' },
  discrepancyNotes:     { type: 'text',     string: 'Notes' },
  description:          { type: 'text',     string: 'Description' },
}

const vendorBillFields: FieldMap = {
  name:                 { type: 'string',   string: 'Number' },
  vendorReference:      { type: 'string',   string: 'Vendor invoice #' },
  vendorId:             { type: 'many2one', string: 'Vendor',       reference: 'contacts' },
  companyId:            { type: 'many2one', string: 'Company',      reference: 'companies' },
  purchaseOrderId:      { type: 'many2one', string: 'PO',           reference: 'ops_purchase_orders' },
  billDate:             { type: 'date',     string: 'Bill date' },
  dueDate:              { type: 'date',     string: 'Due date' },
  receivedAt:           { type: 'datetime', string: 'Received' },
  paidAt:               { type: 'datetime', string: 'Paid at' },
  untaxedAmount:        { type: 'decimal',  string: 'Untaxed' },
  taxAmount:            { type: 'decimal',  string: 'Tax' },
  totalAmount:          { type: 'decimal',  string: 'Total' },
  paidAmount:           { type: 'decimal',  string: 'Paid',         readonly: true },
  dueAmount:            { type: 'decimal',  string: 'Due',          readonly: true },
  withholdingAmount:    { type: 'decimal',  string: 'Withholding' },
  currencyCode:         { type: 'string',   string: 'Currency' },
  currencyId:           { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  fxRate:               { type: 'decimal',  string: 'FX rate' },
  paymentTermId:        { type: 'many2one', string: 'Payment term', reference: 'acc_payment_terms' },
  paymentTermsText:     { type: 'string',   string: 'Terms' },
  bankAccountIban:      { type: 'string',   string: 'IBAN' },
  matchStatus:          { type: 'enum',     string: 'Match',        readonly: true },
  matchVariance:        { type: 'decimal',  string: 'Variance',     readonly: true },
  matchedAt:            { type: 'datetime', string: 'Matched at',   readonly: true },
  state:                { type: 'enum',     string: 'Status' },
  approverId:           { type: 'many2one', string: 'Approver',     reference: 'users' },
  approvedAt:           { type: 'datetime', string: 'Approved at' },
  disputeReason:        { type: 'string',   string: 'Dispute reason' },
  source:               { type: 'enum',     string: 'Source' },
  aiExtracted:          { type: 'boolean',  string: 'AI extracted' },
  aiConfidence:         { type: 'integer',  string: 'AI confidence' },
  pdfUrl:               { type: 'string',   string: 'PDF' },
  description:          { type: 'text',     string: 'Description' },
  notes:                { type: 'text',     string: 'Notes' },
  tags:                 { type: 'tags',     string: 'Tags' },
}

const vendorBillLineFields: FieldMap = {
  billId:                 { type: 'many2one', string: 'Bill',       reference: 'ops_vendor_bills' },
  purchaseOrderLineId:    { type: 'many2one', string: 'PO line',    reference: 'ops_purchase_order_lines' },
  goodsReceiptLineId:     { type: 'many2one', string: 'Receipt line', reference: 'ops_goods_receipt_lines' },
  sequence:               { type: 'integer',  string: 'Seq' },
  lineType:               { type: 'enum',     string: 'Type' },
  variantId:              { type: 'many2one', string: 'Variant',    reference: 'ops_product_variants' },
  description:            { type: 'text',     string: 'Description' },
  qty:                    { type: 'decimal',  string: 'Qty' },
  uomCode:                { type: 'string',   string: 'UoM' },
  unitPrice:              { type: 'decimal',  string: 'Unit price' },
  discountPercent:        { type: 'decimal',  string: 'Disc %' },
  discountAmount:         { type: 'decimal',  string: 'Disc $' },
  taxAmount:              { type: 'decimal',  string: 'Tax' },
  untaxedAmount:          { type: 'decimal',  string: 'Untaxed' },
  totalAmount:            { type: 'decimal',  string: 'Total' },
  qtyOrdered:             { type: 'decimal',  string: 'Ordered',    readonly: true },
  qtyReceived:            { type: 'decimal',  string: 'Received',   readonly: true },
  priceVariance:          { type: 'decimal',  string: 'Price var',  readonly: true },
  qtyVariance:            { type: 'decimal',  string: 'Qty var',    readonly: true },
  accountCode:            { type: 'string',   string: 'Account' },
  analyticAccountId:      { type: 'many2one', string: 'Analytic',   reference: 'acc_analytic_accounts' },
  departmentId:           { type: 'many2one', string: 'Department', reference: 'hr_departments' },
}

const blanketOrderFields: FieldMap = {
  name:                  { type: 'string',   string: 'Number' },
  title:                 { type: 'string',   string: 'Title' },
  vendorId:              { type: 'many2one', string: 'Vendor',     reference: 'contacts' },
  buyerId:               { type: 'many2one', string: 'Buyer',      reference: 'users' },
  companyId:             { type: 'many2one', string: 'Company',    reference: 'companies' },
  startDate:             { type: 'date',     string: 'Starts' },
  endDate:               { type: 'date',     string: 'Ends' },
  blanketType:           { type: 'enum',     string: 'Type' },
  totalCommitmentAmount: { type: 'decimal',  string: 'Commitment' },
  totalCommitmentQty:    { type: 'decimal',  string: 'Commit qty' },
  consumedAmount:        { type: 'decimal',  string: 'Consumed',   readonly: true },
  consumedQty:           { type: 'decimal',  string: 'Consumed qty', readonly: true },
  remainingAmount:       { type: 'decimal',  string: 'Remaining',  readonly: true },
  remainingQty:          { type: 'decimal',  string: 'Remaining qty', readonly: true },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:            { type: 'many2one', string: 'Currency',   reference: 'currencies' },
  minReleaseAmount:      { type: 'decimal',  string: 'Min release' },
  maxReleaseAmount:      { type: 'decimal',  string: 'Max release' },
  releaseFrequency:      { type: 'enum',     string: 'Frequency' },
  paymentTermId:         { type: 'many2one', string: 'Payment term', reference: 'acc_payment_terms' },
  incoterm:              { type: 'string',   string: 'Incoterm' },
  deliveryLeadDays:      { type: 'integer',  string: 'Lead days' },
  state:                 { type: 'enum',     string: 'Status' },
  activatedAt:           { type: 'datetime', string: 'Activated at' },
  autoRenew:             { type: 'boolean',  string: 'Auto renew' },
  renewalPeriodMonths:   { type: 'integer',  string: 'Renew (mo)' },
  nextRenewalDate:       { type: 'date',     string: 'Next renewal' },
  contractUrl:           { type: 'string',   string: 'Contract' },
  description:           { type: 'text',     string: 'Description' },
  notes:                 { type: 'text',     string: 'Notes' },
  tags:                  { type: 'tags',     string: 'Tags' },
}

const vendorPricelistFields: FieldMap = {
  vendorId:     { type: 'many2one', string: 'Vendor',   reference: 'contacts' },
  variantId:    { type: 'many2one', string: 'Variant',  reference: 'ops_product_variants' },
  vendorRef:    { type: 'string',   string: 'Vendor SKU' },
  minQty:       { type: 'decimal',  string: 'Min qty' },
  unitPrice:    { type: 'decimal',  string: 'Unit price' },
  currencyCode: { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  leadTimeDays: { type: 'integer',  string: 'Lead days' },
  validFrom:    { type: 'date',     string: 'Valid from' },
  validTo:      { type: 'date',     string: 'Valid to' },
  priority:     { type: 'integer',  string: 'Priority' },
  isPreferred:  { type: 'boolean',  string: 'Preferred' },
  isActive:     { type: 'boolean',  string: 'Active' },
}

export const allViews = [
  ...auto('opspr',   'PurchaseRequisition', purchaseRequisitionFields, {
    orderBy: ['-requestDate'],
    filters: [
      { id: 'mine',      name: 'My requests', domain: [['requesterId', '=', '{user}']] },
      { id: 'pending',   name: 'Pending',     domain: [['state', 'in', ['submitted']]] },
      { id: 'approved',  name: 'Approved',    domain: [['state', '=', 'approved']] },
      { id: 'urgent',    name: 'Urgent',      domain: [['priority', '=', 'urgent']] },
    ],
    actions: ['pr_submit', 'pr_approve', 'pr_reject', 'pr_cancel'],
    listActions: ['pr_approve'],
    kanban: { groupBy: 'state', cardFields: ['name', 'requesterId', 'departmentId', 'estimatedAmount', 'requiredByDate'], header: 'name', subtitle: 'requesterId' },
  }),
  ...auto('opsrfq',  'Rfq',                rfqFields, {
    orderBy: ['-issueDate'],
    filters: [
      { id: 'open',      name: 'Open',         domain: [['state', 'in', ['sent', 'responses_in']]] },
      { id: 'awarded',   name: 'Awarded',      domain: [['state', '=', 'awarded']] },
      { id: 'closing',   name: 'Closing soon', domain: [['closingDate', '<=', '{today_plus_7}']] },
    ],
    actions: ['rfq_send', 'rfq_award', 'rfq_close', 'rfq_cancel'],
    smartButtons: [
      { label: 'Lines',     icon: 'list',         model: 'ops_purchase_rfq_lines',     domain: [['rfqId', '=', '{id}']] },
      { label: 'Responses', icon: 'inbox',        model: 'ops_purchase_rfq_responses', domain: [['rfqId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'title', 'buyerId', 'invitedCount', 'respondedCount', 'closingDate'], header: 'name', subtitle: 'title' },
  }),
  ...auto('opsrfql', 'RfqLine',            rfqLineFields, { orderBy: ['rfqId', 'sequence'] }),
  ...auto('opsrfqr', 'RfqResponse',        rfqResponseFields, {
    orderBy: ['rfqId', '-evaluationScore', '-submittedAt'],
    filters: [
      { id: 'submitted',   name: 'Submitted',  domain: [['state', '=', 'submitted']] },
      { id: 'shortlisted', name: 'Shortlisted',domain: [['state', '=', 'shortlisted']] },
      { id: 'won',         name: 'Won',        domain: [['state', '=', 'won']] },
    ],
    actions: ['rfqr_submit', 'rfqr_shortlist', 'rfqr_won', 'rfqr_lost'],
  }),
  ...auto('opsbo',   'BlanketOrder',       blanketOrderFields, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'active',   name: 'Active',    domain: [['state', '=', 'active']] },
      { id: 'expiring',name: 'Expiring',  domain: [['state', '=', 'expiring']] },
      { id: 'expired',  name: 'Expired',   domain: [['state', '=', 'expired']] },
    ],
    actions: ['bo_activate', 'bo_expire', 'bo_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'vendorId', 'totalCommitmentAmount', 'remainingAmount', 'endDate'], header: 'name', subtitle: 'vendorId' },
  }),
  ...auto('opsgrn',  'GoodsReceipt',       goodsReceiptFields, {
    orderBy: ['-receivedAt'],
    filters: [
      { id: 'in_transit',   name: 'In transit',   domain: [['state', '=', 'in_transit']] },
      { id: 'received',     name: 'Received',     domain: [['state', '=', 'received']] },
      { id: 'discrepancy',  name: 'Discrepancy',  domain: [['hasDiscrepancy', '=', true]] },
      { id: 'qc_pending',   name: 'QC pending',   domain: [['qcRequired', '=', true], ['qcPassed', '=', null]] },
    ],
    actions: ['grn_in_transit', 'grn_receive', 'grn_return', 'grn_reject'],
    smartButtons: [
      { label: 'Lines', icon: 'list', model: 'ops_goods_receipt_lines', domain: [['receiptId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'vendorId', 'purchaseOrderId', 'expectedDate', 'receivedAt'], header: 'name', subtitle: 'vendorId' },
  }),
  ...auto('opsgrnl', 'GoodsReceiptLine',   goodsReceiptLineFields, { orderBy: ['receiptId', 'sequence'] }),
  ...auto('opsbill', 'VendorBill',         vendorBillFields, {
    orderBy: ['-billDate'],
    filters: [
      { id: 'draft',         name: 'Draft',         domain: [['state', '=', 'draft']] },
      { id: 'submitted',     name: 'Submitted',     domain: [['state', '=', 'submitted']] },
      { id: 'on_hold',       name: 'On hold',       domain: [['state', '=', 'on_hold']] },
      { id: 'disputed',      name: 'Disputed',      domain: [['state', '=', 'disputed']] },
      { id: 'mismatched',    name: 'Mismatched',    domain: [['matchStatus', '=', 'mismatched']] },
      { id: 'approved',      name: 'Approved',      domain: [['state', '=', 'approved']] },
      { id: 'overdue',       name: 'Overdue',       domain: [['dueDate', '<', '{today}'], ['state', '!=', 'paid']] },
      { id: 'paid',          name: 'Paid',          domain: [['state', '=', 'paid']] },
    ],
    actions: ['vb_submit', 'vb_approve', 'vb_hold', 'vb_dispute', 'vb_paid'],
    listActions: ['vb_approve'],
    smartButtons: [
      { label: 'Lines', icon: 'list', model: 'ops_vendor_bill_lines', domain: [['billId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'vendorId', 'totalAmount', 'dueDate', 'matchStatus'], header: 'name', subtitle: 'vendorId' },
  }),
  ...auto('opsbilll','VendorBillLine',     vendorBillLineFields, { orderBy: ['billId', 'sequence'] }),
  ...auto('opspo',   'PurchaseOrder',     purchaseOrderFields,    {
    orderBy: ['-orderDate'],
    filters: [
      { id: 'rfq',       name: 'RFQs',       domain: [['state', 'in', ['draft', 'rfq', 'rfq_sent']]] },
      { id: 'confirmed', name: 'Confirmed',  domain: [['state', '=', 'confirmed']] },
      { id: 'received',  name: 'Received',   domain: [['state', '=', 'received']] },
      { id: 'billed',    name: 'Billed',     domain: [['state', '=', 'billed']] },
      { id: 'done',      name: 'Done',       domain: [['state', '=', 'done']] },
      { id: 'to_receive',name: 'To receive', domain: [['receiptStatus', 'in', ['pending', 'partially_received']]] },
      { id: 'to_bill',   name: 'To bill',    domain: [['billStatus', 'in', ['to_bill', 'partially_billed']]] },
    ],
    smartButtons: [
      { label: 'Lines', icon: 'list', model: 'ops_purchase_order_lines', domain: [['orderId', '=', '{id}']] },
    ],
    actions: ['pur_rfq', 'pur_send_rfq', 'pur_confirm', 'pur_receive', 'pur_bill', 'pur_done', 'pur_cancel', 'pur_reset'],
    listActions: ['pur_confirm', 'pur_receive', 'pur_bill', 'pur_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'vendorId', 'totalAmount', 'expectedDate', 'buyerId'], subtitle: 'vendorId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'vendorId', 'orderDate', 'state'] }],
      tabs: [
        { name: 'Order',  groups: [
          { columns: 2, fields: ['reference', 'buyerId', 'warehouseId', 'expectedDate', 'paymentTermId', 'incoterm'] },
        ]},
        { name: 'Status', groups: [{ columns: 2, fields: ['receiptStatus', 'billStatus', 'confirmedAt', 'receivedAt'] }] },
        { name: 'Totals', groups: [{ columns: 3, fields: ['untaxedAmount', 'taxAmount', 'totalAmount'] }] },
        { name: 'Notes',  groups: [{ columns: 1, fields: ['description', 'notes', 'tags'] }] },
      ],
    },
  }),
  ...auto('opspol',  'PurchaseOrderLine', purchaseOrderLineFields, { orderBy: ['orderId', 'sequence'] }),
  ...auto('opsvpl',  'VendorPricelist',   vendorPricelistFields,   {
    orderBy: ['vendorId', 'priority'],
    filters: [
      { id: 'active',    name: 'Active',    domain: [['isActive', '=', true]] },
      { id: 'preferred', name: 'Preferred', domain: [['isPreferred', '=', true]] },
    ],
  }),
]
