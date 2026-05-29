import type { MenuDefinition } from '@buildlish/core'

/**
 * Integrations app menu.
 *
 *   Integrations              ← list of configured flows
 *   Captures                  ← HAR files awaiting analysis
 *   Activity > Runs           ← every IntegrationRun, latest first
 */
export const menus: MenuDefinition[] = [
  {
    name: 'Integrations',
    code: 'integrations_menu_group',
    icon: 'plug-2',
    sequence: 60,
    children: [
      {
        name: 'Flows',
        code: 'integration_flows_list',
        model: 'IntegrationFlow',
        view_type: 'list',
        icon: 'plug',
        sequence: 10,
      },
      {
        name: 'Captures',
        code: 'integration_captures',
        model: 'CapturedHar',
        view_type: 'list',
        icon: 'upload',
        sequence: 20,
      },
      {
        name: 'Activity',
        code: 'integration_activity_group',
        type: 'group',
        icon: 'activity',
        sequence: 30,
        children: [
          {
            name: 'Runs',
            code: 'integration_flow_runs_list',
            model: 'IntegrationFlowRun',
            view_type: 'list',
            icon: 'history',
            sequence: 10,
          },
          {
            name: 'Steps',
            code: 'integration_flow_steps_list',
            model: 'IntegrationFlowStep',
            view_type: 'list',
            icon: 'list-tree',
            sequence: 20,
          },
        ],
      },
    ],
  },
]
