import { logger, ModelRegistry } from '@buildlish/core'
import { CoPilotAnalyzer, type ArchitectureRecommendation, type ModelRecommendation, type WorkflowRecommendation } from './CoPilotAnalyzer'
import { BuilderPlan } from '../models/BuilderPlan.model'

// ─── Types ──────────────────────────────────────────────────────

export interface PlanTask {
  id: string
  title: string
  status: 'pending' | 'done' | 'skipped'
  skill?: string         // builder skill to invoke (e.g., generate_model)
  skillInput?: any       // pre-computed input for the skill
  notes?: string
}

export interface PlanPhase {
  id: string
  name: string
  description: string
  sequence: number
  status: 'pending' | 'in_progress' | 'done'
  tasks: PlanTask[]
  notes?: string[]
}

export interface PlanResult {
  name: string
  description: string
  phases: PlanPhase[]
  recommendation: ArchitectureRecommendation
  erdDiagram: string
  workflowDiagram: string
  userJourneyDiagram: string
  totalTasks: number
}

// ─── Service ────────────────────────────────────────────────────

export class PlannerService {

  /**
   * Generate a full implementation plan from a natural language description.
   * Returns phases with tasks, plus Mermaid diagrams for ERD, workflows, and user journey.
   */
  static generatePlan(description: string): PlanResult {
    // 1. Use CoPilotAnalyzer to get architecture recommendation
    const recommendation = CoPilotAnalyzer.analyzeRequirements(description)
    const { moduleConfig, suggestedModels, suggestedWorkflows, suggestedMenus } = recommendation

    // 2. Build phased plan from the recommendation
    const phases = this.buildPhases(recommendation, description)

    // 3. Generate Mermaid diagrams
    const erdDiagram = this.generateERD(suggestedModels, moduleConfig.code)
    const workflowDiagram = this.generateWorkflowDiagram(suggestedWorkflows)
    const userJourneyDiagram = this.generateUserJourney(recommendation, description)

    const totalTasks = phases.reduce((sum, p) => sum + p.tasks.length, 0)

    return {
      name: moduleConfig.name,
      description: moduleConfig.description,
      phases,
      recommendation,
      erdDiagram,
      workflowDiagram,
      userJourneyDiagram,
      totalTasks,
    }
  }

  /**
   * Save a plan result to the database.
   */
  static async savePlan(planResult: PlanResult, userId?: string): Promise<any> {
    const plan = await BuilderPlan.create({
      name: planResult.name,
      description: planResult.description,
      requirement: planResult.description,
      status: 'ready',
      phases: planResult.phases,
      erdDiagram: planResult.erdDiagram,
      workflowDiagram: planResult.workflowDiagram,
      userJourneyDiagram: planResult.userJourneyDiagram,
      recommendation: planResult.recommendation,
      moduleConfig: planResult.recommendation.moduleConfig,
      totalTasks: planResult.totalTasks,
      completedTasks: 0,
      createdBy: userId,
    })
    return plan
  }

  /**
   * Update task status within a plan's phases.
   */
  static async updateTaskStatus(
    planId: string,
    phaseId: string,
    taskId: string,
    status: 'pending' | 'done' | 'skipped'
  ): Promise<any> {
    const plan = await BuilderPlan.findById(planId) as any
    if (!plan) throw new Error('Plan not found')

    const phases: PlanPhase[] = plan.phases || []
    const phase = phases.find(p => p.id === phaseId)
    if (!phase) throw new Error('Phase not found')

    const task = phase.tasks.find(t => t.id === taskId)
    if (!task) throw new Error('Task not found')

    task.status = status

    // Update phase status
    const allDone = phase.tasks.every(t => t.status === 'done' || t.status === 'skipped')
    const anyDone = phase.tasks.some(t => t.status === 'done')
    if (allDone) {
      phase.status = 'done'
    } else if (anyDone) {
      phase.status = 'in_progress'
    }

    // Count completed tasks
    const completedTasks = phases.reduce(
      (sum, p) => sum + p.tasks.filter(t => t.status === 'done').length,
      0
    )

    // Update overall plan status
    const allPhasesDone = phases.every(p => p.status === 'done')
    const planStatus = allPhasesDone ? 'completed' : 'in_progress'

    await BuilderPlan.update(planId, {
      phases,
      completedTasks,
      status: planStatus,
    })

    return { phases, completedTasks, status: planStatus }
  }

