export const artifactViews = [
  {
    id: 'builderartifact.list', name: 'Artifacts', model: 'BuilderArtifact', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'builderartifact.list', name: 'Artifacts', type: 'list', model: 'BuilderArtifact',
      fields: {
        name: { type: 'string', string: 'Name' },
        artifactType: { type: 'enum', string: 'Type', widget: 'badge' },
        filePath: { type: 'string', string: 'File Path' },
        language: { type: 'string', string: 'Language' },
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        version: { type: 'integer', string: 'Version' },
        isValid: { type: 'boolean', string: 'Valid' },
        isWritten: { type: 'boolean', string: 'Written' },
      },
      search: true, create: false, edit: true, delete: true,
      filters: [
        { id: 'valid', name: 'Valid', domain: [['isValid', '=', true]], default: true },
        { id: 'written', name: 'Written to Disk', domain: [['isWritten', '=', true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 20,
    }
  },
  {
    id: 'builderartifact.form', name: 'Artifact', model: 'BuilderArtifact', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'builderartifact.form', name: 'Artifact', type: 'form', model: 'BuilderArtifact', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        artifactType: { type: 'enum', string: 'Type', required: true },
        filePath: { type: 'string', string: 'File Path', required: true },
        content: { type: 'text', string: 'Content', required: true },
        language: { type: 'string', string: 'Language' },
        projectId: { type: 'many2one', string: 'Project', relation: 'builder_projects' },
        conversationId: { type: 'many2one', string: 'Conversation', relation: 'builder_conversations' },
        version: { type: 'integer', string: 'Version', readonly: true },
        previousContent: { type: 'text', string: 'Previous Content', readonly: true },
        isValid: { type: 'boolean', string: 'Valid' },
        validationErrors: { type: 'json', string: 'Validation Errors', readonly: true },
        isWritten: { type: 'boolean', string: 'Written to Disk', readonly: true },
        writtenAt: { type: 'datetime', string: 'Written At', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'artifactType', 'filePath', 'language', 'projectId', 'conversationId'] }
        ],
        tabs: [
          { name: 'Code', groups: [
            { columns: 1, fields: ['content'] },
          ]},
          { name: 'Status', groups: [
            { string: 'Validation', columns: 2, fields: ['isValid', 'validationErrors'] },
            { string: 'Deployment', columns: 2, fields: ['isWritten', 'writtenAt', 'version'] },
          ]},
          { name: 'History', groups: [
            { string: 'Previous Version', columns: 1, fields: ['previousContent'] },
          ]},
        ],
      },
    }
  },
]
