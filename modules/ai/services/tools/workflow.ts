import { ModelRegistry, WorkflowEngine } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'

/**
 * workflow.* — model state-machine operations.
 *
 *   • workflow.list_available — read-only; "what can I do on this row
 *     right now?". No approval.
 *   • workflow.transition     — flip a record from one state to
 *     another via a registered workflow.transition. Runs guards +
 *     post-transition hooks. Destructive — approval required.
 *   • workflow.run            — fire a named workflow execution
 *     (modules/workflow). Placeholder bridge; the real runner lives
 *     in the workflow module and is auto-discovered via skills, so
 *     the LLM mostly reaches for `skill.workflow.<name>` instead.
 *
 * The first two are thin wrappers around the existing in-process
 * WorkflowEngine. Same code path the form view's "Transition" button
 * uses — guards + onTransition hooks fire identically.
 */
export function registerWorkflowTools(): void {
  // ── workflow.list_available ────────────────────────────────────
  ToolRegistry.register({
    name: 'workflow.list_available',
    description:
      'List the workflow transitions available from a record\'s current state, given the caller\'s permissions. Read-only. Call this BEFORE workflow.transition.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Table name of the record.' },
        id:    { type: 'string', description: 'Record id.' },
      },
      required: ['model', 'id'],
    },
    async execute(args) {
      const Model: any = ModelRegistry.get(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      const workflow = (Model as any).options?.workflow
      if (!workflow) return { ok: false, error: `Model "${args.model}" has no workflow` }
      try {
        const record = await Model.findById(String(args.id))
        if (!record) return { ok: false, error: `Record not found: ${args.id}` }
        const current = record[workflow.field]
        const transitions = WorkflowEngine.getAvailableTransitions(workflow, current, [])
        return {
          ok: true,
          summary: `${transitions.length} transition${transitions.length === 1 ? '' : 's'} from "${current}"`,
          data: { currentState: current, transitions },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── workflow.transition ────────────────────────────────────────
  ToolRegistry.register({
    name: 'workflow.transition',
    description:
      'Transition a record to a target state. Runs the workflow\'s guard + onTransition hooks. Use AFTER workflow.list_available so you know the move is reachable. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        model:    { type: 'string' },
        id:       { type: 'string' },
        newState: { type: 'string', description: 'Target state reachable from the record\'s current state.' },
      },
      required: ['model', 'id', 'newState'],
    },
    requiresApproval: true,
    async execute(args) {
      const Model: any = ModelRegistry.get(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      const workflow = (Model as any).options?.workflow
      if (!workflow) return { ok: false, error: `Model "${args.model}" has no workflow` }
      try {
        const record = await Model.findById(String(args.id))
        if (!record) return { ok: false, error: `Record not found: ${args.id}` }
        const currentState = record[workflow.field]
        const transition = await WorkflowEngine.validate(
          Model, workflow, currentState, String(args.newState), record,
        )
        await Model.update(String(args.id), { [workflow.field]: String(args.newState) })
        const updated = await Model.findById(String(args.id))
        await WorkflowEngine.executePostTransition(Model, workflow, transition, updated)
        return {
          ok: true,
          summary: `${args.model}#${String(args.id).slice(0, 8)}: ${currentState} → ${args.newState}`,
          data: { from: currentState, to: args.newState, record: updated },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── workflow.run ───────────────────────────────────────────────
  // Thin descriptor-returning bridge to modules/workflow. The real
  // engine lives there; we don't take a hard dep on it from the AI
  // module. Modules that ship workflows surface them via the same
  // SkillMcpBridge path (`skill.<m>.<workflow>`), which is the
  // preferred call site.
  ToolRegistry.register({
    name: 'workflow.run',
    description:
      'Fire a named workflow execution. Modules expose workflows as skills (`skill.<module>.<name>`); call those directly when available. Use this only when you have a workflow code that isn\'t exposed as a skill. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        code:  { type: 'string', description: 'Workflow code.' },
        input: { type: 'object', description: 'Input payload for the workflow.' },
      },
      required: ['code'],
    },
    requiresApproval: true,
    async execute(args) {
      try {
        // Lazy resolve so the AI module doesn't hard-depend on
        // modules/workflow. If the workflow module isn't loaded,
        // we degrade gracefully.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const workflowMod: any = await import('@buildlish/module-workflow' as never).catch(() => null)
        const engine = workflowMod?.WorkflowRunner ?? workflowMod?.default
        if (!engine?.run) {
          return {
            ok: false,
            error:
              'workflow.run unavailable: modules/workflow not loaded or no `WorkflowRunner.run` export. ' +
              'Use skill.<module>.<workflow_name> instead when possible.',
          }
        }
        const result = await engine.run(String(args.code), (args.input as any) || {})
        return { ok: true, summary: `Ran workflow ${args.code}`, data: result }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}
