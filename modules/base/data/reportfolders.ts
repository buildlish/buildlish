export default {
  model: 'report_folders',
  noupdate: false,
  records: [
    { xmlid: 'folder_admin', name: 'Administration', code: 'admin', icon: 'shield', module: 'base', sequence: 1, isSystem: true },
    { xmlid: 'folder_sales', name: 'Sales Reports', code: 'sales', icon: 'shopping-cart', module: 'sales', sequence: 2, isSystem: true },
    { xmlid: 'folder_master', name: 'Master Data', code: 'master_data', icon: 'database', module: 'base', sequence: 3, isSystem: true },
  ],
}
