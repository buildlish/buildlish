import { ModelRegistry } from '../model/registry'
import { logger } from '../logger'

/**
 * A directed edge in the context graph — represents a FK relationship.
 */
export interface GraphEdge {
  from: string
  fromField: string
  to: string
  toField: string
  onDelete: string
  semantic?: 'belongsTo' | 'hasMany' | 'hasOne' | 'manyToMany'
  label?: string
}

/**
 * A node in the context graph — represents a registered model.
 */
export interface GraphNode {
  tableName: string
  className: string
  module?: string
  description?: string
  outEdges: GraphEdge[]
  inEdges: GraphEdge[]
}

/**
 * ContextGraph builds a relationship graph from the ModelRegistry.
 *
 * It scans all registered models, extracts FK references from schemas,
 * and computes both forward edges (this model references X) and reverse
 * edges (X is referenced by this model). This gives any record full
 * awareness of its relationships across the entire system.
 *
 * Inspired by LangGraph's state graph — but for data relationships, not agent workflows.
 */
export class ContextGraph {
  private static nodes = new Map<string, GraphNode>()
  private static built = false

  /**
   * Build the graph from all registered models.
   * Call after ModelRegistry is fully populated (after module loading).
   */
  static build(): void {
    this.nodes.clear()

    const allModels = ModelRegistry.getAllModels()

    // Phase 1: Create nodes
    for (const [tableName, ModelClass] of allModels) {
      const options = (ModelClass as any).options || {}
      const ai = options.ai || {}

      this.nodes.set(tableName, {
        tableName,
        className: ModelClass.name,
        module: ai.module || undefined,
        description: ai.description || undefined,
        outEdges: [],
        inEdges: [],
      })
    }

    // Phase 2: Create edges from FK references
    for (const [tableName, ModelClass] of allModels) {
      const schema = (ModelClass as any).schema || {}
      const relations = (ModelClass as any).relations || {}

      for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
        if (!fieldDef.reference?.table) continue

        const targetTable = fieldDef.reference.table
        if (!this.nodes.has(targetTable)) continue

        // Determine semantic type from relations or infer
        let semantic: GraphEdge['semantic'] = 'belongsTo'
        if (relations[fieldName]?.type) {
          semantic = relations[fieldName].type
        }

        const edge: GraphEdge = {
          from: tableName,
          fromField: fieldName,
          to: targetTable,
          toField: fieldDef.reference.field || 'id',
          onDelete: fieldDef.reference.onDelete || 'SET NULL',
          semantic,
          label: fieldDef.ai?.contextLabel || fieldName,
        }

        // Forward edge: this model -> target
        this.nodes.get(tableName)!.outEdges.push(edge)

        // Reverse edge: target <- this model
        this.nodes.get(targetTable)!.inEdges.push({
          ...edge,
          semantic: semantic === 'belongsTo' ? 'hasMany' : semantic,
        })
      }
    }

    this.built = true
    logger.info(`ContextGraph built: ${this.nodes.size} nodes, ${this.edgeCount()} edges`)
  }

  /**
   * Rebuild the graph (after module install/uninstall).
   */
  static rebuild(): void {
    this.built = false
    this.build()
  }

  /**
   * Get a node by table name.
   */
  static getNode(tableName: string): GraphNode | undefined {
    if (!this.built) this.build()
    return this.nodes.get(tableName)
  }

  /**
   * Get all nodes.
   */
  static getAllNodes(): Map<string, GraphNode> {
    if (!this.built) this.build()
    return new Map(this.nodes)
  }

  /**
   * Get all models that reference a given table (reverse lookup).
   * Returns the tables that have FK pointing TO the given table.
   */
  static getReferencedBy(tableName: string): GraphEdge[] {
    if (!this.built) this.build()
    return this.nodes.get(tableName)?.inEdges || []
  }

  /**
   * Get all tables that a given model references (forward lookup).
   */
  static getReferences(tableName: string): GraphEdge[] {
    if (!this.built) this.build()
    return this.nodes.get(tableName)?.outEdges || []
  }

  /**
   * Find the shortest path between two models in the graph.
   * Useful for AI to understand how two records are connected.
   */
  static findPath(fromTable: string, toTable: string): string[] | null {
    if (!this.built) this.build()
    if (!this.nodes.has(fromTable) || !this.nodes.has(toTable)) return null
    if (fromTable === toTable) return [fromTable]

    // BFS
    const visited = new Set<string>()
    const queue: Array<{ table: string; path: string[] }> = [{ table: fromTable, path: [fromTable] }]
    visited.add(fromTable)

    while (queue.length > 0) {
      const { table, path } = queue.shift()!
      const node = this.nodes.get(table)!

      // Check both directions
      const neighbors = [
        ...node.outEdges.map(e => e.to),
        ...node.inEdges.map(e => e.from),
      ]

      for (const neighbor of neighbors) {
        if (neighbor === toTable) return [...path, neighbor]
        if (!visited.has(neighbor)) {
          visited.add(neighbor)
          queue.push({ table: neighbor, path: [...path, neighbor] })
        }
      }
    }

    return null
  }

  /**
   * Get the full graph as a serializable structure (for AI context / API response).
   */
  static toJSON(): { nodes: Array<{ table: string; class: string; module?: string; description?: string }>; edges: Array<{ from: string; to: string; field: string; semantic?: string }> } {
    if (!this.built) this.build()

    const nodes = Array.from(this.nodes.values()).map(n => ({
      table: n.tableName,
      class: n.className,
      module: n.module,
      description: n.description,
    }))

    const edges: Array<{ from: string; to: string; field: string; semantic?: string }> = []
    for (const node of this.nodes.values()) {
      for (const edge of node.outEdges) {
        edges.push({
          from: edge.from,
          to: edge.to,
          field: edge.fromField,
          semantic: edge.semantic,
        })
      }
    }

    return { nodes, edges }
  }

  /**
   * Generate a natural-language description of a model's relationships.
   * Used by AI agents to understand what a model connects to.
   */
  static describeModel(tableName: string): string {
    if (!this.built) this.build()
    const node = this.nodes.get(tableName)
    if (!node) return `Unknown model: ${tableName}`

    const parts: string[] = [`${node.className} (${tableName})`]

    if (node.description) parts.push(node.description)

    if (node.outEdges.length > 0) {
      parts.push('References: ' + node.outEdges.map(e => `${e.to} via ${e.fromField}`).join(', '))
    }

    if (node.inEdges.length > 0) {
      parts.push('Referenced by: ' + node.inEdges.map(e => `${e.from} via ${e.fromField}`).join(', '))
    }

    return parts.join('. ')
  }

  private static edgeCount(): number {
    let count = 0
    for (const node of this.nodes.values()) {
      count += node.outEdges.length
    }
    return count
  }
}
