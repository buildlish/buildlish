import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Learning',
    code: 'hrlearn_main',
    icon: 'graduation-cap',
    sequence: 10,
    children: [
      { name: 'My learning',     code: 'hrlearn_my',          model: 'LearningEnrollment', view_type: 'kanban', icon: 'play-circle',  sequence: 10 },
      { name: 'Catalog',         code: 'hrlearn_catalog',     model: 'Course',             view_type: 'kanban', icon: 'book-open',    sequence: 20 },
      { name: 'Courses',         code: 'hrlearn_courses',     model: 'Course',             view_type: 'list',   icon: 'list',         sequence: 30 },
      { name: 'Learning paths',  code: 'hrlearn_paths',       model: 'LearningPath',       view_type: 'kanban', icon: 'route',        sequence: 40 },
      { name: 'All enrollments', code: 'hrlearn_enrollments', model: 'LearningEnrollment', view_type: 'list',   icon: 'users',        sequence: 50 },
      { name: 'Records',         code: 'hrlearn_records',     model: 'LearningRecord',     view_type: 'list',   icon: 'history',      sequence: 60 },
    ],
  },
  {
    name: 'Certifications',
    code: 'hrlearn_certs',
    icon: 'award',
    sequence: 20,
    children: [
      { name: 'My certifications', code: 'hrlearn_my_certs',  model: 'EmployeeCertification', view_type: 'list', icon: 'badge-check', sequence: 10 },
      { name: 'All certifications',code: 'hrlearn_all_certs', model: 'EmployeeCertification', view_type: 'kanban', icon: 'users',     sequence: 20 },
      { name: 'Certification catalog', code: 'hrlearn_cert_catalog', model: 'Certification',  view_type: 'list', icon: 'book-open',  sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrlearn_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Categories',    code: 'hrlearn_cats',    model: 'CourseCategory', view_type: 'list', icon: 'tag',  sequence: 10 },
      { name: 'Course modules',code: 'hrlearn_modules', model: 'CourseModule',   view_type: 'list', icon: 'list', sequence: 20 },
    ],
  },
]
