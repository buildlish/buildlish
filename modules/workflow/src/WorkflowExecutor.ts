import { logger } from '@buildlish/core'
import { NodeRegistry, type NodeInput, type NodeOutput, type ExecutionContext } from './NodeRegistry'
import { ExpressionEngine } from './ExpressionEngine'

interface WorkflowNode {
  id: string
  type: string
  name: string
  position: { x: number; y: number }
  parameters: Record<string, any>
  settings?: {
    retryOnFail?: boolean
    maxRetries?: number
    retryDelay?: number  // ms
    continueOnFail?: boolean
    timeout?: number     // ms
  }
}

interface WorkflowEdge {
  id: string
  source: string
  sourceHandle?: string
  target: string
  targetHandle?: string
}

interface WorkflowDef {
  id: string
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  triggerType: string
  triggerConfig: any
  settings: any
}

/**
 * WorkflowExecutor — DAG execution engine.
 *
 * Executes workflow nodes in topological order, handles branching (If/Switch),
 * retry/continue-on-fail per node, and records execution history.
 */
export class WorkflowExecutor {
  /**
   * Resume every interrupted execution we find at boot.
   *
   * "Interrupted" = WorkflowExecution.status='running' AND startedAt
   * older than `staleThresholdMs` (default 5 min). That window keeps
   * us from grabbing executions another live process owns. Each one
   * gets its successful WorkflowNodeExecution rows replayed back into
   * `nodeOutputs`, then `runDAG` re-enters at the first unfinished
   * node — Inngest-style step durability without the queue.
   *
   * Called from `WorkflowModule.initialize()` after table creation.
   * Idempotent: if a run finishes on the second attempt, the prior
   * row's `outputData` simply gets overwritten with the final result.
   */
  static async resumeInterrupted(
    opts: { staleThresholdMs?: number; max?: number } = {},
  ): Promise<{ resumed: number; failed: number }> {
    const staleThresholdMs = opts.staleThresholdMs ?? 5 * 60 * 1000
    const maxToResume = opts.max ?? 50

    const { Workflow } = await import('../models/Workflow.model')
    const { WorkflowExecution } = await import('../models/WorkflowExecution.model')
    const { WorkflowNodeExecution } = await import('../models/WorkflowNodeExecution.model')

    const cutoff = new Date(Date.now() - staleThresholdMs).toISOString()
    const interrupted: any[] = await (WorkflowExecution as any).findAll({
      where: { status: 'running' },
      limit: maxToResume,
    }).catch(() => [])

    const out = { resumed: 0, failed: 0 }
    for (const exec of interrupted) {
      // Only touch executions that look genuinely stuck.
      if (exec.startedAt && new Date(exec.startedAt).toISOString() > cutoff) continue

      try {
        // Rebuild the per-node output map from successful node-execution rows.
        const nodeExecs: any[] = await (WorkflowNodeExecution as any).findAll({
          where: { executionId: exec.id, status: 'success' },
          limit: 5000,
        }).catch(() => [])
        const resumeFrom = new Map<string, NodeOutput>()
        for (const ne of nodeExecs) {
          if (ne.nodeId && ne.outputData) resumeFrom.set(ne.nodeId, ne.outputData)
        }

        // Reload the workflow snapshot so resume sees the same DAG the
        // run started with — even if the live workflow has been edited
        // since.
        const snapshot = exec.workflowSnapshot || {}
        const wfRow: any = await Workflow.findById(exec.workflowId).catch(() => null)
        const def: WorkflowDef = {
          id: exec.workflowId,
          nodes: snapshot.nodes || wfRow?.nodes || [],
          edges: snapshot.edges || wfRow?.edges || [],
          triggerType: wfRow?.triggerType || 'manual',
          triggerConfig: wfRow?.triggerConfig || {},
          settings: wfRow?.settings || {},
        }
        if (def.nodes.length === 0) {
          await WorkflowExecution.update(exec.id, {
            status: 'failed',
            errorMessage: 'resume: no workflow snapshot available',
            completedAt: new Date().toISOString(),
          })
          out.failed++
          continue
        }

        const result = await this.runDAG(def, exec.inputData, exec.id, 0, {
          userId: exec.triggeredByUserId || null,
          tenantId: null,
          workflowCode: wfRow?.code || null,
        }, resumeFrom)

        await WorkflowExecution.update(exec.id, {
          status: 'success',
          outputData: result,
          completedAt: new Date().toISOString(),
          duration: Date.now() - new Date(exec.startedAt || Date.now()).getTime(),
        })
        out.resumed++
      } catch (err: any) {
        await WorkflowExecution.update(exec.id, {
          status: 'failed',
          errorMessage: `resume failed: ${err?.message || String(err)}`,
          completedAt: new Date().toISOString(),
        }).catch(() => {})
        out.failed++
      }
    }
    return out
  }

