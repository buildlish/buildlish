import type { AgentState, AgentTool } from '../AgentNode'
import { describeModelForAgent, loadRecordContext } from '../AgentNode'

/**
 * Sales Agent — specialized for orders, quotations, and revenue.
 *
 * Domain knowledge:
 * - Quotation lifecycle: draft → sent → confirmed → cancelled/expired
 * - Order lifecycle: draft → confirmed → in_progress → done → cancelled
 * - Invoice and delivery tracking
 * - Revenue forecasting and team performance
 */
export async function salesAgent(state: AgentState): Promise<Partial<AgentState>> {
  const modelEntities = (state.entities || []).filter(e => e.type === 'model')
  const recordEntities = (state.entities || []).filter(e => e.type === 'record')

  let contextInfo = ''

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
        { role: 'system', content: buildSalesSystemPrompt(contextInfo), agent: 'sales' },
      ],
      tools: getSalesTools(),
      visitedNodes: [...state.visitedNodes, 'sales'],
    }
  }

  const salesModels = ['sales_orders', 'sales_order_lines', 'sales_quotations', 'sales_quotation_lines', 'sales_teams']
    .map(m => describeModelForAgent(m))
    .join('\n')

  return {
    messages: [
      ...state.messages,
      { role: 'system', content: buildSalesSystemPrompt(salesModels), agent: 'sales' },
    ],
    tools: getSalesTools(),
    visitedNodes: [...state.visitedNodes, 'sales'],
  }
}

function buildSalesSystemPrompt(domainContext: string): string {
  return `You are the Sales Agent — a specialist in sales orders, quotations, and revenue management.

## Your Domain
- Quotations are proposals sent to customers: draft → sent → confirmed (becomes an order) or cancelled/expired
- Sales orders track committed purchases: draft → confirmed → in_progress → done
- Each order/quotation has line items, amounts (untaxed, tax, total), and fulfillment tracking
- Sales teams and salespersons are assigned to orders and quotations

## Cross-Module Awareness
- Quotations often originate from CRM leads (sourceLeadId)
- Customers are Company records in the Base module
- Order confirmation may trigger inventory and invoicing in other modules

## Available Context
${domainContext}

## Guidelines
- For revenue questions, always clarify the time period and filter criteria
- Include both untaxed and total amounts in financial summaries
- Track delivery and invoice status for fulfillment queries
- When confirming orders, ensure customer and line items are valid
- Financial actions (creating orders, confirming quotations) require careful validation`
}

function getSalesTools(): AgentTool[] {
  return [
    {
      name: 'search_orders',
      description: 'Search sales orders by status, customer, salesperson, date range, or amount',
      agent: 'sales',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['draft', 'confirmed', 'in_progress', 'done', 'cancelled'] },
          customerId: { type: 'string' },
          salespersonId: { type: 'string' },
          dateFrom: { type: 'string' },
          dateTo: { type: 'string' },
          minAmount: { type: 'number' },
          limit: { type: 'number', default: 20 },
        },
      },
    },
    {
      name: 'search_quotations',
      description: 'Search sales quotations by status, customer, or date range',
      agent: 'sales',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['draft', 'sent', 'confirmed', 'cancelled', 'expired'] },
          customerId: { type: 'string' },
          salespersonId: { type: 'string' },
          limit: { type: 'number', default: 20 },
        },
      },
    },
    {
      name: 'get_order_context',
      description: 'Get a sales order with full context: customer details, line items, linked quotation, CRM lead origin',
      agent: 'sales',
      parameters: {
        type: 'object',
        properties: { id: { type: 'string' } },
        required: ['id'],
      },
    },
    {
      name: 'confirm_quotation',
      description: 'Confirm a quotation and create a sales order from it',
      agent: 'sales',
      requiresApproval: true,
      parameters: {
        type: 'object',
        properties: { id: { type: 'string' } },
        required: ['id'],
      },
    },
    {
      name: 'get_revenue_summary',
      description: 'Get revenue statistics: total, by customer, by salesperson, by period',
      agent: 'sales',
      parameters: {
        type: 'object',
        properties: {
          groupBy: { type: 'string', enum: ['customer', 'salesperson', 'team', 'month', 'status'] },
          dateFrom: { type: 'string' },
          dateTo: { type: 'string' },
        },
      },
    },
    {
      name: 'create_quotation',
      description: 'Create a new sales quotation for a customer',
      agent: 'sales',
      requiresApproval: true,
      parameters: {
        type: 'object',
        properties: {
          customerId: { type: 'string' },
          name: { type: 'string' },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                description: { type: 'string' },
                quantity: { type: 'number' },
                unitPrice: { type: 'number' },
              },
            },
          },
        },
        required: ['customerId'],
      },
    },
  ]
}
