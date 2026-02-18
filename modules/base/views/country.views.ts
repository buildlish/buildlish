export const countryViews = [
  {
    id: 'country.list', name: 'Countries', model: 'Country', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'country.list', name: 'Countries', type: 'list', model: 'Country',
      fields: {
        flagEmoji: { type: 'string', string: 'Flag' },
        code: { type: 'string', string: 'Code' },
        code3: { type: 'string', string: 'Code3' },
        name: { type: 'string', string: 'Name' },
        capital: { type: 'string', string: 'Capital' },
        region: { type: 'string', string: 'Region' },
        phoneCode: { type: 'string', string: 'Phone Code' },
        continent: { type: 'selection', string: 'Continent', selection: [['africa','Africa'],['antarctica','Antarctica'],['asia','Asia'],['europe','Europe'],['north_america','North America'],['oceania','Oceania'],['south_america','South America']] },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, limit: 100,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'eu', name: 'EU', domain: [['isEU','=',true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
    }
  },
  {
    id: 'country.form', name: 'Country', model: 'Country', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'country.form', name: 'Country', type: 'form', model: 'Country', edit: true,
      fields: {
        code: { type: 'string', string: 'ISO 3166-1 Alpha-2', required: true },
        code3: { type: 'string', string: 'ISO 3166-1 Alpha-3', required: true },
        numericCode: { type: 'string', string: 'ISO 3166-1 Numeric', required: true },
        name: { type: 'string', string: 'Name', required: true },
        officialName: { type: 'string', string: 'Official Name', required: true },
        nativeName: { type: 'string', string: 'Native Name' },
        capital: { type: 'string', string: 'Capital', required: true },
        continent: { type: 'selection', string: 'Continent', required: true, selection: [['africa','Africa'],['antarctica','Antarctica'],['asia','Asia'],['europe','Europe'],['north_america','North America'],['oceania','Oceania'],['south_america','South America']] },
        region: { type: 'string', string: 'Region', required: true },
        subregion: { type: 'string', string: 'Sub-Region' },
        phoneCode: { type: 'string', string: 'Phone Code', required: true },
        postalCodeFormat: { type: 'string', string: 'Postal Code Format' },
        population: { type: 'integer', string: 'Population' },
        area: { type: 'float', string: 'Area (km²)' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
        isEU: { type: 'boolean', string: 'EU Member' },
        isUN: { type: 'boolean', string: 'UN Member' },
        flagEmoji: { type: 'string', string: 'Flag' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'code3', 'name', 'officialName', 'status'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Names', columns: 2, fields: ['nativeName', 'flagEmoji'] },
            { string: 'Geography', columns: 2, fields: ['capital', 'continent', 'region', 'subregion'] },
            { string: 'Stats', columns: 2, fields: ['population', 'area'] },
          ]},
          { name: 'Details', groups: [
            { string: 'Codes', columns: 2, fields: ['numericCode', 'phoneCode', 'postalCodeFormat'] },
            { string: 'Membership', columns: 2, fields: ['isEU', 'isUN'] },
          ]},
        ],
      },
    }
  },
]
