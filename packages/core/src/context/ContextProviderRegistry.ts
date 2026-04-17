import { logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import { DomainEngine } from '../domain/DomainEngine'
import { TenantContext } from '../database/tenant'

/**
 * A context section returned by a provider — one block of related information.
 */
export interface ContextSection {
  key: string
  label: string
  model?: string
  type: 'records' | 'summary' | 'timeline' | 'widget' | 'insight'
  data: any
  priority: number
  module: string
  icon?: string
  color?: string
}

/**
 * Programmatic context provider function.
 * Modules register these to provide dynamic, computed context for any target model.
 */
export type ContextProviderFn = (
  targetModel: string,
  targetId: string,
  record: any
) => Promise<ContextSection[]>

/**
 * Declarative context provider from module manifest.
 * Evaluated at runtime by querying the source model with a domain expression.
 */
export interface DeclarativeContextProvider {
  provides: string
  module: string
  sections: Array<{
    key: string
    label: string
    model: string
    domain: any[]
    summary?: { count?: boolean; fields?: string[] }
    limit?: number
    orderBy?: string[]
    priority?: number
    icon?: string
    color?: string
  }>
}

/**
 * ContextProviderRegistry manages all context providers — both declarative (from manifests)
 * and programmatic (from module code).
 *
 * When a user views a record, the Context API queries this registry to gather
 * cross-module context: related records, summaries, insights, and timelines.
 */
export class ContextProviderRegistry {
  /** Programmatic providers: targetModel -> array of provider functions */
  private static programmatic = new Map<string, Array<{ module: string; fn: ContextProviderFn }>>()

  /** Declarative providers: targetModel -> array of manifest-declared sections */
  private static declarative = new Map<string, DeclarativeContextProvider[]>()

  /** Wildcard providers that run for ALL models (e.g., audit trail, activity log) */
  private static wildcardProviders: Array<{ module: string; fn: ContextProviderFn }> = []

  /**
   * Register a programmatic context provider for a specific target model.
   *
   * Example:
   *   ContextProviderRegistry.register('companies', 'crm', async (model, id, record) => {
   *     const leads = await CrmLead.findAll({ where: { companyId: id }, limit: 5 })
   *     return [{ key: 'crm.leads', label: 'Active Leads', type: 'records', data: leads, priority: 10, module: 'crm' }]
   *   })
   */
  static register(targetModel: string, module: string, fn: ContextProviderFn): void {
    const existing = this.programmatic.get(targetModel) || []
    existing.push({ module, fn })
    this.programmatic.set(targetModel, existing)
    logger.debug(`Context provider registered: ${module} → ${targetModel}`)
  }

  /**
   * Register a wildcard provider that runs for every model.
   * Use sparingly — for things like audit trail, activity log.
   */
  static registerWildcard(module: string, fn: ContextProviderFn): void {
    this.wildcardProviders.push({ module, fn })
    logger.debug(`Wildcard context provider registered: ${module}`)
  }

  /**
   * Register declarative providers from a module manifest.
   * Called by ModuleLoader during seeding.
   */
  static registerDeclarative(provider: DeclarativeContextProvider): void {
    const existing = this.declarative.get(provider.provides) || []
    existing.push(provider)
    this.declarative.set(provider.provides, existing)
    logger.debug(`Declarative context provider: ${provider.module} → ${provider.provides} (${provider.sections.length} sections)`)
  }

  /**
   * Gather all context for a record.
   * Executes all matching providers (programmatic + declarative + wildcard) in parallel.
   */
  static async getContext(
    targetModel: string,
    targetId: string,
    record: any,
    options?: { sections?: string[]; maxSections?: number }
  ): Promise<ContextSection[]> {
    const allSections: ContextSection[] = []

    // Run all providers in parallel
    const tasks: Promise<ContextSection[]>[] = []

    // 1. Programmatic providers for this model
    const programmatic = this.programmatic.get(targetModel) || []
    for (const { fn } of programmatic) {
      tasks.push(
        fn(targetModel, targetId, record).catch(err => {
          logger.warn(`Context provider error for ${targetModel}: ${err.message}`)
          return []
        })
      )
    }

    // 2. Wildcard providers
    for (const { fn } of this.wildcardProviders) {
      tasks.push(
        fn(targetModel, targetId, record).catch(err => {
          logger.warn(`Wildcard context provider error: ${err.message}`)
          return []
        })
      )
    }

    // 3. Declarative providers
    const declarative = this.declarative.get(targetModel) || []
    for (const decl of declarative) {
      tasks.push(
        this.resolveDeclarative(decl, targetId, record).catch(err => {
          logger.warn(`Declarative context provider error (${decl.module}): ${err.message}`)
          return []
        })
      )
    }

    // Await all
    const results = await Promise.all(tasks)
    for (const sections of results) {
      allSections.push(...sections)
    }

    // Filter by requested sections
    let filtered = allSections
    if (options?.sections) {
      filtered = filtered.filter(s => options.sections!.includes(s.key))
    }

    // Sort by priority (lower = higher priority)
    filtered.sort((a, b) => a.priority - b.priority)

    // Limit
    if (options?.maxSections) {
      filtered = filtered.slice(0, options.maxSections)
    }

    return filtered
  }

  /**
   * Resolve a declarative provider by querying the source model.
   */
  private static async resolveDeclarative(
    provider: DeclarativeContextProvider,
    targetId: string,
    record: any
  ): Promise<ContextSection[]> {
    const sections: ContextSection[] = []

    for (const section of provider.sections) {
      const ModelClass = ModelRegistry.get(section.model)
      if (!ModelClass) continue

      // Substitute $id and $record in domain
      const resolvedDomain = JSON.parse(
        JSON.stringify(section.domain)
          .replace(/"\$id"/g, JSON.stringify(targetId))
          .replace(/\$id/g, targetId)
      )

      // Resolve $record.fieldName references
      const domainStr = JSON.stringify(resolvedDomain)
      const finalDomain = JSON.parse(
        domainStr.replace(/\$record\.(\w+)/g, (_match, field) => {
          const val = record?.[field]
          return typeof val === 'string' ? `"${val}"` : String(val ?? 'null')
        })
      )

      // Build query
      const tenant = TenantContext.getCurrentTenant()
      const whereClause = DomainEngine.toSQL(finalDomain, { tenantId: tenant?.tenantId })

      try {
        const items: any[] = await ModelClass.findAll({
          domain: finalDomain,
          limit: section.limit || 5,
          orderBy: section.orderBy || ['-created_at'],
        })

        const sectionData: any = { items }

        // Compute summaries if requested
        if (section.summary) {
          if (section.summary.count) {
            sectionData.count = items.length
            // Get total count (without limit)
            try {
              const allItems: any[] = await ModelClass.findAll({ domain: finalDomain })
              sectionData.totalCount = allItems.length
            } catch {
              sectionData.totalCount = items.length
            }
          }
          if (section.summary.fields) {
            for (const field of section.summary.fields) {
              sectionData[`total_${field}`] = items.reduce((sum, item) => sum + (Number(item[field]) || 0), 0)
            }
          }
        }

        sections.push({
          key: section.key,
          label: section.label,
          model: section.model,
          type: section.summary ? 'summary' : 'records',
          data: sectionData,
          priority: section.priority || 50,
          module: provider.module,
          icon: section.icon,
          color: section.color,
        })
      } catch (err: any) {
        logger.warn(`Context section ${section.key} query failed: ${err.message}`)
      }
    }

    return sections
  }

  /**
   * Clear all providers (for testing or module uninstall).
   */
  static clear(): void {
    this.programmatic.clear()
    this.declarative.clear()
    this.wildcardProviders = []
  }

  /**
   * Remove all providers from a specific module.
   */
  static removeModule(moduleCode: string): void {
    for (const [key, providers] of this.programmatic) {
      this.programmatic.set(key, providers.filter(p => p.module !== moduleCode))
    }
    for (const [key, providers] of this.declarative) {
      this.declarative.set(key, providers.filter(p => p.module !== moduleCode))
    }
    this.wildcardProviders = this.wildcardProviders.filter(p => p.module !== moduleCode)
  }

  /**
   * List all registered providers (for debugging / admin panel).
   */
  static list(): Array<{ targetModel: string; module: string; type: 'programmatic' | 'declarative' | 'wildcard' }> {
    const result: Array<{ targetModel: string; module: string; type: 'programmatic' | 'declarative' | 'wildcard' }> = []

    for (const [target, providers] of this.programmatic) {
      for (const p of providers) {
        result.push({ targetModel: target, module: p.module, type: 'programmatic' })
      }
    }

    for (const [target, providers] of this.declarative) {
      for (const p of providers) {
        result.push({ targetModel: target, module: p.module, type: 'declarative' })
      }
    }

    for (const p of this.wildcardProviders) {
      result.push({ targetModel: '*', module: p.module, type: 'wildcard' })
    }

    return result
  }
}