  /**
   * Execute a workflow.
   */
  static async execute(
    workflowId: string,
    inputData: any,
    triggeredBy: string,
    options: { userId?: string; depth?: number } = {}
  ): Promise<any> {
    const { Workflow } = await import('../models/Workflow.model')
    const { WorkflowExecution } = await import('../models/WorkflowExecution.model')

    // Load workflow
    const wf = await Workflow.findById<any>(workflowId)
    if (!wf) throw new Error(`Workflow ${workflowId} not found`)

    const def: WorkflowDef = {
      id: wf.id,
      nodes: wf.nodes || [],
      edges: wf.edges || [],
      triggerType: wf.triggerType,
      triggerConfig: wf.triggerConfig,
      settings: wf.settings || {},
    }

    // Create execution record
    const execution = await WorkflowExecution.create<any>({
      workflowId: wf.id,
      status: 'running',
      triggeredBy,
      triggeredByUserId: options.userId || null,
      inputData,
      startedAt: new Date().toISOString(),
      workflowSnapshot: { nodes: def.nodes, edges: def.edges },
    })

    const startTime = Date.now()

    try {
      const result = await this.runDAG(def, inputData, execution.id, options.depth || 0, {
        userId: options.userId || null,
        tenantId: (options as any).tenantId || null,
        workflowCode: (wf as any).code || null,
      })

      const duration = Date.now() - startTime

      await WorkflowExecution.update(execution.id, {
        status: 'success',
        outputData: result,
        completedAt: new Date().toISOString(),
        duration,
      })

      // Audit successful completion
      try {
        const { AuditLogger } = await import('./AuditLogger')
        await AuditLogger.log({
          eventType: 'workflow_completed',
          workflowId: wf.id,
          workflowCode: (wf as any).code,
          executionId: execution.id,
          payload: { duration },
        })
      } catch { /* audit log is best-effort */ }

      // Update workflow stats
      await Workflow.update(wf.id, {
        lastExecutionId: execution.id,
        lastExecutionStatus: 'success',
        lastExecutedAt: new Date().toISOString(),
        executionCount: (wf.executionCount || 0) + 1,
      })

      // Episode memory — best-effort, lazy-loaded so installs without
      // the ai module don't fail. Parallels what AgentHarness writes
      // after every successful agent run; means an agent reading
      // memories about a record sees both prior agent runs AND prior
      // workflow runs that touched it.
      try {
        const aiModuleId = '@buildlish/module-ai'
        const ai: any = await import(/* @vite-ignore */ aiModuleId)
        let summary: string
        try { summary = JSON.stringify(result ?? '').slice(0, 500) } catch { summary = '' }
        if (summary) {
          await ai.MemoryStore.write({
            kind: 'episode',
            text: `Workflow "${wf.code || wf.name}" completed (${duration}ms): ${summary}`,
            scope: 'tenant',
            confidence: 0.7,
            source: 'workflow_executor',
            sourceRef: execution.id,
          })
        }
      } catch { /* ai not available — skip */ }

      logger.info(`[Workflow] "${wf.name}" completed in ${duration}ms`)
      return { id: execution.id, status: 'success', outputData: result, duration }
    } catch (err: any) {
      // If a node parked the execution (Wait / RequestApproval / AskUser),
      // surface that — don't overwrite the `waiting` status with `failed`.
      if (err?.isWait) {
        logger.info(`[Workflow] "${wf.name}" parked (waiting) after ${Date.now() - startTime}ms`)
        return { id: execution.id, status: 'waiting', waiting: true }
      }

      const duration = Date.now() - startTime

      await WorkflowExecution.update(execution.id, {
        status: 'failed',
        errorMessage: err.message,
        errorNodeId: err.nodeId || null,
        completedAt: new Date().toISOString(),
        duration,
      })

      await Workflow.update(wf.id, {
        lastExecutionId: execution.id,
        lastExecutionStatus: 'failed',
        lastExecutedAt: new Date().toISOString(),
        executionCount: (wf.executionCount || 0) + 1,
        failCount: (wf.failCount || 0) + 1,
      })

      // Audit failure
      try {
        const { AuditLogger } = await import('./AuditLogger')
        await AuditLogger.log({
          eventType: 'node_failed',
          workflowId: wf.id,
          workflowCode: (wf as any).code,
          executionId: execution.id,
          nodeId: err.nodeId || null,
          payload: { error: err.message },
        })
      } catch { /* best-effort */ }

      // Error handler workflow (settings.errorWorkflowId) — fire and forget
      const errorWorkflowId = wf?.settings?.errorWorkflowId
      if (errorWorkflowId) {
        this.execute(errorWorkflowId, {
          originalExecutionId: execution.id,
          errorMessage: err.message,
          errorNodeId: err.nodeId || null,
          snapshot: { nodes: def.nodes, edges: def.edges },
        }, 'sub_workflow', { depth: (options.depth || 0) + 1 }).catch(() => {})
      }

      logger.error(`[Workflow] "${wf.name}" failed after ${duration}ms: ${err.message}`)
      return { id: execution.id, status: 'failed', error: err.message, duration }
    }
  }

