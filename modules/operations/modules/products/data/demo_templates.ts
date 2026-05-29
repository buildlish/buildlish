/**
 * Demo product catalog — populates kanbans & lists out-of-the-box so a
 * fresh install has something to click. `noupdate: true` so re-running
 * the loader doesn't overwrite tenant edits.
 */
export default {
  model: 'ops_product_templates',
  noupdate: true,
  records: [
    { xmlid: 'opsprod.tpl_laptop_pro',  code: 'LP-PRO',  name: 'Buildlish Laptop Pro',   categoryId: null, typeId: null, listPrice: 1899, standardCost: 1100, status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'serial', costingMethod: 'average', descriptionShort: 'High-end developer laptop, 14"' },
    { xmlid: 'opsprod.tpl_laptop_air',  code: 'LP-AIR',  name: 'Buildlish Laptop Air',   categoryId: null, typeId: null, listPrice: 1199, standardCost: 700,  status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'serial', costingMethod: 'average', descriptionShort: 'Light, fanless productivity laptop' },
    { xmlid: 'opsprod.tpl_monitor_27', code: 'MON-27',  name: '27" 4K Monitor',         categoryId: null, typeId: null, listPrice: 449,  standardCost: 280,  status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'none',   costingMethod: 'fifo',    descriptionShort: 'IPS 4K display with USB-C' },
    { xmlid: 'opsprod.tpl_keyboard',    code: 'KB-MX',   name: 'Mechanical Keyboard MX', categoryId: null, typeId: null, listPrice: 159,  standardCost: 85,   status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'none',   costingMethod: 'average', descriptionShort: 'TKL hot-swap mechanical board' },
    { xmlid: 'opsprod.tpl_mouse',       code: 'MS-WL',   name: 'Wireless Mouse',         categoryId: null, typeId: null, listPrice: 79,   standardCost: 32,   status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'none',   costingMethod: 'average', descriptionShort: 'Ergonomic 6-button wireless' },
    { xmlid: 'opsprod.tpl_support',     code: 'SUP-STD', name: 'Standard Support',       categoryId: null, typeId: null, listPrice: 99,   standardCost: 0,    status: 'active',       canBeSold: true,  canBePurchased: false,trackingType: 'none',   costingMethod: 'standard',descriptionShort: '1-year standard support plan' },
    { xmlid: 'opsprod.tpl_support_pre', code: 'SUP-PRE', name: 'Premium Support',        categoryId: null, typeId: null, listPrice: 299,  standardCost: 0,    status: 'active',       canBeSold: true,  canBePurchased: false,trackingType: 'none',   costingMethod: 'standard',descriptionShort: '1-year premium 24/7 support' },
    { xmlid: 'opsprod.tpl_consult',     code: 'CON-DAY', name: 'Consulting day',         categoryId: null, typeId: null, listPrice: 1200, standardCost: 600,  status: 'active',       canBeSold: true,  canBePurchased: false,trackingType: 'none',   costingMethod: 'standard',descriptionShort: 'Per-day consulting' },
    { xmlid: 'opsprod.tpl_old_phone',   code: 'PH-V1',   name: 'Buildlish Phone V1 (EOL)',categoryId:null, typeId: null, listPrice: 499,  standardCost: 300,  status: 'discontinued', canBeSold: false, canBePurchased: false, trackingType: 'imei', costingMethod: 'per_serial', descriptionShort: 'End-of-life — replaced by V2' },
    { xmlid: 'opsprod.tpl_phone_v2',    code: 'PH-V2',   name: 'Buildlish Phone V2',     categoryId: null, typeId: null, listPrice: 799,  standardCost: 480,  status: 'active',       canBeSold: true,  canBePurchased: true, trackingType: 'imei',   costingMethod: 'per_serial', descriptionShort: '5G phone with edge AI' },
    { xmlid: 'opsprod.tpl_draft_x',     code: 'DRAFT-X', name: 'New Concept (Draft)',    categoryId: null, typeId: null, listPrice: 0,    standardCost: 0,    status: 'draft',        canBeSold: false, canBePurchased: false, trackingType: 'none', costingMethod: 'average', descriptionShort: 'Product in design phase' },
  ],
}
