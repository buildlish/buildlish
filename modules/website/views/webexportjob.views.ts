export const webexportjobViews = [
  {
    id: 'webexportjob.list', name: 'Export Jobs', model: 'WebExportJob', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webexportjob.list', name: 'Export Jobs', type: 'list', model: 'WebExportJob',
      fields: {
        name: { type: 'string', string: 'Name' },
        exportType: { type: 'enum', string: 'Type', widget: 'badge' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        progress: { type: 'integer', string: 'Progress (%)' },
        pageCount: { type: 'integer', string: 'Pages' },
        componentCount: { type: 'integer', string: 'Components' },
        artifactUrl: { type: 'string', string: 'Artifact URL' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        finishedAt: { type: 'datetime', string: 'Finished' },
      },
      search: true, create: true, edit: false, delete: true,
      filters: [
        { id: 'completed', name: 'Completed', domain: [['status','=','completed']] },
        { id: 'running', name: 'Running', domain: [['status','=','running']] },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['createdAt DESC'], limit: 50,
    }
  },
  {
    id: 'webexportjob.form', name: 'Export Job', model: 'WebExportJob', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webexportjob.form', name: 'Export Job', type: 'form', model: 'WebExportJob', edit: false,
      fields: {
        name: { type: 'string', string: 'Name' },
        exportType: { type: 'enum', string: 'Export Type' },
        options: { type: 'jsonb', string: 'Options' },
        status: { type: 'enum', string: 'Status' },
        progress: { type: 'integer', string: 'Progress (%)' },
        artifactPath: { type: 'string', string: 'Artifact Path' },
        artifactUrl: { type: 'string', string: 'Artifact URL' },
        artifactSizeBytes: { type: 'integer', string: 'Size (bytes)' },
        pageCount: { type: 'integer', string: 'Pages' },
        componentCount: { type: 'integer', string: 'Components' },
        assetCount: { type: 'integer', string: 'Assets' },
        log: { type: 'text', string: 'Log' },
        error: { type: 'text', string: 'Error' },
        queueJobRunId: { type: 'string', string: 'Job Run ID' },
        startedAt: { type: 'datetime', string: 'Started At' },
        finishedAt: { type: 'datetime', string: 'Finished At' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'exportType', 'status', 'progress', 'projectId'] }
        ],
        tabs: [
          { name: 'Artifact', groups: [
            { string: 'Output', columns: 1, fields: ['artifactUrl', 'artifactPath', 'artifactSizeBytes'] },
          ]},
          { name: 'Stats', groups: [
            { string: 'Counts', columns: 3, fields: ['pageCount', 'componentCount', 'assetCount'] },
            { string: 'Timing', columns: 2, fields: ['startedAt', 'finishedAt'] },
            { string: 'Job', columns: 1, fields: ['queueJobRunId'] },
          ]},
          { name: 'Log', groups: [
            { string: 'Build Log', columns: 1, fields: ['log'] },
            { string: 'Error', columns: 1, fields: ['error'] },
          ]},
          { name: 'Options', groups: [
            { string: 'Request Options', columns: 1, fields: ['options'] },
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
