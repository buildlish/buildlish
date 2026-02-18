export const currencyViews = [
  {
    id: 'currency.list', name: 'Currencies', model: 'Currency', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'currency.list', name: 'Currencies', type: 'list', model: 'Currency',
      fields: {
        code: { type: 'string', string: 'ISO Code' },
        isoNumber: { type: 'string', string: 'ISO Number' },
        name: { type: 'string', string: 'Name' },
        symbol: { type: 'string', string: 'Symbol' },
        decimals: { type: 'integer', string: 'Decimals' },
        exchangeRate: { type: 'float', string: 'Exchange Rate' },
        isDefault: { type: 'boolean', string: 'Default' },
        isCrypto: { type: 'boolean', string: 'Crypto' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, limit: 50,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
    }
  },
  {
    id: 'currency.form', name: 'Currency', model: 'Currency', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'currency.form', name: 'Currency', type: 'form', model: 'Currency', edit: true,
      fields: {
        code: { type: 'string', string: 'ISO 4217 Code', required: true },
        isoNumber: { type: 'string', string: 'ISO 4217 Number' },
        name: { type: 'string', string: 'Name', required: true },
        symbol: { type: 'string', string: 'Symbol', required: true },
        nativeSymbol: { type: 'string', string: 'Native Symbol' },
        minorUnit: { type: 'string', string: 'Minor Unit' },
        decimals: { type: 'integer', string: 'Decimals' },
        decimalSeparator: { type: 'string', string: 'Decimal Separator' },
        thousandsSeparator: { type: 'string', string: 'Thousands Separator' },
        symbolPosition: { type: 'selection', string: 'Symbol Position', selection: [['before','Before'],['after','After']] },
        negativeFormat: { type: 'string', string: 'Negative Format' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
        isDefault: { type: 'boolean', string: 'Default Currency' },
        isCrypto: { type: 'boolean', string: 'Cryptocurrency' },
        exchangeRate: { type: 'decimal', string: 'Exchange Rate' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'isoNumber', 'name', 'symbol', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Display', columns: 2, fields: ['nativeSymbol', 'minorUnit', 'symbolPosition', 'negativeFormat'] },
            { string: 'Number Format', columns: 2, fields: ['decimals', 'decimalSeparator', 'thousandsSeparator'] },
          ]},
          { name: 'Exchange', groups: [
            { columns: 2, fields: ['exchangeRate', 'isDefault', 'isCrypto'] },
          ]},
        ],
      },
    }
  },
]
