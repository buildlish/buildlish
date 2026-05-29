/**
 * Universal product types — covers every kind of business:
 *   Retail, manufacturing, services, SaaS, digital downloads, rentals,
 *   subscription boxes, automotive (chassis-tracked), pharma (lot+expiry),
 *   electronics (IMEI), and even raw material kanbans.
 */
export default {
  model: 'ops_product_types',
  noupdate: true,
  records: [
    { xmlid: 'opsprod.type_storable',     code: 'storable',      name: 'Storable Goods',        tracksStock: true,  requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'package',   sequence: 10, description: 'Physical products held in inventory — the default' },
    { xmlid: 'opsprod.type_consumable',   code: 'consumable',    name: 'Consumable',            tracksStock: false, requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'beer',      sequence: 20, description: 'Always-available; no on-hand tracking' },
    { xmlid: 'opsprod.type_service',      code: 'service',       name: 'Service',               tracksStock: false, requiresShipping: false, isService: true,  isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'wrench',    sequence: 30, description: 'Labour, consulting, repair' },
    { xmlid: 'opsprod.type_digital',      code: 'digital',       name: 'Digital Download',      tracksStock: false, requiresShipping: false, isService: false, isDigital: true,  isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'download',  sequence: 40, description: 'Software, ebooks, media' },
    { xmlid: 'opsprod.type_subscription', code: 'subscription',  name: 'Subscription / SaaS',   tracksStock: false, requiresShipping: false, isService: true,  isDigital: true,  isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'refresh-cw',sequence: 50, description: 'Recurring billing services' },
    { xmlid: 'opsprod.type_rental',       code: 'rental',        name: 'Rental',                tracksStock: true,  requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'serial',  icon: 'key',       sequence: 60, description: 'Asset-like — returned by customer' },
    { xmlid: 'opsprod.type_serialized',   code: 'serialized',    name: 'Serialised Goods',      tracksStock: true,  requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'serial',  icon: 'fingerprint', sequence: 70, description: 'High-value items — each unit tracked individually' },
    { xmlid: 'opsprod.type_vehicles',     code: 'vehicles',      name: 'Vehicles',              tracksStock: true,  requiresShipping: false, isService: false, isDigital: false, isAsset: true,  canExpire: false, defaultTracking: 'chassis', icon: 'car',       sequence: 80, description: 'Cars, trucks — VIN/chassis tracked, capitalises as fixed asset' },
    { xmlid: 'opsprod.type_electronics',  code: 'electronics',   name: 'Electronics',           tracksStock: true,  requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'imei',    icon: 'smartphone',sequence: 90, description: 'Phones, devices — IMEI/MAC tracked' },
    { xmlid: 'opsprod.type_lot_expiry',   code: 'lot_expiry',    name: 'Lot + Expiry (Pharma/Food)', tracksStock: true,  requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: true,  defaultTracking: 'lot',     icon: 'pill',      sequence: 100, description: 'FEFO removal, batch numbers, expiry alerts' },
    { xmlid: 'opsprod.type_raw_material', code: 'raw_material',  name: 'Raw Material',          tracksStock: true,  requiresShipping: false, isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'lot',     icon: 'box',       sequence: 110, description: 'Inputs to manufacturing' },
    { xmlid: 'opsprod.type_bundle',       code: 'bundle',        name: 'Bundle / Kit',          tracksStock: false, requiresShipping: true,  isService: false, isDigital: false, isAsset: false, canExpire: false, defaultTracking: 'none',    icon: 'package-plus', sequence: 120, description: 'Composite — components ship together' },
  ],
}
