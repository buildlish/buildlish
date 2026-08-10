import type { MenuDefinition } from '@buildlish/core'

/**
 * These leaves inherit into the parent `accounting` app menu — see
 * manifest.json `menus_app: "accounting"`. The primary user surface is
 * the "Review inbox" — a queue over `ai_suggestions` filtered by the
 * user's default `AccCopilotReviewQueue`.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'AI Copilot',
    code: 'acc_copilot',
    icon: 'brain-circuit',
    sequence: 15,
    children: [
      { name: 'Review inbox',    code: 'ac_inbox',    model: 'AiSuggestion',                view_type: 'list',   icon: 'inbox',        sequence: 10 },
      { name: 'By confidence',   code: 'ac_conf',     model: 'AiSuggestion',                view_type: 'kanban', icon: 'gauge',        sequence: 12 },
      { name: 'Queues',          code: 'ac_queues',   model: 'AccCopilotReviewQueue',       view_type: 'list',   icon: 'layout-list',  sequence: 14 },
      { name: 'Applied actions', code: 'ac_applied',  model: 'AccCopilotAppliedAction',     view_type: 'list',   icon: 'check-check',  sequence: 20 },
      { name: 'Runs',            code: 'ac_runs',     model: 'AiRun',                       view_type: 'list',   icon: 'activity',     sequence: 30 },
      { name: 'Learned memory',  code: 'ac_memory',   model: 'AiMemory',                    view_type: 'list',   icon: 'book-open',    sequence: 40 },
    ],
  },
  {
    name: 'Setup',
    code: 'acc_copilot_setup',
    icon: 'settings-2',
    sequence: 95,
    children: [
      { name: 'Actions',           code: 'ac_actions', model: 'AccCopilotAction',            view_type: 'list', icon: 'list-checks',   sequence: 10 },
      { name: 'Auto-apply policies', code: 'ac_pol',   model: 'AccCopilotAutoApplyPolicy',   view_type: 'list', icon: 'shield-check',  sequence: 20 },
      { name: 'Skills',            code: 'ac_skills',  model: 'AiSkill',                     view_type: 'list', icon: 'sparkles',      sequence: 30 },
      { name: 'Agents',            code: 'ac_agents',  model: 'AiAgent',                     view_type: 'list', icon: 'bot',           sequence: 40 },
      { name: 'Policies',          code: 'ac_aipol',   model: 'AiPolicy',                    view_type: 'list', icon: 'shield',        sequence: 50 },
      { name: 'Budgets',           code: 'ac_bdgt',    model: 'AiBudget',                    view_type: 'list', icon: 'wallet',        sequence: 60 },
      { name: 'Tool grants',       code: 'ac_grants',  model: 'AiToolGrant',                 view_type: 'list', icon: 'key',           sequence: 70 },
    ],
  },
]
