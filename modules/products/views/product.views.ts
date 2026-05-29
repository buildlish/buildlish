export const productViews = [
  {
    id: 'product.list',
    name: 'Products',
    model: 'Product',
    type: 'list',
    module: 'products',
    is_default: true,
    definition: {
      id: 'product.list', name: 'Products', type: 'list', model: 'Product',
      search: true, create: true, edit: true, delete: true, orderBy: ['name'],
      fields: {
        name:        { type: 'string',   string: 'Name' },
        sku:         { type: 'string',   string: 'SKU' },
        type:        { type: 'enum',     string: 'Type' },
        categoryId:  { type: 'many2one', string: 'Category', reference: 'product_categories' },
        salesPrice:  { type: 'decimal',  string: 'Sales price' },
        cost:        { type: 'decimal',  string: 'Cost' },
        isSellable:  { type: 'boolean',  string: 'Sellable' },
        isActive:    { type: 'boolean',  string: 'Active' },
      },
      filters: [
        { id: 'active',   name: 'Active',   domain: [['isActive', '=', true]] },
        { id: 'sellable', name: 'Sellable', domain: [['isSellable', '=', true]] },
        { id: 'services', name: 'Services', domain: [['type', '=', 'service']] },
        { id: 'goods',    name: 'Goods',    domain: [['type', '=', 'good']] },
      ],
    },
  },
  {
    id: 'product.kanban',
    name: 'Products Kanban',
    model: 'Product',
    type: 'kanban',
    module: 'products',
    is_default: false,
    definition: {
      id: 'product.kanban', name: 'Products Kanban', type: 'kanban', model: 'Product',
      groupBy: 'type', limit: 30,
      fields: {
        name:        { type: 'string',   string: 'Name' },
        sku:         { type: 'string',   string: 'SKU' },
        categoryId:  { type: 'many2one', string: 'Category', reference: 'product_categories' },
        salesPrice:  { type: 'decimal',  string: 'Sales price' },
        image:       { type: 'url',      string: 'Image' },
      },
      card: { header: 'name', subtitle: 'categoryId', colorField: 'type', bodyFields: ['sku', 'salesPrice'] },
    },
  },
  {
    id: 'product.form',
    name: 'Product',
    model: 'Product',
    type: 'form',
    module: 'products',
    is_default: true,
    definition: {
      id: 'product.form', name: 'Product', type: 'form', model: 'Product', edit: true,
      header: {
        smartButtons: [
          { label: 'Pricelist rules', icon: 'list-tree', model: 'pricelist_items', domain: [['productId', '=', '{id}']] },
        ],
      },
      fields: {
        name:          { type: 'string',   string: 'Name', required: true },
        sku:           { type: 'string',   string: 'SKU' },
        barcode:       { type: 'barcode',  string: 'Barcode' },
        code:          { type: 'string',   string: 'Internal code' },
        type:          { type: 'enum',     string: 'Type', required: true },
        description:   { type: 'text',     string: 'Description' },
        categoryId:    { type: 'many2one', string: 'Category', reference: 'product_categories' },
        brand:         { type: 'string',   string: 'Brand' },
        tags:          { type: 'tags',     string: 'Tags', help: 'Press Enter to add a tag' },
        uomId:         { type: 'many2one', string: 'Unit', reference: 'uoms' },
        weight:        { type: 'decimal',  string: 'Weight' },
        volume:        { type: 'decimal',  string: 'Volume' },
        salesPrice:    { type: 'decimal',  string: 'Sales price' },
        purchasePrice: { type: 'decimal',  string: 'Purchase price' },
        cost:          { type: 'decimal',  string: 'Cost' },
        currencyId:    { type: 'many2one', string: 'Currency', reference: 'currencies' },
        taxPercent:    { type: 'decimal',  string: 'Tax %' },
        isSellable:    { type: 'boolean',  string: 'Sellable' },
        isPurchasable: { type: 'boolean',  string: 'Purchasable' },
        isStockTracked:{ type: 'boolean',  string: 'Track stock' },
        image:         { type: 'url',      string: 'Image URL' },
        images:        { type: 'json',     string: 'Gallery' },
        isActive:      { type: 'boolean',  string: 'Active' },
      },
      layout: {
        header: [{ columns: 2, fields: ['name', 'sku', 'type', 'isActive'] }],
        tabs: [
          {
            name: 'Info',
            groups: [
              { string: 'Identity',       columns: 2, fields: ['barcode', 'code', 'categoryId', 'brand', 'tags'] },
              { string: 'Units',          columns: 2, fields: ['uomId', 'weight', 'volume'] },
            ],
          },
          {
            name: 'Pricing',
            groups: [
              { columns: 2, fields: ['salesPrice', 'purchasePrice', 'cost', 'currencyId', 'taxPercent'] },
            ],
          },
          {
            name: 'Flags',
            groups: [
              { columns: 3, fields: ['isSellable', 'isPurchasable', 'isStockTracked'] },
            ],
          },
          {
            name: 'Media',
            groups: [
              { columns: 1, fields: ['image', 'images', 'description'] },
            ],
          },
        ],
      },
    },
  },
]
