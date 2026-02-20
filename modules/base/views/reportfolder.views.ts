export const reportFolderViews = [
  {
    id: 'reportfolder.list', name: 'Report Folders', model: 'ReportFolder', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'reportfolder.list', name: 'Report Folders', type: 'list', model: 'ReportFolder',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        icon: { type: 'string', string: 'Icon' },
        module: { type: 'string', string: 'Module' },
        sequence: { type: 'integer', string: 'Sequence' },
        parentId: { type: 'many2one', string: 'Parent Folder', relation: 'report_folders' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['sequence', 'name'], limit: 20,
    }
  },
  {
    id: 'reportfolder.form', name: 'Report Folder', model: 'ReportFolder', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'reportfolder.form', name: 'Report Folder', type: 'form', model: 'ReportFolder', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        icon: { type: 'string', string: 'Icon' },
        color: { type: 'string', string: 'Color' },
        module: { type: 'string', string: 'Module' },
        sequence: { type: 'integer', string: 'Sequence' },
        parentId: { type: 'many2one', string: 'Parent Folder', relation: 'report_folders' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      layout: {
        header: [
          {
            string: 'General',
            columns: 2,
            fields: ['name', 'code', 'icon', 'color', 'module', 'sequence', 'parentId', 'isSystem'],
          },
        ],
        tabs: [
          {
            name: 'Description',
            groups: [{ fields: ['description'] }],
          },
        ],
      },
    }
  },
]
