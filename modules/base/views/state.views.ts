export const stateViews = [
  {
    id: 'state.list', name: 'States', model: 'State', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'state.list', name: 'States / Provinces', type: 'list', model: 'State',
      fields: {
        code: { type: 'string', string: 'Code' },
        isoCode: { type: 'string', string: 'ISO 3166-2' },
        name: { type: 'string', string: 'Name' },
        countryCode: { type: 'string', string: 'Country' },
        type: { type: 'string', string: 'Type' },
        capital: { type: 'string', string: 'Capital' },
        population: { type: 'integer', string: 'Population' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, limit: 50,
    }
  },
  {
    id: 'state.form', name: 'State', model: 'State', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'state.form', name: 'State', type: 'form', model: 'State', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        isoCode: { type: 'string', string: 'ISO 3166-2 Code' },
        name: { type: 'string', string: 'Name', required: true },
        countryCode: { type: 'string', string: 'Country Code', required: true },
        type: { type: 'string', string: 'Type' },
        capital: { type: 'string', string: 'Capital' },
        largestCity: { type: 'string', string: 'Largest City' },
        population: { type: 'integer', string: 'Population' },
        area: { type: 'float', string: 'Area (km²)' },
        timezone: { type: 'string', string: 'Timezone' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'isoCode', 'name', 'countryCode', 'type', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 2, fields: ['capital', 'largestCity', 'timezone'] },
            { string: 'Stats', columns: 2, fields: ['population', 'area'] },
          ]},
        ],
      },
    }
  },
]
