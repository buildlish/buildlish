export const paperSizeViews = [
  {
    id: 'papersize.list', name: 'Paper Sizes', model: 'PaperSize', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'papersize.list', name: 'Paper Sizes', type: 'list', model: 'PaperSize',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        width: { type: 'decimal', string: 'Width (mm)' },
        height: { type: 'decimal', string: 'Height (mm)' },
        isDefault: { type: 'boolean', string: 'Default' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'papersize.form', name: 'Paper Size', model: 'PaperSize', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'papersize.form', name: 'Paper Size', type: 'form', model: 'PaperSize', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        width: { type: 'decimal', string: 'Width (mm)', required: true },
        height: { type: 'decimal', string: 'Height (mm)', required: true },
        isDefault: { type: 'boolean', string: 'Default' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      layout: {
        header: [
          {
            string: 'Paper Size',
            columns: 2,
            fields: ['name', 'code', 'width', 'height', 'isDefault', 'isSystem'],
          },
        ],
      },
    }
  },
]
