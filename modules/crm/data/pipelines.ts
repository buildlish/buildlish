/**
 * Seed pipelines — three demonstrate the "any industry" claim:
 *   Sales            — classic B2B sales funnel
 *   Customer Success — post-sale lifecycle
 *   Recruiting       — talent acquisition pipeline
 * Edit/disable from Configuration → Pipelines.
 */
export default {
  model: 'crm_pipelines',
  noupdate: false,
  records: [
    { xmlid: 'crm.pipeline_sales',
      name: 'Sales',
      code: 'SALES',
      kind: 'sales',
      description: 'Standard B2B sales pipeline — qualify, propose, negotiate, close.',
      useLeads: true,
      useOpportunities: true,
      color: '#ec4899',
      icon: 'briefcase',
      sequence: 10,
      isDefault: true,
      isActive: true },

    { xmlid: 'crm.pipeline_cs',
      name: 'Customer Success',
      code: 'CS',
      kind: 'customer_success',
      description: 'Post-sale lifecycle — onboarding, adoption, expansion, renewal.',
      useLeads: false,
      useOpportunities: true,
      color: '#10b981',
      icon: 'heart-handshake',
      sequence: 20,
      isDefault: false,
      isActive: true },

    { xmlid: 'crm.pipeline_recruit',
      name: 'Recruiting',
      code: 'RECRUIT',
      kind: 'recruiting',
      description: 'Talent acquisition — sourced, screened, interviewed, offered, hired.',
      useLeads: true,
      useOpportunities: true,
      color: '#6366f1',
      icon: 'user-search',
      sequence: 30,
      isDefault: false,
      isActive: true },
  ],
}
