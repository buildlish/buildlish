/**
 * Seed the "project_client" persona — routes invited customers/stakeholders
 * to the ProjectPortalShell at login.
 */
export default {
  model: 'personas',
  noupdate: true,
  records: [
    {
      xmlid: 'project_portal.persona_project_client',
      code: 'project_client',
      name: 'Project client',
      description: 'External customers, partners, and stakeholders invited into a project portal. Sees only the projects they collaborate on.',
      shellCode: 'project-portal',
      defaultRoute: '/portal/projects',
      icon: 'panel-left',
      color: '#7c3aed',
      matchRules: [
        ['user.type', '=', 'portal'],
        ['user.tags', 'in', ['project_client']],
      ],
      priority: 100,
      isActive: true,
      metadata: {
        themeOverride: 'portal-default',
        hideInternalMenus: true,
      },
    },
  ],
}
