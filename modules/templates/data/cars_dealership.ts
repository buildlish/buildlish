/**
 * Cars dealership template — provisions a workspace for a car
 * dealer / auto-broker.
 *
 * Includes:
 *   • CRM pipeline with auto-specific stages (Lead → Test Drive →
 *     Quote → Sale → Service)
 *   • Lost reasons every dealer wrestles with
 *   • Yahya skills for car-business intents
 *   • Knowledge entries for the common SOPs
 *
 * Deliberately MINIMAL — proves the installer works end-to-end on
 * a real dataset. Bigger templates (full chart of accounts,
 * service-bay management, finance integrations) come next.
 */
export const carsDealershipTemplate = {
  code: 'cars_dealership',
  name: 'Cars dealership',
  summary: 'AI-native car dealership: lead pipeline, service appointments, WhatsApp chat, financing playbook.',
  vertical: 'automotive',
  description:
    'Vertical recipe for an AI-native car dealership. Enables CRM, ' +
    'Discuss + WhatsApp for customer chat, and Knowledge so the team ' +
    'shares playbooks. Yahya skills cover lead qualification, ' +
    'service-appointment scheduling, and trade-in valuation prompts.',
  icon: 'car',
  color: '#0EA5E9',
  status: 'published',
  authorRef: 'system',
  version: '1.0.0',
  tags: ['automotive', 'sales', 'b2c'],
  modules: ['crm', 'discuss', 'knowledge', 'yahya'],
  seedData: {
    crm_pipelines: [
      { code: 'cars_sales', name: 'Cars · Sales pipeline', isActive: true, sequence: 10 },
    ],
    crm_stages: [
      { code: 'cars_lead',       name: 'Lead',        pipelineCode: 'cars_sales', sequence: 10, probability: 5,   isActive: true },
      { code: 'cars_test_drive', name: 'Test drive',  pipelineCode: 'cars_sales', sequence: 20, probability: 30,  isActive: true },
      { code: 'cars_quote',      name: 'Quote sent',  pipelineCode: 'cars_sales', sequence: 30, probability: 55,  isActive: true },
      { code: 'cars_financing',  name: 'Financing',   pipelineCode: 'cars_sales', sequence: 40, probability: 75,  isActive: true },
      { code: 'cars_won',        name: 'Sold',        pipelineCode: 'cars_sales', sequence: 50, probability: 100, isActive: true },
    ],
    crm_lost_reasons: [
      { code: 'price',          name: 'Price too high',     sequence: 10, isActive: true },
      { code: 'financing',      name: 'Financing declined', sequence: 20, isActive: true },
      { code: 'trade_in',       name: 'Trade-in value low', sequence: 30, isActive: true },
      { code: 'spec',           name: 'Wanted different spec', sequence: 40, isActive: true },
      { code: 'competitor',     name: 'Bought elsewhere',    sequence: 50, isActive: true },
    ],
    crm_tags: [
      { code: 'vip',       name: 'VIP customer',      color: '#F59E0B', isActive: true },
      { code: 'returning', name: 'Returning buyer',   color: '#10B981', isActive: true },
      { code: 'fleet',     name: 'Fleet account',     color: '#7C3AED', isActive: true },
    ],
  },
  skills: [
    {
      code: 'cars.qualify_lead',
      name: 'Qualify car-shopping lead',
      description: 'Classify a new lead as cold / warm / hot based on the model they asked about, financing readiness, and timing signals.',
      systemPrompt:
        'You are a car-dealership SDR. Given a lead\'s recent messages, classify them as cold / warm / hot ' +
        'and explain which signals justify the rating. Cold = informational only. Warm = ready for a test drive within 2 weeks. ' +
        'Hot = wants pricing now and has a financing path.',
      tools: ['read.read', 'read.list', 'context.model'],
      attachedNodes: ['model:crm_leads'],
      requires: { modules: ['crm'] },
      authorType: 'system',
      isActive: true,
    },
    {
      code: 'cars.trade_in_quote',
      name: 'Estimate trade-in value',
      description: 'Ballpark a trade-in price for a customer based on year/make/model/mileage/condition. Always cite confidence + caveats; never quote firm prices.',
      systemPrompt:
        'You are estimating a trade-in for a customer. Inputs: year, make, model, trim, mileage, condition (excellent / good / fair / poor). ' +
        'Return a low/mid/high estimate in SAR and a confidence (low/med/high). Always clarify the figure is a ballpark pending physical inspection.',
      tools: ['read.read'],
      attachedNodes: ['model:crm_leads'],
      requires: { modules: ['crm'] },
      authorType: 'system',
      isActive: true,
    },
    {
      code: 'cars.service_appointment',
      name: 'Book a service appointment',
      description: 'Schedule a service-bay appointment based on the customer\'s vehicle, requested service, and the dealership\'s working hours.',
      systemPrompt:
        'You are booking a service appointment. Confirm the vehicle, the service requested, the customer\'s preferred window, and ' +
        'the next available slot. End with a confirmation that includes date, time, location, and any prep instructions.',
      tools: ['read.read', 'read.list', 'write.create'],
      attachedNodes: ['model:crm_activities'],
      requires: { modules: ['crm'] },
      authorType: 'system',
      isActive: true,
    },
  ],
  knowledgeEntries: {
    entries: [
      {
        title: 'Test drive SOP',
        slug: 'cars-test-drive-sop',
        body:
          '# Test drive SOP\n\n' +
          '1. Verify driver license + insurance.\n' +
          '2. Walk-around inspection — note any pre-existing damage with photos.\n' +
          '3. Set up the vehicle for the driver — seat, mirrors, climate.\n' +
          '4. Suggested route: 12-minute loop covering city + highway speeds.\n' +
          '5. Debrief at the showroom — capture impressions in the lead [[model:crm_leads]] notes.\n',
        category: 'sop',
      },
      {
        title: 'Financing options playbook',
        slug: 'cars-financing-playbook',
        body:
          '# Financing options\n\n' +
          'We work with three partner banks. Use the [[skill:cars.qualify_lead]] skill first to gauge buyer readiness, ' +
          'then route financing inquiries to the right partner.\n' +
          '#financing #playbook\n',
        category: 'playbook',
      },
    ],
  },
  agentConfig: {
    agents: [
      {
        code: 'cars_sdr',
        name: 'Cars SDR',
        description: 'Frontline AI agent for inbound car-shopping inquiries.',
        persona: 'Friendly, concise, never high-pressure. Always ends with a clear next step.',
        skills: ['cars.qualify_lead', 'cars.trade_in_quote', 'cars.service_appointment'],
        isActive: true,
      },
    ],
  },
}
