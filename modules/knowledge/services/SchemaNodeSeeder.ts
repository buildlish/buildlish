import { ModelRegistry } from '@buildlish/core'
import { KnowledgeNode } from '../models/KnowledgeNode.model'
import { KnowledgeLink } from '../models/KnowledgeLink.model'

/**
 * SchemaNodeSeeder — at boot, walk `ModelRegistry` and create one
 * graph node per:
 *
 *   • Workspace      — singleton, parent of everything
 *   • Module         — one per discovered module code
 *   • Model          — one per registered table
 *   • Field          — one per non-virtual schema field
 *   • Relation       — one per `reference` field, modelling the
 *                      "A links to B" edge as an entity in its own
 *                      right (so skills can attach to a relation
 *                      directly: "convert this lead to a customer")
 *
 * Idempotent: re-running on a hot reload finds existing nodes by
 * `(type, key)` and updates the title/summary in place. Edges to
 * parents (model→module→workspace) and across relations
 * (model→relation→model) are inserted with `source='auto'` so
 * future seeds don't churn them.
 *
 * The model's `options.ai` block is honoured for titles and
 * summaries — `ai.description` becomes the node summary, so
 * developers can shape what the graph viz shows.
 */
export class SchemaNodeSeeder {
  static async seedAll(): Promise<void> {
    const workspaceNode = await this.upsertNode({
      type: 'workspace',
      key: 'workspace',
      title: 'Workspace',
      summary: 'Root of every workspace — top of the schema hierarchy.',
      autoDerived: true,
    })

    const modules = new Set<string>()
    const map: Map<string, any> = (ModelRegistry as any).getAllModels?.() ?? new Map()
    for (const [tableName, Cls] of map.entries()) {
      const moduleCode = this.deriveModuleCode(tableName, Cls)
      if (moduleCode) modules.add(moduleCode)
    }

    // Module nodes — one per distinct module.
    const moduleNodeByCode = new Map<string, any>()
    for (const code of modules) {
      const node = await this.upsertNode({
        type: 'module',
        key: code,
        title: code,
        summary: `Module: ${code}`,
        parentNodeId: workspaceNode?.id ?? null,
        autoDerived: true,
      })
      if (node) {
        moduleNodeByCode.set(code, node)
        await this.upsertEdge(node.id, workspaceNode!.id, 'child_of')
      }
    }

    // Model + field + relation nodes.
    for (const [tableName, Cls] of map.entries()) {
      const ai = (Cls as any).options?.ai ?? {}
      const moduleCode = this.deriveModuleCode(tableName, Cls)
      const parentNode = moduleCode ? moduleNodeByCode.get(moduleCode) : workspaceNode
      const modelNode = await this.upsertNode({
        type: 'model',
        key: tableName,
        title: ai.label || Cls.name || tableName,
        summary: ai.description || null,
        parentNodeId: parentNode?.id ?? null,
        autoDerived: true,
      })
      if (!modelNode) continue
      if (parentNode) await this.upsertEdge(modelNode.id, parentNode.id, 'child_of')

      // Field nodes.
      const schema = (Cls as any).schema ?? {}
      for (const [fieldName, def] of Object.entries<any>(schema)) {
        if (!def || typeof def !== 'object') continue
        if (def.virtual) continue
        const fieldKey = `${tableName}.${fieldName}`
        const fieldNode = await this.upsertNode({
          type: 'field',
          key: fieldKey,
          title: def.label || fieldName,
          summary: ai.fields?.[fieldName]?.description || def.description || null,
          parentNodeId: modelNode.id,
          autoDerived: true,
        })
        if (fieldNode) {
          await this.upsertEdge(fieldNode.id, modelNode.id, 'child_of')
        }

        // Relation nodes — one per field with a `reference`.
        if (def.reference?.table) {
          const otherTable = def.reference.table
          // Canonical key uses sorted endpoints so A<->B and B<->A
          // are the same node.
          const endpoints = [tableName, otherTable].sort()
          const relKey = `${endpoints[0]}<->${endpoints[1]}:${fieldName}`
          const relNode = await this.upsertNode({
            type: 'relation',
            key: relKey,
            title: `${tableName}.${fieldName} → ${otherTable}`,
            summary: `Reference from ${tableName}.${fieldName} to ${otherTable}.`,
            parentNodeId: modelNode.id,
            autoDerived: true,
          })
          if (relNode) {
            // Edges: relation → both endpoint models.
            await this.upsertEdge(relNode.id, modelNode.id, 'attached_to')
            // Target model node may not exist yet — try lookup.
            const targetModel: any[] = await (KnowledgeNode as any).findAll({
              where: { type: 'model', key: otherTable },
              limit: 1,
            } as any).catch(() => [])
            if (Array.isArray(targetModel) && targetModel.length > 0) {
              await this.upsertEdge(relNode.id, targetModel[0].id, 'attached_to')
            }
          }
        }
      }
    }
  }

  // ── helpers ─────────────────────────────────────────────────

  private static deriveModuleCode(tableName: string, Cls: any): string | null {
    const fromAi = Cls?.options?.ai?.module
    if (typeof fromAi === 'string' && fromAi) return fromAi
    // Convention: `crm_leads` → `crm`, `discuss_messages` → `discuss`.
    const idx = tableName.indexOf('_')
    if (idx > 0) return tableName.slice(0, idx)
    return null
  }

  private static async upsertNode(spec: {
    type: string
    key: string
    title?: string | null
    summary?: string | null
    parentNodeId?: string | null
    autoDerived?: boolean
  }): Promise<any | null> {
    try {
      const existing: any[] = await (KnowledgeNode as any).findAll({
        where: { type: spec.type, key: spec.key },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        const node = existing[0]
        // Refresh title/summary so manifest edits during dev
        // propagate without nuking the row.
        await (KnowledgeNode as any).update(node.id, {
          title: spec.title,
          summary: spec.summary,
          parentNodeId: spec.parentNodeId ?? node.parentNodeId,
          autoDerived: spec.autoDerived ?? node.autoDerived,
        }).catch(() => null)
        return node
      }
      return await (KnowledgeNode as any).create({
        type: spec.type,
        key: spec.key,
        title: spec.title,
        summary: spec.summary,
        parentNodeId: spec.parentNodeId ?? null,
        autoDerived: !!spec.autoDerived,
      })
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[SchemaNodeSeeder] upsertNode failed:', err)
      return null
    }
  }

  private static async upsertEdge(
    fromNodeId: string,
    toNodeId: string,
    edgeType: string,
  ): Promise<void> {
    try {
      await (KnowledgeLink as any).create({
        fromNodeId,
        toNodeId,
        edgeType,
        source: 'auto',
        weight: 0.9,
      })
    } catch { /* unique idx = already exists */ }
  }
}
