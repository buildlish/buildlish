import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Workflows',
    code: 'workflow_main',
    icon: 'workflow',
    sequence: 10,
    metadata: { defaultOpen: true },
    children: [
      { name: 'Workflow Editor', code: 'workflow_editor', icon: 'pen-tool', sequence: 0, metadata: { component: 'workflow_editor', fullPage: true } },
      { name: 'All Workflows', code: 'workflow_list', model: 'Workflow', view_id: 'workflow.list', view_type: 'list', icon: 'git-branch', sequence: 1 },
      { name: 'Templates', code: 'workflow_templates', model: 'WorkflowTemplate', view_id: 'workflow_template.list', view_type: 'list', icon: 'layout-template', sequence: 2 },
      { name: 'Executions', code: 'workflow_executions', model: 'WorkflowExecution', view_id: 'workflow_execution.list', view_type: 'list', icon: 'play-circle', sequence: 3 },
      { name: 'My Approvals', code: 'workflow_approvals_inbox', model: 'WorkflowApproval', view_id: 'workflow_approval.list', view_type: 'list', icon: 'inbox', sequence: 4 },
      { name: 'Audit Trail', code: 'workflow_audit', model: 'WorkflowAuditEvent', view_id: 'workflow_audit_event.list', view_type: 'list', icon: 'shield-check', sequence: 5 },
    ],
  },
  {
    name: 'Security',
    code: 'workflow_security',
    icon: 'shield',
    sequence: 20,
    children: [
      { name: 'Credentials', code: 'workflow_credentials', model: 'WorkflowCredential', view_id: 'workflow_credential.list', view_type: 'list', icon: 'key', sequence: 1 },
    ],
  },
]
