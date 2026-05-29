/**
 * operations.products views — three-layer catalog (Template → Variant → Instance)
 * with typed attributes, pricelists, categories, UoMs.
 *
 * Designed to beat Odoo's `product.template / product.product` split:
 *   • Template = concept ("Toyota Camry")
 *   • Variant  = sellable SKU ("Camry LE Pearl White")
 *   • Instance = the actual unit ("VIN 4T1B11HK5KU…") for serial/chassis/imei
 * Same table for "no tracking" stock too — the Instance layer simply isn't used.
 */

type FieldMap = Record<string, any>
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const auto = (
  id: string,
  model: string,
  cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.products', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols,
        filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.products', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(opts?.smartButtons ? { header: { smartButtons: opts.smartButtons } } : {}),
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.products', is_default: false,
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

const productCategoryFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Name' },
  parentId:              { type: 'many2one', string: 'Parent',     reference: 'ops_product_categories' },
  defaultTypeId:         { type: 'many2one', string: 'Default type', reference: 'ops_product_types' },
  defaultTrackingType:   { type: 'enum',     string: 'Default tracking' },
  defaultCostingMethod:  { type: 'enum',     string: 'Default costing' },
  icon:                  { type: 'string',   string: 'Icon' },
  color:                 { type: 'color',    string: 'Color' },
  sequence:              { type: 'integer',  string: 'Seq' },
  listViewId:            { type: 'string',   string: 'List view' },
  kanbanViewId:          { type: 'string',   string: 'Kanban view' },
  stockViewId:           { type: 'string',   string: 'Stock view' },
  isActive:              { type: 'boolean',  string: 'Active' },
  description:           { type: 'text',     string: 'Description' },
}

const productTypeFields: FieldMap = {
  code:             { type: 'string',  string: 'Code' },
  name:             { type: 'string',  string: 'Name' },
  tracksStock:      { type: 'boolean', string: 'Tracks stock' },
  requiresShipping: { type: 'boolean', string: 'Requires shipping' },
  isService:        { type: 'boolean', string: 'Service' },
  isDigital:        { type: 'boolean', string: 'Digital' },
  isAsset:          { type: 'boolean', string: 'Asset' },
  canExpire:        { type: 'boolean', string: 'Can expire' },
  defaultTracking:  { type: 'enum',    string: 'Default tracking' },
  icon:             { type: 'string',  string: 'Icon' },
  sequence:         { type: 'integer', string: 'Seq' },
  isActive:         { type: 'boolean', string: 'Active' },
  description:      { type: 'text',    string: 'Description' },
}

const productTemplateFields: FieldMap = {
  code:                { type: 'string',   string: 'Code' },
  name:                { type: 'string',   string: 'Name' },
  barcode:             { type: 'barcode',  string: 'Barcode' },
  categoryId:          { type: 'many2one', string: 'Category', reference: 'ops_product_categories' },
  typeId:              { type: 'many2one', string: 'Type',     reference: 'ops_product_types' },
  brandId:             { type: 'many2one', string: 'Brand',    reference: 'contacts' },
  listPrice:           { type: 'decimal',  string: 'List price' },
  standardCost:        { type: 'decimal',  string: 'Standard cost' },
  saleUomId:           { type: 'many2one', string: 'Sales UoM', reference: 'ops_uoms' },
  purchaseUomId:       { type: 'many2one', string: 'Purchase UoM', reference: 'ops_uoms' },
  trackingType:        { type: 'enum',     string: 'Tracking' },
  costingMethod:       { type: 'enum',     string: 'Costing' },
  canBeSold:           { type: 'boolean',  string: 'Sellable' },
  canBePurchased:      { type: 'boolean',  string: 'Purchasable' },
  canBeRented:         { type: 'boolean',  string: 'Rentable' },
  status:              { type: 'enum',     string: 'Status' },
  variantCount:        { type: 'integer',  string: 'Variants',  readonly: true },
  activeVariantCount:  { type: 'integer',  string: 'Active var.', readonly: true },
  primaryImageUrl:     { type: 'url',      string: 'Primary image' },
  galleryUrls:         { type: 'json',     string: 'Gallery' },
  tags:                { type: 'tags',     string: 'Tags' },
  slug:                { type: 'string',   string: 'Slug' },
  metaTitle:           { type: 'string',   string: 'Meta title' },
  metaDescription:     { type: 'string',   string: 'Meta description' },
  descriptionShort:    { type: 'string',   string: 'Short description' },
  description:         { type: 'text',     string: 'Description' },
}