  // ─── Phase Generation ─────────────────────────────────────────

  private static buildPhases(rec: ArchitectureRecommendation, description: string): PlanPhase[] {
    const phases: PlanPhase[] = []
    const { moduleConfig, suggestedModels, suggestedWorkflows, suggestedMenus } = rec
    let seq = 1

    // Phase 1: Foundation — Manifest + Data Models
    const foundationTasks: PlanTask[] = [
      {
        id: `t_${seq}_1`,
        title: `Create module manifest (${moduleConfig.code})`,
        status: 'pending',
        skill: 'generate_manifest',
        skillInput: {
          name: moduleConfig.name,
          code: moduleConfig.code,
          description: moduleConfig.description,
          category: moduleConfig.category,
          icon: moduleConfig.icon,
          color: moduleConfig.color,
          sequence: 15,
        },
      },
    ]

    for (let i = 0; i < suggestedModels.length; i++) {
      const model = suggestedModels[i]
      foundationTasks.push({
        id: `t_${seq}_${i + 2}`,
        title: `Create model: ${model.className} (${model.tableName})`,
        status: 'pending',
        skill: 'generate_model',
        skillInput: this.buildModelSkillInput(model, moduleConfig.code),
        notes: model.description,
      })
    }

    phases.push({
      id: `phase_${seq}`,
      name: 'Foundation',
      description: `Set up module manifest and ${suggestedModels.length} data model(s) with fields, relations, and indexes`,
      sequence: seq++,
      status: 'pending',
      tasks: foundationTasks,
      notes: [
        `Module: ${moduleConfig.name} (${moduleConfig.code})`,
        `${suggestedModels.length} models with ${suggestedModels.reduce((s, m) => s + m.fields.length, 0)} total fields`,
      ],
    })

    // Phase 2: Views — List + Form views for each model
    const viewTasks: PlanTask[] = suggestedModels.map((model, i) => ({
      id: `t_${seq}_${i + 1}`,
      title: `Create list & form views for ${model.className}`,
      status: 'pending' as const,
      skill: 'generate_views',
      notes: `Fields: ${model.fields.map(f => f.name).join(', ')}`,
    }))

    phases.push({
      id: `phase_${seq}`,
      name: 'Views & UI',
      description: `Build list and form views for all ${suggestedModels.length} models with proper field types, layouts, and filters`,
      sequence: seq++,
      status: 'pending',
      tasks: viewTasks,
    })

    // Phase 3: Workflows (if any)
    if (suggestedWorkflows.length > 0) {
      const wfTasks: PlanTask[] = suggestedWorkflows.map((wf, i) => {
        const stateNames = Object.values(wf.states).map(s => s.label).join(' → ')
        return {
          id: `t_${seq}_${i + 1}`,
          title: `Configure workflow: ${wf.model} (${stateNames})`,
          status: 'pending' as const,
          notes: `States: ${stateNames}, ${wf.transitions.length} transitions`,
        }
      })

      wfTasks.push({
        id: `t_${seq}_${suggestedWorkflows.length + 1}`,
        title: 'Add server actions for workflow transitions',
        status: 'pending',
        skill: 'generate_actions',
      })

      phases.push({
        id: `phase_${seq}`,
        name: 'Workflows & Actions',
        description: `Set up state machines and transition actions for ${suggestedWorkflows.length} workflow(s)`,
        sequence: seq++,
        status: 'pending',
        tasks: wfTasks,
      })
    }

    // Phase 4: Navigation & Menus
    const menuTasks: PlanTask[] = [
      {
        id: `t_${seq}_1`,
        title: 'Create navigation menu hierarchy',
        status: 'pending',
        skill: 'generate_menus',
      },
    ]

    if (suggestedModels.length >= 3) {
      menuTasks.push({
        id: `t_${seq}_2`,
        title: 'Create dashboard with KPI widgets and charts',
        status: 'pending',
        skill: 'generate_dashboard',
      })
    }

    phases.push({
      id: `phase_${seq}`,
      name: 'Navigation & Dashboard',
      description: 'Set up sidebar menu structure and optional dashboard overview',
      sequence: seq++,
      status: 'pending',
      tasks: menuTasks,
    })

    // Phase 5: Data & i18n
    const dataTasks: PlanTask[] = [
      {
        id: `t_${seq}_1`,
        title: 'Create seed/demo data',
        status: 'pending',
        skill: 'generate_data',
      },
      {
        id: `t_${seq}_2`,
        title: 'Generate translation files (en_US + ar_SA)',
        status: 'pending',
        skill: 'generate_i18n',
      },
    ]

    phases.push({
      id: `phase_${seq}`,
      name: 'Data & Localization',
      description: 'Create demo seed data and i18n translation files',
      sequence: seq++,
      status: 'pending',
      tasks: dataTasks,
    })

    // Phase 6: Integration (if module has dependencies or extends existing modules)
    const integrationTasks: PlanTask[] = []
    const existingModels = Array.from(ModelRegistry.getAllModels().keys())

    // Check if any model references existing tables
    for (const model of suggestedModels) {
      for (const field of model.fields) {
        if (field.reference && existingModels.includes(field.reference)) {
          integrationTasks.push({
            id: `t_${seq}_${integrationTasks.length + 1}`,
            title: `Add view extension: show ${model.className} on ${field.reference} form`,
            status: 'pending',
            skill: 'generate_view_extension',
            notes: `Add smart button or tab to ${field.reference} form linking back to ${model.className}`,
          })
        }
      }
    }

    if (integrationTasks.length > 0) {
      phases.push({
        id: `phase_${seq}`,
        name: 'ERP Integration',
        description: 'Extend existing module views with smart buttons and cross-references',
        sequence: seq++,
        status: 'pending',
        tasks: integrationTasks,
      })
    }

    return phases
  }

