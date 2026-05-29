export const webpreviewsessionViews = [
  {
    id: 'webpreviewsession.list', name: 'Preview Sessions', model: 'WebPreviewSession', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webpreviewsession.list', name: 'Preview Sessions', type: 'list', model: 'WebPreviewSession',
      fields: {
        sandboxId: { type: 'many2one', string: 'Sandbox', relation: 'web_sandboxes' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        lastActivityAt: { type: 'datetime', string: 'Last Activity' },
      },
      search: true, create: false, edit: true, delete: true,
      orderBy: ['lastActivityAt DESC'], limit: 50,
    }
  },
  {
    id: 'webpreviewsession.form', name: 'Preview Session', model: 'WebPreviewSession', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webpreviewsession.form', name: 'Preview Session', type: 'form', model: 'WebPreviewSession', edit: true,
      fields: {
        sandboxId: { type: 'many2one', string: 'Sandbox', required: true, relation: 'web_sandboxes' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        channelId: { type: 'string', string: 'Channel' },
        status: { type: 'enum', string: 'Status' },
        lastActivityAt: { type: 'datetime', string: 'Last Activity' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['sandboxId', 'pageId', 'userId', 'status'] }
        ],
        tabs: [
          { name: 'Channel', groups: [
            { string: 'Realtime Channel', columns: 1, fields: ['channelId', 'lastActivityAt'] },
          ]},
          { name: 'Scope', groups: [
            { string: 'Ownership', columns: 2, fields: ['projectId', 'companyId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
