/**
 * operations.shipping views — carriers, delivery methods, shipments,
 * tracking events. Adapter-based — new carriers added via DB seed +
 * adapter file, zero core changes.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.shipping', is_default: true,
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
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.shipping', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.shipping', is_default: false,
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

const carrierFields: FieldMap = {
  code:                 { type: 'string',  string: 'Code' },
  name:                 { type: 'string',  string: 'Name' },
  integrationType:      { type: 'enum',    string: 'Integration' },
  apiBaseUrl:           { type: 'url',     string: 'API URL' },
  trackingUrlTemplate:  { type: 'string',  string: 'Tracking template' },
  labelFormats:         { type: 'json',    string: 'Label formats' },
  supportedCountries:   { type: 'json',    string: 'Countries' },
  serviceLevels:        { type: 'json',    string: 'Service levels' },
  iconUrl:              { type: 'url',     string: 'Icon' },
  color:                { type: 'color',   string: 'Color' },
  sequence:             { type: 'integer', string: 'Seq' },
  isActive:             { type: 'boolean', string: 'Active' },
  description:          { type: 'text',    string: 'Description' },
}

const deliveryMethodFields: FieldMap = {
  code:               { type: 'string',   string: 'Code' },
  name:               { type: 'string',   string: 'Name' },
  carrierId:          { type: 'many2one', string: 'Carrier', reference: 'ops_carriers' },
  serviceLevelCode:   { type: 'string',   string: 'Service level' },
  pricingMode:        { type: 'enum',     string: 'Pricing mode' },
  basePrice:          { type: 'decimal',  string: 'Base price' },
  perKgPrice:         { type: 'decimal',  string: 'Per kg' },
  perKmPrice:         { type: 'decimal',  string: 'Per km' },
  rateTable:          { type: 'json',     string: 'Rate table' },
  formula:            { type: 'string',   string: 'Formula' },
  currencyCode:       { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  minOrderValue:      { type: 'decimal',  string: 'Min order $' },
  maxWeight:          { type: 'decimal',  string: 'Max weight' },
  allowedCountries:   { type: 'json',     string: 'Allowed countries' },
  blockedCountries:   { type: 'json',     string: 'Blocked countries' },
  estimatedDaysMin:   { type: 'integer',  string: 'Min days' },
  estimatedDaysMax:   { type: 'integer',  string: 'Max days' },
  sequence:           { type: 'integer',  string: 'Seq' },
  isActive:           { type: 'boolean',  string: 'Active' },
  description:        { type: 'text',     string: 'Description' },
}

const shipmentFields: FieldMap = {
  name:               { type: 'string',   string: 'Number' },
  reference:          { type: 'string',   string: 'Reference' },
  carrierId:          { type: 'many2one', string: 'Carrier',         reference: 'ops_carriers' },
  deliveryMethodId:   { type: 'many2one', string: 'Method',          reference: 'ops_delivery_methods' },
  stockEntryId:       { type: 'string',   string: 'Stock entry' },
  salesOrderId:       { type: 'string',   string: 'Sales order' },
  senderPartnerId:    { type: 'string',   string: 'Sender' },
  receiverPartnerId:  { type: 'string',   string: 'Receiver' },
  senderAddress:      { type: 'json',     string: 'Sender addr' },
  receiverAddress:    { type: 'json',     string: 'Receiver addr' },
  trackingNumber:     { type: 'string',   string: 'Tracking #' },
  labelUrl:           { type: 'url',      string: 'Label' },
  labelFormat:        { type: 'string',   string: 'Format' },
  trackingUrl:        { type: 'url',      string: 'Tracking URL' },
  weight:             { type: 'decimal',  string: 'Weight' },
  weightUomCode:      { type: 'string',   string: 'UoM' },
  length:             { type: 'decimal',  string: 'L' },
  width:              { type: 'decimal',  string: 'W' },
  height:             { type: 'decimal',  string: 'H' },
  packageCount:       { type: 'integer',  string: 'Packages' },
  declaredValue:      { type: 'decimal',  string: 'Declared value' },
  currencyCode:       { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  shippingCost:       { type: 'decimal',  string: 'Shipping cost' },
  state:              { type: 'enum',     string: 'State' },
  pickedUpAt:         { type: 'datetime', string: 'Picked up at' },
  estimatedDeliveryAt:{ type: 'datetime', string: 'ETA' },
  deliveredAt:        { type: 'datetime', string: 'Delivered at' },
  notes:              { type: 'text',     string: 'Notes' },
}

const deliveryZoneFields: FieldMap = {
  code:                  { type: 'string',  string: 'Code' },
  name:                  { type: 'string',  string: 'Name' },
  coverageType:          { type: 'enum',    string: 'Coverage' },
  coverage:              { type: 'json',    string: 'Coverage data' },
  countryCode:           { type: 'string',  string: 'Country' },
  regionCode:            { type: 'string',  string: 'Region' },
  supportsExpress:       { type: 'boolean', string: 'Express' },
  supportsCod:           { type: 'boolean', string: 'COD' },
  supportsHazmat:        { type: 'boolean', string: 'Hazmat' },
  supportsRefrigerated:  { type: 'boolean', string: 'Refrigerated' },
  standardLeadDays:      { type: 'integer', string: 'Standard SLA' },
  expressLeadDays:       { type: 'integer', string: 'Express SLA' },
  cutoffTime:            { type: 'string',  string: 'Cut-off' },
  color:                 { type: 'color',   string: 'Color' },
  icon:                  { type: 'string',  string: 'Icon' },
  sequence:              { type: 'integer', string: 'Seq' },
  isActive:              { type: 'boolean', string: 'Active' },
  description:           { type: 'text',    string: 'Description' },
}

const rateCardFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Name' },
  carrierId:             { type: 'many2one', string: 'Carrier',     reference: 'ops_carriers' },
  deliveryMethodId:      { type: 'many2one', string: 'Method',      reference: 'ops_delivery_methods' },
  originZoneId:          { type: 'many2one', string: 'From zone',   reference: 'ops_delivery_zones' },
  destinationZoneId:     { type: 'many2one', string: 'To zone',     reference: 'ops_delivery_zones' },
  weightMin:             { type: 'decimal',  string: 'Weight min' },
  weightMax:             { type: 'decimal',  string: 'Weight max' },
  distanceMin:           { type: 'decimal',  string: 'Distance min' },
  distanceMax:           { type: 'decimal',  string: 'Distance max' },
  volumeMin:             { type: 'decimal',  string: 'Volume min' },
  volumeMax:             { type: 'decimal',  string: 'Volume max' },
  dimWeightFactor:       { type: 'decimal',  string: 'Dim factor' },
  rateModel:             { type: 'enum',     string: 'Rate model' },
  baseAmount:            { type: 'decimal',  string: 'Base' },
  perUnitAmount:         { type: 'decimal',  string: 'Per unit' },
  minCharge:             { type: 'decimal',  string: 'Min charge' },
  maxCharge:             { type: 'decimal',  string: 'Max charge' },
  formula:               { type: 'text',     string: 'Formula' },
  fuelSurchargePercent:  { type: 'decimal',  string: 'Fuel %' },
  remoteAreaSurcharge:   { type: 'decimal',  string: 'Remote surcharge' },
  codFeePercent:         { type: 'decimal',  string: 'COD fee %' },
  insurancePercent:      { type: 'decimal',  string: 'Insurance %' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:            { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  validFrom:             { type: 'date',     string: 'Valid from' },
  validTo:               { type: 'date',     string: 'Valid to' },
  priority:              { type: 'integer',  string: 'Priority' },
  isActive:              { type: 'boolean',  string: 'Active' },
  description:           { type: 'text',     string: 'Description' },
}

// Vehicle and Driver field defs + views moved to operations.fleet.

const routeFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  name:                       { type: 'string',   string: 'Name' },
  routeType:                  { type: 'enum',     string: 'Type' },
  plannedDate:                { type: 'date',     string: 'Date' },
  plannedStartAt:             { type: 'datetime', string: 'Planned start' },
  plannedEndAt:               { type: 'datetime', string: 'Planned end' },
  actualStartAt:              { type: 'datetime', string: 'Actual start' },
  actualEndAt:                { type: 'datetime', string: 'Actual end' },
  vehicleId:                  { type: 'many2one', string: 'Vehicle',    reference: 'ops_vehicles' },
  driverId:                   { type: 'many2one', string: 'Driver',     reference: 'ops_drivers' },
  warehouseId:                { type: 'many2one', string: 'Warehouse',  reference: 'ops_warehouses' },
  originLocationId:           { type: 'many2one', string: 'Origin',     reference: 'ops_stock_locations' },
  stopCount:                  { type: 'integer',  string: 'Stops',      readonly: true },
  plannedDistanceKm:          { type: 'decimal',  string: 'Planned km' },
  actualDistanceKm:           { type: 'decimal',  string: 'Actual km',  readonly: true },
  plannedDurationMinutes:     { type: 'integer',  string: 'Planned min' },
  actualDurationMinutes:      { type: 'integer',  string: 'Actual min', readonly: true },
  plannedWeight:              { type: 'decimal',  string: 'Weight' },
  plannedVolume:              { type: 'decimal',  string: 'Volume' },
  weightUtilizationPercent:   { type: 'decimal',  string: 'Weight %',   readonly: true },
  volumeUtilizationPercent:   { type: 'decimal',  string: 'Volume %',   readonly: true },
  optimisedAt:                { type: 'datetime', string: 'Optimised at' },
  optimisationAlgorithm:      { type: 'string',   string: 'Algorithm' },
  state:                      { type: 'enum',     string: 'Status' },
  description:                { type: 'text',     string: 'Description' },
  notes:                      { type: 'text',     string: 'Notes' },
  tags:                       { type: 'tags',     string: 'Tags' },
}

const routeStopFields: FieldMap = {
  routeId:                { type: 'many2one', string: 'Route',     reference: 'ops_routes' },
  sequence:               { type: 'integer',  string: 'Seq' },
  stopType:               { type: 'enum',     string: 'Type' },
  shipmentId:             { type: 'many2one', string: 'Shipment',  reference: 'ops_shipments' },
  waybillId:              { type: 'many2one', string: 'Waybill',   reference: 'ops_waybills' },
  partnerId:              { type: 'many2one', string: 'Partner',   reference: 'contacts' },
  addressLine1:           { type: 'string',   string: 'Address' },
  city:                   { type: 'string',   string: 'City' },
  addressState:           { type: 'string',   string: 'State' },
  postalCode:             { type: 'string',   string: 'Postal' },
  country:                { type: 'string',   string: 'Country' },
  contactName:            { type: 'string',   string: 'Contact' },
  contactPhone:           { type: 'string',   string: 'Phone' },
  latitude:               { type: 'decimal',  string: 'Lat' },
  longitude:              { type: 'decimal',  string: 'Lng' },
  plannedArrivalAt:       { type: 'datetime', string: 'Planned ETA' },
  actualArrivalAt:        { type: 'datetime', string: 'Actual ETA' },
  actualDepartureAt:      { type: 'datetime', string: 'Departed' },
  serviceDurationMinutes: { type: 'integer',  string: 'Service min' },
  timeWindowStart:        { type: 'string',   string: 'Window start' },
  timeWindowEnd:          { type: 'string',   string: 'Window end' },
  parcelCount:            { type: 'integer',  string: 'Parcels' },
  weight:                 { type: 'decimal',  string: 'Weight' },
  volume:                 { type: 'decimal',  string: 'Volume' },
  codAmount:              { type: 'decimal',  string: 'COD' },
  codCurrencyCode:        { type: 'string',   string: 'COD ccy' },
  podSignatureUrl:        { type: 'string',   string: 'Signature' },
  podRecipientName:       { type: 'string',   string: 'Received by' },
  podRelationship:        { type: 'string',   string: 'Relationship' },
  podCapturedAt:          { type: 'datetime', string: 'POD at' },
  otpVerified:            { type: 'boolean',  string: 'OTP verified' },
  state:                  { type: 'enum',     string: 'Status' },
  failureReason:          { type: 'string',   string: 'Failure reason' },
  failureNotes:           { type: 'text',     string: 'Failure notes' },
  reattemptCount:         { type: 'integer',  string: 'Reattempts',  readonly: true },
  notes:                  { type: 'text',     string: 'Notes' },
}

const manifestFields: FieldMap = {
  name:                  { type: 'string',   string: 'Number' },
  reference:             { type: 'string',   string: 'Reference' },
  manifestType:          { type: 'enum',     string: 'Type' },
  carrierId:             { type: 'many2one', string: 'Carrier',     reference: 'ops_carriers' },
  routeId:               { type: 'many2one', string: 'Route',       reference: 'ops_routes' },
  vehicleId:             { type: 'many2one', string: 'Vehicle',     reference: 'ops_vehicles' },
  driverId:              { type: 'many2one', string: 'Driver',      reference: 'ops_drivers' },
  warehouseId:           { type: 'many2one', string: 'Warehouse',   reference: 'ops_warehouses' },
  plannedDispatchAt:     { type: 'datetime', string: 'Planned dispatch' },
  dispatchedAt:          { type: 'datetime', string: 'Dispatched at' },
  expectedReturnAt:      { type: 'datetime', string: 'Expected return' },
  returnedAt:            { type: 'datetime', string: 'Returned at' },
  shipmentCount:         { type: 'integer',  string: 'Shipments',   readonly: true },
  parcelCount:           { type: 'integer',  string: 'Parcels',     readonly: true },
  totalWeight:           { type: 'decimal',  string: 'Weight' },
  totalVolume:           { type: 'decimal',  string: 'Volume' },
  totalValue:            { type: 'decimal',  string: 'Value' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  state:                 { type: 'enum',     string: 'Status' },
  driverSignatureUrl:    { type: 'string',   string: 'Driver signature' },
  carrierSignatureUrl:   { type: 'string',   string: 'Carrier signature' },
  handoverNotes:         { type: 'text',     string: 'Handover notes' },
  manifestPdfUrl:        { type: 'string',   string: 'PDF' },
  description:           { type: 'text',     string: 'Description' },
  notes:                 { type: 'text',     string: 'Notes' },
}

const waybillFields: FieldMap = {
  name:                       { type: 'string',   string: 'Number' },
  waybillNumber:              { type: 'string',   string: 'Waybill #' },
  carrierTrackingNumber:      { type: 'string',   string: 'Tracking #' },
  masterAwbNumber:            { type: 'string',   string: 'Master AWB' },
  waybillType:                { type: 'enum',     string: 'Type' },
  shipmentId:                 { type: 'many2one', string: 'Shipment',   reference: 'ops_shipments' },
  manifestId:                 { type: 'many2one', string: 'Manifest',   reference: 'ops_shipping_manifests' },
  routeId:                    { type: 'many2one', string: 'Route',      reference: 'ops_routes' },
  shipperId:                  { type: 'many2one', string: 'Shipper',    reference: 'contacts' },
  consigneeId:                { type: 'many2one', string: 'Consignee',  reference: 'contacts' },
  carrierId:                  { type: 'many2one', string: 'Carrier',    reference: 'ops_carriers' },
  notifyPartyId:              { type: 'many2one', string: 'Notify',     reference: 'contacts' },
  goodsDescription:           { type: 'text',     string: 'Goods' },
  packageCount:               { type: 'integer',  string: 'Packages' },
  packageType:                { type: 'string',   string: 'Pkg type' },
  grossWeight:                { type: 'decimal',  string: 'Gross kg' },
  netWeight:                  { type: 'decimal',  string: 'Net kg' },
  volume:                     { type: 'decimal',  string: 'Volume m³' },
  chargeableWeight:           { type: 'decimal',  string: 'Chargeable kg' },
  declaredValue:              { type: 'decimal',  string: 'Declared' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  currencyId:                 { type: 'many2one', string: 'Currency',   reference: 'currencies' },
  incoterm:                   { type: 'string',   string: 'Incoterm' },
  paymentMethod:              { type: 'enum',     string: 'Payment' },
  freightCharge:              { type: 'decimal',  string: 'Freight' },
  surchargeAmount:            { type: 'decimal',  string: 'Surcharges' },
  totalCharge:                { type: 'decimal',  string: 'Total' },
  originCountry:              { type: 'string',   string: 'Origin' },
  destinationCountry:         { type: 'string',   string: 'Destination' },
  customsDeclarationNumber:   { type: 'string',   string: 'Customs #' },
  isDangerousGoods:           { type: 'boolean',  string: 'Hazmat' },
  dangerousGoodsClass:        { type: 'string',   string: 'DG class' },
  unNumber:                   { type: 'string',   string: 'UN #' },
  issuedAt:                   { type: 'datetime', string: 'Issued' },
  pickedUpAt:                 { type: 'datetime', string: 'Picked up' },
  deliveredAt:                { type: 'datetime', string: 'Delivered' },
  expectedDeliveryAt:         { type: 'datetime', string: 'ETA' },
  shipperSignedAt:            { type: 'datetime', string: 'Shipper signed' },
  carrierSignedAt:            { type: 'datetime', string: 'Carrier signed' },
  consigneeSignedAt:          { type: 'datetime', string: 'Consignee signed' },
  consigneeSignedBy:          { type: 'string',   string: 'Signed by' },
  state:                      { type: 'enum',     string: 'Status' },
  pdfUrl:                     { type: 'string',   string: 'PDF' },
  labelUrl:                   { type: 'string',   string: 'Label' },
  notes:                      { type: 'text',     string: 'Notes' },
}

const trackingEventFields: FieldMap = {
  shipmentId:    { type: 'many2one', string: 'Shipment', reference: 'ops_shipments' },
  timestamp:     { type: 'datetime', string: 'When' },
  statusCode:    { type: 'string',   string: 'Code' },
  statusLabel:   { type: 'string',   string: 'Status' },
  statusGroup:   { type: 'enum',     string: 'Group' },
  location:      { type: 'string',   string: 'Location' },
  city:          { type: 'string',   string: 'City' },
  country:       { type: 'string',   string: 'Country' },
  description:   { type: 'text',     string: 'Description' },
}

export const allViews = [
  ...auto('opscarrier','Carrier',         carrierFields,         {
    orderBy: ['sequence', 'code'],
    smartButtons: [
      { label: 'Delivery methods', icon: 'route',   model: 'ops_delivery_methods', domain: [['carrierId', '=', '{id}']] },
      { label: 'Shipments',        icon: 'package', model: 'ops_shipments',        domain: [['carrierId', '=', '{id}']] },
    ],
  }),
  ...auto('opsmethod', 'DeliveryMethod',  deliveryMethodFields,  {
    orderBy: ['sequence', 'code'],
    smartButtons: [
      { label: 'Shipments', icon: 'package', model: 'ops_shipments', domain: [['deliveryMethodId', '=', '{id}']] },
    ],
  }),
  ...auto('opsship',   'Shipment',        shipmentFields,        {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'draft',     name: 'Draft',          domain: [['state', '=', 'draft']] },
      { id: 'label',     name: 'Label purchased', domain: [['state', '=', 'label_purchased']] },
      { id: 'transit',   name: 'In transit',     domain: [['state', '=', 'in_transit']] },
      { id: 'out',       name: 'Out for delivery', domain: [['state', '=', 'out_for_delivery']] },
      { id: 'delivered', name: 'Delivered',      domain: [['state', '=', 'delivered']] },
      { id: 'exception', name: 'Exceptions',     domain: [['state', '=', 'exception']] },
    ],
    smartButtons: [
      { label: 'Tracking events', icon: 'activity', model: 'ops_tracking_events', domain: [['shipmentId', '=', '{id}']] },
    ],
    actions: ['ship_label', 'ship_pickup', 'ship_transit', 'ship_delivered', 'ship_exception', 'ship_cancel'],
    listActions: ['ship_label', 'ship_delivered'],
    kanban: { groupBy: 'state', cardFields: ['name', 'carrierId', 'trackingNumber', 'estimatedDeliveryAt', 'shippingCost'], subtitle: 'carrierId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'carrierId', 'trackingNumber', 'state'] }],
      tabs: [
        { name: 'Addresses', groups: [{ columns: 2, fields: ['senderPartnerId', 'receiverPartnerId', 'senderAddress', 'receiverAddress'] }] },
        { name: 'Package',   groups: [
          { columns: 4, fields: ['weight', 'weightUomCode', 'length', 'width', 'height'] },
          { columns: 2, fields: ['packageCount', 'declaredValue', 'currencyCode', 'shippingCost'] },
        ]},
        { name: 'Label',     groups: [{ columns: 2, fields: ['labelUrl', 'labelFormat', 'trackingUrl'] }] },
        { name: 'Timeline',  groups: [{ columns: 3, fields: ['pickedUpAt', 'estimatedDeliveryAt', 'deliveredAt'] }] },
        { name: 'Notes',     groups: [{ columns: 1, fields: ['reference', 'notes'] }] },
      ],
    },
  }),
  ...auto('opstrev',   'TrackingEvent',   trackingEventFields,   { orderBy: ['shipmentId', '-timestamp'] }),
  ...auto('opszone',   'DeliveryZone',    deliveryZoneFields, {
    orderBy: ['sequence', 'code'],
    filters: [
      { id: 'active', name: 'Active',  domain: [['isActive', '=', true]] },
      { id: 'express',name: 'Express', domain: [['supportsExpress', '=', true]] },
      { id: 'cod',    name: 'COD',     domain: [['supportsCod', '=', true]] },
    ],
    smartButtons: [
      { label: 'Rate cards', icon: 'tag', model: 'ops_rate_cards', domain: [['destinationZoneId', '=', '{id}']] },
    ],
  }),
  ...auto('opsrate',   'RateCard',        rateCardFields, {
    orderBy: ['priority', 'carrierId', 'destinationZoneId'],
    filters: [
      { id: 'active',  name: 'Active',   domain: [['isActive', '=', true]] },
      { id: 'current', name: 'Current',  domain: [['validFrom', '<=', '{today}'], ['validTo', '>=', '{today}']] },
    ],
  }),
  // Vehicle + Driver views moved to operations.fleet.
  ...auto('opsroute',  'Route',           routeFields, {
    orderBy: ['-plannedDate', 'code'],
    filters: [
      { id: 'today',       name: 'Today',        domain: [['plannedDate', '=', '{today}']] },
      { id: 'draft',       name: 'Draft',        domain: [['state', '=', 'draft']] },
      { id: 'published',   name: 'Published',    domain: [['state', '=', 'published']] },
      { id: 'in_progress', name: 'In progress',  domain: [['state', '=', 'in_progress']] },
      { id: 'completed',   name: 'Completed',    domain: [['state', '=', 'completed']] },
    ],
    actions: ['route_optimise', 'route_publish', 'route_start', 'route_complete'],
    listActions: ['route_publish', 'route_complete'],
    smartButtons: [
      { label: 'Stops', icon: 'list-checks', model: 'ops_route_stops', domain: [['routeId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'name', 'driverId', 'vehicleId', 'stopCount', 'plannedDate'], header: 'code', subtitle: 'name' },
  }),
  ...auto('opsstop',   'RouteStop',       routeStopFields, {
    orderBy: ['routeId', 'sequence'],
    filters: [
      { id: 'pending',   name: 'Pending',   domain: [['state', '=', 'pending']] },
      { id: 'completed', name: 'Completed', domain: [['state', '=', 'completed']] },
      { id: 'failed',    name: 'Failed',    domain: [['state', '=', 'failed']] },
    ],
    actions: ['stop_arrive', 'stop_complete', 'stop_fail', 'stop_skip'],
  }),
  ...auto('opsman',    'ShippingManifest', manifestFields, {
    orderBy: ['-plannedDispatchAt'],
    filters: [
      { id: 'draft',      name: 'Draft',      domain: [['state', '=', 'draft']] },
      { id: 'loaded',     name: 'Loaded',     domain: [['state', '=', 'loaded']] },
      { id: 'dispatched', name: 'Dispatched', domain: [['state', '=', 'dispatched']] },
      { id: 'in_transit', name: 'In transit', domain: [['state', '=', 'in_transit']] },
      { id: 'today',      name: 'Today',      domain: [['plannedDispatchAt', '>=', '{today}'], ['plannedDispatchAt', '<', '{today_plus_1}']] },
    ],
    actions: ['manifest_load', 'manifest_dispatch', 'manifest_close', 'manifest_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'carrierId', 'routeId', 'shipmentCount', 'plannedDispatchAt'], header: 'name', subtitle: 'carrierId' },
  }),
  ...auto('opswb',     'Waybill',         waybillFields, {
    orderBy: ['-issuedAt'],
    filters: [
      { id: 'draft',          name: 'Draft',          domain: [['state', '=', 'draft']] },
      { id: 'issued',         name: 'Issued',         domain: [['state', '=', 'issued']] },
      { id: 'in_transit',     name: 'In transit',     domain: [['state', '=', 'in_transit']] },
      { id: 'delivered',      name: 'Delivered',      domain: [['state', '=', 'signed_destination']] },
      { id: 'disputed',       name: 'Disputed',       domain: [['state', '=', 'disputed']] },
      { id: 'hazmat',         name: 'Hazmat',         domain: [['isDangerousGoods', '=', true]] },
    ],
    actions: ['wb_issue', 'wb_pickup', 'wb_deliver', 'wb_close', 'wb_dispute'],
    kanban: { groupBy: 'state', cardFields: ['name', 'consigneeId', 'destinationCountry', 'totalCharge', 'expectedDeliveryAt'], header: 'name', subtitle: 'consigneeId' },
  }),
]
