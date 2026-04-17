/**
 * ExpressionEngine — Resolves cross-node references in workflow parameters.
 *
 * Syntax:
 *   {{trigger.data.email}}          — trigger input data
 *   {{nodes.http_request.output.data.id}}  — another node's output
 *   {{$execution.id}}               — execution metadata
 *   {{$now}}                        — current timestamp
 *   {{$env.API_KEY}}                — env variable (allowlisted)
 *   {{$item.name}}                  — current item being processed
 *
 * Implementation: Tokenize {{ }}, split by '.', walk object tree.
 * No eval(). Safe dot-path traversal only.
 */
export class ExpressionEngine {
  private nodeOutputs: Map<string, any>
  private triggerData: any
  private executionMeta: Record<string, any>
  private currentItem: any

  constructor(
    nodeOutputs: Map<string, any>,
    triggerData: any,
    executionMeta: Record<string, any> = {}
  ) {
    this.nodeOutputs = nodeOutputs
    this.triggerData = triggerData
    this.executionMeta = executionMeta
    this.currentItem = null
  }

  setCurrentItem(item: any): void {
    this.currentItem = item
  }

  /**
   * Resolve all {{expressions}} in a value.
   * Works recursively on objects and arrays.
   */
  resolve(value: any): any {
    if (typeof value === 'string') {
      return this.resolveString(value)
    }
    if (Array.isArray(value)) {
      return value.map(item => this.resolve(item))
    }
    if (value && typeof value === 'object') {
      const result: Record<string, any> = {}
      for (const [key, val] of Object.entries(value)) {
        result[key] = this.resolve(val)
      }
      return result
    }
    return value
  }

  private resolveString(str: string): any {
    // If the entire string is a single expression, return the raw value (preserve type)
    const fullMatch = str.match(/^\{\{(.+?)\}\}$/)
    if (fullMatch) {
      return this.evaluatePath(fullMatch[1].trim())
    }

    // Otherwise, replace all {{...}} with stringified values
    return str.replace(/\{\{(.+?)\}\}/g, (_, expr) => {
      const value = this.evaluatePath(expr.trim())
      return value !== undefined && value !== null ? String(value) : ''
    })
  }

  private evaluatePath(path: string): any {
    const parts = this.parsePath(path)
    if (parts.length === 0) return undefined

    const root = parts[0]

    // Built-in variables
    if (root === '$now') return new Date().toISOString()
    if (root === '$today') return new Date().toISOString().split('T')[0]
    if (root === '$execution') return this.walkPath(this.executionMeta, parts.slice(1))
    if (root === '$item') return this.walkPath(this.currentItem, parts.slice(1))
    if (root === '$env') {
      const key = parts[1]
      // Only allow specific env vars for security
      const allowed = ['NODE_ENV', 'GATEWAY_URL', 'APP_URL']
      if (key && allowed.includes(key)) return process.env[key]
      return undefined
    }

    // trigger.data.field
    if (root === 'trigger') {
      return this.walkPath(this.triggerData, parts.slice(1))
    }

    // nodes.nodeName.output.field
    if (root === 'nodes') {
      const nodeName = parts[1]
      if (!nodeName) return undefined

      // Find node output by name or ID
      const output = this.findNodeOutput(nodeName)
      if (!output) return undefined

      // nodes.X.output.Y → walk output.items[0] (or output itself)
      const subPath = parts.slice(2)
      if (subPath[0] === 'output') {
        const outputData = output.items?.length === 1 ? output.items[0] : output.items
        return this.walkPath(outputData, subPath.slice(1))
      }
      return this.walkPath(output, subPath)
    }

    return undefined
  }

  private findNodeOutput(nameOrId: string): any {
    // Try exact ID match first
    if (this.nodeOutputs.has(nameOrId)) {
      return this.nodeOutputs.get(nameOrId)
    }

    // Try matching by node name (lowercase, underscore-separated)
    const normalized = nameOrId.toLowerCase().replace(/\s+/g, '_')
    for (const [key, value] of this.nodeOutputs) {
      if (key.toLowerCase().replace(/\s+/g, '_') === normalized) {
        return value
      }
    }

    return undefined
  }

  private walkPath(obj: any, parts: string[]): any {
    let current = obj
    for (const part of parts) {
      if (current === null || current === undefined) return undefined

      // Array index: data[0]
      const arrayMatch = part.match(/^(\w+)\[(\d+)\]$/)
      if (arrayMatch) {
        current = current[arrayMatch[1]]
        if (Array.isArray(current)) {
          current = current[parseInt(arrayMatch[2], 10)]
        } else {
          return undefined
        }
        continue
      }

      current = current[part]
    }
    return current
  }

  private parsePath(path: string): string[] {
    // Split by '.' but respect array indices: "data[0].name"
    return path.split('.').filter(Boolean)
  }
}
