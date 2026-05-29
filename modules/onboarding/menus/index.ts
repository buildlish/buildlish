import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Onboarding',
    code: 'onboarding_main',
    icon: 'compass',
    sequence: 5,
    metadata: { defaultOpen: false },
    children: [
      {
        name: 'Talk to the consultant',
        code: 'onboarding_consult',
        icon: 'message-square',
        sequence: 0,
        metadata: { component: 'onboarding_consult', fullPage: true },
      },
      { name: 'Business profiles', code: 'onboarding_profiles', model: 'BusinessProfile', view_id: 'business_profile.list', view_type: 'list', icon: 'user-circle', sequence: 1 },
      { name: 'Configuration plans', code: 'onboarding_plans', model: 'ConfigurationPlan', view_id: 'configuration_plan.list', view_type: 'list', icon: 'list-checks', sequence: 2 },
      { name: 'Recipes', code: 'onboarding_recipes', model: 'BusinessRecipe', view_id: 'business_recipe.list', view_type: 'list', icon: 'book-open', sequence: 3 },
      { name: 'UI tours', code: 'onboarding_tours', model: 'UiTour', view_id: 'ui_tour.list', view_type: 'list', icon: 'route', sequence: 4 },
      { name: 'Sessions', code: 'onboarding_sessions', model: 'OnboardingSession', view_id: 'onboarding_session.list', view_type: 'list', icon: 'history', sequence: 5 },
    ],
  },
]
