/**
 * StateGraph — LangGraph-inspired agent graph runtime.
 *
 * A directed graph where nodes are agent functions and edges define
 * transitions (static or conditional). Shared state flows between nodes,
 * accumulating tool results, context, and decisions.
 *
 * Usage:
 *   const graph = new StateGraph<MyState>()
 *     .addNode('router', routerAgent)
 *     .addNode('crm', crmAgent)
 *     .addNode('sales', salesAgent)
 *     .addNode('builder', builderAgent)
 *     .addEdge('__start__', 'router')
 *     .addConditionalEdge('router', routeByIntent)
 *     .addEdge('crm', '__end__')
 *     .addEdge('sales', '__end__')
 *     .addEdge('builder', '__end__')
 *
 *   const result = await graph.invoke(initialState)
 */

export type NodeFunction<S> = (state: S) => Promise<Partial<S>>

export type ConditionalEdgeFn<S> = (state: S) => string | Promise<string>

interface GraphNode<S> {
  name: string
  fn: NodeFunction<S>
}

interface StaticEdge {
  type: 'static'
  from: string
  to: string
}

interface ConditionalEdge<S> {
  type: 'conditional'
  from: string
  fn: ConditionalEdgeFn<S>
  /** Map from return value → target node name. If absent, the return value is used directly. */
  pathMap?: Record<string, string>
}

type Edge<S> = StaticEdge | ConditionalEdge<S>

export const START = '__start__'
export const END = '__end__'

export interface GraphRunOptions {
  /** Max node executions before aborting (prevents infinite loops). Default: 25 */
  maxSteps?: number
  /** Called before each node runs — for logging / streaming progress */
  onNodeStart?: (nodeName: string) => void
  /** Called after each node completes — for streaming state diffs */
  onNodeEnd?: (nodeName: string, patch: Record<string, any>) => void
}

export class StateGraph<S extends Record<string, any>> {
  private nodes = new Map<string, GraphNode<S>>()
  private edges: Edge<S>[] = []

  /**
   * Register a named agent node.
   */
  addNode(name: string, fn: NodeFunction<S>): this {
    if (name === START || name === END) {
      throw new Error(`"${name}" is a reserved name`)
    }
    this.nodes.set(name, { name, fn })
    return this
  }

  /**
   * Add a static edge: when `from` finishes, always go to `to`.
   */
  addEdge(from: string, to: string): this {
    this.edges.push({ type: 'static', from, to })
    return this
  }

  /**
   * Add a conditional edge: call `fn(state)` to decide the next node.
   * The returned string must match a node name or `__end__`.
   * Optionally provide a `pathMap` to translate return values.
   */
  addConditionalEdge(from: string, fn: ConditionalEdgeFn<S>, pathMap?: Record<string, string>): this {
    this.edges.push({ type: 'conditional', from, fn, pathMap })
    return this
  }

  /**
   * Run the graph from __start__ until __end__ or maxSteps.
   * State is merged incrementally — each node returns a partial update.
   */
  async invoke(initialState: S, options: GraphRunOptions = {}): Promise<S> {
    const { maxSteps = 25, onNodeStart, onNodeEnd } = options
    let state = { ...initialState }
    let currentNode = this.getNextNode(START, state)
    let steps = 0

    while (currentNode !== END && steps < maxSteps) {
      const node = this.nodes.get(currentNode)
      if (!node) {
        throw new Error(`Node "${currentNode}" not found in graph`)
      }

      steps++
      onNodeStart?.(currentNode)

      const patch = await node.fn(state)
      state = { ...state, ...patch }

      onNodeEnd?.(currentNode, patch as Record<string, any>)

      currentNode = await this.getNextNodeAsync(currentNode, state)
    }

    if (steps >= maxSteps && currentNode !== END) {
      (state as any).__aborted = true
      ;(state as any).__abortReason = `Max steps (${maxSteps}) reached at node "${currentNode}"`
    }

    return state
  }

  /**
   * Stream-based execution: yields state after each node.
   */
  async *stream(initialState: S, options: GraphRunOptions = {}): AsyncGenerator<{ node: string; state: S }> {
    const { maxSteps = 25, onNodeStart, onNodeEnd } = options
    let state = { ...initialState }
    let currentNode = this.getNextNode(START, state)
    let steps = 0

    while (currentNode !== END && steps < maxSteps) {
      const node = this.nodes.get(currentNode)
      if (!node) throw new Error(`Node "${currentNode}" not found`)

      steps++
      onNodeStart?.(currentNode)

      const patch = await node.fn(state)
      state = { ...state, ...patch }

      onNodeEnd?.(currentNode, patch as Record<string, any>)

      yield { node: currentNode, state }

      currentNode = await this.getNextNodeAsync(currentNode, state)
    }
  }

  // ── Private ──────────────────────────────────────────────────

  private getNextNode(from: string, _state: S): string {
    // Static edges only — used for synchronous START resolution
    const edge = this.edges.find(e => e.from === from && e.type === 'static') as StaticEdge | undefined
    if (!edge) {
      throw new Error(`No edge from "${from}". Add an edge from "${from}" to a node.`)
    }
    return edge.to
  }

  private async getNextNodeAsync(from: string, state: S): Promise<string> {
    // Check conditional edges first
    const conditional = this.edges.find(
      e => e.from === from && e.type === 'conditional'
    ) as ConditionalEdge<S> | undefined

    if (conditional) {
      const result = await conditional.fn(state)
      if (conditional.pathMap) {
        return conditional.pathMap[result] || result
      }
      return result
    }

    // Fall back to static edge
    const staticEdge = this.edges.find(
      e => e.from === from && e.type === 'static'
    ) as StaticEdge | undefined

    if (!staticEdge) {
      return END // No edge means done
    }
    return staticEdge.to
  }
}
