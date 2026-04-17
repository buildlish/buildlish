import type { MenuDefinition } from '@buildlish/core'

/**
 * Maker menus — Data management only.
 * Visual editing is handled by Studio Mode (in the web module).
 * These menus appear under the Settings/base app for admin access.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Customization',
    code: 'maker_customization_group',
    icon: 'wand-sparkles',
    sequence: 80,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Custom Models', code: 'maker_models_list', model: 'MakerModel', view_id: 'makermodel.list', view_type: 'list', icon: 'table-2', sequence: 1 },
      { name: 'Custom Fields', code: 'maker_fields_list', model: 'MakerField', view_id: 'makerfield.list', view_type: 'list', icon: 'columns-3', sequence: 2 },
      { name: 'Automations', code: 'maker_automations_list', model: 'MakerAutomation', view_id: 'makerautomation.list', view_type: 'list', icon: 'zap', sequence: 3 },
      { name: 'Change History', code: 'maker_customizations_list', model: 'MakerCustomization', view_id: 'makercustomization.list', view_type: 'list', icon: 'history', sequence: 4 },
    ],
  },
]
