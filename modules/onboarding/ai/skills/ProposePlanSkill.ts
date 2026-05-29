import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.propose_plan — synthesise a ConfigurationPlan from a
 * chosen recipe + profile. Does NOT apply it; the user must approve
 * via the `apply_plan` tool.
 *
 * Stores the plan as a `configuration_plans` row in 'draft' state and
 * returns its id so the chat UI can render a plan-diff card.
 */
export default class ProposePlanSkill extends BaseSkill {
  readonly name = 'onboarding.propose_plan'
  readonly description = 'Generate a draft ConfigurationPlan from the chosen recipe + business profile. The user must approve before it is applied.'
  readonly inputSchema = {
    type: 'object',
    required: ['profileId', 'recipeId'],
    properties: {
      profileId: { type: 'string' },
      recipeId: { type: 'string' },
      sessionId: { type: 'string', description: 'Optional onboarding session id to link the plan to' },
      parameterOverrides: { type: 'object', description: 'Per-workflow-template parameter overrides keyed by template code' },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const { BusinessProfile } = await import('../../models/BusinessProfile.model')
    const { BusinessRecipe } = await import('../../models/BusinessRecipe.model')
    const { ConfigurationPlan } = await import('../../models/ConfigurationPlan.model')

    const profile: any = await BusinessProfile.findById(input.profileId)
    const recipe: any = await BusinessRecipe.findById(input.recipeId)
    if (!profile) return { success: false, error: 'profile not found' }
    if (!recipe) return { success: false, error: 'recipe not found' }

    const steps: any[] = []

    // 1. Localization first — affects how subsequent steps interpret currency/tax
    const loc = recipe.localizationOverrides || {}
    if (loc.currency || profile.currency || loc.vatRate !== undefined) {
      steps.push({
        kind: 'apply_localization',
        params: {
          currency: profile.currency || loc.currency,
          vatRate: profile.vatRate ?? loc.vatRate,
          calendar: profile.calendar || loc.calendar || 'gregorian',
          einvoicingScheme: profile.einvoicingScheme || loc.einvoicingScheme,
          textDirection: profile.textDirection || loc.textDirection || 'ltr',
          locale: profile.locale || loc.locale,
          countryCode: profile.countryCode,
        },
        status: 'pending',
      })
    }

    // 2. Modules
    for (const m of recipe.modules || []) {
      steps.push({
        kind: 'enable_module',
        params: { code: m.code, reason: m.reason || `Required for ${recipe.name}` },
        status: 'pending',
      })
    }

    // 3. Workflow templates
    const overrides = input.parameterOverrides || {}
    for (const w of recipe.workflowTemplates || []) {
      steps.push({
        kind: 'install_workflow',
        params: {
          templateCode: w.templateCode,
          workflowCode: w.workflowCode || `${recipe.code}_${w.templateCode}`.replace(/[^a-z0-9_]/gi, '_').toLowerCase(),
          workflowName: w.workflowName || w.templateCode,
          parameters: { ...(w.parameters || {}), ...(overrides[w.templateCode] || {}) },
          autoActivate: w.autoActivate !== false,
        },
        status: 'pending',
      })
    }

    // 4. Surfaced models
    for (const s of recipe.surfacedModels || []) {
      steps.push({ kind: 'surface_model', params: s, status: 'pending' })
    }

    // 5. Pinned reports
    for (const r of recipe.pinnedReports || []) {
      steps.push({ kind: 'pin_report', params: r, status: 'pending' })
    }

    // 6. Sample data
    for (const s of recipe.sampleData || []) {
      steps.push({ kind: 'seed_sample_data', params: s, status: 'pending' })
    }

    // 7. Tours
    for (const code of recipe.tourCodes || []) {
      steps.push({ kind: 'enroll_tour', params: { tourCode: code }, status: 'pending' })
    }

    const summary = [
      `${recipe.name} — ${profile.name || 'unnamed business'}`,
      `${(recipe.modules || []).length} module(s), ${(recipe.workflowTemplates || []).length} workflow(s), ${(recipe.tourCodes || []).length} tour(s).`,
      profile.countryCode ? `Localized for ${profile.countryCode}.` : null,
    ].filter(Boolean).join('\n')

    const plan: any = await ConfigurationPlan.create({
      businessProfileId: profile.id,
      sessionId: input.sessionId || null,
      sourceRecipeIds: [recipe.id],
      steps,
      stepsTotal: steps.length,
      profileSnapshot: { ...profile },
      status: 'draft',
      summary,
    })

    return {
      success: true,
      output: {
        planId: plan.id,
        stepsTotal: steps.length,
        summary,
        recipeName: recipe.name,
        stepsByKind: groupBy(steps, 'kind'),
      },
    }
  }
}

function groupBy<T>(arr: T[], key: keyof T): Record<string, number> {
  const out: Record<string, number> = {}
  for (const x of arr) {
    const k = String((x as any)[key])
    out[k] = (out[k] || 0) + 1
  }
  return out
}
