export const credentialViews = [
  {
    id: 'workflow_credential.list', name: 'Credentials', model: 'WorkflowCredential', type: 'list', module: 'workflow', is_default: true,
    definition: {
      id: 'workflow_credential.list', name: 'Credentials', type: 'list', model: 'WorkflowCredential',
      search: true, create: true, edit: true, delete: true,
      fields: {
        name: { type: 'string', string: 'Name' },
        credentialType: { type: 'selection', string: 'Type', selection: [['api_key','API Key'],['oauth2','OAuth2'],['basic_auth','Basic Auth'],['bearer_token','Bearer Token'],['custom_header','Custom Header'],['smtp','SMTP'],['database','Database']] },
        metadata: { type: 'json', string: 'Details' },
      },
      orderBy: ['name'], limit: 50,
    }
  },
]