  private static buildModelSkillInput(model: ModelRecommendation, moduleCode: string): any {
    const fields: Record<string, any> = {}
    for (const f of model.fields) {
      const fieldDef: any = { type: f.type, required: f.required }
      if (f.reference) {
        fieldDef.type = 'uuid'
        fieldDef.reference = { table: f.reference, field: 'id', onDelete: 'SET NULL' }
      }
      if (f.enum) {
        fieldDef.enumName = `${model.tableName}_${f.name}_enum`
        fieldDef.enum = f.enum
        fieldDef.default = f.enum[0]
      }
      if (f.type === 'boolean') {
        fieldDef.default = false
      }
      fields[f.name] = fieldDef
    }

    return {
      className: model.className,
      tableName: model.tableName,
      moduleCode,
      fields,
    }
  }

  // ─── Mermaid: Entity Relationship Diagram ─────────────────────

  static generateERD(models: ModelRecommendation[], moduleCode: string): string {
    const lines: string[] = ['erDiagram']

    for (const model of models) {
      // Entity definition
      lines.push(`    ${model.className} {`)
      for (const field of model.fields) {
        const pk = field.name === 'id' ? 'PK' : ''
        const fk = field.reference ? 'FK' : ''
        const marker = pk || fk
        const type = field.reference ? 'uuid' : field.type
        lines.push(`        ${type} ${field.name}${marker ? ` "${marker}"` : ''}`)
      }
      lines.push('    }')
    }

    // Relationships
    for (const model of models) {
      for (const field of model.fields) {
        if (field.reference) {
          // Find the referenced model
          const refModel = models.find(m => m.tableName === field.reference)
          const refName = refModel ? refModel.className : this.tableToPascal(field.reference)
          const label = field.name.replace(/Id$/, '')
          lines.push(`    ${refName} ||--o{ ${model.className} : "${label}"`)
        }
      }
    }

    return lines.join('\n')
  }

  // ─── Mermaid: Workflow State Diagram ──────────────────────────

