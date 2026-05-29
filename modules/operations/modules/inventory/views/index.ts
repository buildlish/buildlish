/**
 * operations.inventory views — warehouses, locations, stock units, moves,
 * entries, reservations, levels, lots, costing layers, tracking types.
 *
 * Better than Odoo's `stock` module:
 *   • Locations are an unlimited tree with `levelType` so the UI can render
 *     warehouse → zone → aisle → rack → shelf → bin → spot.
 *   • Per-unit attachments, photos, and metadata live on StockUnit — no
 *     more shoehorning car VINs into product variants.
 *   • Seven costing methods in one CostingLayer table, all queryable
 *     side-by-side.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.inventory', is_default: true,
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
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.inventory', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.inventory', is_default: false,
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

const warehouseFields: FieldMap = {
  code:                   { type: 'string',  string: 'Code' },
  name:                   { type: 'string',  string: 'Name' },
  operationMode:          { type: 'enum',    string: 'Operation mode' },
  receivingLocationId:    { type: 'string',  string: 'Receiving' },
  stockLocationId:        { type: 'string',  string: 'Stock' },
  shippingLocationId:     { type: 'string',  string: 'Shipping' },
  qualityLocationId:      { type: 'string',  string: 'Quality' },
  scrapLocationId:        { type: 'string',  string: 'Scrap' },
  transitLocationId:      { type: 'string',  string: 'Transit' },
  realtimeRoom:           { type: 'string',  string: 'Realtime room' },
  sequence:               { type: 'integer', string: 'Seq' },
  isActive:               { type: 'boolean', string: 'Active' },
  description:            { type: 'text',    string: 'Description' },
}

const stockLocationFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  fullCode:              { type: 'string',   string: 'Full path' },
  name:                  { type: 'string',   string: 'Name' },
  warehouseId:           { type: 'many2one', string: 'Warehouse', reference: 'ops_warehouses' },
  parentId:              { type: 'many2one', string: 'Parent',    reference: 'ops_stock_locations' },
  usageType:             { type: 'enum',     string: 'Usage' },
  levelType:             { type: 'enum',     string: 'Level' },
  removalStrategy:       { type: 'enum',     string: 'Strategy' },
  capacityWeight:        { type: 'decimal',  string: 'Max weight' },
  capacityVolume:        { type: 'decimal',  string: 'Max volume' },
  capacityUnits:         { type: 'integer',  string: 'Max units' },
  coordX:                { type: 'decimal',  string: 'X' },
  coordY:                { type: 'decimal',  string: 'Y' },
  coordZ:                { type: 'decimal',  string: 'Z' },
  isHighSecurity:        { type: 'boolean',  string: 'High security' },
  requiresInspection:    { type: 'boolean',  string: 'Requires QC' },
  sequence:              { type: 'integer',  string: 'Seq' },
  isActive:              { type: 'boolean',  string: 'Active' },
  description:           { type: 'text',     string: 'Description' },
}

const stockUnitFields: FieldMap = {
  identifier:        { type: 'string',   string: 'Identifier' },
  variantId:         { type: 'many2one', string: 'Variant',    reference: 'ops_product_variants' },
  instanceId:        { type: 'many2one', string: 'Instance',   reference: 'ops_product_instances' },
  lotId:             { type: 'many2one', string: 'Lot',        reference: 'ops_stock_lots' },
  locationId:        { type: 'many2one', string: 'Location',   reference: 'ops_stock_locations' },
  trackingTypeCode:  { type: 'string',   string: 'Tracking' },
  qty:               { type: 'decimal',  string: 'Qty' },
  qtyReserved:       { type: 'decimal',  string: 'Reserved' },
  uomCode:           { type: 'string',   string: 'UoM' },
  placementCode:     { type: 'string',   string: 'Placement' },
  placementTag:      { type: 'string',   string: 'Tag' },
  unitCost:          { type: 'decimal',  string: 'Unit cost' },
  landedCost:        { type: 'decimal',  string: 'Landed cost' },
  currencyCode:      { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  status:            { type: 'enum',     string: 'Status' },
  documentCount:     { type: 'integer',  string: 'Docs', readonly: true },
  primaryPhotoUrl:   { type: 'url',      string: 'Photo' },
  notes:             { type: 'text',     string: 'Notes' },
}

const stockMoveFields: FieldMap = {
  reference:             { type: 'string',   string: 'Ref' },
  entryId:               { type: 'many2one', string: 'Entry',  reference: 'ops_stock_entries' },
  variantId:             { type: 'many2one', string: 'Variant', reference: 'ops_product_variants' },
  qty:                   { type: 'decimal',  string: 'Qty' },
  uomCode:               { type: 'string',   string: 'UoM' },
  unitId:                { type: 'many2one', string: 'Unit',  reference: 'ops_stock_units' },
  lotId:                 { type: 'many2one', string: 'Lot',   reference: 'ops_stock_lots' },
  sourceLocationId:      { type: 'many2one', string: 'From',  reference: 'ops_stock_locations' },
  destinationLocationId: { type: 'many2one', string: 'To',    reference: 'ops_stock_locations' },
  moveType:              { type: 'enum',     string: 'Type' },
  state:                 { type: 'enum',     string: 'State' },
  unitCost:              { type: 'decimal',  string: 'Unit cost' },
  totalCost:             { type: 'decimal',  string: 'Total cost' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  scheduledAt:           { type: 'datetime', string: 'Scheduled' },
  doneAt:                { type: 'datetime', string: 'Done at' },
  sourceModel:           { type: 'string',   string: 'Source model' },
  notes:                 { type: 'text',     string: 'Notes' },
}

const stockEntryFields: FieldMap = {
  name:              { type: 'string',   string: 'Name' },
  entryType:         { type: 'enum',     string: 'Type' },
  state:             { type: 'enum',     string: 'State' },
  priority:          { type: 'enum',     string: 'Priority' },
  warehouseId:       { type: 'many2one', string: 'Warehouse', reference: 'ops_warehouses' },
  partnerId:         { type: 'many2one', string: 'Partner',   reference: 'contacts' },
  scheduledAt:       { type: 'datetime', string: 'Scheduled' },
  doneAt:            { type: 'datetime', string: 'Done at' },
  moveCount:         { type: 'integer',  string: 'Moves', readonly: true },
  totalQty:          { type: 'decimal',  string: 'Total qty', readonly: true },
  totalValue:        { type: 'decimal',  string: 'Value',  readonly: true },
  sourceReference:   { type: 'string',   string: 'Source ref' },
  sourceModel:       { type: 'string',   string: 'Source model' },
  description:       { type: 'text',     string: 'Description' },
  notes:             { type: 'text',     string: 'Notes' },
}

const stockReservationFields: FieldMap = {
  variantId:    { type: 'many2one', string: 'Variant',   reference: 'ops_product_variants' },
  locationId:   { type: 'many2one', string: 'Location',  reference: 'ops_stock_locations' },
  unitId:       { type: 'many2one', string: 'Unit',      reference: 'ops_stock_units' },
  lotId:        { type: 'many2one', string: 'Lot',       reference: 'ops_stock_lots' },
  qty:          { type: 'decimal',  string: 'Qty' },
  uomCode:      { type: 'string',   string: 'UoM' },
  state:        { type: 'enum',     string: 'State' },
  expiresAt:    { type: 'datetime', string: 'Expires' },
  priority:     { type: 'integer',  string: 'Priority' },
  sourceModel:  { type: 'string',   string: 'Source model' },
}

const stockLevelFields: FieldMap = {
  variantId:    { type: 'many2one', string: 'Variant',  reference: 'ops_product_variants' },
  locationId:   { type: 'many2one', string: 'Location', reference: 'ops_stock_locations' },
  qtyOnHand:    { type: 'decimal',  string: 'On hand' },
  qtyReserved:  { type: 'decimal',  string: 'Reserved' },
  qtyAvailable: { type: 'decimal',  string: 'Available' },
  qtyIncoming:  { type: 'decimal',  string: 'Incoming' },
  qtyOutgoing:  { type: 'decimal',  string: 'Outgoing' },
  averageCost:  { type: 'decimal',  string: 'Avg cost' },
  totalValue:   { type: 'decimal',  string: 'Value' },
  lastMoveAt:   { type: 'datetime', string: 'Last move' },
}

const stockLotFields: FieldMap = {
  lotNumber:       { type: 'string',   string: 'Lot #' },
  variantId:       { type: 'many2one', string: 'Variant', reference: 'ops_product_variants' },
  vendorLotRef:    { type: 'string',   string: 'Vendor ref' },
  productionDate:  { type: 'date',     string: 'Produced' },
  expiryDate:      { type: 'date',     string: 'Expires' },
  bestBeforeDate:  { type: 'date',     string: 'Best before' },
  removalDate:     { type: 'date',     string: 'Remove on' },
  alertDate:       { type: 'date',     string: 'Alert on' },
  qualityStatus:   { type: 'enum',     string: 'QC' },
  qtyTotal:        { type: 'decimal',  string: 'Qty total' },
  qtyRemaining:    { type: 'decimal',  string: 'Qty remaining', readonly: true },
  landedCost:      { type: 'decimal',  string: 'Landed cost' },
  unitCost:        { type: 'decimal',  string: 'Unit cost' },
  currencyCode:    { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  notes:           { type: 'text',     string: 'Notes' },
}

const costingLayerFields: FieldMap = {
  variantId:     { type: 'many2one', string: 'Variant',  reference: 'ops_product_variants' },
  locationId:    { type: 'many2one', string: 'Location', reference: 'ops_stock_locations' },
  lotId:         { type: 'many2one', string: 'Lot',      reference: 'ops_stock_lots' },
  unitId:        { type: 'many2one', string: 'Unit',     reference: 'ops_stock_units' },
  method:        { type: 'enum',     string: 'Method' },
  qty:           { type: 'decimal',  string: 'Qty' },
  qtyRemaining:  { type: 'decimal',  string: 'Qty remaining' },
  unitCost:      { type: 'decimal',  string: 'Unit cost' },
  landedCost:    { type: 'decimal',  string: 'Landed cost' },
  currencyCode:  { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  sourceMoveId:  { type: 'many2one', string: 'Source move', reference: 'ops_stock_moves' },
  receivedAt:    { type: 'datetime', string: 'Received at' },
  notes:         { type: 'text',     string: 'Notes' },
}

const trackingTypeFields: FieldMap = {
  code:             { type: 'string',  string: 'Code' },
  name:             { type: 'string',  string: 'Name' },
  identifierLabel:  { type: 'string',  string: 'Identifier label' },
  validatorRegex:   { type: 'string',  string: 'Validator regex' },
  uniquenessScope:  { type: 'enum',    string: 'Uniqueness' },
  cardinality:      { type: 'enum',    string: 'Cardinality' },
  detailViewId:     { type: 'string',  string: 'Detail view' },
  listViewId:       { type: 'string',  string: 'List view' },
  icon:             { type: 'string',  string: 'Icon' },
  sequence:         { type: 'integer', string: 'Seq' },
  isActive:         { type: 'boolean', string: 'Active' },
  description:      { type: 'text',    string: 'Description' },
}

export const allViews = [
  ...auto('opswh',    'Warehouse',         warehouseFields,       {
    orderBy: ['sequence', 'code'],
    smartButtons: [
      { label: 'Locations', icon: 'map-pin', model: 'ops_stock_locations', domain: [['warehouseId', '=', '{id}']] },
      { label: 'Entries',   icon: 'clipboard-list', model: 'ops_stock_entries', domain: [['warehouseId', '=', '{id}']] },
    ],
  }),
  ...auto('opsloc',   'StockLocation',     stockLocationFields,   {
    orderBy: ['fullCode'],
    smartButtons: [
      { label: 'Stock units',  icon: 'box',          model: 'ops_stock_units',  domain: [['locationId', '=', '{id}']] },
      { label: 'Stock levels', icon: 'gauge',        model: 'ops_stock_levels', domain: [['locationId', '=', '{id}']] },
      { label: 'Child locations', icon: 'list-tree', model: 'ops_stock_locations', domain: [['parentId', '=', '{id}']] },
    ],
  }),
  ...auto('opsunit',  'StockUnit',         stockUnitFields,       {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'available',  name: 'Available',  domain: [['status', '=', 'available']] },
      { id: 'reserved',   name: 'Reserved',   domain: [['status', '=', 'reserved']] },
      { id: 'allocated',  name: 'Allocated',  domain: [['status', '=', 'allocated']] },
      { id: 'in_transit', name: 'In transit', domain: [['status', '=', 'in_transit']] },
      { id: 'quarantine', name: 'Quarantine', domain: [['status', '=', 'quarantine']] },
      { id: 'damaged',    name: 'Damaged',    domain: [['status', '=', 'damaged']] },
    ],
  }),
  ...auto('opsmove',  'StockMove',         stockMoveFields,       {
    orderBy: ['-scheduledAt'],
    filters: [
      { id: 'draft',     name: 'Draft',         domain: [['state', '=', 'draft']] },
      { id: 'available', name: 'Available',     domain: [['state', '=', 'available']] },
      { id: 'partial',   name: 'Partial',       domain: [['state', '=', 'partially_available']] },
      { id: 'done',      name: 'Done',          domain: [['state', '=', 'done']] },
      { id: 'receipt',   name: 'Receipts',      domain: [['moveType', '=', 'receipt']] },
      { id: 'delivery',  name: 'Deliveries',    domain: [['moveType', '=', 'delivery']] },
      { id: 'internal',  name: 'Internal',      domain: [['moveType', '=', 'internal']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['reference', 'variantId', 'qty', 'sourceLocationId', 'destinationLocationId'], subtitle: 'variantId' },
  }),
  ...auto('opsentry', 'StockEntry',        stockEntryFields,      {
    orderBy: ['-scheduledAt'],
    filters: [
      { id: 'draft',     name: 'Draft',     domain: [['state', '=', 'draft']] },
      { id: 'available', name: 'Ready',     domain: [['state', '=', 'available']] },
      { id: 'done',      name: 'Done',      domain: [['state', '=', 'done']] },
      { id: 'urgent',    name: 'Urgent',    domain: [['priority', '=', 'urgent']] },
    ],
    smartButtons: [
      { label: 'Moves', icon: 'move-3d', model: 'ops_stock_moves', domain: [['entryId', '=', '{id}']] },
    ],
    actions: ['inv_waiting', 'inv_avail', 'inv_validate', 'inv_cancel'],
    listActions: ['inv_validate', 'inv_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'entryType', 'warehouseId', 'scheduledAt', 'totalQty'], subtitle: 'warehouseId', colorField: 'priority' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'entryType', 'warehouseId', 'state'] }],
      tabs: [
        { name: 'Header',  groups: [{ columns: 2, fields: ['priority', 'partnerId', 'scheduledAt', 'doneAt'] }] },
        { name: 'Totals',  groups: [{ columns: 3, fields: ['moveCount', 'totalQty', 'totalValue'] }] },
        { name: 'Source',  groups: [{ columns: 2, fields: ['sourceModel', 'sourceReference'] }] },
        { name: 'Notes',   groups: [{ columns: 1, fields: ['description', 'notes'] }] },
      ],
    },
  }),
  ...auto('opsresv',  'StockReservation',  stockReservationFields,{
    orderBy: ['-createdAt'],
    filters: [
      { id: 'active',    name: 'Active',    domain: [['state', '=', 'active']] },
      { id: 'partial',   name: 'Partial',   domain: [['state', '=', 'partial']] },
      { id: 'fulfilled', name: 'Fulfilled', domain: [['state', '=', 'fulfilled']] },
      { id: 'expired',   name: 'Expired',   domain: [['state', '=', 'expired']] },
    ],
  }),
  ...auto('opslvl',   'StockLevel',        stockLevelFields,      { orderBy: ['variantId', 'locationId'] }),
  ...auto('opslot',   'StockLot',          stockLotFields,        {
    orderBy: ['-productionDate'],
    filters: [
      { id: 'pending',  name: 'Pending QC',  domain: [['qualityStatus', '=', 'pending']] },
      { id: 'released', name: 'Released',    domain: [['qualityStatus', '=', 'released']] },
      { id: 'expiring', name: 'Expiring',    domain: [['expiryDate', '<=', '__30days__']] },
      { id: 'expired',  name: 'Expired',     domain: [['qualityStatus', '=', 'expired']] },
    ],
    smartButtons: [
      { label: 'Stock units', icon: 'box', model: 'ops_stock_units', domain: [['lotId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'qualityStatus', cardFields: ['lotNumber', 'variantId', 'qtyRemaining', 'expiryDate', 'productionDate'], subtitle: 'variantId' },
  }),
  ...auto('opscost',  'CostingLayer',      costingLayerFields,    { orderBy: ['-receivedAt'] }),
  ...auto('opstrack', 'TrackingType',      trackingTypeFields,    { orderBy: ['sequence', 'code'] }),
]
