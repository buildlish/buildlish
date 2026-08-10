/**
 * Cafe template — provisions a workspace for a coffee shop or
 * fast-casual food business.
 *
 * Includes:
 *   • Discuss + Internal team channels for the floor + kitchen
 *   • Knowledge entries for opening / closing checklists
 *   • Yahya skills for shift handover + inventory low-stock alerts
 *
 * The point isn't "feature-complete POS" — the point is to show
 * how the same template engine works for a completely different
 * vertical with completely different needs.
 */
export const cafeTemplate = {
  code: 'cafe',
  name: 'Cafe',
  summary: 'AI-assisted cafe operations: shift handover, inventory alerts, customer chat across channels.',
  vertical: 'food_service',
  description:
    'Vertical recipe for a small cafe or coffee bar. Enables internal ' +
    'team chat (floor + kitchen), customer-facing chat (Instagram + ' +
    'WhatsApp), and knowledge entries for the open / close routines. ' +
    'Yahya skills cover shift handover summarisation and low-stock ' +
    'detection from the previous day\'s sales.',
  icon: 'coffee',
  color: '#A16207',
  status: 'published',
  authorRef: 'system',
  version: '1.0.0',
  tags: ['food', 'retail', 'b2c'],
  modules: ['discuss', 'knowledge', 'yahya'],
  seedData: {
    discuss_teams: [
      { code: 'cafe_floor',   name: 'Floor team',   description: 'Baristas, front-of-house', isActive: true },
      { code: 'cafe_kitchen', name: 'Kitchen team', description: 'Food prep, dishwasher',     isActive: true },
    ],
    discuss_channels: [
      {
        code: 'cafe_team_floor',
        name: 'Floor — daily standup',
        kind: 'internal_team',
        direction: 'internal',
        adapter: 'internal',
        isActive: true,
        requireApproval: false,
      },
      {
        code: 'cafe_team_kitchen',
        name: 'Kitchen — prep & inventory',
        kind: 'internal_team',
        direction: 'internal',
        adapter: 'internal',
        isActive: true,
        requireApproval: false,
      },
    ],
  },
  skills: [
    {
      code: 'cafe.shift_handover',
      name: 'Summarise shift for handover',
      description: 'Read the floor team\'s messages from the last shift and produce a 5-bullet handover for the next crew.',
      systemPrompt:
        'You are summarising a cafe shift handover. Output 5 bullets max: ' +
        '(1) busiest period, (2) any 86\'d items, (3) maintenance issues, ' +
        '(4) customer feedback worth knowing, (5) anything special tomorrow. ' +
        'Tone: concise, friendly, no hedging.',
      tools: ['read.list', 'read.read'],
      attachedNodes: ['model:discuss_conversations'],
      requires: { modules: ['discuss'] },
      authorType: 'system',
      isActive: true,
    },
    {
      code: 'cafe.low_stock_alert',
      name: 'Detect low stock',
      description: 'Flag any inventory items that ran out today or are likely to run out tomorrow based on sales velocity.',
      systemPrompt:
        'You are detecting low-stock items in a cafe. Given today\'s sales counts + current shelf counts, ' +
        'output an alert list of items that need restocking. Format: item · current count · sold today · projected runout day.',
      tools: ['read.list', 'sql.query'],
      attachedNodes: ['model:discuss_messages'],
      requires: { modules: ['discuss'] },
      authorType: 'system',
      isActive: true,
    },
  ],
  knowledgeEntries: {
    entries: [
      {
        title: 'Opening checklist',
        slug: 'cafe-open-checklist',
        body:
          '# Opening checklist\n\n' +
          '- Unlock + alarm off\n' +
          '- Espresso machine warm-up (20 min)\n' +
          '- Pull a test shot — adjust grind\n' +
          '- Restock milk, syrups, lids, cups\n' +
          '- Pastry case: rotate stock, mark today\'s special with #special-today\n' +
          '- Open POS, check yesterday\'s [[skill:cafe.low_stock_alert]] output\n' +
          '- Floor briefing — 5-min huddle\n' +
          '#open #routine\n',
        category: 'sop',
      },
      {
        title: 'Closing checklist',
        slug: 'cafe-close-checklist',
        body:
          '# Closing checklist\n\n' +
          '- Wipe + sanitise all surfaces\n' +
          '- Empty + clean espresso group heads\n' +
          '- Cash count + drop\n' +
          '- Run [[skill:cafe.shift_handover]] to draft the team handover note\n' +
          '- Trash + recycling out\n' +
          '- Alarm on + lock up\n' +
          '#close #routine\n',
        category: 'sop',
      },
    ],
  },
  agentConfig: {
    agents: [
      {
        code: 'cafe_assistant',
        name: 'Cafe assistant',
        description: 'Internal-only agent for the floor + kitchen teams.',
        persona: 'Calm, concise, action-oriented. Speaks like a senior shift lead.',
        skills: ['cafe.shift_handover', 'cafe.low_stock_alert'],
        isActive: true,
      },
    ],
  },
}