const productVariantFields: FieldMap = {
  sku:           { type: 'string',   string: 'SKU' },
  name:          { type: 'string',   string: 'Name' },
  templateId:    { type: 'many2one', string: 'Template', reference: 'ops_product_templates' },
  barcode:       { type: 'barcode',  string: 'Barcode' },
  internalRef:   { type: 'string',   string: 'Internal ref' },
  listPrice:     { type: 'decimal',  string: 'List price' },
  standardCost:  { type: 'decimal',  string: 'Standard cost' },
  currentCost:   { type: 'decimal',  string: 'Current cost', readonly: true },
  weight:        { type: 'decimal',  string: 'Weight' },
  weightUomCode: { type: 'string',   string: 'Weight UoM' },
  length:        { type: 'decimal',  string: 'Length' },
  width:         { type: 'decimal',  string: 'Width' },
  height:        { type: 'decimal',  string: 'Height' },
  volume:        { type: 'decimal',  string: 'Volume' },
  imageUrl:      { type: 'url',      string: 'Image' },
  galleryUrls:   { type: 'json',     string: 'Gallery' },
  qtyOnHand:     { type: 'decimal',  string: 'On hand',    readonly: true },
  qtyReserved:   { type: 'decimal',  string: 'Reserved',   readonly: true },
  qtyAvailable:  { type: 'decimal',  string: 'Available',  readonly: true },
  qtyIncoming:   { type: 'decimal',  string: 'Incoming',   readonly: true },
  qtyOutgoing:   { type: 'decimal',  string: 'Outgoing',   readonly: true },
  isDefault:     { type: 'boolean',  string: 'Default' },
  isActive:      { type: 'boolean',  string: 'Active' },
}

const productInstanceFields: FieldMap = {
  variantId:           { type: 'many2one', string: 'Variant', reference: 'ops_product_variants' },
  serialNumber:        { type: 'string',   string: 'Serial #' },
  chassisNumber:       { type: 'string',   string: 'Chassis #' },
  vin:                 { type: 'string',   string: 'VIN' },
  imei:                { type: 'string',   string: 'IMEI' },
  status:              { type: 'enum',     string: 'Status' },
  condition:           { type: 'enum',     string: 'Condition' },
  primaryPhotoUrl:     { type: 'url',      string: 'Primary photo' },
  documentCount:       { type: 'integer',  string: 'Docs', readonly: true },
  acquisitionCost:     { type: 'decimal',  string: 'Cost' },
  landedCost:          { type: 'decimal',  string: 'Landed cost' },
  currentValuation:    { type: 'decimal',  string: 'Valuation' },
  purchaseDate:        { type: 'date',     string: 'Purchase date' },
  purchaseOrderId:     { type: 'string',   string: 'PO' },
  receiptDate:         { type: 'date',     string: 'Receipt date' },
  saleDate:            { type: 'date',     string: 'Sale date' },
  salesOrderId:        { type: 'string',   string: 'SO' },
  warrantyStart:       { type: 'date',     string: 'Warranty start' },
  warrantyEnd:         { type: 'date',     string: 'Warranty end' },
  instanceAttributes:  { type: 'json',     string: 'Attributes' },
}

const attributeCategoryFields: FieldMap = {
  code:        { type: 'string',  string: 'Code' },
  name:        { type: 'string',  string: 'Name' },
  icon:        { type: 'string',  string: 'Icon' },
  sequence:    { type: 'integer', string: 'Seq' },
  isActive:    { type: 'boolean', string: 'Active' },
  description: { type: 'text',    string: 'Description' },
}

const attributeFields: FieldMap = {
  code:           { type: 'string',   string: 'Code' },
  name:           { type: 'string',   string: 'Name' },
  categoryId:     { type: 'many2one', string: 'Category', reference: 'ops_attribute_categories' },
  valueType:      { type: 'enum',     string: 'Value type' },
  displayWidget:  { type: 'enum',     string: 'Widget' },
  minSelections:  { type: 'integer',  string: 'Min select' },
  maxSelections:  { type: 'integer',  string: 'Max select' },
  uomCode:        { type: 'string',   string: 'UoM' },
  hasFixedValues: { type: 'boolean',  string: 'Fixed values' },
  relationModel:  { type: 'string',   string: 'Relation model' },
  perInstance:    { type: 'boolean',  string: 'Per instance' },
  isFilterable:   { type: 'boolean',  string: 'Filterable' },
  createsVariant: { type: 'boolean',  string: 'Creates variant' },
  sequence:       { type: 'integer',  string: 'Seq' },
  isActive:       { type: 'boolean',  string: 'Active' },
  description:    { type: 'text',     string: 'Description' },
}