  /**
   * Execute the DAG — topological sort + sequential node execution with branching.
   */
  private static async runDAG(
    def: WorkflowDef,
    inputData: any,
    executionId: string,
    depth: number,
    identity: { userId?: string | null; tenantId?: string | null; workflowCode?: string | null } = {},
    resumeFrom: Map<string, NodeOutput> = new Map(),
  ): Promise<any> {
    if (depth > 10) throw new Error('Maximum sub-workflow depth (10) exceeded')

    const { WorkflowNodeExecution } = await import('../models/WorkflowNodeExecution.model')

    // Build adjacency lists
    const inDegree = new Map<string, number>()
    const outEdges = new Map<string, WorkflowEdge[]>()
    const inEdges = new Map<string, WorkflowEdge[]>()

    for (const node of def.nodes) {
      inDegree.set(node.id, 0)
      outEdges.set(node.id, [])
      inEdges.set(node.id, [])
    }

    for (const edge of def.edges) {
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1)
      outEdges.get(edge.source)?.push(edge)
      inEdges.get(edge.target)?.push(edge)
    }

    // Topological sort (Kahn's algorithm)
    const sorted: string[] = []
    const queue: string[] = []

    for (const [nodeId, degree] of inDegree) {
      if (degree === 0) queue.push(nodeId)
    }

    while (queue.length > 0) {
      const nodeId = queue.shift()!
      sorted.push(nodeId)

      for (const edge of (outEdges.get(nodeId) || [])) {
        const newDegree = (inDegree.get(edge.target) || 0) - 1
        inDegree.set(edge.target, newDegree)
        if (newDegree === 0) queue.push(edge.target)
      }
    }

    // Execute nodes in topological order. Pre-seed nodeOutputs from
    // any resumed state so we don't re-run nodes that already
    // completed in a prior process.
    const nodeOutputs = new Map<string, NodeOutput>()
    for (const [nodeId, output] of resumeFrom) nodeOutputs.set(nodeId, output)
    const skippedNodes = new Set<string>()
    const nodeMap = new Map(def.nodes.map(n => [n.id, n]))

    const expressionEngine = new ExpressionEngine(nodeOutputs, inputData, { executionId })

    const context: ExecutionContext = {
      executionId,
      workflowId: def.id,
      nodeOutputs,
      triggerData: inputData,
      credentials: {},
      expressionEngine,
      depth,
      userId: identity.userId || null,
      tenantId: identity.tenantId || null,
      workflowCode: identity.workflowCode || null,
    }

    let lastOutput: NodeOutput | null = null

