/**
 * Workspace role catalog. Mirrors the WorkspaceMember.role enum and
 * gives the UI a place to read role labels, descriptions, and the
 * granular permission strings each role grants.
 *
 * Edits here propagate to all installs (noupdate=false). Custom roles
 * (e.g. per-tenant "Auditor") get added directly to this table — the
 * role enum stays as the coarse default.
 */
export default {
  model: 'platform_workspace_role_catalog',
  noupdate: false,
  records: [
    {
      xmlid: 'platform.role_owner',
      code: 'owner',
      name: 'Owner',
      description: 'Full control. Single owner per workspace; transferable.',
      permissions: ['workspace:*', 'environment:*', 'billing:*', 'member:*', 'apikey:*'],
      sequence: 10,
    },
    {
      xmlid: 'platform.role_admin',
      code: 'admin',
      name: 'Admin',
      description: 'Everything except deleting the workspace and changing the owner.',
      permissions: ['environment:*', 'member:*', 'apikey:*', 'billing:read', 'workspace:update'],
      sequence: 20,
    },
    {
      xmlid: 'platform.role_developer',
      code: 'developer',
      name: 'Developer',
      description: 'Build and deploy. Scope to specific environments via environmentScopes.',
      permissions: ['environment:read', 'environment:update', 'deployment:*', 'apikey:create', 'apikey:read'],
      sequence: 30,
    },
    {
      xmlid: 'platform.role_billing',
      code: 'billing',
      name: 'Billing',
      description: 'Manage payment methods, view invoices, change the plan. No code access.',
      permissions: ['billing:*', 'workspace:read', 'environment:read'],
      sequence: 40,
    },
    {
      xmlid: 'platform.role_viewer',
      code: 'viewer',
      name: 'Viewer',
      description: 'Read-only.',
      permissions: ['workspace:read', 'environment:read', 'deployment:read'],
      sequence: 50,
    },
  ],
}