const attributeValueFields: FieldMap = {
  attributeId:     { type: 'many2one', string: 'Attribute', reference: 'ops_attributes' },
  code:            { type: 'string',   string: 'Code' },
  name:            { type: 'string',   string: 'Name' },
  textValue:       { type: 'string',   string: 'Text' },
  numberValue:     { type: 'decimal',  string: 'Number' },
  booleanValue:    { type: 'boolean',  string: 'Bool' },
  dateValue:       { type: 'date',     string: 'Date' },
  colorHex:        { type: 'color',    string: 'Color' },
  swatchImageUrl:  { type: 'url',      string: 'Swatch' },
  imageUrl:        { type: 'url',      string: 'Image' },
  urlValue:        { type: 'url',      string: 'URL' },
  emailValue:      { type: 'email',    string: 'Email' },
  phoneValue:      { type: 'string',   string: 'Phone' },
  priceExtra:      { type: 'decimal',  string: 'Price +' },
  sequence:        { type: 'integer',  string: 'Seq' },
  isActive:        { type: 'boolean',  string: 'Active' },
  description:     { type: 'text',     string: 'Description' },
}

const templateAttributeLineFields: FieldMap = {
  templateId:             { type: 'many2one', string: 'Template',  reference: 'ops_product_templates' },
  attributeId:            { type: 'many2one', string: 'Attribute', reference: 'ops_attributes' },
  valueIds:               { type: 'json',     string: 'Value IDs' },
  createsVariantOverride: { type: 'boolean',  string: 'Variant override' },
  isRequired:             { type: 'boolean',  string: 'Required' },
  sequence:               { type: 'integer',  string: 'Seq' },
}

const variantAttributeValueFields: FieldMap = {
  variantId:    { type: 'many2one', string: 'Variant',   reference: 'ops_product_variants' },
  attributeId:  { type: 'many2one', string: 'Attribute', reference: 'ops_attributes' },
  valueId:      { type: 'many2one', string: 'Value',     reference: 'ops_attribute_values' },
  freeText:     { type: 'string',   string: 'Free text' },
  freeNumber:   { type: 'decimal',  string: 'Free #' },
  freeBoolean:  { type: 'boolean',  string: 'Free bool' },
  freeDate:     { type: 'date',     string: 'Free date' },
  freeColorHex: { type: 'color',    string: 'Free color' },
  sequence:     { type: 'integer',  string: 'Seq' },
}

const uomFields: FieldMap = {
  code:        { type: 'string',  string: 'Code' },
  name:        { type: 'string',  string: 'Name' },
  symbol:      { type: 'string',  string: 'Symbol' },
  category:    { type: 'enum',    string: 'Category' },
  isReference: { type: 'boolean', string: 'Reference' },
  factor:      { type: 'decimal', string: 'Factor' },
  rounding:    { type: 'decimal', string: 'Rounding' },
  sequence:    { type: 'integer', string: 'Seq' },
  isActive:    { type: 'boolean', string: 'Active' },
}

