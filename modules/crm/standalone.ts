/**
 * CRM standalone microservice entry point.
 *
 * This allows CRM to run as an independent service instead of embedded.
 *
 * Usage:
 *   DATABASE_URL=... GATEWAY_URL=http://localhost:3000 npx tsx modules/crm/standalone.ts
 *
 * The module continues to work embedded (default) OR standalone (opt-in).
 */

import { createStandaloneService } from '@tedred/core'
import { CrmStage, CrmTag, CrmLead, CrmLeadTag, CrmActivity } from './models'

createStandaloneService({
  manifest: './manifest.json',
  models: [CrmStage, CrmTag, CrmLead, CrmLeadTag, CrmActivity],
  port: Number(process.env.PORT || 8003),
  gatewayUrl: process.env.GATEWAY_URL || 'http://localhost:3000',
})
