export default {
  model: 'product_categories',
  noupdate: false,
  records: [
    { xmlid: 'products.cat_all',          name: 'All',          code: 'ALL',          color: '#64748b', icon: 'package',     sequence: 0  },
    { xmlid: 'products.cat_goods',        name: 'Goods',        code: 'GOODS',        color: '#16a34a', icon: 'box',         sequence: 10 },
    { xmlid: 'products.cat_services',     name: 'Services',     code: 'SERVICES',     color: '#0ea5e9', icon: 'wrench',      sequence: 20 },
    { xmlid: 'products.cat_subscriptions',name: 'Subscriptions',code: 'SUBSCRIPTIONS',color: '#a855f7', icon: 'rotate-cw',   sequence: 30 },
    { xmlid: 'products.cat_digital',      name: 'Digital',      code: 'DIGITAL',      color: '#f59e0b', icon: 'cloud',       sequence: 40 },
    { xmlid: 'products.cat_consumables',  name: 'Consumables',  code: 'CONSUMABLES',  color: '#ef4444', icon: 'beaker',      sequence: 50 },
  ],
}