const pricelistFields: FieldMap = {
  code:          { type: 'string',   string: 'Code' },
  name:          { type: 'string',   string: 'Name' },
  currencyCode:  { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  priority:      { type: 'integer',  string: 'Priority' },
  partnerDomain: { type: 'json',     string: 'Partner filter' },
  countryDomain: { type: 'json',     string: 'Country filter' },
  validFrom:     { type: 'datetime', string: 'Valid from' },
  validTo:       { type: 'datetime', string: 'Valid to' },
  isPublic:      { type: 'boolean',  string: 'Public' },
  isActive:      { type: 'boolean',  string: 'Active' },
  description:   { type: 'text',     string: 'Description' },
}

const pricelistItemFields: FieldMap = {
  pricelistId:    { type: 'many2one', string: 'Pricelist', reference: 'ops_pricelists' },
  variantId:      { type: 'many2one', string: 'Variant',   reference: 'ops_product_variants' },
  templateId:     { type: 'many2one', string: 'Template',  reference: 'ops_product_templates' },
  categoryId:     { type: 'many2one', string: 'Category',  reference: 'ops_product_categories' },
  minQty:         { type: 'decimal',  string: 'Min qty' },
  computeMode:    { type: 'enum',     string: 'Mode' },
  fixedPrice:     { type: 'decimal',  string: 'Fixed price' },
  discountPercent:{ type: 'decimal',  string: 'Discount %' },
  markupPercent:  { type: 'decimal',  string: 'Markup %' },
  formula:        { type: 'string',   string: 'Formula' },
  validFrom:      { type: 'datetime', string: 'Valid from' },
  validTo:        { type: 'datetime', string: 'Valid to' },
  sequence:       { type: 'integer',  string: 'Seq' },
  isActive:       { type: 'boolean',  string: 'Active' },
}

export const allViews = [
  ...auto('opscat',   'ProductCategory', productCategoryFields, { orderBy: ['sequence', 'code'] }),
  ...auto('opstype',  'ProductType',     productTypeFields,     { orderBy: ['sequence', 'code'] }),
  ...auto('opstpl',   'ProductTemplate', productTemplateFields, {
    orderBy: ['name'],
    filters: [
      { id: 'active',       name: 'Active',       domain: [['status', '=', 'active']] },
      { id: 'draft',        name: 'Draft',        domain: [['status', '=', 'draft']] },
      { id: 'discontinued', name: 'Discontinued', domain: [['status', '=', 'discontinued']] },
      { id: 'sellable',     name: 'Sellable',     domain: [['canBeSold', '=', true]] },
      { id: 'purchasable',  name: 'Purchasable',  domain: [['canBePurchased', '=', true]] },
      { id: 'rentable',     name: 'Rentable',     domain: [['canBeRented', '=', true]] },
    ],
    smartButtons: [
      { label: 'Variants',         icon: 'layers',  model: 'ops_product_variants',         domain: [['templateId', '=', '{id}']] },
      { label: 'Attribute lines',  icon: 'tag',     model: 'ops_template_attribute_lines', domain: [['templateId', '=', '{id}']] },
      { label: 'Pricelist rules',  icon: 'list',    model: 'ops_pricelist_items',          domain: [['templateId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'status', cardFields: ['code', 'name', 'categoryId', 'listPrice', 'variantCount'], subtitle: 'categoryId' },
    formLayout: {
      header: [{ columns: 4, fields: ['code', 'name', 'categoryId', 'status'] }],
      tabs: [
        { name: 'General',      groups: [
          { columns: 2, fields: ['barcode', 'typeId', 'brandId'] },
          { columns: 2, fields: ['saleUomId', 'purchaseUomId', 'trackingType', 'costingMethod'] },
        ]},
        { name: 'Pricing',      groups: [{ columns: 2, fields: ['listPrice', 'standardCost'] }] },
        { name: 'Flags',        groups: [{ columns: 3, fields: ['canBeSold', 'canBePurchased', 'canBeRented'] }] },
        { name: 'Media',        groups: [{ columns: 1, fields: ['primaryImageUrl', 'galleryUrls'] }] },
        { name: 'SEO',          groups: [{ columns: 1, fields: ['slug', 'metaTitle', 'metaDescription'] }] },
        { name: 'Description',  groups: [{ columns: 1, fields: ['descriptionShort', 'description', 'tags'] }] },
      ],
    },
  }),
  ...auto('opsvar',   'ProductVariant',   productVariantFields,   {
    orderBy: ['sku'],
    smartButtons: [
      { label: 'Instances',         icon: 'fingerprint', model: 'ops_product_instances',          domain: [['variantId', '=', '{id}']] },
      { label: 'Attribute values',  icon: 'tag',         model: 'ops_variant_attribute_values',   domain: [['variantId', '=', '{id}']] },
      { label: 'Vendor pricelists', icon: 'truck',       model: 'ops_vendor_pricelists',          domain: [['variantId', '=', '{id}']] },
    ],
  }),
  ...auto('opsinst',  'ProductInstance',  productInstanceFields,  {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'in_stock',  name: 'In stock',  domain: [['status', '=', 'in_stock']] },
      { id: 'reserved',  name: 'Reserved',  domain: [['status', '=', 'reserved']] },
      { id: 'sold',      name: 'Sold',      domain: [['status', '=', 'sold']] },
      { id: 'in_transit',name: 'In transit',domain: [['status', '=', 'in_transit']] },
    ],
    kanban: { groupBy: 'status', cardFields: ['serialNumber', 'variantId', 'condition', 'currentValuation', 'warrantyEnd'], subtitle: 'variantId' },
  }),
  ...auto('opsattrc', 'AttributeCategory', attributeCategoryFields, { orderBy: ['sequence', 'code'] }),
  ...auto('opsattr',  'Attribute',         attributeFields,         { orderBy: ['sequence', 'code'] }),
  ...auto('opsattrv', 'AttributeValue',    attributeValueFields,    { orderBy: ['sequence'] }),
  ...auto('opstpla',  'TemplateAttributeLine', templateAttributeLineFields, { orderBy: ['sequence'] }),
  ...auto('opsvarav', 'VariantAttributeValue', variantAttributeValueFields, { orderBy: ['sequence'] }),
  ...auto('opsuom',   'Uom',               uomFields,               { orderBy: ['sequence', 'code'] }),
  ...auto('opspl',    'Pricelist',         pricelistFields,         {
    orderBy: ['priority', 'code'],
    smartButtons: [
      { label: 'Rules', icon: 'list-tree', model: 'ops_pricelist_items', domain: [['pricelistId', '=', '{id}']] },
    ],
  }),
  ...auto('opspli',   'PricelistItem',     pricelistItemFields,     { orderBy: ['pricelistId', 'sequence'] }),
]
