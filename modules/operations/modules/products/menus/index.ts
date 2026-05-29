import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Catalog',
    code: 'opsprod_catalog',
    icon: 'package',
    sequence: 10,
    children: [
      { name: 'Products',  code: 'opsprod_templates', model: 'ProductTemplate', view_type: 'list', icon: 'package',     sequence: 10 },
      { name: 'Variants',  code: 'opsprod_variants',  model: 'ProductVariant',  view_type: 'list', icon: 'layers',      sequence: 20 },
      { name: 'Instances', code: 'opsprod_instances', model: 'ProductInstance', view_type: 'list', icon: 'fingerprint', sequence: 30 },
      { name: 'Categories',code: 'opsprod_cats',      model: 'ProductCategory', view_type: 'list', icon: 'list-tree',   sequence: 40 },
    ],
  },
  {
    name: 'Pricelists',
    code: 'opsprod_pricelists_root',
    icon: 'badge-dollar-sign',
    sequence: 20,
    children: [
      { name: 'Pricelists',     code: 'opsprod_pricelists',      model: 'Pricelist',     view_type: 'list', icon: 'tag',       sequence: 10 },
      { name: 'Pricelist rules',code: 'opsprod_pricelist_items', model: 'PricelistItem', view_type: 'list', icon: 'list-tree', sequence: 20 },
    ],
  },
  {
    name: 'Attributes',
    code: 'opsprod_attributes',
    icon: 'tags',
    sequence: 30,
    children: [
      { name: 'Attributes',          code: 'opsprod_attrs',     model: 'Attribute',         view_type: 'list', icon: 'tag',       sequence: 10 },
      { name: 'Attribute values',    code: 'opsprod_attr_vals', model: 'AttributeValue',    view_type: 'list', icon: 'list',      sequence: 20 },
      { name: 'Attribute categories',code: 'opsprod_attr_cats', model: 'AttributeCategory', view_type: 'list', icon: 'folder',    sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'opsprod_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Product types',     code: 'opsprod_types', model: 'ProductType', view_type: 'list', icon: 'box',  sequence: 10 },
      { name: 'Units of measure',  code: 'opsprod_uoms',  model: 'Uom',         view_type: 'list', icon: 'ruler', sequence: 20 },
    ],
  },
]
