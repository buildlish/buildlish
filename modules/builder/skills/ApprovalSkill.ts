import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

export class ApprovalSkill extends BaseSkill {
  readonly name = 'generate_approval_workflow'
  readonly description = `Generate an approval workflow definition and approval service for a Buildlish model. Produces a workflow config file that defines states, approval gates, and transitions, plus an ApprovalService that handles the approval logic (approve, reject, request changes). Approval states require a specific approver_field (a user FK) to gate transitions.`

  readonly inputSchema = {
    type: 'object',
    properties: {
      modelClassName: {
        type: 'string',
        description: 'PascalCase class name of the model this workflow applies to (e.g., "PurchaseOrder")',
      },
      states: {
        type: 'array',
        description: 'All workflow states including non-approval states',
        items: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'State key (e.g., "draft", "pending_approval", "approved")' },
            label: { type: 'string', description: 'Human-readable label' },
            color: { type: 'string', description: 'Optional color for UI (e.g., "gray", "yellow", "green", "red")' },
          },
          required: ['key', 'label'],
        },
      },
      approvalStates: {
        type: 'array',
        description: 'States that require approval. Each references an approver_field on the model (FK to users).',
        items: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'State key that requires approval (must exist in states array)' },
            approver_field: { type: 'string', description: 'Field name on the model that holds the approver user ID' },
            auto_transition_to: { type: 'string', description: 'Optional state to auto-transition to after approval' },
          },
          required: ['key', 'approver_field'],
        },
      },
      transitions: {
        type: 'array',
        description: 'Allowed state transitions',
        items: {
          type: 'object',
          properties: {
            from: { type: 'string', description: 'Source state key' },
            to: { type: 'string', description: 'Target state key' },
            label: { type: 'string', description: 'Action label shown in UI (e.g., "Submit for Approval")' },
          },
          required: ['from', 'to', 'label'],
        },
      },
    },
    required: ['modelClassName', 'states', 'approvalStates', 'transitions'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { modelClassName, states, approvalStates, transitions } = input as {
      modelClassName: string
      states: Array<{ key: string; label: string; color?: string }>
      approvalStates: Array<{ key: string; approver_field: string; auto_transition_to?: string }>
      transitions: Array<{ from: string; to: string; label: string }>
    }

    const validationErrors = this.validateInput(modelClassName, states, approvalStates, transitions)
    if (validationErrors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Approval workflow validation failed:\n${validationErrors.join('\n')}`,
      }
    }

    const workflowCode = this.generateWorkflowConfig(modelClassName, states, approvalStates, transitions)
    const serviceCode = this.generateApprovalService(modelClassName, states, approvalStates, transitions)

    const modelNameKebab = this.toKebab(modelClassName)

    return {
      success: true,
      artifacts: [
        {
          type: 'workflow-config',
          name: `${modelNameKebab}.workflow.ts`,
          filePath: `workflows/${modelNameKebab}.workflow.ts`,
          content: workflowCode,
          language: 'typescript',
        },
        {
          type: 'approval-service',
          name: `${modelClassName}ApprovalService.ts`,
          filePath: `src/services/${modelClassName}ApprovalService.ts`,
          content: serviceCode,
          language: 'typescript',
        },
      ],
      contextUpdates: {
        dataFiles: [
          ...context.dataFiles,
          `workflows/${modelNameKebab}.workflow.ts`,
          `src/services/${modelClassName}ApprovalService.ts`,
        ],
      },
      message: `Generated approval workflow for ${modelClassName} with ${states.length} states, ${approvalStates.length} approval gate(s), and ${transitions.length} transitions.`,
    }
  }

  // ─── Validation ─────────────────────────────────────────────

  private validateInput(
    modelClassName: string,
    states: Array<{ key: string; label: string; color?: string }>,
    approvalStates: Array<{ key: string; approver_field: string; auto_transition_to?: string }>,
    transitions: Array<{ from: string; to: string; label: string }>,
  ): string[] {
    const errors: string[] = []

    if (!modelClassName || typeof modelClassName !== 'string') {
      errors.push('- modelClassName is required and must be a string')
    } else if (!/^[A-Z][a-zA-Z0-9]*$/.test(modelClassName)) {
      errors.push(`- modelClassName "${modelClassName}" must be PascalCase`)
    }

    if (!states || !Array.isArray(states) || states.length === 0) {
      errors.push('- states array is required and must have at least one state')
      return errors
    }

    const stateKeys = new Set(states.map((s) => s.key))

    for (const state of states) {
      if (!state.key || typeof state.key !== 'string') {
        errors.push('- Each state must have a "key" string')
      }
      if (!state.label || typeof state.label !== 'string') {
        errors.push(`- State "${state.key || '?'}" must have a "label" string`)
      }
    }

    if (!approvalStates || !Array.isArray(approvalStates) || approvalStates.length === 0) {
      errors.push('- approvalStates array is required and must have at least one approval state')
    } else {
      for (const as of approvalStates) {
        if (!as.key || !stateKeys.has(as.key)) {
          errors.push(`- Approval state key "${as.key || '?'}" must exist in the states array`)
        }
        if (!as.approver_field || typeof as.approver_field !== 'string') {
          errors.push(`- Approval state "${as.key || '?'}" must have an "approver_field"`)
        }
        if (as.auto_transition_to && !stateKeys.has(as.auto_transition_to)) {
          errors.push(`- auto_transition_to "${as.auto_transition_to}" for state "${as.key}" does not exist in states`)
        }
      }
    }

    if (!transitions || !Array.isArray(transitions) || transitions.length === 0) {
      errors.push('- transitions array is required and must have at least one transition')
    } else {
      for (const t of transitions) {
        if (!t.from || !stateKeys.has(t.from)) {
          errors.push(`- Transition "from" state "${t.from || '?'}" does not exist in states`)
        }
        if (!t.to || !stateKeys.has(t.to)) {
          errors.push(`- Transition "to" state "${t.to || '?'}" does not exist in states`)
        }
        if (!t.label || typeof t.label !== 'string') {
          errors.push(`- Transition from "${t.from}" to "${t.to}" must have a "label"`)
        }
      }
    }

    return errors
  }

  // ─── Workflow Config Generation ────────────────────────────

  private generateWorkflowConfig(
    modelClassName: string,
    states: Array<{ key: string; label: string; color?: string }>,
    approvalStates: Array<{ key: string; approver_field: string; auto_transition_to?: string }>,
    transitions: Array<{ from: string; to: string; label: string }>,
  ): string {
    const lines: string[] = []

    lines.push(`/**`)
    lines.push(` * Approval workflow configuration for ${modelClassName}`)
    lines.push(` * Auto-generated by ApprovalSkill`)
    lines.push(` */`)
    lines.push(``)
    lines.push(`export interface WorkflowState {`)
    lines.push(`  key: string`)
    lines.push(`  label: string`)
    lines.push(`  color?: string`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export interface ApprovalGate {`)
    lines.push(`  stateKey: string`)
    lines.push(`  approverField: string`)
    lines.push(`  autoTransitionTo?: string`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export interface WorkflowTransition {`)
    lines.push(`  from: string`)
    lines.push(`  to: string`)
    lines.push(`  label: string`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export interface ApprovalWorkflowConfig {`)
    lines.push(`  modelClassName: string`)
    lines.push(`  stateField: string`)
    lines.push(`  states: WorkflowState[]`)
    lines.push(`  approvalGates: ApprovalGate[]`)
    lines.push(`  transitions: WorkflowTransition[]`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export const ${modelClassName}Workflow: ApprovalWorkflowConfig = {`)
    lines.push(`  modelClassName: '${modelClassName}',`)
    lines.push(`  stateField: 'state',`)
    lines.push(`  states: [`)
    for (const s of states) {
      const colorPart = s.color ? `, color: '${s.color}'` : ''
      lines.push(`    { key: '${s.key}', label: '${this.escapeString(s.label)}'${colorPart} },`)
    }
    lines.push(`  ],`)
    lines.push(`  approvalGates: [`)
    for (const as of approvalStates) {
      const autoPart = as.auto_transition_to ? `, autoTransitionTo: '${as.auto_transition_to}'` : ''
      lines.push(`    { stateKey: '${as.key}', approverField: '${as.approver_field}'${autoPart} },`)
    }
    lines.push(`  ],`)
    lines.push(`  transitions: [`)
    for (const t of transitions) {
      lines.push(`    { from: '${t.from}', to: '${t.to}', label: '${this.escapeString(t.label)}' },`)
    }
    lines.push(`  ],`)
    lines.push(`}`)
    lines.push(``)

    return lines.join('\n')
  }

  // ─── Approval Service Generation ──────────────────────────

  private generateApprovalService(
    modelClassName: string,
    states: Array<{ key: string; label: string; color?: string }>,
    approvalStates: Array<{ key: string; approver_field: string; auto_transition_to?: string }>,
    transitions: Array<{ from: string; to: string; label: string }>,
  ): string {
    const lines: string[] = []
    const modelNameKebab = this.toKebab(modelClassName)

    lines.push(`/**`)
    lines.push(` * Approval service for ${modelClassName}`)
    lines.push(` * Auto-generated by ApprovalSkill`)
    lines.push(` *`)
    lines.push(` * Handles approve, reject, and request-changes logic`)
    lines.push(` * for approval-gated workflow states.`)
    lines.push(` */`)
    lines.push(``)
    lines.push(`import { ${modelClassName}Workflow } from '../workflows/${modelNameKebab}.workflow'`)
    lines.push(`import type { ApprovalWorkflowConfig, ApprovalGate } from '../workflows/${modelNameKebab}.workflow'`)
    lines.push(``)
    lines.push(`export interface ApprovalContext {`)
    lines.push(`  recordId: string`)
    lines.push(`  currentState: string`)
    lines.push(`  currentUserId: string`)
    lines.push(`  record: Record<string, any>`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export interface ApprovalResult {`)
    lines.push(`  success: boolean`)
    lines.push(`  newState?: string`)
    lines.push(`  message: string`)
    lines.push(`}`)
    lines.push(``)
    lines.push(`export class ${modelClassName}ApprovalService {`)
    lines.push(`  private config: ApprovalWorkflowConfig`)
    lines.push(``)
    lines.push(`  constructor() {`)
    lines.push(`    this.config = ${modelClassName}Workflow`)
    lines.push(`  }`)
    lines.push(``)

    // ── getApprovalGate ──
    lines.push(`  /**`)
    lines.push(`   * Check if a state has an approval gate.`)
    lines.push(`   */`)
    lines.push(`  getApprovalGate(stateKey: string): ApprovalGate | undefined {`)
    lines.push(`    return this.config.approvalGates.find((g) => g.stateKey === stateKey)`)
    lines.push(`  }`)
    lines.push(``)

    // ── canTransition ──
    lines.push(`  /**`)
    lines.push(`   * Check if a transition from one state to another is allowed.`)
    lines.push(`   */`)
    lines.push(`  canTransition(from: string, to: string): boolean {`)
    lines.push(`    return this.config.transitions.some((t) => t.from === from && t.to === to)`)
    lines.push(`  }`)
    lines.push(``)

    // ── getAvailableTransitions ──
    lines.push(`  /**`)
    lines.push(`   * Get all available transitions from a given state.`)
    lines.push(`   */`)
    lines.push(`  getAvailableTransitions(fromState: string): Array<{ to: string; label: string }> {`)
    lines.push(`    return this.config.transitions`)
    lines.push(`      .filter((t) => t.from === fromState)`)
    lines.push(`      .map((t) => ({ to: t.to, label: t.label }))`)
    lines.push(`  }`)
    lines.push(``)

    // ── approve ──
    lines.push(`  /**`)
    lines.push(`   * Approve a record at an approval-gated state.`)
    lines.push(`   * Verifies the current user is the designated approver.`)
    lines.push(`   */`)
    lines.push(`  async approve(ctx: ApprovalContext): Promise<ApprovalResult> {`)
    lines.push(`    const gate = this.getApprovalGate(ctx.currentState)`)
    lines.push(`    if (!gate) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: \`State "\${ctx.currentState}" is not an approval-gated state.\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    const approverId = ctx.record[gate.approverField]`)
    lines.push(`    if (!approverId) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: \`No approver assigned in field "\${gate.approverField}".\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    if (approverId !== ctx.currentUserId) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: 'You are not the designated approver for this record.',`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    if (gate.autoTransitionTo) {`)
    lines.push(`      return {`)
    lines.push(`        success: true,`)
    lines.push(`        newState: gate.autoTransitionTo,`)
    lines.push(`        message: \`Approved. Record transitioned to "\${gate.autoTransitionTo}".\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    // Find the next transition from this approval state`)
    lines.push(`    const nextTransitions = this.getAvailableTransitions(ctx.currentState)`)
    lines.push(`    if (nextTransitions.length === 1) {`)
    lines.push(`      return {`)
    lines.push(`        success: true,`)
    lines.push(`        newState: nextTransitions[0].to,`)
    lines.push(`        message: \`Approved. Record transitioned to "\${nextTransitions[0].to}".\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    return {`)
    lines.push(`      success: true,`)
    lines.push(`      message: 'Approved. Select the next state manually.',`)
    lines.push(`    }`)
    lines.push(`  }`)
    lines.push(``)

    // ── reject ──
    lines.push(`  /**`)
    lines.push(`   * Reject a record at an approval-gated state.`)
    lines.push(`   * Returns the record to draft/initial state.`)
    lines.push(`   */`)
    lines.push(`  async reject(ctx: ApprovalContext, reason?: string): Promise<ApprovalResult> {`)
    lines.push(`    const gate = this.getApprovalGate(ctx.currentState)`)
    lines.push(`    if (!gate) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: \`State "\${ctx.currentState}" is not an approval-gated state.\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    const approverId = ctx.record[gate.approverField]`)
    lines.push(`    if (approverId !== ctx.currentUserId) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: 'You are not the designated approver for this record.',`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    // Reject always goes back to the first state (draft)`)
    lines.push(`    const draftState = this.config.states[0].key`)
    lines.push(`    return {`)
    lines.push(`      success: true,`)
    lines.push(`      newState: draftState,`)
    lines.push(`      message: reason`)
    lines.push(`        ? \`Rejected: \${reason}. Record returned to "\${draftState}".\``)
    lines.push(`        : \`Rejected. Record returned to "\${draftState}".\`,`)
    lines.push(`    }`)
    lines.push(`  }`)
    lines.push(``)

    // ── requestChanges ──
    lines.push(`  /**`)
    lines.push(`   * Request changes on a record at an approval-gated state.`)
    lines.push(`   * Returns the record to draft state for revision.`)
    lines.push(`   */`)
    lines.push(`  async requestChanges(ctx: ApprovalContext, notes: string): Promise<ApprovalResult> {`)
    lines.push(`    const gate = this.getApprovalGate(ctx.currentState)`)
    lines.push(`    if (!gate) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: \`State "\${ctx.currentState}" is not an approval-gated state.\`,`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    const approverId = ctx.record[gate.approverField]`)
    lines.push(`    if (approverId !== ctx.currentUserId) {`)
    lines.push(`      return {`)
    lines.push(`        success: false,`)
    lines.push(`        message: 'You are not the designated approver for this record.',`)
    lines.push(`      }`)
    lines.push(`    }`)
    lines.push(``)
    lines.push(`    const draftState = this.config.states[0].key`)
    lines.push(`    return {`)
    lines.push(`      success: true,`)
    lines.push(`      newState: draftState,`)
    lines.push(`      message: \`Changes requested: \${notes}. Record returned to "\${draftState}".\`,`)
    lines.push(`    }`)
    lines.push(`  }`)
    lines.push(`}`)
    lines.push(``)

    return lines.join('\n')
  }

  // ─── Helpers ───────────────────────────────────────────────

  private toKebab(pascalCase: string): string {
    return pascalCase
      .replace(/([A-Z])/g, (match, _, offset) => (offset > 0 ? '-' : '') + match.toLowerCase())
  }

  private escapeString(s: string): string {
    return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  }
}
