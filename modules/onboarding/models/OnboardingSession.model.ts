import { BaseModel, Model } from '@buildlish/core'

/**
 * OnboardingSession — one conversation between a user and the
 * AI consultant. Holds the cursor (which phase we're in), the
 * profile being built, and the plan being proposed.
 *
 * Phases:
 *   greeting     — "Tell me about your business."
 *   discovery    — open questions about industry, locale, products.
 *   deep_dive    — narrows on sub-segment, scale, current pains.
 *   recipe_match — picks closest BusinessRecipe(s) and shows them.
 *   plan_review  — operator reviews the generated ConfigurationPlan.
 *   provisioning — TenantProvisioner is applying the plan.
 *   tour         — guides user through their first task.
 *   complete     — done; consultant can be re-opened any time for adjustments.
 */
@Model({
  tableName: 'onboarding_sessions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class OnboardingSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    businessProfileId: {
      type: 'uuid',
      reference: { table: 'business_profiles', field: 'id', onDelete: 'CASCADE' },
    },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },

    phase: {
      type: 'enum',
      enumName: 'onboard_phase_enum',
      enum: ['greeting', 'discovery', 'deep_dive', 'recipe_match', 'plan_review', 'provisioning', 'tour', 'complete', 'paused'],
      default: 'greeting',
    },

    // Conversation memory — last summary the agent wrote about the
    // user's situation. Carried across turns so the LLM has context
    // without re-reading every message.
    contextSummary: { type: 'text' },

    // Matched recipes (top 3) and chosen one
    candidateRecipeIds: { type: 'jsonb', default: [] },
    chosenRecipeId: { type: 'uuid', reference: { table: 'business_recipes', field: 'id' } },

    // Proposed plan
    currentPlanId: { type: 'uuid', reference: { table: 'configuration_plans', field: 'id' } },

    // Tour cursor — which step the user is on
    activeTourCode: { type: 'string', length: 100 },
    activeTourStep: { type: 'integer', default: 0 },

    // Stats
    messageCount: { type: 'integer', default: 0 },
    totalTokens: { type: 'integer', default: 0 },
    startedAt: { type: 'datetime', default: 'CURRENT_TIMESTAMP' },
    completedAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['userId', 'phase'] },
    { columns: ['businessProfileId'] },
    { columns: ['phase'] },
  ]
}
