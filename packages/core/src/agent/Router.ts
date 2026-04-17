import type { AgentState, ExtractedEntity } from './AgentNode'
import { ModelRegistry } from '../model/registry'

/**
 * Intent classification for routing messages to the right specialized agent.
 *
 * The Router is the first node in the agent graph. It:
 * 1. Classifies the user's intent
 * 2. Extracts entities (model names, record refs, etc.)
 * 3. Sets `targetAgent` so the conditional edge routes to the right specialist
 */

export type IntentType =
  | 'crm_query'      // Leads, pipeline, opportunities
  | 'crm_action'     // Create/update leads, change stages
  | 'sales_query'    // Orders, quotations, revenue
  | 'sales_action'   // Create orders, confirm quotations
  | 'analytics'      // Reports, dashboards, aggregates
  | 'builder'        // Generate modules, code, views
  | 'system'         // Users, settings, permissions
  | 'general'        // Chitchat, help, unclear intent

/**
 * Model name aliases for entity extraction.
 * Maps common variations to canonical table names.
 */
const MODEL_ALIASES: Record<string, string> = {
  // CRM
  lead: 'crm_leads', leads: 'crm_leads', opportunity: 'crm_leads', opportunities: 'crm_leads',
  pipeline: 'crm_leads', deal: 'crm_leads', deals: 'crm_leads',
  stage: 'crm_stages', stages: 'crm_stages',
  activity: 'crm_activities', activities: 'crm_activities',

  // Sales
  order: 'sales_orders', orders: 'sales_orders', 'sales order': 'sales_orders',
  quotation: 'sales_quotations', quotations: 'sales_quotations', quote: 'sales_quotations', quotes: 'sales_quotations',
  invoice: 'sales_orders', // closest match

  // Base
  company: 'companies', companies: 'companies', customer: 'companies', customers: 'companies',
  vendor: 'companies', vendors: 'companies', partner: 'companies', partners: 'companies',
  user: 'users', users: 'users', employee: 'users', employees: 'users',
  department: 'departments', departments: 'departments',

  // Mail
  message: 'mail_messages', messages: 'mail_messages', email: 'mail_messages',
  channel: 'mail_channels', channels: 'mail_channels',
}

/**
 * Intent keyword patterns.
 * Scored by specificity — more specific patterns win.
 */
const INTENT_PATTERNS: Array<{ pattern: RegExp; intent: IntentType; score: number }> = [
  // CRM actions (high specificity)
  { pattern: /\b(create|add|new)\s+(lead|opportunity|deal)/i, intent: 'crm_action', score: 10 },
  { pattern: /\b(qualify|convert|mark\s+won|mark\s+lost|merge)\s*(lead|opportunity)?/i, intent: 'crm_action', score: 10 },
  { pattern: /\b(assign|reassign|move)\s+(lead|opportunity|deal)/i, intent: 'crm_action', score: 9 },
  { pattern: /\b(schedule|log)\s+(activity|call|meeting|follow.?up)/i, intent: 'crm_action', score: 9 },

  // CRM queries
  { pattern: /\b(pipeline|funnel|lead|opportunity|deal|prospect)/i, intent: 'crm_query', score: 7 },
  { pattern: /\b(conversion|win\s*rate|close\s*rate|lost\s*reason)/i, intent: 'crm_query', score: 8 },
  { pattern: /\bwon\b.*\b(deal|lead|opportunit)/i, intent: 'crm_query', score: 8 },

  // Sales actions
  { pattern: /\b(create|send|confirm)\s+(order|quotation|quote|invoice)/i, intent: 'sales_action', score: 10 },
  { pattern: /\b(cancel|refund)\s+(order|quotation)/i, intent: 'sales_action', score: 10 },

  // Sales queries
  { pattern: /\b(revenue|sales|order|quotation|quote|invoice|forecast)/i, intent: 'sales_query', score: 6 },
  { pattern: /\b(top\s+customer|best\s+selling|sales\s+team)/i, intent: 'sales_query', score: 8 },

  // Analytics
  { pattern: /\b(report|dashboard|chart|graph|metric|kpi|analytics)/i, intent: 'analytics', score: 7 },
  { pattern: /\b(total|count|sum|average|trend|compare|breakdown)/i, intent: 'analytics', score: 5 },
  { pattern: /\b(this\s+month|last\s+month|this\s+quarter|year\s+to\s+date|ytd)/i, intent: 'analytics', score: 6 },

  // Builder
  { pattern: /\b(build|create|generate)\s+(module|model|view|app|component)/i, intent: 'builder', score: 10 },
  { pattern: /\b(add\s+field|extend\s+model|new\s+menu|add\s+action)/i, intent: 'builder', score: 9 },
  { pattern: /\b(scaffold|boilerplate|template)/i, intent: 'builder', score: 8 },

  // System
  { pattern: /\b(user|permission|role|setting|config|company\s+setting)/i, intent: 'system', score: 4 },
]

