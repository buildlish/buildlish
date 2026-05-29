export const environmentViews = [
  {
    id: 'environment.list', name: 'Environments', model: 'Environment', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'environment.list', name: 'Environments', type: 'list', model: 'Environment',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['kind', 'name'],
      fields: {
        name:           { type: 'string',  string: 'Name' },
        slug:           { type: 'string',  string: 'Slug' },
        workspaceId:    { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        kind:           { type: 'enum',    string: 'Kind' },
        tier:           { type: 'enum',    string: 'Tier' },
        status:         { type: 'enum',    string: 'Status' },
        region:         { type: 'string',  string: 'Region' },
        publicHost:     { type: 'string',  string: 'Host' },
        lastDeployedAt: { type: 'datetime', string: 'Last deployed' },
      },
      filters: [
        { id: 'running', name: 'Running', domain: [['status', '=', 'running']] },
        { id: 'failed',  name: 'Failed',  domain: [['status', '=', 'failed']] },
        { id: 'prod',    name: 'Production', domain: [['kind', '=', 'production']] },
      ],
    },
  },
  {
    id: 'environment.form', name: 'Environment', model: 'Environment', type: 'form', module: 'platform', is_default: true,
    definition: {
      id: 'environment.form', name: 'Environment', type: 'form', model: 'Environment', edit: true,
      fields: {
        name:        { type: 'string',   string: 'Name', required: true },
        slug:        { type: 'string',   string: 'Slug', required: true },
        workspaceId: { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces', required: true },
        kind:        { type: 'enum',     string: 'Kind' },
        tier:        { type: 'enum',     string: 'Tier' },
        region:      { type: 'string',   string: 'Region' },
        status:      { type: 'enum',     string: 'Status' },
        publicHost:  { type: 'string',   string: 'Public host' },
        runtimeUrl:  { type: 'string',   string: 'Runtime URL' },
        activeDeploymentId: { type: 'many2one', string: 'Active deployment', reference: 'platform_deployments' },
        settings:    { type: 'json',     string: 'Settings' },
        metadata:    { type: 'json',     string: 'Metadata' },
      },
      layout: {
        header: [{ columns: 3, fields: ['name', 'slug', 'workspaceId', 'kind', 'tier', 'status'] }],
        tabs: [
          { name: 'Runtime', groups: [{ columns: 2, fields: ['publicHost', 'runtimeUrl', 'region', 'activeDeploymentId'] }] },
          { name: 'Config',  groups: [{ columns: 1, fields: ['settings', 'metadata'] }] },
        ],
      },
    },
  },
]

export const deploymentViews = [
  {
    id: 'deployment.list', name: 'Deployments', model: 'Deployment', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'deployment.list', name: 'Deployments', type: 'list', model: 'Deployment',
      search: true, create: false, edit: false, delete: false,
      orderBy: ['createdAt'],
      fields: {
        sequence:      { type: 'integer',  string: '#' },
        environmentId: { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        status:        { type: 'enum',     string: 'Status' },
        source:        { type: 'enum',     string: 'Source' },
        trigger:       { type: 'enum',     string: 'Trigger' },
        commitSha:     { type: 'string',   string: 'Commit' },
        durationMs:    { type: 'integer',  string: 'Duration (ms)' },
        finishedAt:    { type: 'datetime', string: 'Finished' },
      },
      filters: [
        { id: 'succeeded', name: 'Succeeded', domain: [['status', '=', 'succeeded']] },
        { id: 'failed',    name: 'Failed',    domain: [['status', '=', 'failed']] },
        { id: 'in_flight', name: 'In flight', domain: [['status', 'in', ['queued','building','migrating','rolling_out']]] },
      ],
    },
  },
  {
    id: 'deployment.form', name: 'Deployment', model: 'Deployment', type: 'form', module: 'platform', is_default: true,
    definition: {
      id: 'deployment.form', name: 'Deployment', type: 'form', model: 'Deployment', edit: false,
      fields: {
        sequence:       { type: 'integer',  string: '#' },
        environmentId:  { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        status:         { type: 'enum',     string: 'Status' },
        source:         { type: 'enum',     string: 'Source' },
        trigger:        { type: 'enum',     string: 'Trigger' },
        moduleVersions: { type: 'json',     string: 'Module versions' },
        runtimeImage:   { type: 'string',   string: 'Runtime image' },
        commitSha:      { type: 'string',   string: 'Commit SHA' },
        startedAt:      { type: 'datetime', string: 'Started' },
        finishedAt:     { type: 'datetime', string: 'Finished' },
        durationMs:     { type: 'integer',  string: 'Duration (ms)' },
        buildLog:       { type: 'text',     string: 'Build log' },
        migrationLog:   { type: 'text',     string: 'Migration log' },
        rolloutLog:     { type: 'text',     string: 'Rollout log' },
      },
      layout: {
        header: [{ columns: 3, fields: ['sequence', 'environmentId', 'status', 'source', 'trigger'] }],
        tabs: [
          { name: 'Artifact', groups: [{ columns: 2, fields: ['runtimeImage', 'commitSha', 'moduleVersions'] }] },
          { name: 'Timing',   groups: [{ columns: 3, fields: ['startedAt', 'finishedAt', 'durationMs'] }] },
          { name: 'Logs',     groups: [{ columns: 1, fields: ['buildLog', 'migrationLog', 'rolloutLog'] }] },
        ],
      },
    },
  },
]

export const moduleInstallViews = [
  {
    id: 'module_install.list', name: 'Module installs', model: 'ModuleInstall', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'module_install.list', name: 'Module installs', type: 'list', model: 'ModuleInstall',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['moduleCode'],
      fields: {
        moduleCode:       { type: 'string',  string: 'Module' },
        environmentId:    { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        targetVersion:    { type: 'string',  string: 'Target' },
        installedVersion: { type: 'string',  string: 'Installed' },
        status:           { type: 'enum',    string: 'Status' },
        autoUpdate:       { type: 'boolean', string: 'Auto-update' },
        installedAt:      { type: 'datetime', string: 'Installed at' },
      },
    },
  },
]
