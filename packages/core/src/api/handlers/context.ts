import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { ContextGraph } from '../../context/ContextGraph'
import { ContextProviderRegistry } from '../../context/ContextProviderRegistry'
import { ContextCache } from '../../context/ContextCache'
import { ModelRegistry } from '../../model/registry'
import { TenantContext } from '../../database/tenant'

/**
 * GET /api/v1/:model/context/:id
 *
 * Returns cross-module context for a record:
 * - The record itself
 * - Resolved FK references (parent records)
 * - Reverse references (child records from other modules)
 * - Context sections from registered providers
 * - Graph metadata (for UI rendering)
 */
export async function handleGetContext(modelClass: typeof BaseModel, req: Request) {
  const { id } = req.params
  const tableName = modelClass.getTableName()
  const tenant = TenantContext.getCurrentTenant()
  const tenantId = tenant?.tenantId || 'default'

  // Check cache first
  const cached = await ContextCache.get(tenantId, tableName, id)
  if (cached) {
    return { success: true, data: cached }
  }

  // Fetch the record
  const record = await modelClass.findById<any>(id)
  if (!record) {
    return { success: false, error: 'Record not found' }
  }

  // 1. Resolve FK references (parent records)
  const references: Record<string, { model: string; record: any }> = {}
  const outEdges = ContextGraph.getReferences(tableName)

  const refPromises = outEdges.map(async (edge) => {
    const refId = record[edge.fromField]
    if (!refId) return

    const RefModel = ModelRegistry.get(edge.to)
    if (!RefModel) return

    try {
      const refRecord = await RefModel.findById(refId)
      if (refRecord) {
        references[edge.fromField] = {
          model: edge.to,
          record: refRecord,
        }
      }
    } catch {
      // Non-fatal — referenced record may not exist
    }
  })
  await Promise.all(refPromises)

  // 2. Reverse references (records that point to this record)
  const relatedRecords: Record<string, {
    model: string
    label: string
    count: number
    items: any[]
    field: string
  }> = {}

  const inEdges = ContextGraph.getReferencedBy(tableName)
  const reversePromises = inEdges.map(async (edge) => {
    const RefModel = ModelRegistry.get(edge.from)
    if (!RefModel) return

    try {
      const items: any[] = await RefModel.findAll({
        where: { [edge.fromField]: id },
        limit: 5,
        orderBy: ['-created_at'],
      })

      if (items.length > 0) {
        // Get total count
        let totalCount = items.length
        try {
          const allItems: any[] = await RefModel.findAll({
            where: { [edge.fromField]: id },
          })
          totalCount = allItems.length
        } catch {
          // Use items.length as fallback
        }

        const ai = (RefModel as any).options?.ai || {}
        relatedRecords[`${edge.from}.${edge.fromField}`] = {
          model: edge.from,
          label: ai.description || RefModel.name,
          count: totalCount,
          items,
          field: edge.fromField,
        }
      }
    } catch {
      // Non-fatal
    }
  })
  await Promise.all(reversePromises)

  // 3. Context sections from providers
  const sections = await ContextProviderRegistry.getContext(tableName, id, record, {
    maxSections: 20,
  })

  // 4. Graph adjacency info
  const node = ContextGraph.getNode(tableName)
  const graph = {
    nodes: [
      tableName,
      ...outEdges.map(e => e.to),
      ...inEdges.map(e => e.from),
    ].filter((v, i, a) => a.indexOf(v) === i),
    edges: [
      ...outEdges.map(e => ({ from: tableName, to: e.to, field: e.fromField, direction: 'out' as const })),
      ...inEdges.map(e => ({ from: e.from, to: tableName, field: e.fromField, direction: 'in' as const })),
    ],
  }

  const contextResponse = {
    record,
    references,
    relatedRecords,
    sections,
    graph,
    model: {
      tableName,
      className: node?.className || modelClass.name,
      description: node?.description || (modelClass as any).options?.ai?.description,
    },
  }

  // Cache the result
  await ContextCache.set(tenantId, tableName, id, contextResponse)

  return { success: true, data: contextResponse }
}

/**
 * GET /api/v1/:model/context/:id/summary
 *
 * Lightweight context summary — just counts and key metrics, no full records.
 * Used by SmartButtons and quick-glance UI components.
 */
export async function handleGetContextSummary(modelClass: typeof BaseModel, req: Request) {
  const { id } = req.params
  const tableName = modelClass.getTableName()

  const record = await modelClass.findById<any>(id)
  if (!record) {
    return { success: false, error: 'Record not found' }
  }

  // Count reverse references
  const inEdges = ContextGraph.getReferencedBy(tableName)
  const counts: Record<string, { model: string; count: number; label: string }> = {}

  const countPromises = inEdges.map(async (edge) => {
    const RefModel = ModelRegistry.get(edge.from)
    if (!RefModel) return

    try {
      const items: any[] = await RefModel.findAll({
        where: { [edge.fromField]: id },
      })
      if (items.length > 0) {
        const ai = (RefModel as any).options?.ai || {}
        counts[edge.from] = {
          model: edge.from,
          count: items.length,
          label: ai.description || RefModel.name,
        }
      }
    } catch {
      // Non-fatal
    }
  })
  await Promise.all(countPromises)

  return {
    success: true,
    data: {
      id,
      model: tableName,
      counts,
    },
  }
}
