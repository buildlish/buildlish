import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Projects',
    code: 'web_projects',
    icon: 'folder-kanban',
    sequence: 5,
    model: 'WebProject',
    view_id: 'webproject.list',
    view_type: 'list',
  },
  {
    name: 'Content',
    code: 'website_content',
    icon: 'file-text',
    sequence: 10,
    metadata: { defaultOpen: true },
    children: [
      { name: 'Pages', code: 'web_pages', model: 'WebPage', view_id: 'webpage.list', view_type: 'list', icon: 'layout', sequence: 1 },
      { name: 'Blocks', code: 'web_blocks', model: 'WebBlock', view_id: 'webblock.list', view_type: 'list', icon: 'puzzle', sequence: 2 },
      { name: 'Media', code: 'web_media', model: 'WebMedia', view_id: 'webmedia.list', view_type: 'list', icon: 'image', sequence: 3 },
    ],
  },
  {
    name: 'Design',
    code: 'website_design',
    icon: 'palette',
    sequence: 20,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Themes', code: 'web_themes', model: 'WebTheme', view_id: 'webtheme.list', view_type: 'list', icon: 'paintbrush', sequence: 1 },
      { name: 'Navigation', code: 'web_navigations', model: 'WebNavigation', view_id: 'webnavigation.list', view_type: 'list', icon: 'navigation', sequence: 2 },
    ],
  },
  {
    name: 'Engagement',
    code: 'website_engagement',
    icon: 'message-square',
    sequence: 30,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Forms', code: 'web_forms', model: 'WebForm', view_id: 'webform.list', view_type: 'list', icon: 'clipboard-list', sequence: 1 },
      { name: 'Submissions', code: 'web_form_submissions', model: 'WebFormSubmission', view_id: 'webformsubmission.list', view_type: 'list', icon: 'inbox', sequence: 2 },
    ],
  },
  {
    name: 'Configuration',
    code: 'website_config',
    icon: 'settings',
    sequence: 40,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Domains', code: 'web_domains', model: 'WebDomain', view_id: 'webdomain.list', view_type: 'list', icon: 'link', sequence: 1 },
    ],
  },
]