/**
 * Router node — classifies intent and extracts entities from user input.
 */
export async function routerNode(state: AgentState): Promise<Partial<AgentState>> {
  const input = state.input.toLowerCase()

  // 1. Extract entities
  const entities = extractEntities(state.input)

  // 2. Classify intent
  const intent = classifyIntent(input, entities)

  // 3. Map intent → target agent
  const targetAgent = mapIntentToAgent(intent)

  return {
    intent,
    targetAgent,
    entities,
    visitedNodes: [...state.visitedNodes, 'router'],
  }
}

/**
 * Conditional edge function: reads `state.targetAgent` and routes.
 */
export function routeByIntent(state: AgentState): string {
  return state.targetAgent || 'general'
}

// ── Internal ─────────────────────────────────────────────────

function classifyIntent(input: string, entities: ExtractedEntity[]): IntentType {
  let bestIntent: IntentType = 'general'
  let bestScore = 0

  for (const { pattern, intent, score } of INTENT_PATTERNS) {
    if (pattern.test(input) && score > bestScore) {
      bestIntent = intent
      bestScore = score
    }
  }

  // Boost if entities match a domain
  if (bestScore < 5 && entities.length > 0) {
    const modelNames = entities.filter(e => e.type === 'model').map(e => e.name)
    for (const m of modelNames) {
      if (m.startsWith('crm_')) { bestIntent = 'crm_query'; break }
      if (m.startsWith('sales_')) { bestIntent = 'sales_query'; break }
    }
  }

  return bestIntent
}

function extractEntities(input: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = []
  const lower = input.toLowerCase()

  // Check model aliases
  for (const [alias, tableName] of Object.entries(MODEL_ALIASES)) {
    // Only match whole words
    const regex = new RegExp(`\\b${alias}\\b`, 'i')
    if (regex.test(lower)) {
      // Avoid duplicates
      if (!entities.some(e => e.type === 'model' && e.name === tableName)) {
        entities.push({
          type: 'model',
          name: tableName,
          value: alias,
          confidence: 0.9,
        })
      }
    }
  }

  // Check actual registered model names
  const allModels = ModelRegistry.getAllModels()
  for (const [tableName] of allModels) {
    if (lower.includes(tableName.replace(/_/g, ' ')) || lower.includes(tableName)) {
      if (!entities.some(e => e.type === 'model' && e.name === tableName)) {
        entities.push({
          type: 'model',
          name: tableName,
          confidence: 1.0,
        })
      }
    }
  }

  // Extract UUID-like references
  const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
  const uuids = input.match(uuidPattern) || []
  for (const uuid of uuids) {
    entities.push({ type: 'record', name: uuid, confidence: 1.0 })
  }

  return entities
}

function mapIntentToAgent(intent: IntentType): string {
  switch (intent) {
    case 'crm_query':
    case 'crm_action':
      return 'crm'
    case 'sales_query':
    case 'sales_action':
      return 'sales'
    case 'analytics':
      return 'analyst'
    case 'builder':
      return 'builder'
    case 'system':
    case 'general':
    default:
      return 'general'
  }
}