    for (const nodeId of sorted) {
      const nodeDef = nodeMap.get(nodeId)
      if (!nodeDef) continue

      // Resume short-circuit: this node already succeeded in a prior
      // attempt (we crashed/restarted after it ran). Use the cached
      // output, skip re-execution. Same effect downstream because
      // dependents read from nodeOutputs.
      if (nodeOutputs.has(nodeId) && !skippedNodes.has(nodeId)) {
        lastOutput = nodeOutputs.get(nodeId) || null
        continue
      }

      // Check if this node should be skipped (branch not taken)
      if (skippedNodes.has(nodeId)) {
        await WorkflowNodeExecution.create({
          executionId,
          nodeId,
          nodeName: nodeDef.name,
          nodeType: nodeDef.type,
          status: 'skipped',
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          duration: 0,
        })
        continue
      }

      // Check if all parent branches have been skipped
      const parentEdges = inEdges.get(nodeId) || []
      if (parentEdges.length > 0) {
        const allParentsSkipped = parentEdges.every(e => skippedNodes.has(e.source))
        if (allParentsSkipped) {
          skippedNodes.add(nodeId)
          continue
        }
      }

      // Collect input from parent nodes
      const input = this.collectInput(nodeId, parentEdges, nodeOutputs, inputData)

      // Resolve expressions in parameters. Inject `__nodeId` so
      // approval / ask-user nodes can correlate the row on resume.
      const resolvedParams = {
        ...expressionEngine.resolve(nodeDef.parameters || {}),
        __nodeId: nodeId,
      }

      // Get node implementation
      const nodeImpl = NodeRegistry.get(nodeDef.type)
      if (!nodeImpl) {
        throw Object.assign(new Error(`Unknown node type: ${nodeDef.type}`), { nodeId })
      }

      // Execute with retry/error handling
      const settings = nodeDef.settings || {}
      const maxAttempts = settings.retryOnFail ? (settings.maxRetries || 3) : 1
      let lastError: Error | null = null
      let output: NodeOutput | null = null

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const nodeExecStart = Date.now()

        try {
          const nodeExec = await WorkflowNodeExecution.create<any>({
            executionId,
            nodeId,
            nodeName: nodeDef.name,
            nodeType: nodeDef.type,
            status: 'running',
            inputData: input,
            startedAt: new Date().toISOString(),
            attempt,
            maxAttempts,
          })

          // Execute with timeout
          const timeout = settings.timeout || 30_000
          output = await Promise.race([
            nodeImpl.execute(input, resolvedParams, context),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Node execution timed out')), timeout)
            ),
          ])

          const duration = Date.now() - nodeExecStart

          await WorkflowNodeExecution.update(nodeExec.id, {
            status: 'success',
            outputData: output,
            completedAt: new Date().toISOString(),
            duration,
          })

          lastError = null
          break // Success — exit retry loop
        } catch (err: any) {
          lastError = err

          // Wait marker — node parked the execution. Don't retry, don't
          // log as failed; just propagate so the outer execute() sees
          // status='waiting' (already set by the node before throw).
          if (err?.isWait) {
            throw Object.assign(err, { nodeId })
          }

          const duration = Date.now() - nodeExecStart

          // Update node execution as failed
          await WorkflowNodeExecution.create({
            executionId,
            nodeId,
            nodeName: nodeDef.name,
            nodeType: nodeDef.type,
            status: 'failed',
            inputData: input,
            errorMessage: err.message,
            startedAt: new Date().toISOString(),
            completedAt: new Date().toISOString(),
            duration,
            attempt,
            maxAttempts,
          }).catch(() => {})

          if (attempt < maxAttempts) {
            const delay = settings.retryDelay || 1000 * attempt
            await new Promise(r => setTimeout(r, delay))
          }
        }
      }

      // Handle failure
      if (lastError && !output) {
        if (settings.continueOnFail) {
          // Pass error info as output so downstream can inspect
          output = {
            items: [{ error: lastError.message, errorNode: nodeId }],
            metadata: { hasError: true },
          }
        } else {
          throw Object.assign(lastError, { nodeId })
        }
      }

      if (output) {
        nodeOutputs.set(nodeId, output)
        lastOutput = output

        // Handle branching: if output.routeTo is set, skip non-matching branches
        if (output.routeTo !== undefined) {
          const edges = outEdges.get(nodeId) || []
          for (const edge of edges) {
            if (edge.sourceHandle && edge.sourceHandle !== output.routeTo) {
              // Mark this branch's downstream nodes as skipped
              this.markBranchSkipped(edge.target, outEdges, skippedNodes)
            }
          }
        }
      }
    }

    // Return the output of the last executed node
    return lastOutput?.items || null
  }

  /**
   * Recursively mark all downstream nodes of a branch as skipped.
   */
  private static markBranchSkipped(
    nodeId: string,
    outEdges: Map<string, WorkflowEdge[]>,
    skippedNodes: Set<string>
  ): void {
    if (skippedNodes.has(nodeId)) return
    skippedNodes.add(nodeId)
    for (const edge of (outEdges.get(nodeId) || [])) {
      this.markBranchSkipped(edge.target, outEdges, skippedNodes)
    }
  }

  /**
   * Collect input for a node from its parent nodes' outputs.
   */
  private static collectInput(
    nodeId: string,
    parentEdges: WorkflowEdge[],
    nodeOutputs: Map<string, NodeOutput>,
    triggerInput: any
  ): NodeInput {
    if (parentEdges.length === 0) {
      // Trigger node — use initial input
      return { items: Array.isArray(triggerInput) ? triggerInput : [triggerInput || {}], metadata: {} }
    }

    // Merge items from all parent nodes
    const allItems: any[] = []
    for (const edge of parentEdges) {
      const parentOutput = nodeOutputs.get(edge.source)
      if (parentOutput?.items) {
        allItems.push(...parentOutput.items)
      }
    }

    return { items: allItems.length > 0 ? allItems : [{}], metadata: {} }
  }
}
