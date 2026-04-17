import type { AgentState, AgentTool } from '../AgentNode'
import { ModelRegistry } from '../../model/registry'
import { ContextGraph } from '../../context/ContextGraph'

/**
 * Analyst Agent — specialized for cross-module analytics and insights.
 *
 * Domain knowledge:
 * - Aggregation queries across all modules
 * - Trend analysis, KPIs, dashboards
 * - Cross-module correlation (CRM pipeline → Sales revenue)
 */
export async function analystAgent(state: AgentState): Promise<Partial<AgentState>> {
  // Build awareness of all available models and their relationships
  const allModels = ModelRegistry.getAllModels()
  const modelSummaries: string[] = []

  for (const [tableName, ModelClass] of allModels) {
    const ai = (ModelClass as any).options?.ai
    if (ai?.hidden) continue
    const desc = ai?.description || tableName
    const summaryFields = ai?.summaryFields || []
    modelSummaries.push(`- **${tableName}**: ${desc}${summaryFields.length ? ` [key fields: ${summaryFields.join(', ')}]` : ''}`)
  }

  const graphJson = ContextGraph.toJSON()

  return {
    messages: [
      ...state.messages,
      {
        role: 'system',
        content: buildAnalystPrompt(modelSummaries.join('\n'), graphJson),
        agent: 'analyst',
      },
    ],
    tools: getAnalystTools(),
    visitedNodes: [...state.visitedNodes, 'analyst'],
  }
}

function buildAnalystPrompt(modelIndex: string, graphJson: any): string {
  return `You are the Analyst Agent — a specialist in cross-module analytics, KPIs, and business intelligence.

## Available Models
${modelIndex}

## Relationship Graph
${JSON.stringify(graphJson, null, 2).slice(0, 2000)}

## Guidelines
- Always specify the time period for metrics
- Use aggregation tools to compute totals, averages, counts, and group-bys
- Correlate data across modules (e.g., leads won → orders created)
- Present results in structured tables or summaries
- For trend analysis, compare current period with previous period
- Explain what the numbers mean in business terms`
}

function getAnalystTools(): AgentTool[] {
  return [
    {
      name: 'aggregate_query',
      description: 'Run an aggregation query on any model: count, sum, average, group by',
      agent: 'analyst',
      parameters: {
        type: 'object',
        properties: {
          model: { type: 'string', description: 'Table name to query' },
          metric: { type: 'string', enum: ['count', 'sum', 'avg', 'min', 'max'] },
          field: { type: 'string', description: 'Field to aggregate (for sum/avg/min/max)' },
          groupBy: { type: 'string', description: 'Field to group results by' },
          where: { type: 'object', description: 'Filter conditions' },
          dateFrom: { type: 'string' },
          dateTo: { type: 'string' },
        },
        required: ['model', 'metric'],
      },
    },
    {
      name: 'cross_module_query',
      description: 'Query records across two related models using the context graph',
      agent: 'analyst',
      parameters: {
        type: 'object',
        properties: {
          fromModel: { type: 'string' },
          toModel: { type: 'string' },
          fromWhere: { type: 'object' },
          joinField: { type: 'string', description: 'FK field connecting the models' },
          fields: { type: 'array', items: { type: 'string' } },
          limit: { type: 'number', default: 50 },
        },
        required: ['fromModel', 'toModel'],
      },
    },
    {
      name: 'trend_analysis',
      description: 'Analyze trends over time: group records by date interval and compute metrics',
      agent: 'analyst',
      parameters: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          dateField: { type: 'string', description: 'Date field to group by' },
          interval: { type: 'string', enum: ['day', 'week', 'month', 'quarter', 'year'] },
          metric: { type: 'string', enum: ['count', 'sum', 'avg'] },
          metricField: { type: 'string', description: 'Field for sum/avg' },
          where: { type: 'object' },
        },
        required: ['model', 'dateField', 'interval', 'metric'],
      },
    },
  ]
}
