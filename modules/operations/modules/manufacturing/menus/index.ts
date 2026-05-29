import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'mfg.menu.production',
    code: 'mfg_production',
    icon: 'factory',
    sequence: 200,
    children: [
      { name: 'mfg.menu.runs',         code: 'mfg_runs',         model: 'ProductionRun',     view_type: 'list', icon: 'play-circle',  sequence: 10 },
      { name: 'mfg.menu.runs_board',   code: 'mfg_runs_board',   model: 'ProductionRun',     view_id: 'productionrun.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'mfg.menu.run_steps',    code: 'mfg_run_steps',    model: 'ProductionRunStep', view_type: 'list', icon: 'list-checks',  sequence: 20 },
      { name: 'mfg.menu.consumption',  code: 'mfg_consumption',  model: 'ProductionRunConsumption', view_type: 'list', icon: 'package-minus', sequence: 30 },
      { name: 'mfg.menu.subcontracts', code: 'mfg_subcontracts', model: 'SubcontractRun',    view_type: 'list', icon: 'handshake',    sequence: 40 },
    ],
  },
  {
    name: 'mfg.menu.recipes',
    code: 'mfg_recipes',
    icon: 'utensils',
    sequence: 210,
    children: [
      { name: 'mfg.menu.recipes_list',     code: 'mfg_recipes_list',  model: 'Recipe',           view_type: 'list',   icon: 'file-text', sequence: 10 },
      { name: 'mfg.menu.recipes_board',    code: 'mfg_recipes_board', model: 'Recipe',           view_id: 'recipe.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'mfg.menu.recipe_lines',     code: 'mfg_recipe_lines',  model: 'RecipeLine',       view_type: 'list',   icon: 'list',      sequence: 20 },
      { name: 'mfg.menu.byproducts',       code: 'mfg_byproducts',    model: 'RecipeByproduct',  view_type: 'list',   icon: 'split',     sequence: 30 },
      { name: 'mfg.menu.operations',       code: 'mfg_operations',    model: 'OperationStep',    view_type: 'list',   icon: 'wrench',    sequence: 40 },
    ],
  },
  {
    name: 'mfg.menu.setup',
    code: 'mfg_setup',
    icon: 'settings-2',
    sequence: 290,
    children: [
      { name: 'mfg.menu.workstations',       code: 'mfg_workstations',       model: 'Workstation', view_type: 'list', icon: 'hard-drive', sequence: 10 },
      { name: 'mfg.menu.workstations_board', code: 'mfg_workstations_board', model: 'Workstation', view_id: 'workstation.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
    ],
  },
]
