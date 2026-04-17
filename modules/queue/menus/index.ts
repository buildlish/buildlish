export const menus = [
  {
    name: 'Queue',
    code: 'queue_group',
    icon: 'layers',
    sequence: 10,
    children: [
      {
        name: 'Jobs',
        code: 'queue_jobs_menu',
        model: 'QueueJob',
        view_type: 'list',
        icon: 'list-todo',
        sequence: 10,
      },
      {
        name: 'Workers',
        code: 'queue_workers_menu',
        model: 'QueueWorker',
        view_type: 'list',
        icon: 'cpu',
        sequence: 20,
      },
    ],
  },
]
