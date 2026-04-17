import type { AgentState, AgentTool } from '../AgentNode'
import { describeModelForAgent, loadRecordContext } from '../AgentNode'

/**
 * CRM Agent — specialized for lead/opportunity management.
 *
 * Domain knowledge:
 * - Lead lifecycle: new → qualified → proposition → negotiation → won/lost
 * - Pipeline stages, probability, expected revenue
 * - Activities (calls, meetings, follow-ups)
 * - Lead → Company → Quotation cross-module flow
 *
 * Tools:
 * - search_leads: find leads by criteria
 * - get_lead: read a specific lead with full context
 * - update_lead: modify lead fields
 * - transition_lead: move through pipeline workflow
 * - get_pipeline_stats: aggregate pipeline metrics
 * - create_activity: schedule follow-up activities
 */
export async function crmAgent(state: AgentState): Promise<Partial<AgentState>> {
  // Load CRM domain context
  const modelEntities = (state.entities || []).filter(e => e.type === 'model')
  const recordEntities = (state.entities || []).filter(e => e.type === 'record')

  // Build CRM-specific context
  let contextInfo = ''

  // If a specific lead/record is referenced, load its full context
  if (recordEntities.length > 0 && modelEntities.length > 0) {
    const firstModel = modelEntities[0]!
    const firstRecord = recordEntities[0]!
    const ctx = await loadRecordContext(firstModel.name, firstRecord.name)
    contextInfo = `\nLoaded context for ${firstModel.name} #${firstRecord.name}`
    if (ctx.sections) {
      contextInfo += `\nCross-module sections: ${ctx.sections.map(s => s.title).join(', ')}`
    }

    return {
      context: ctx,
      messages: [
        ...state.messages,
        {
          role: 'system',
          content: buildCrmSystemPrompt(contextInfo),
          agent: 'crm',
        },
      ],
      tools: getCrmTools(),
      visitedNodes: [...state.visitedNodes, 'crm'],
    }
  }

  // General CRM query — provide domain knowledge
  const crmModels = ['crm_leads', 'crm_stages', 'crm_activities', 'crm_tags']
    .map(m => describeModelForAgent(m))
    .join('\n')

  return {
    messages: [
      ...state.messages,
      {
        role: 'system',
        content: buildCrmSystemPrompt(crmModels),
        agent: 'crm',
      },
    ],
    tools: getCrmTools(),
    visitedNodes: [...state.visitedNodes, 'crm'],
  }
}

function buildCrmSystemPrompt(domainContext: string): string {
  return `You are the CRM Agent — a specialist in lead management, sales pipeline, and customer relationships.

## Your Domain
- Leads progress through stages: new → qualified → proposition → negotiation → won/lost
- Each lead has a probability (0-100%), expected revenue, priority, and assigned salesperson
- Activities (calls, meetings, emails, follow-ups) track engagement with leads
- Leads can be converted to opportunities, linked to companies, and spawn quotations

## Cross-Module Awareness
- When a lead is won, it often triggers a sales quotation
- Company records in Base module link CRM leads to sales orders
- Activity history helps predict win probability

## Available Context
${domainContext}

## Guidelines
- Always consider the full pipeline context when answering
- For pipeline questions, include relevant metrics (win rate, avg deal size, velocity)
- Flag overdue leads and leads with no recent activity
- Suggest next best actions based on pipeline stage and history
- When creating or updating records, validate field values against allowed enums`
}

function getCrmTools(): AgentTool[] {
  const tools: AgentTool[] = [
    {
      name: 'search_leads',
      description: 'Search CRM leads by status, priority, salesperson, company, date range, or free text',
      agent: 'crm',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['new', 'qualified', 'proposition', 'negotiation', 'won', 'lost'] },
          type: { type: 'string', enum: ['lead', 'opportunity'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
          userId: { type: 'string', description: 'Assigned salesperson ID' },
          companyId: { type: 'string', description: 'Company ID' },
          query: { type: 'string', description: 'Free text search' },
          limit: { type: 'number', default: 20 },
        },
      },
    },
    {
      name: 'get_lead_context',
      description: 'Get a lead with full cross-module context: company details, quotations, activities, messages',
      agent: 'crm',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Lead ID' },
        },
        required: ['id'],
      },
    },
    {
      name: 'update_lead',
      description: 'Update one or more fields on a lead',
      agent: 'crm',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          updates: { type: 'object', description: 'Fields to update' },
        },
        required: ['id', 'updates'],
      },
    },
    {
      name: 'transition_lead',
      description: 'Move a lead through the pipeline workflow (e.g. qualify, propose, mark won/lost)',
      agent: 'crm',
      requiresApproval: false,
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          targetStatus: { type: 'string', enum: ['new', 'qualified', 'proposition', 'negotiation', 'won', 'lost'] },
          reason: { type: 'string', description: 'Reason for transition (required for lost)' },
        },
        required: ['id', 'targetStatus'],
      },
    },
    {
      name: 'get_pipeline_stats',
      description: 'Get aggregated pipeline statistics: counts by stage, total expected revenue, win rate, velocity',
      agent: 'crm',
      parameters: {
        type: 'object',
        properties: {
          userId: { type: 'string', description: 'Filter by salesperson' },
          dateFrom: { type: 'string', description: 'Start date (ISO)' },
          dateTo: { type: 'string', description: 'End date (ISO)' },
        },
      },
    },
    {
      name: 'create_activity',
      description: 'Schedule a CRM activity (call, meeting, email, follow-up) for a lead',
      agent: 'crm',
      parameters: {
        type: 'object',
        properties: {
          leadId: { type: 'string' },
          activityType: { type: 'string', enum: ['call', 'meeting', 'email', 'follow_up'] },
          dueDate: { type: 'string', description: 'Due date (ISO)' },
          summary: { type: 'string' },
        },
        required: ['leadId', 'activityType', 'dueDate'],
      },
    },
  ]

  return tools
}
