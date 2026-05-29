import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.update_profile — patch the BusinessProfile with whatever
 * the consultant has learned this turn.
 *
 * The skill accepts a sparse patch — any subset of profile fields plus
 * a `knowledgeNote` (free-text fact to append to the running knowledge
 * log). It re-computes `completeness` after writing.
 */
export default class UpdateProfileSkill extends BaseSkill {
  readonly name = 'onboarding.update_profile'
  readonly description = 'Patch the active BusinessProfile with newly learned facts. Call after every meaningful turn.'
  readonly inputSchema = {
    type: 'object',
    required: ['profileId'],
    properties: {
      profileId: { type: 'string', description: 'BusinessProfile id' },
      patch: {
        type: 'object',
        description: 'Sparse patch of profile fields. Any unknown field is ignored.',
      },
      knowledgeNote: {
        type: 'object',
        description: 'Optional fact to append to the running knowledge log.',
        properties: {
          topic: { type: 'string' },
          fact: { type: 'string' },
          source: { type: 'string', default: 'consultant' },
        },
      },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const { BusinessProfile } = await import('../../models/BusinessProfile.model')
    const profile: any = await BusinessProfile.findById(input.profileId)
    if (!profile) return { success: false, error: `BusinessProfile ${input.profileId} not found` }

    const ALLOWED = new Set([
      'name', 'industry', 'niche', 'subSegment', 'countryCode', 'locale',
      'currency', 'timezone', 'calendar', 'textDirection', 'vatRate',
      'einvoicingScheme', 'fiscalYearStart', 'sizeBand', 'employeeCount',
      'monthlyRevenueBand', 'operatesB2B', 'operatesB2C', 'multiBranch',
      'multiCurrency', 'sellsPhysical', 'sellsServices', 'sellsSubscriptions',
      'productCategories', 'brandsCarried', 'primaryGoals', 'painPoints',
      'existingTools',
    ])

    const patch: Record<string, any> = {}
    for (const [k, v] of Object.entries(input.patch || {})) {
      if (ALLOWED.has(k)) patch[k] = v
    }

    // Append knowledge note
    if (input.knowledgeNote?.fact) {
      const knowledge = Array.isArray(profile.knowledge) ? [...profile.knowledge] : []
      knowledge.push({
        topic: input.knowledgeNote.topic || 'general',
        fact: input.knowledgeNote.fact,
        source: input.knowledgeNote.source || 'consultant',
        learnedAt: new Date().toISOString(),
      })
      patch.knowledge = knowledge
    }

    // Recompute completeness — how many critical fields are populated
    const merged = { ...profile, ...patch }
    const critical = [
      'industry', 'niche', 'countryCode', 'sizeBand',
      'sellsPhysical', 'sellsServices', 'primaryGoals',
    ]
    let filled = 0
    for (const f of critical) {
      const v = merged[f]
      if (v !== null && v !== undefined && v !== '' && v !== 'unknown' && !(Array.isArray(v) && v.length === 0)) filled++
    }
    patch.completeness = Math.round((filled / critical.length) * 100)
    patch.lastConsultedAt = new Date().toISOString()

    await BusinessProfile.update(input.profileId, patch)
    return {
      success: true,
      message: `Profile updated; completeness ${patch.completeness}%`,
      output: { profileId: input.profileId, applied: Object.keys(patch), completeness: patch.completeness },
    }
  }
}
