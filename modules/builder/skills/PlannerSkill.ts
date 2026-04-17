import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'
import { PlannerService } from '../services/PlannerService'

/**
 * PlannerSkill — generates a phased implementation plan with Mermaid diagrams
 * before any code generation begins. This gives the user a clear roadmap
 * of what will be built and in what order.
 */
export class PlannerSkill extends BaseSkill {
  readonly name = 'generate_plan'
  readonly description = 'Generate a phased implementation plan with ERP relation diagrams, workflow previews, and user journey charts before building. Call this FIRST when the user wants to plan before coding.'

  readonly inputSchema = {
    type: 'object',
    properties: {
      description: {
        type: 'string',
        description: 'Natural language description of the module or customization to plan',
      },
    },
    required: ['description'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { description } = input

    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return {
        success: false,
        artifacts: [],
        message: 'Description must be at least 10 characters long.',
      }
    }

    try {
      const plan = PlannerService.generatePlan(description.trim())

      // Build a markdown summary of the plan
      const summaryParts: string[] = [
        `## Implementation Plan: ${plan.name}\n`,
        plan.description,
        `\n**${plan.phases.length} phases** with **${plan.totalTasks} tasks** total\n`,
      ]

      for (const phase of plan.phases) {
        const taskCount = phase.tasks.length
        summaryParts.push(`### Phase ${phase.sequence}: ${phase.name} (${taskCount} tasks)`)
        summaryParts.push(phase.description)
        for (const task of phase.tasks) {
          summaryParts.push(`- [ ] ${task.title}`)
        }
        if (phase.notes?.length) {
          summaryParts.push(`\n*Notes: ${phase.notes.join(', ')}*`)
        }
        summaryParts.push('')
      }

      // Add Mermaid diagrams to artifacts
      const artifacts: SkillResult['artifacts'] = []

      if (plan.erdDiagram) {
        artifacts.push({
          type: 'diagram',
          name: 'ERP Entity Relationships',
          filePath: `modules/${plan.recommendation.moduleConfig.code}/docs/erd.mermaid`,
          content: plan.erdDiagram,
          language: 'mermaid',
        })
      }

      if (plan.workflowDiagram) {
        artifacts.push({
          type: 'diagram',
          name: 'Workflow State Diagram',
          filePath: `modules/${plan.recommendation.moduleConfig.code}/docs/workflow.mermaid`,
          content: plan.workflowDiagram,
          language: 'mermaid',
        })
      }

      if (plan.userJourneyDiagram) {
        artifacts.push({
          type: 'diagram',
          name: 'User Journey',
          filePath: `modules/${plan.recommendation.moduleConfig.code}/docs/user-journey.mermaid`,
          content: plan.userJourneyDiagram,
          language: 'mermaid',
        })
      }

      return {
        success: true,
        artifacts,
        message: summaryParts.join('\n'),
        contextUpdates: {
          decisions: [
            ...context.decisions,
            `Plan created: ${plan.phases.length} phases, ${plan.totalTasks} tasks`,
            `Module: ${plan.recommendation.moduleConfig.name} (${plan.recommendation.moduleConfig.code})`,
          ],
        },
      }
    } catch (error: any) {
      return {
        success: false,
        artifacts: [],
        message: `Planning failed: ${error.message}`,
      }
    }
  }
}
