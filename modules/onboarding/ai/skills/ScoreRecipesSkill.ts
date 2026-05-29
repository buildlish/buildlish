import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.score_recipes — given a BusinessProfile, rank all
 * BusinessRecipes by fit. Returns top N candidates with score
 * breakdown so the agent can explain "why this recipe".
 *
 * Pure read; no approval needed.
 */
export default class ScoreRecipesSkill extends BaseSkill {
  readonly name = 'onboarding.score_recipes'
  readonly description = 'Rank business recipes by fit against the current profile. Returns top candidates with score breakdown.'
  readonly inputSchema = {
    type: 'object',
    required: ['profileId'],
    properties: {
      profileId: { type: 'string', description: 'BusinessProfile id' },
      limit: { type: 'integer', default: 5 },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const { BusinessProfile } = await import('../../models/BusinessProfile.model')
    const { BusinessRecipe } = await import('../../models/BusinessRecipe.model')

    const profile: any = await BusinessProfile.findById(input.profileId)
    if (!profile) return { success: false, error: 'profile not found' }

    const recipes: any[] = await (BusinessRecipe as any).findAll({ limit: 500 }).catch(() => [])
    const candidates = recipes.map(r => ({ recipe: r, ...scoreRecipe(r, profile) }))
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, input.limit || 5)

    return {
      success: true,
      output: {
        profileId: input.profileId,
        candidates: candidates.map(c => ({
          recipeId: c.recipe.id,
          code: c.recipe.code,
          name: c.recipe.name,
          industry: c.recipe.industry,
          niche: c.recipe.niche,
          totalScore: c.totalScore,
          breakdown: c.breakdown,
          icon: c.recipe.icon,
          description: c.recipe.description,
        })),
      },
    }
  }
}

function scoreRecipe(recipe: any, profile: any): { totalScore: number; breakdown: Record<string, number> } {
  const b: Record<string, number> = {}

  // Industry — strongest signal
  if (recipe.industry === profile.industry) b.industry = 40
  else if (recipe.industry === 'generic') b.industry = 10
  else b.industry = 0

  // Country
  const countries = Array.isArray(recipe.countryCodes) ? recipe.countryCodes : []
  if (countries.length === 0) b.country = 5 // any country
  else if (profile.countryCode && countries.includes(profile.countryCode)) b.country = 20
  else b.country = -10 // recipe targets a specific country and we don't match

  // Niche keywords
  const niche = String(profile.niche || '').toLowerCase()
  const keywords: string[] = Array.isArray(recipe.nicheKeywords) ? recipe.nicheKeywords : []
  let kwHits = 0
  for (const kw of keywords) if (niche.includes(String(kw).toLowerCase())) kwHits++
  b.nicheKeywords = Math.min(kwHits * 5, 20)

  // Size band
  const sizes: string[] = Array.isArray(recipe.sizeBands) ? recipe.sizeBands : []
  if (sizes.length === 0) b.sizeBand = 0
  else if (profile.sizeBand && sizes.includes(profile.sizeBand)) b.sizeBand = 10
  else b.sizeBand = -5

  // Sub-segment partial match (free-text)
  const subSeg = String(profile.subSegment || '').toLowerCase()
  if (subSeg && recipe.name && String(recipe.name).toLowerCase().includes(subSeg)) b.subSegment = 5
  else b.subSegment = 0

  // Tie-break — author preference baked in via matchScore
  b.matchScore = Number(recipe.matchScore || 50) / 10

  const totalScore = Object.values(b).reduce((a, n) => a + Number(n), 0)
  return { totalScore: Math.round(totalScore), breakdown: b }
}