  static generateWorkflowDiagram(workflows: WorkflowRecommendation[]): string {
    if (workflows.length === 0) return ''

    const lines: string[] = ['stateDiagram-v2']

    for (const wf of workflows) {
      if (workflows.length > 1) {
        lines.push(`    state "${wf.model} Workflow" as ${wf.model.replace(/\s+/g, '_')} {`)
      }

      const indent = workflows.length > 1 ? '        ' : '    '
      const stateEntries = Object.entries(wf.states).sort(([, a], [, b]) => a.sequence - b.sequence)

      // First state gets [*] transition
      if (stateEntries.length > 0) {
        lines.push(`${indent}[*] --> ${stateEntries[0][0]}`)
      }

      // State labels
      for (const [key, state] of stateEntries) {
        lines.push(`${indent}${key} : ${state.label}`)
      }

      // Transitions
      for (const tr of wf.transitions) {
        const froms = Array.isArray(tr.from) ? tr.from : [tr.from]
        for (const from of froms) {
          lines.push(`${indent}${from} --> ${tr.to} : ${tr.label}`)
        }
      }

      // Terminal states
      for (const [key, state] of stateEntries) {
        // Heuristic: states named cancelled, archived, closed, done are terminal
        if (/^(cancelled|archived|closed|done|completed|rejected)$/i.test(key)) {
          lines.push(`${indent}${key} --> [*]`)
        }
      }

      if (workflows.length > 1) {
        lines.push('    }')
      }
    }

    return lines.join('\n')
  }

  // ─── Mermaid: User Journey ────────────────────────────────────

  static generateUserJourney(rec: ArchitectureRecommendation, description: string): string {
    const { moduleConfig, suggestedModels, suggestedWorkflows, suggestedMenus } = rec
    const lines: string[] = [`journey`, `    title User Journey: ${moduleConfig.name}`]

    // Section 1: Setup
    lines.push(`    section Setup`)
    lines.push(`        Install ${moduleConfig.name} module: 5: Admin`)
    lines.push(`        Configure settings: 4: Admin`)

    // Section 2: Core data entry — based on models
    // Identify "master data" models (no FK to other module models) vs "transactional" models
    const masterModels = suggestedModels.filter(m =>
      !m.fields.some(f => f.reference && suggestedModels.some(sm => sm.tableName === f.reference))
    )
    const transactionalModels = suggestedModels.filter(m =>
      m.fields.some(f => f.reference && suggestedModels.some(sm => sm.tableName === f.reference))
    )

    if (masterModels.length > 0) {
      lines.push(`    section Master Data`)
      for (const m of masterModels) {
        lines.push(`        Create ${m.name}: 4: Admin, User`)
      }
    }

    if (transactionalModels.length > 0) {
      lines.push(`    section Daily Operations`)
      for (const m of transactionalModels) {
        lines.push(`        Create ${m.name}: 5: User`)
      }
    }

    // Section 3: Workflows — based on workflow transitions
    if (suggestedWorkflows.length > 0) {
      lines.push(`    section Workflow Processing`)
      for (const wf of suggestedWorkflows) {
        const stateEntries = Object.entries(wf.states).sort(([, a], [, b]) => a.sequence - b.sequence)
        for (const [, state] of stateEntries) {
          const score = /draft|new|pending/i.test(state.label) ? 3 :
                       /confirm|process|progress/i.test(state.label) ? 4 :
                       /done|complete|close/i.test(state.label) ? 5 :
                       /cancel|reject|fail/i.test(state.label) ? 2 : 4
          lines.push(`        ${state.label} ${wf.model}: ${score}: User`)
        }
      }
    }

    // Section 4: Reporting
    lines.push(`    section Reporting & Analysis`)
    lines.push(`        View dashboard: 5: Manager`)
    lines.push(`        Export reports: 4: Manager`)

    return lines.join('\n')
  }

  // ─── Helpers ──────────────────────────────────────────────────

  private static tableToPascal(tableName: string): string {
    let name = tableName
    if (name.endsWith('ies')) name = name.slice(0, -3) + 'y'
    else if (name.endsWith('ses')) name = name.slice(0, -2)
    else if (name.endsWith('s') && !name.endsWith('ss') && !name.endsWith('us')) name = name.slice(0, -1)
    return name.split(/[-_]/).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join('')
  }
}
