import { productViews } from './product.views'

// Helper to mass-produce minimal list+form view definitions for the
// remaining catalog models so we don't duplicate 100 lines apiece.
// Sort defaults to the model's `name` if it has one (most do), else by
// `sequence`, else by id — never assume a column exists.
const auto = (id: string, model: string, cols: Record<string, any>, opts?: { orderBy?: string[] }) => [
  {
    id: `${id}.list`, name: id, model, type: 'list', module: 'products', is_default: true,
    definition: {
      id: `${id}.list`, name: id, type: 'list', model,
      search: true, create: true, edit: true, delete: true,
      orderBy: opts?.orderBy ?? (cols.name ? ['name'] : cols.sequence ? ['sequence'] : ['id']),
      fields: cols,
    },
  },
  {
    id: `${id}.form`, name: id, model, type: 'form', module: 'products', is_default: true,
    definition: {
      id: `${id}.form`, name: id, type: 'form', model, edit: true,
      fields: cols,
      layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
    },
  },
]

const productCategoryViews = auto('product_category', 'ProductCategory', {
  name:     { type: 'string',   string: 'Name' },
  code:     { type: 'string',   string: 'Code' },
  parentId: { type: 'many2one', string: 'Parent', reference: 'product_categories' },
  color:    { type: 'color',    string: 'Colour' },
  icon:     { type: 'string',   string: 'Icon' },
  sequence: { type: 'integer',  string: 'Seq' },
  isActive: { type: 'boolean',  string: 'Active' },
})

const uomViews = auto('uom', 'Uom', {
  name:     { type: 'string',  string: 'Name' },
  code:     { type: 'string',  string: 'Code' },
  category: { type: 'enum',    string: 'Category' },
  factor:   { type: 'decimal', string: 'Factor' },
  isBase:   { type: 'boolean', string: 'Base unit' },
  isActive: { type: 'boolean', string: 'Active' },
})

const pricelistViews = auto('pricelist', 'Pricelist', {
  name:        { type: 'string',   string: 'Name' },
  code:        { type: 'string',   string: 'Code' },
  currencyId:  { type: 'many2one', string: 'Currency', reference: 'currencies' },
  validFrom:   { type: 'date',     string: 'Valid from' },
  validTo:     { type: 'date',     string: 'Valid to' },
  isDefault:   { type: 'boolean',  string: 'Default' },
  isActive:    { type: 'boolean',  string: 'Active' },
})

const pricelistItemViews = auto('pricelist_item', 'PricelistItem', {
  pricelistId: { type: 'many2one', string: 'Pricelist', reference: 'pricelists' },
  productId:   { type: 'many2one', string: 'Product',   reference: 'products' },
  categoryId:  { type: 'many2one', string: 'Category',  reference: 'product_categories' },
  minQuantity: { type: 'decimal',  string: 'Min qty' },
  rule:        { type: 'enum',     string: 'Rule' },
  value:       { type: 'decimal',  string: 'Value' },
  validFrom:   { type: 'date',     string: 'Valid from' },
  validTo:     { type: 'date',     string: 'Valid to' },
}, { orderBy: ['pricelistId', '-minQuantity'] })

export const allViews = [
  ...productViews,
  ...productCategoryViews,
  ...uomViews,
  ...pricelistViews,
  ...pricelistItemViews,
]
