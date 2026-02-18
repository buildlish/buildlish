export const languageViews = [
  {
    id: 'language.list', name: 'Languages', model: 'Language', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'language.list', name: 'Languages', type: 'list', model: 'Language',
      fields: {
        flag: { type: 'string', string: 'Flag' },
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        nativeName: { type: 'string', string: 'Native Name' },
        direction: { type: 'selection', string: 'Direction', selection: [['ltr','LTR'],['rtl','RTL']] },
        countryCode: { type: 'string', string: 'Country' },
        region: { type: 'string', string: 'Region' },
        isDefault: { type: 'boolean', string: 'Default' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, limit: 50,
    }
  },
  {
    id: 'language.form', name: 'Language', model: 'Language', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'language.form', name: 'Language', type: 'form', model: 'Language', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        isoCode: { type: 'string', string: 'Locale Code', required: true },
        iso639_1: { type: 'string', string: 'ISO 639-1' },
        iso639_2: { type: 'string', string: 'ISO 639-2' },
        iso639_3: { type: 'string', string: 'ISO 639-3' },
        name: { type: 'string', string: 'Name', required: true },
        nativeName: { type: 'string', string: 'Native Name', required: true },
        flag: { type: 'string', string: 'Flag' },
        direction: { type: 'selection', string: 'Direction', required: true, selection: [['ltr','LTR'],['rtl','RTL']] },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
        isDefault: { type: 'boolean', string: 'Default Language' },
        countryCode: { type: 'string', string: 'Country Code' },
        region: { type: 'string', string: 'Region' },
        dateFormat: { type: 'string', string: 'Date Format' },
        timeFormat: { type: 'string', string: 'Time Format' },
        numberFormat: { type: 'string', string: 'Number Format' },
        decimalSeparator: { type: 'string', string: 'Decimal Separator' },
        thousandsSeparator: { type: 'string', string: 'Thousands Separator' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'isoCode', 'name', 'nativeName', 'flag', 'direction', 'status'] }
        ],
        tabs: [
          { name: 'ISO Codes', groups: [
            { string: 'ISO 639 Standards', columns: 2, fields: ['iso639_1', 'iso639_2', 'iso639_3'] },
          ]},
          { name: 'Regional', groups: [
            { columns: 2, fields: ['countryCode', 'region', 'isDefault'] },
          ]},
          { name: 'Formats', groups: [
            { string: 'Date & Time', columns: 2, fields: ['dateFormat', 'timeFormat'] },
            { string: 'Numbers', columns: 2, fields: ['numberFormat', 'decimalSeparator', 'thousandsSeparator'] },
          ]},
        ],
      },
    }
  },
]
