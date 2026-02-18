export const cityViews = [
  {
    id: 'city.list', name: 'Cities', model: 'City', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'city.list', name: 'Cities', type: 'list', model: 'City',
      fields: {
        name: { type: 'string', string: 'Name' },
        countryCode: { type: 'string', string: 'Country' },
        stateCode: { type: 'string', string: 'State' },
        population: { type: 'integer', string: 'Population' },
        isCapital: { type: 'boolean', string: 'Capital' },
        timezone: { type: 'string', string: 'Timezone' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, limit: 50,
    }
  },
  {
    id: 'city.form', name: 'City', model: 'City', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'city.form', name: 'City', type: 'form', model: 'City', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        localName: { type: 'string', string: 'Local Name' },
        countryCode: { type: 'string', string: 'Country Code', required: true },
        stateCode: { type: 'string', string: 'State Code' },
        population: { type: 'integer', string: 'Population' },
        elevation: { type: 'float', string: 'Elevation (m)' },
        timezone: { type: 'string', string: 'Timezone' },
        isCapital: { type: 'boolean', string: 'National Capital' },
        isStateCapital: { type: 'boolean', string: 'State Capital' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'localName', 'countryCode', 'stateCode', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 2, fields: ['population', 'elevation', 'timezone'] },
            { string: 'Flags', columns: 2, fields: ['isCapital', 'isStateCapital'] },
          ]},
        ],
      },
    }
  },
]
