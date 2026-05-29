import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Projects',
    code: 'projects_main',
    icon: 'folder-kanban',
    sequence: 10,
    children: [
      { name: 'Pipeline',     code: 'projects_pipeline',   model: 'Project',          view_id: 'project.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 10 },
      { name: 'All projects', code: 'projects_all',        model: 'Project',          view_type: 'list',         icon: 'folder',        sequence: 20 },
      { name: 'Sprints',      code: 'projects_sprints',    model: 'ProjectSprint',    view_type: 'list',         icon: 'rocket',        sequence: 25 },
      { name: 'Milestones',   code: 'projects_milestones', model: 'ProjectMilestone', view_type: 'list',         icon: 'flag',          sequence: 30 },
      { name: 'Tasks',        code: 'projects_tasks',      model: 'ProjectTask',      view_type: 'list',         icon: 'check-square',  sequence: 40 },
      { name: 'My tasks',     code: 'projects_my_tasks',   model: 'ProjectTask',      view_id: 'projecttask.kanban', view_type: 'kanban', icon: 'inbox',     sequence: 50 },
    ],
  },
  {
    name: 'Status & Reporting',
    code: 'projects_status',
    icon: 'activity',
    sequence: 15,
    children: [
      { name: 'Updates',  code: 'projects_updates',  model: 'ProjectUpdate', view_type: 'list', icon: 'megaphone',  sequence: 10 },
      { name: 'Comments', code: 'projects_comments', model: 'ProjectTaskComment', view_type: 'list', icon: 'message-circle', sequence: 20 },
    ],
  },
  {
    name: 'Governance',
    code: 'projects_governance',
    icon: 'shield',
    sequence: 20,
    children: [
      { name: 'Risks',        code: 'projects_risks',     model: 'ProjectRisk',     view_type: 'list', icon: 'alert-triangle', sequence: 10 },
      { name: 'Documents',    code: 'projects_documents', model: 'ProjectDocument', view_type: 'list', icon: 'file-text',      sequence: 20 },
      { name: 'Expenses',     code: 'projects_expenses',  model: 'ProjectExpense',  view_type: 'list', icon: 'wallet',         sequence: 30 },
      { name: 'Dependencies', code: 'projects_deps',      model: 'ProjectTaskDependency', view_type: 'list', icon: 'git-branch', sequence: 40 },
      { name: 'Collaborators',code: 'projects_collaborators', model: 'ProjectCollaborator', view_type: 'list', icon: 'user-plus', sequence: 50 },
    ],
  },
  {
    name: 'Financials',
    code: 'projects_financials',
    icon: 'banknote',
    sequence: 25,
    children: [
      { name: 'Budgets',      code: 'projects_budgets',      model: 'ProjectBudget',     view_type: 'list', icon: 'piggy-bank', sequence: 10 },
      { name: 'Budget lines', code: 'projects_budget_lines', model: 'ProjectBudgetLine', view_type: 'list', icon: 'list',       sequence: 20 },
    ],
  },
  {
    name: 'Team',
    code: 'projects_team',
    icon: 'users',
    sequence: 30,
    children: [
      { name: 'Members', code: 'projects_members', model: 'ProjectMember', view_type: 'list', icon: 'users', sequence: 10 },
    ],
  },
  {
    name: 'Templates',
    code: 'projects_templates',
    icon: 'layout-template',
    sequence: 40,
    children: [
      { name: 'Template gallery', code: 'projects_template_gallery', model: 'ProjectTemplate', view_id: 'projecttemplate.kanban', view_type: 'kanban', icon: 'sparkles', sequence: 10 },
      { name: 'All templates',    code: 'projects_template_list',    model: 'ProjectTemplate', view_type: 'list', icon: 'list', sequence: 20 },
      { name: 'Template tasks',   code: 'projects_template_tasks',   model: 'ProjectTemplateTask', view_type: 'list', icon: 'check-square', sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'projects_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Stages',          code: 'projects_stages',          model: 'ProjectStage',         view_type: 'list', icon: 'columns',         sequence: 10 },
      { name: 'Tags',            code: 'projects_tags',            model: 'ProjectTag',           view_type: 'list', icon: 'tag',             sequence: 20 },
      { name: 'Personal stages', code: 'projects_personal_stages', model: 'ProjectPersonalStage', view_type: 'list', icon: 'user',            sequence: 30 },
      { name: 'Recurrences',     code: 'projects_recurrences',     model: 'ProjectTaskRecurrence',view_type: 'list', icon: 'refresh-ccw',     sequence: 40 },
    ],
  },
]
