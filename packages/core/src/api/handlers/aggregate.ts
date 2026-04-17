import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'

const VALID_FNS = new Set(['count', 'sum', 'avg', 'min', 'max'])

export async function handleAggregate(
  modelClass: typeof BaseModel,
  req: Request
) {
  const { groupBy, measures, domain, where, limit, orderBy } = req.body || {}

  if (!measures || !Array.isArray(measures) || measures.length === 0) {
    return { success: false, error: 'At least one measure is required' }
  }

  for (const m of measures) {
    if (!m.field || !m.fn || !VALID_FNS.has(m.fn)) {
      return { success: false, error: `Invalid measure: ${JSON.stringify(m)}` }
    }
  }

  const result = await modelClass.aggregate({
    groupBy: groupBy || [],
    measures,
    domain,
    where,
    limit: Math.min(limit || 100, 500),
    orderBy,
  })

  return { success: true, data: result }
}
