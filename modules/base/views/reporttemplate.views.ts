export const reportTemplateViews = [
  {
    id: 'reporttemplate.list', name: 'Report Templates', model: 'ReportTemplate', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'reporttemplate.list', name: 'Report Templates', type: 'list', model: 'ReportTemplate',
      fields: {
        name: { type: 'string', string: 'Name' },
        type: { type: 'selection', string: 'Type', selection: [['table', 'Table'], ['document', 'Document'], ['visual', 'Visual'], ['spreadsheet', 'Spreadsheet']] },
        model: { type: 'string', string: 'Model' },
        category: { type: 'string', string: 'Category' },
        module: { type: 'string', string: 'Module' },
        folderId: { type: 'many2one', string: 'Folder', relation: 'report_folders' },
        isSystem: { type: 'boolean', string: 'System' },
        sortOrder: { type: 'integer', string: 'Order' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['sortOrder', 'name'], limit: 20,
    }
  },
  {
    id: 'reporttemplate.form', name: 'Report Template', model: 'ReportTemplate', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'reporttemplate.form', name: 'Report Template', type: 'form', model: 'ReportTemplate', edit: true, component: 'report_template_editor',
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        type: { type: 'selection', string: 'Type', selection: [['table', 'Table'], ['document', 'Document'], ['visual', 'Visual'], ['spreadsheet', 'Spreadsheet']] },
        model: { type: 'string', string: 'Model', required: true },
        category: { type: 'string', string: 'Category' },
        description: { type: 'text', string: 'Description' },
        module: { type: 'string', string: 'Module' },
        folderId: { type: 'many2one', string: 'Folder', relation: 'report_folders' },
        paperSizeId: { type: 'many2one', string: 'Paper Size', relation: 'paper_sizes' },
        isSystem: { type: 'boolean', string: 'System Report' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        version: { type: 'integer', string: 'Version' },
        definition: { type: 'json', string: 'Report Definition', widget: 'report_definition' },
      },
      layout: {
        header: [
          {
            string: 'General',
            columns: 2,
            fields: ['name', 'type', 'model', 'category', 'module', 'folderId', 'paperSizeId', 'isSystem', 'sortOrder'],
          },
        ],
        tabs: [
          {
            name: 'Description',
            groups: [{ fields: ['description'] }],
          },
          {
            name: 'Definition',
            groups: [{ fields: ['definition'] }],
          },
        ],
      },
    }
  },
]
