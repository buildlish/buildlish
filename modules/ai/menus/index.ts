import type { MenuDefinition } from '@buildlish/core'

/**
 * AI app menus — the operator-facing surfaces for the harness.
 * Each entry maps to a registered model so the auto-API + generic
 * list/form views render without per-screen code.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'AI',
    code: 'ai_root',
    icon: 'brain-circuit',
    sequence: 10,
    children: [
      {
        // Points at LlmProvider — the AI module's own provider model,
        // which ships list+form views in ai/views/index.ts. The richer
        // BuilderProvider view from the builder module is an optional
        // upgrade; surfacing it here would couple the AI app's boot
        // path to the builder module being installed and seeded.
        name: 'Providers',
        code: 'ai_providers',
        icon: 'plug',
        sequence: 10,
        model: 'llm_providers',
        view_type: 'list',
      },
      {
        name: 'Credentials',
        code: 'ai_credentials',
        icon: 'key-round',
        sequence: 20,
        model: 'llm_credentials',
        view_type: 'list',
      },
      {
        name: 'Skills',
        code: 'ai_skills',
        icon: 'wand-sparkles',
        sequence: 30,
        model: 'ai_skills',
        view_type: 'list',
      },
      {
        name: 'Agents',
        code: 'ai_agents',
        icon: 'bot',
        sequence: 40,
        model: 'ai_agents',
        view_type: 'list',
      },
      {
        name: 'Policies',
        code: 'ai_policies',
        icon: 'shield-check',
        sequence: 50,
        model: 'ai_policies',
        view_type: 'list',
      },
      {
        name: 'Runs',
        code: 'ai_runs',
        icon: 'play-circle',
        sequence: 60,
        model: 'ai_runs',
        view_type: 'list',
      },
      {
        name: 'Tool grants',
        code: 'ai_tool_grants',
        icon: 'list-checks',
        sequence: 70,
        model: 'ai_tool_grants',
        view_type: 'list',
      },
      {
        name: 'Budgets',
        code: 'ai_budgets',
        icon: 'wallet',
        sequence: 80,
        model: 'ai_budgets',
        view_type: 'list',
      },
    ],
  },
]

export default menus
