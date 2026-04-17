/**
 * Server actions for the Apps module.
 * Seeded into the `actions` table by ModuleLoader on startup.
 * Each action references a static method on the model class.
 */
export const actions = [
  {
    name: 'Install',
    code: 'install_module',
    type: 'server',
    model: 'modules',
    method: 'actionInstall',
    confirm: 'Are you sure you want to install this module?',
    multi: false,
    states: ['available'],
    stateField: 'status',
    icon: 'download',
    sequence: 10,
    isActive: true,
  },
  {
    name: 'Upgrade',
    code: 'upgrade_module',
    type: 'server',
    model: 'modules',
    method: 'actionUpgrade',
    multi: true,
    states: ['installed'],
    stateField: 'status',
    icon: 'refresh',
    sequence: 20,
    isActive: true,
  },
  {
    name: 'Reload All Modules',
    code: 'reload_all',
    type: 'server',
    model: 'modules',
    method: 'actionReloadAll',
    confirm: 'This will discover new modules and re-seed all existing modules. Continue?',
    multi: true,
    icon: 'zap',
    sequence: 30,
    isActive: true,
  },
]
