export const importMappingViews = [
  {
    id: 'importmapping.list', name: 'Import Mappings', model: 'ImportMapping', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'importmapping.list', name: 'Import Mappings', type: 'list', model: 'ImportMapping',
      fields: {
        name: { type: 'string', string: 'Name' },
        model: { type: 'string', string: 'Model' },
        isDefault: { type: 'boolean', string: 'Default' },
        module: { type: 'string', string: 'Module' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'importmapping.form', name: 'Import Mapping', model: 'ImportMapping', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'importmapping.form', name: 'Import Mapping', type: 'form', model: 'ImportMapping', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        model: { type: 'string', string: 'Model', required: true },
        isDefault: { type: 'boolean', string: 'Default Mapping' },
        module: { type: 'string', string: 'Module' },
        mappings: { type: 'json', string: 'Column Mappings', required: true },
        options: { type: 'json', string: 'Import Options' },
      },
      layout: {
        header: [
          {
            string: 'General',
            columns: 2,
            fields: ['name', 'model', 'isDefault', 'module'],
          },
        ],
        tabs: [
          {
            name: 'Mappings',
            groups: [{ fields: ['mappings'] }],
          },
          {
            name: 'Options',
            groups: [{ fields: ['options'] }],
          },
        ],
      },
    }
  },
]
