import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * assets.forecast_refresh_needs — walk the asset register and, for
 * every asset older than its category refreshCycleMonths, emit an
 * AiSuggestion recommending refresh. Groups by category so
 * procurement can bulk-order.
 */
export default class ForecastRefreshNeedsSkill extends BaseSkill {
  readonly name = 'assets.forecast_refresh_needs'
  readonly description = 'Scan asset register for items overdue for refresh (using category refreshCycleMonths). Groups by category for bulk procurement.'
  readonly inputSchema = { type: 'object', properties: { lookaheadMonths: { type: 'integer', default: 3 } } }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { Asset } = await import('../../models/Asset.model')
    const { AssetCategory } = await import('../../models/AssetCategory.model')

    const assets: any[] = await (Asset as any).findAll({ where: { state: { $in: ['assigned', 'in_use', 'available'] } } }) ?? []
    const categories: any[] = await (AssetCategory as any).findAll({}) ?? []
    const catById = new Map(categories.map((c) => [c.id, c]))
    const lookahead = input.lookaheadMonths ?? 3

    const dueSoon: any[] = []
    for (const a of assets) {
      const cat: any = catById.get(a.assetCategoryId)
      if (!cat?.refreshCycleMonths || !a.purchasedAt) continue
      const purchased = new Date(a.purchasedAt).getTime()
      const cycleMs = cat.refreshCycleMonths * 30 * 86400000
      const refreshAt = purchased + cycleMs
      const monthsToRefresh = (refreshAt - Date.now()) / (30 * 86400000)
      if (monthsToRefresh <= lookahead) dueSoon.push({ assetId: a.id, code: a.code, employeeId: a.currentEmployeeId, categoryId: a.assetCategoryId, monthsToRefresh: Math.round(monthsToRefresh) })
    }

    const bulks = new Map<string, any[]>()
    for (const d of dueSoon) {
      const arr = bulks.get(d.categoryId) ?? []
      arr.push(d)
      bulks.set(d.categoryId, arr)
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const [catId, items] of bulks) {
      const cat = catById.get(catId)
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.assets',
        skillCode: this.name,
        subjectModel: 'hr_asset_categories',
        subjectId: catId,
        kind: 'summarize',
        summary: `Refresh forecast: ${items.length} ${cat?.name ?? ''} due within ${lookahead}mo`,
        proposal: { action: 'create_bulk_procurement', assetCategoryId: catId, count: items.length, itemAssetIds: items.map((i) => i.assetId) },
        explanation: `${items.length} asset(s) in category "${cat?.name}" cross their ${cat?.refreshCycleMonths}-month refresh mark within ${lookahead} months.`,
        confidence: 0.9,
        status: 'pending',
      })
    }
    return { success: true, message: `${dueSoon.length} asset(s) due for refresh; ${bulks.size} bulk order(s) suggested.`, output: { dueSoon, bulks: [...bulks.entries()] } }
  }
}
