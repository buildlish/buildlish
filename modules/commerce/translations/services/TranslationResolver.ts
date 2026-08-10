import { ModelRegistry } from '@buildlish/core'
import { ContentTranslation } from '../models/ContentTranslation.model'

/**
 * TranslationResolver — apply localised overrides to a row.
 *
 *   applyForRow(row, refModel, locale) — returns a SHALLOW copy
 *      with translated fields swapped in.
 *
 *   resolveAccept(header) — parse RFC 7231 Accept-Language and
 *      return the prioritised list, e.g. ['ar-SA', 'ar', 'en'].
 *
 * Storefront product routes call applyForRow before hydrating
 * responses; admin views can preview-by-locale using the same
 * helper. Defaults to the row itself when no translations exist
 * — no breakage if a tenant doesn't use this module.
 */
export class TranslationResolver {
  /** Translate one row. Returns a copy. */
  static async applyForRow(row: any, refModel: string, localeChain: string[]): Promise<any> {
    if (!row || !Array.isArray(localeChain) || localeChain.length === 0) return row
    const rows: any[] = await (ContentTranslation as any).findAll({
      where: { refModel, refId: row.id }, limit: 100,
    } as any).catch(() => [])
    if (rows.length === 0) return row
    const result = { ...row }
    // For each field, find the best locale per chain order.
    const byField = new Map<string, any[]>()
    for (const t of rows) {
      if (!byField.has(t.field)) byField.set(t.field, [])
      byField.get(t.field)!.push(t)
    }
    for (const [field, candidates] of byField) {
      for (const loc of localeChain) {
        const match = candidates.find((c) => c.locale === loc || c.locale.split('-')[0] === loc.split('-')[0])
        if (match && match.status !== 'outdated') {
          result[field] = match.value
          break
        }
      }
    }
    return result
  }

  /** Translate many rows. Batches the lookup for speed. */
  static async applyForRows(rows: any[], refModel: string, localeChain: string[]): Promise<any[]> {
    if (rows.length === 0 || localeChain.length === 0) return rows
    const ids = rows.map((r) => r.id)
    if (ids.length === 0) return rows
    // Single query for all translations.
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',')
    // Use BaseModel findAll for portability rather than raw SQL.
    const allTranslations: any[] = await (ContentTranslation as any).findAll({
      where: { refModel }, limit: 5000,
    } as any).catch(() => [])
    const byRefId = new Map<string, any[]>()
    for (const t of allTranslations) {
      if (!ids.includes(t.refId)) continue
      if (!byRefId.has(t.refId)) byRefId.set(t.refId, [])
      byRefId.get(t.refId)!.push(t)
    }
    return rows.map((row) => {
      const cans = byRefId.get(row.id)
      if (!cans || cans.length === 0) return row
      const result = { ...row }
      const byField = new Map<string, any[]>()
      for (const t of cans) {
        if (!byField.has(t.field)) byField.set(t.field, [])
        byField.get(t.field)!.push(t)
      }
      for (const [field, candidates] of byField) {
        for (const loc of localeChain) {
          const match = candidates.find((c) => c.locale === loc || c.locale.split('-')[0] === loc.split('-')[0])
          if (match && match.status !== 'outdated') {
            result[field] = match.value
            break
          }
        }
      }
      return result
    })
  }

  /**
   * Parse Accept-Language → prioritised locale chain.
   * 'ar-SA,en-US;q=0.8,en;q=0.6' → ['ar-SA','en-US','en'].
   */
  static resolveAccept(header: string | undefined | null): string[] {
    if (!header) return []
    const parts = String(header).split(',').map((s) => s.trim()).filter(Boolean)
    return parts
      .map((p) => {
        const [tag, q] = p.split(';')
        const qv = q ? Number(q.replace(/q=/i, '')) : 1
        return { tag: tag.trim(), q: Number.isFinite(qv) ? qv : 1 }
      })
      .sort((a, b) => b.q - a.q)
      .map((x) => x.tag)
  }
}
