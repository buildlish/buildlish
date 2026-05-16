import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Catalog',
    code: 'products_main',
    icon: 'package',
    sequence: 10,
    children: [
      { name: 'Products',   code: 'products_all',        model: 'Product',         view_type: 'list', icon: 'package',     sequence: 10 },
      { name: 'Categories', code: 'products_categories', model: 'ProductCategory', view_type: 'list', icon: 'folder-tree', sequence: 20 },
      { name: 'Pricelists', code: 'products_pricelists', model: 'Pricelist',       view_type: 'list', icon: 'badge-dollar-sign', sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'products_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Units of measure', code: 'products_uoms',         model: 'Uom',           view_type: 'list', icon: 'ruler', sequence: 10 },
      { name: 'Pricelist rules',  code: 'products_pricelist_items', model: 'PricelistItem', view_type: 'list', icon: 'list-tree', sequence: 20 },
    ],
  },
]
