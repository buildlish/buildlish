import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Blog',
    code: 'blog_root',
    icon: 'layout-grid',
    sequence: 10,
    metadata: {"defaultOpen":true},
    children: [
      {
        name: 'Blog Categorys',
        code: 'blog_blog_categories',
        icon: 'file-text',
        sequence: 10,
        model: 'BlogCategory',
        view_id: 'blogcategory.list',
        view_type: 'list',
      },
      {
        name: 'Blog Tags',
        code: 'blog_blog_tags',
        icon: 'users',
        sequence: 20,
        model: 'BlogTag',
        view_id: 'blogtag.list',
        view_type: 'list',
      },
    ],
  },
]
