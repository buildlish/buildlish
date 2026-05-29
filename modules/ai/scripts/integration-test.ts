/**
 * integration-test.ts — full-stack test against real Postgres.
 *
 * The offline verify-harness covers in-process logic without DB. This
 * script connects to the same Postgres the gateway uses and exercises
 * every code path that touches storage:
 *
 *   - DDL for the 11 new ai/* tables + 4 yahya/* + 3 composio/* + 2 browser/*
 *   - Memory write → wikilink parse → graph link rows
 *   - MemoryGraph.around() returns real edges
 *   - LRU bump on read (accessCount increments)
 *   - PolicyRunner dispatches on a real model:event
 *   - AiRun audit row lands with the full step trace
 *   - decay() actually demotes a dormant memory
 *
 * Cleans up after itself — no test data persists. Uses a unique tag
 * `int_test_${nonce}` so concurrent runs (or partial failures) don't
 * stomp each other.
 */

import { db, ModelRegistry, BaseModel, eventBus } from '@buildlish/core'

// Suppress logger noise so the pass/fail summary is readable.
process.env.LOG_LEVEL = 'error'

const NONCE = Math.random().toString(36).slice(2, 8)
const TAG = `int_test_${NONCE}`

interface Result { name: string; ok: boolean; detail?: string }
const results: Result[] = []
function check(name: string, ok: boolean, detail?: string): void {
  results.push({ name, ok, detail })
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

async function main(): Promise<void> {
  console.log(`\n=== Buildlish integration test (tag: ${TAG}) ===\n`)

  // ── Phase 1: bring up all the new modules' models ──
  console.log('[1] Module registration + DDL')
  const { registerAiModels } = await import('../models/index.js')
  await registerAiModels()
  check('ai models registered', !!ModelRegistry.get('ai_memories'))

  try {
    const yahya: any = await import('../../yahya/models/index.js')
    await yahya.registerYahyaModels()
    check('yahya models registered', !!ModelRegistry.get('yahya_channels'))
  } catch (e: any) { check('yahya models registered', false, e?.message) }

  try {
    const composio: any = await import('../../composio/models/index.js')
    await composio.registerComposioModels()
    check('composio models registered', !!ModelRegistry.get('composio_toolkits'))
  } catch (e: any) { check('composio models registered', false, e?.message) }

  try {
    const browser: any = await import('../../browser/models/index.js')
    await browser.registerBrowserModels()
    check('browser models registered', !!ModelRegistry.get('browser_sessions'))
  } catch (e: any) { check('browser models registered', false, e?.message) }

  // Create tables for all newly registered models.
  await BaseModel.createAllTables()
  const present = await db.query(`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('ai_memories','ai_memory_links','ai_runs','ai_policies',
                        'ai_insight_extractors','ai_skills','ai_agents',
                        'ai_tool_grants','ai_budgets','llm_providers','llm_credentials',
                        'yahya_channels','yahya_identities','yahya_conversations','yahya_messages',
                        'composio_credentials','composio_toolkits','composio_connections',
                        'browser_sessions','browser_action_logs')
  `)
  const tableSet = new Set((present.rows as any[]).map(r => r.tablename))
  check(`DDL — all 20 new tables exist (got ${tableSet.size}/20)`, tableSet.size === 20,
    tableSet.size < 20 ? `missing: ${
      ['ai_memories','ai_memory_links','ai_runs','ai_policies','ai_insight_extractors',
        'ai_skills','ai_agents','ai_tool_grants','ai_budgets','llm_providers','llm_credentials',
        'yahya_channels','yahya_identities','yahya_conversations','yahya_messages',
        'composio_credentials','composio_toolkits','composio_connections',
        'browser_sessions','browser_action_logs']
        .filter(t => !tableSet.has(t)).join(',')
    }` : undefined)

  // ── Phase 2: memory writes + wikilink graph ──
  console.log('\n[2] Memory writes + wikilink graph')
  const { MemoryStore } = await import('../services/MemoryStore.js')
  const { MemoryGraph } = await import('../services/MemoryGraph.js')
  const { MemoryRetriever } = await import('../services/MemoryRetriever.js')
  const { AiMemory } = await import('../models/AiMemory.model.js')
  const { AiMemoryLink } = await import('../models/AiMemoryLink.model.js')

  const m1: any = await MemoryStore.write({
    kind: 'fact',
    text: `ACME pays 14 days late on average. #${TAG} #late-payer`,
    scope: 'tenant',
    confidence: 0.8,
    source: 'integration_test',
  })
  check('write a fact memory', !!m1?.id)

  const m2: any = await MemoryStore.write({
    kind: 'insight',
    text: `Follow up on [[memory:${m1.id}]] — schedule a payment-plan call. #${TAG}`,
    scope: 'tenant',
    confidence: 0.7,
    source: 'integration_test',
  })
  check('write an insight memory with wikilink to m1', !!m2?.id)

  // Verify the wikilink got materialised as a link row.
  const linkRows: any[] = await AiMemoryLink.findAll({
    where: { fromMemoryId: m2.id, toKind: 'memory', toRef: m1.id },
    limit: 1,
  } as any)
  check('wikilink → AiMemoryLink row created', Array.isArray(linkRows) && linkRows.length > 0)

  // Tag links should also be materialised.
  const tagLinkRows: any[] = await AiMemoryLink.findAll({
    where: { fromMemoryId: m1.id, toKind: 'tag', toRef: TAG.toLowerCase() },
    limit: 1,
  } as any)
  check(`#${TAG} hashtag → tag link row created`, Array.isArray(tagLinkRows) && tagLinkRows.length > 0)

  // ── Phase 3: graph traversal ──
  console.log('\n[3] Graph traversal')
  const graph = await MemoryGraph.around(MemoryGraph.keyFor('memory', m1.id), 1)
  check('graph.around(m1) returns at least 2 nodes (focal + something)', graph.nodes.length >= 2,
    `nodes=${graph.nodes.length}`)
  const hasBacklink = graph.edges.some(e => e.from === `memory:${m2.id}` && e.to === `memory:${m1.id}`)
  check('graph surfaces backlink m2 → m1', hasBacklink)
  const tagGraph = await MemoryGraph.around(MemoryGraph.keyFor('tag', TAG.toLowerCase()), 1)
  check(`tag:${TAG} focal returns memories tagged with it`, tagGraph.nodes.length >= 2)

  // ── Phase 4: retrieval + LRU bump ──
  console.log('\n[4] Retrieval + LRU bump')
  const beforeAccess: any[] = await AiMemory.findAll({ where: { id: m1.id }, limit: 1 } as any)
  const before = beforeAccess[0]?.accessCount || 0

  // Use a query that genuinely matches m1's text under the lexical
  // fallback (no embedder is registered in this script context).
  const retrieveResult = await MemoryRetriever.retrieve({}, { query: 'acme pays' })
  console.log(`    debug: retrieve returned ${retrieveResult.rows.length} row(s), includes m1: ${retrieveResult.rows.some((r: any) => r.id === m1.id)}`)
  // Bump is fire-and-forget; give it enough time for the chained
  // promises (findById → update) to finish against real Postgres.
  await new Promise(r => setTimeout(r, 1500))
  const afterAccess: any[] = await AiMemory.findAll({ where: { id: m1.id }, limit: 1 } as any)
  const after = afterAccess[0]?.accessCount || 0
  check('retrieve() bumps accessCount on returned rows', after > before, `before=${before} after=${after}`)

  // ── Phase 5: PolicyRunner fires on event bus ──
  console.log('\n[5] PolicyRunner end-to-end')
  const { PolicyRunner } = await import('../services/PolicyRunner.js')
  const { AiPolicy } = await import('../models/AiPolicy.model.js')
  const { AiRun } = await import('../models/AiRun.model.js')
  const { AiAgent } = await import('../models/AiAgent.model.js')

  // Create a minimal agent + policy. The agent has no provider so the
  // harness will fail at LLM-call time — but the run row should still
  // land, which is what we're verifying (audit path works end-to-end).
  const agent: any = await AiAgent.create({
    code: `int_${TAG}_agent`,
    name: `Integration test agent ${NONCE}`,
    description: 'placeholder agent for integration test',
    isActive: true,
    skills: [],
    scope: null,
    defaultBudget: { maxToolCalls: 1, maxTokens: 100 },
  } as any)
  check('create AiAgent', !!agent?.id)

  const policy: any = await AiPolicy.create({
    code: `int_${TAG}_policy`,
    name: `Integration test policy ${NONCE}`,
    targetModel: `int_test_${TAG}`,
    event: 'created',
    agentCode: agent.code,
    isActive: true,
    cooldownSeconds: 0,
  } as any)
  check('create AiPolicy', !!policy?.id)

  PolicyRunner.start()
  // Synthesise the event the runner subscribes to via the actual bus.
  await eventBus.publish(`int_test_${TAG}:created`, { record: { id: 'rec-1', name: 'test' } })
  // Runner dispatches async; give it room to land the AiRun row.
  await new Promise(r => setTimeout(r, 800))

  const runs: any[] = await AiRun.findAll({
    where: { policyId: policy.id },
    limit: 5,
  } as any)
  check('policy fire produced an AiRun row', Array.isArray(runs) && runs.length > 0,
    `found ${runs.length} run(s)`)
  if (runs.length > 0) {
    check('AiRun has triggerType=policy', runs[0].triggerType === 'policy')
    check('AiRun has the policy id linked', runs[0].policyId === policy.id)
  }
  PolicyRunner.stop()

  // ── Phase 6: decay() round-trip on real rows ──
  console.log('\n[6] LRU decay end-to-end')
  // Plant a memory with stale lastAccessedAt to force a demotion.
  const stale: any = await MemoryStore.write({
    kind: 'fact',
    text: `STALE: a dormant memory for decay test. #${TAG}`,
    scope: 'tenant',
    confidence: 0.5,
    source: 'integration_test',
  })
  // Backdate lastAccessedAt 200 days into the past — past the
  // veryDormant threshold (180d).
  await AiMemory.update(stale.id, {
    lastAccessedAt: new Date(Date.now() - 200 * 86400_000),
    confidence: 0.05, // close to floor so single tick takes it to 0
  } as any)
  const decayStats = await MemoryRetriever.decay()
  const afterDecay: any[] = await AiMemory.findAll({ where: { id: stale.id }, limit: 1 } as any)
  check('decay demotes dormant memory (confidence ↓ or archived)',
    decayStats.demoted > 0 || decayStats.archived > 0,
    `promoted=${decayStats.promoted} demoted=${decayStats.demoted} archived=${decayStats.archived}`)
  check('stale memory confidence reduced or row archived',
    !afterDecay[0] || Number(afterDecay[0].confidence) < 0.05 || !!afterDecay[0].deletedAt)

  // ── Phase 7: the Rima-style decision-trace loop ──
  console.log('\n[7] Decision-trace loop (Rima-style, horizontal)')
  const { SuggestionService } = await import('../services/SuggestionService.js')
  const { AiSuggestion } = await import('../models/AiSuggestion.model.js')

  // Use the AiAgent row as our subject — any registered model works.
  const sub: any = await SuggestionService.suggest({
    subjectModel: 'ai_agents',
    subjectId: agent.id,
    kind: 'categorize',
    proposal: { category: 'high_priority' },
    explanation: 'agent description suggests this is a critical agent',
    confidence: 0.6,
    agentCode: agent.code,
  })
  check('suggest() creates an AiSuggestion row', !!sub?.id)
  check('initial status is pending', sub?.status === 'pending')

  // Land an "accepted" verdict — applies the proposal + writes preference memory.
  const v1 = await SuggestionService.verdict({
    suggestionId: sub.id,
    verdict: 'accepted',
    note: 'looks right',
  })
  check('verdict(accepted) returns ok=true with a memoryId', v1.ok && !!v1.memoryId)

  const afterVerdict: any[] = await AiSuggestion.findAll({ where: { id: sub.id }, limit: 1 } as any)
  check('suggestion status flipped to accepted', afterVerdict[0]?.status === 'accepted')
  check('suggestion has learnedMemoryId set', !!afterVerdict[0]?.learnedMemoryId)

  // The preference memory should be retrievable for the same subject.
  const memSearch = await MemoryRetriever.retrieve({}, {
    subjects: [{ model: 'ai_agents', id: agent.id }],
    topicalLimit: 5,
  })
  const hasPrefMemory = memSearch.rows.some((r: any) =>
    r.kind === 'preference' && r.source === 'suggestion_verdict' && r.subjectId === agent.id,
  )
  check('next retrieval on same subject surfaces the new preference memory', hasPrefMemory)

  // Auto-apply: high-confidence + autoApplyAbove → skips the pending queue.
  const sub2: any = await SuggestionService.suggest({
    subjectModel: 'ai_agents',
    subjectId: agent.id,
    kind: 'set_fields',
    proposal: { description: 'updated by auto-apply integration test' },
    confidence: 0.95,
    autoApplyAbove: 0.9,
    agentCode: agent.code,
  })
  check('high-confidence suggestion auto-applies (skips pending)', sub2?.status === 'auto_applied')

  const updatedAgent: any[] = await AiAgent.findAll({ where: { id: agent.id }, limit: 1 } as any)
  check('auto-applied proposal mutated the underlying record',
    updatedAgent[0]?.description === 'updated by auto-apply integration test')

  // Rejected verdict writes a low-confidence avoidance memory.
  const sub3: any = await SuggestionService.suggest({
    subjectModel: 'ai_agents',
    subjectId: agent.id,
    kind: 'categorize',
    proposal: { category: 'low_priority' },
    confidence: 0.4,
    agentCode: agent.code,
  })
  const v3 = await SuggestionService.verdict({ suggestionId: sub3.id, verdict: 'rejected', note: 'wrong category' })
  check('rejected verdict still writes a memory (avoidance signal)', v3.ok && !!v3.memoryId)

  // ── Phase 8: Orchestration + Planner ──
  console.log('\n[8] Orchestration + Planner')
  const { AgentOrchestrator } = await import('../services/AgentOrchestrator.js')
  const { PlannerService } = await import('../services/PlannerService.js')
  void (await import('../models/AiPlan.model.js')).AiPlan // make sure DDL ran

  // Route: orchestrator with preferred agent code returns it.
  const routed = await AgentOrchestrator.route({ description: 'integration test task', preferredAgentCode: agent.code })
  check('route(preferred) returns the requested agent', routed.agentCode === agent.code)
  check('route reports a confidence', typeof routed.confidence === 'number' && routed.confidence > 0)

  // Plan: persists a draft row (LLM may return empty steps without a real provider).
  const plan: any = await PlannerService.plan({
    goal: 'integration-test goal',
    plannerAgentCode: agent.code,
    catalog: { agents: [agent.code], tools: ['memory_save'] },
  })
  check('PlannerService.plan persists a draft AiPlan row', !!plan?.id && plan.status === 'draft')
  check('plan has stepCount field set', typeof plan.stepCount === 'number')

  // Execute a (likely empty) plan — should still close to succeeded.
  const exec = await PlannerService.execute(plan.id, {
    userId: null, tenantId: null, persona: null, surface: 'integration_test', trusted: true, reason: 'test',
  } as any)
  check('PlannerService.execute returns a status string', typeof exec.status === 'string')

  // ── Phase 9: Auto-compaction ──
  console.log('\n[9] Auto-compaction')
  const { maybeCompact } = await import('../services/Compaction.js')
  const huge = 'a'.repeat(500_000) // ~125k token-equivalents, over the 80% trigger of 100k
  const compacted = await maybeCompact([
    { role: 'system', content: 'you are a test' },
    { role: 'user', content: huge },
    { role: 'assistant', content: 'r1' }, { role: 'user', content: 'r2' },
    { role: 'assistant', content: 'r3' }, { role: 'user', content: 'r4' },
    { role: 'assistant', content: 'r5' }, { role: 'user', content: 'r6' },
    { role: 'assistant', content: 'r7' },
  ])
  check('maybeCompact triggers on oversized history', compacted.compacted === true)
  check('compacted history shorter than original', compacted.messages.length < 9 && compacted.messages.length > 0)

  const tiny = await maybeCompact([
    { role: 'system', content: 'short' },
    { role: 'user', content: 'hi' },
  ])
  check('maybeCompact leaves small histories alone', tiny.compacted === false)

  // ── Phase 10: Cost dashboard SQL ──
  console.log('\n[10] Cost dashboard SQL')
  const sum = await db.query(`SELECT COUNT(*)::int AS runs, COALESCE(SUM(tokensused), 0)::bigint AS tokens FROM ai_runs WHERE startedat >= NOW() - INTERVAL '30 days'`)
  check('cost summary SQL returns runs + tokens columns',
    Number(sum.rows[0]?.runs) >= 0 && (sum.rows[0] as any)?.tokens !== undefined)

  // ── Phase 11: parent_run_id linkage ──
  console.log('\n[11] Parent-run linkage (sub-agent / orchestrator)')
  // Dispatch a child run directly with parentRunId set; verify the row links back.
  const dispatched = await AgentOrchestrator.dispatch(
    { userId: null, tenantId: null, persona: null, surface: 'integration_test', trusted: true, reason: 'test' } as any,
    {
      agentCode: agent.code,
      triggerType: 'api',
      triggerRef: `int-test-subagent-${TAG}`,
      parentRunId: runs[0]?.id,
      role: 'subagent',
      input: { message: 'subagent test' },
    },
  )
  check('AgentOrchestrator.dispatch returns a runId', !!dispatched.runId)
  if (dispatched.runId) {
    const linked: any[] = await db.query(`SELECT parentrunid, role FROM ai_runs WHERE id = $1`, [dispatched.runId]).then(r => r.rows)
    check('child run\'s parent_run_id points at the parent', linked[0]?.parentrunid === runs[0]?.id)
    check('child run\'s role is recorded', linked[0]?.role === 'subagent')
  }

  // ── Cleanup ──
  console.log('\n[12] Cleanup test data')
  try {
    // Best-effort — delete everything we created so the gateway's
    // running registry doesn't see our test rows.
    // DDL convention: app fields are lowercased + concatenated
    // (frommemoryid, policyid, agentcode), audit fields stay
    // snake_case (created_at, deleted_at).
    await db.query(`DELETE FROM ai_plans WHERE planneragentcode LIKE 'int_${TAG}%'`)
    await db.query(`DELETE FROM ai_suggestions WHERE agentcode LIKE 'int_${TAG}%' OR subjectid = $1`, [agent.id])
    await db.query(`DELETE FROM ai_memory_links WHERE frommemoryid IN (SELECT id FROM ai_memories WHERE source IN ('integration_test', 'suggestion_verdict', 'suggestion_auto_apply'))`)
    await db.query(`DELETE FROM ai_runs WHERE policyid IN (SELECT id FROM ai_policies WHERE code LIKE 'int_${TAG}%') OR agentcode LIKE 'int_${TAG}%'`)
    await db.query(`DELETE FROM ai_policies WHERE code LIKE 'int_${TAG}%'`)
    await db.query(`DELETE FROM ai_memories WHERE source IN ('integration_test', 'suggestion_verdict', 'suggestion_auto_apply')`)
    await db.query(`DELETE FROM ai_agents WHERE code LIKE 'int_${TAG}%'`)
    check('cleanup complete', true)
  } catch (e: any) {
    check('cleanup complete', false, e?.message)
  }

  const failed = results.filter(r => !r.ok)
  console.log(`\n=== ${results.length - failed.length}/${results.length} checks passed ===`)
  if (failed.length > 0) {
    console.log('FAILED:')
    for (const f of failed) console.log('  -', f.name, f.detail ? `(${f.detail})` : '')
    process.exit(1)
  }
}

main()
  .then(() => process.exit(0))
  .catch(err => { console.error('integration-test crashed:', err); process.exit(1) })
