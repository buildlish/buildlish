/**
 * verify-harness.ts — offline smoke-test for the ai harness primitives.
 *
 * Doesn't touch a database, doesn't start the gateway, doesn't need
 * an API key. Exercises just the in-process bits so we can prove the
 * registry contract, the gate logic, and the Slack signature path
 * before wiring everything into a live system.
 *
 * Run:
 *   npx tsx modules/ai/scripts/verify-harness.ts
 */

import crypto from 'node:crypto'
import { LLMProviderRegistry } from '../services/LLMProviderRegistry'
import { SecurityGate } from '../services/SecurityGate'
import { SkillRegistry } from '../services/SkillRegistry'
import { PolicyRunner } from '../services/PolicyRunner'
import { MemoryStore } from '../services/MemoryStore'
import { MemoryRetriever } from '../services/MemoryRetriever'
import { InsightExtractor } from '../services/InsightExtractor'
import { MemoryGraph } from '../services/MemoryGraph'
import { EchoSkill } from '../ai/skills/EchoSkill'
import { SlackAdapter } from '../../yahya/services/adapters/SlackAdapter'

type Result = { name: string; ok: boolean; detail?: string }
const results: Result[] = []
function check(name: string, ok: boolean, detail?: string): void {
  results.push({ name, ok, detail })
  const mark = ok ? 'PASS' : 'FAIL'
  console.log(`  ${mark}  ${name}${detail ? '  — ' + detail : ''}`)
}

async function main(): Promise<void> {
  console.log('\n[1] LLMProviderRegistry — pluggable contract')

  // Built-ins ship without explicit registration in this script context —
  // we register them by hand to mirror what AiModule.initialize() does.
  const providers = require('../services/providers')
  providers.registerBuiltinProviders()

  const kinds = LLMProviderRegistry.listKinds()
  check('registers claude/openai/ollama/custom kinds',
    ['claude', 'openai', 'ollama', 'custom'].every(k => kinds.includes(k)),
    `got: ${kinds.join(',')}`)

  // Register a synthetic third-party kind to prove extensibility.
  LLMProviderRegistry.register('stub', (_args) => ({
    providerName: 'stub',
    model: 'stub-1',
    async complete(_opts) {
      return { content: 'stub-ok', tokensUsed: { input: 0, output: 0, total: 0 }, finishReason: 'end_turn' as const }
    },
    async *stream(_opts) { yield { type: 'message_done' as const, tokensUsed: { input: 0, output: 0, total: 0 } } },
    async validateConnection() { return true },
  }))
  check('third-party adapter can be registered', LLMProviderRegistry.hasKind('stub'))

  console.log('\n[2] SecurityGate.resolveIdentity — identity claims')

  const sys = SecurityGate.resolveIdentity({ kind: 'system' }, 'cron')
  check('system claim → trusted, no user',
    sys.trusted === true && sys.userId === null && sys.tenantId === null)

  const jwt = SecurityGate.resolveIdentity({
    kind: 'jwt',
    jwtPayload: { userId: 'u-1', tenantId: 't-1', persona: 'admin' },
  }, 'app')
  check('jwt claim → resolves user/tenant/persona',
    jwt.trusted === true && jwt.userId === 'u-1' && jwt.persona === 'admin')

  const link = SecurityGate.resolveIdentity({
    kind: 'channel_link',
    channelIdentityId: 'ci-1',
    // these aren't in the formal type but the resolver tolerates them
    ...(({ userId: 'u-2', tenantId: 't-2' }) as any),
  }, 'yahya_slack')
  check('channel_link → trusted only when userId provided',
    link.trusted === true && link.userId === 'u-2')

  const unauth = SecurityGate.resolveIdentity({ kind: 'channel_link' } as any, 'yahya_slack')
  check('channel_link without userId → untrusted',
    unauth.trusted === false && unauth.reason !== '')

  const anon = SecurityGate.resolveIdentity({} as any, 'unknown')
  check('empty claim → untrusted read-only',
    anon.trusted === false && anon.userId === null)

  console.log('\n[3] SecurityGate.filterTools — untrusted gets nothing')

  const candidates = [
    { name: 'records_search', description: 'x', inputSchema: { type: 'object' } },
    { name: 'records_delete', description: 'x', inputSchema: { type: 'object' } },
  ]
  // No DB → grant query throws → filtered returns []. That's the
  // safe-by-default behaviour we want.
  const filtered = await SecurityGate.filterTools(candidates, anon)
  check('untrusted identity → 0 tools', filtered.length === 0)

  // For trusted identities the same DB-unavailable path also returns 0
  // (no grants = deny). That's intentional: we never widen on error.
  const filteredTrusted = await SecurityGate.filterTools(candidates, jwt)
  check('trusted identity but no grants → 0 tools (fail-closed)',
    filteredTrusted.length === 0)

  console.log('\n[4] SkillRegistry — file-system discovery')

  // Point at the ai module itself; we shipped EchoSkill in ai/skills/.
  const path = (await import('node:path')).default
  const modulesPath = path.resolve(__dirname, '..', '..')
  const stats = await SkillRegistry.discoverAll(modulesPath)
  check(`scans ${stats.modules} modules' ai/ subfolders`,
    stats.modules > 0, `modules=${stats.modules} skills=${stats.skills} errors=${stats.errors.length}`)

  const echo = SkillRegistry.get('ai.echo')
  // Cache-busting import creates a fresh module instance per call, so
  // `instanceof EchoSkill` against the static import doesn't match.
  // Duck-type instead (same approach the registry uses internally).
  check('discovers EchoSkill from modules/ai/ai/skills/',
    !!echo && echo.instance?.name === 'echo' && typeof echo.instance?.execute === 'function')
  void EchoSkill // referenced for the type import only

  if (echo) {
    const out = await echo.instance.execute({ message: 'hello' }, {
      userId: 'u-test', scratch: {},
    })
    check('EchoSkill executes', out.success === true && (out.output as any)?.echoed === 'hello')
  }

  console.log('\n[5] SlackAdapter — signature verification')

  const adapter = new SlackAdapter()
  const secret = 'shhh-test-secret'
  const ts = String(Math.floor(Date.now() / 1000))
  const body = '{"event":{"type":"message","text":"hi","user":"U1","channel":"D1","ts":"1.0"}}'
  const expected = 'v0=' + crypto.createHmac('sha256', secret).update(`v0:${ts}:${body}`).digest('hex')

  const channelOk = { signingSecret: secret } as any
  const okSig = await adapter.verifySignature(channelOk, {
    'x-slack-request-timestamp': ts,
    'x-slack-signature': expected,
  }, body)
  check('valid signature accepted', okSig === true)

  const badSig = await adapter.verifySignature(channelOk, {
    'x-slack-request-timestamp': ts,
    'x-slack-signature': 'v0=deadbeef',
  }, body)
  check('forged signature rejected', badSig === false)

  const staleTs = String(Math.floor(Date.now() / 1000) - 600) // 10 min old
  const staleExpected = 'v0=' + crypto.createHmac('sha256', secret).update(`v0:${staleTs}:${body}`).digest('hex')
  const staleSig = await adapter.verifySignature(channelOk, {
    'x-slack-request-timestamp': staleTs,
    'x-slack-signature': staleExpected,
  }, body)
  check('replay (>5min) rejected', staleSig === false)

  const parsed = await adapter.parseInbound(channelOk, JSON.parse(body))
  check('parseInbound extracts message envelope',
    parsed.length === 1 && parsed[0]?.fromExternalId === 'U1' && parsed[0]?.peerRef === 'D1')

  console.log('\n[6] PolicyRunner — start/stop is idempotent')
  PolicyRunner.start()
  PolicyRunner.start() // double-start should not throw
  PolicyRunner.stop()
  check('start/stop runs without error', true)

  console.log('\n[7] MemoryStore — embedder contract + cosine ranking')

  check('hasEmbedder() is false before registration', MemoryStore.hasEmbedder() === false)

  // Fake encoder: 3-d vector deterministic on text hash. Lets us
  // assert ranking without a real LLM.
  MemoryStore.registerEmbedder('fake-3d', async (texts: string[]) => {
    return texts.map(t => {
      const codes = [0, 0, 0]
      for (let i = 0; i < t.length; i++) codes[i % 3] = (codes[i % 3] ?? 0) + t.charCodeAt(i)
      const norm = Math.hypot(...codes) || 1
      return codes.map(c => c / norm)
    })
  })
  check('hasEmbedder() flips to true after registration', MemoryStore.hasEmbedder() === true)
  check('getEmbedderName() returns the registered name', MemoryStore.getEmbedderName() === 'fake-3d')

  console.log('\n[8] MemoryRetriever — empty store returns empty rendered prompt')
  const { rendered, rows } = await MemoryRetriever.retrieve({}, { query: 'anything' })
  check('renders empty when no memories match', rendered === '' && rows.length === 0)

  console.log('\n[9] InsightExtractor — start/stop is idempotent')
  InsightExtractor.start()
  InsightExtractor.start()
  InsightExtractor.stop()
  check('extractor start/stop runs without error', true)

  console.log('\n[10] InsightExtractor.run — template extractor with stub LLM')

  // Register a stub LLM provider that returns a canned JSON array.
  // No DB writes will succeed (no tables in this offline context),
  // but the parsing path is what we want to verify.
  LLMProviderRegistry.register('stub-extractor', () => ({
    providerName: 'stub-extractor', model: 'stub-x',
    async complete() {
      return {
        content: '[{"text":"ACME pays 14 days late on average","kind":"insight","confidence":0.8}]',
        tokensUsed: { input: 10, output: 20, total: 30 },
        finishReason: 'end_turn' as const,
      }
    },
    async *stream() { yield { type: 'message_done' as const, tokensUsed: { input: 0, output: 0, total: 0 } } },
    async validateConnection() { return true },
  }))
  // Run the extractor directly (skipping the DB-backed dispatch path).
  // The extractor row is a plain object so we don't need a working
  // ai_insight_extractors table for this check.
  const stubExtractor = {
    id: 'e1', code: 'test-ext', prompt: 'Summarise: {{record}}',
    kind: 'template', providerId: null, maxMemoriesPerFire: 5,
    memoryScope: 'tenant', cooldownSeconds: 0, maxFiresPerHour: 100,
  }
  const written = await InsightExtractor.run(stubExtractor, 'invoices', 'inv-1', { id: 'inv-1', amount: 5000 })
  // DB will fail in this context so written may be empty — but the
  // *parsing* must succeed (no throw). Verify by asserting it
  // returned an array without throwing.
  check('extractor.run parses LLM output without throwing', Array.isArray(written))

  console.log('\n[11] MemoryGraph — wikilink parsing + node keying')

  // indexMemory is a pure parser when no DB rows exist — it computes
  // would-be links and tag updates. Since AiMemoryLink.findAll fails
  // here (no table), the upsert short-circuits; what we verify is
  // that the call completes without throwing on every grammar form.
  const sampleText = 'See [[memory:11111111-1111-1111-1111-111111111111]] and [[record:companies/acme-123]] for context. #late-payer Also [[tag:accounting]] and [[agent:sales]].'
  const wrote = await MemoryGraph.indexMemory({ id: 'm-test', text: sampleText, tags: [] })
  check('indexMemory parses [[memory:|record:|tag:|agent:]] + #tags without throwing', typeof wrote === 'number')

  // keyFor — composite-key grammar must round-trip predictably.
  check('keyFor(memory, uuid) → "memory:uuid"', MemoryGraph.keyFor('memory', 'abc') === 'memory:abc')
  check('keyFor(record, "table/id") collapses "/" to ":" → "record:table:id"',
    MemoryGraph.keyFor('record', 'companies/acme-123') === 'record:companies:acme-123')
  check('keyFor(tag, name) → "tag:name"', MemoryGraph.keyFor('tag', 'late-payer') === 'tag:late-payer')

  // around() with no DB returns just the focal node (no neighbours).
  // Verifies the BFS doesn't crash on an empty index.
  const sub = await MemoryGraph.around(MemoryGraph.keyFor('tag', 'nothing-here'), 1)
  check('around() on empty index returns the focal node with no edges',
    sub.nodes.length === 1 && sub.edges.length === 0)

  console.log('\n[12] Workflow integration — new nodes register cleanly')
  // The workflow module's NodeRegistry is a singleton across the
  // process; register the built-ins and verify our additions show up.
  try {
    const wfMod: any = require('../../workflow/src/nodes/index')
    const reg: any = require('../../workflow/src/NodeRegistry').NodeRegistry
    wfMod.registerBuiltinNodes()
    const types = reg.listTypes()
    check('ai_agent node registered (upgraded harness)', types.includes('ai_agent'))
    check('memory_save node registered', types.includes('memory_save'))
    check('memory_search node registered', types.includes('memory_search'))
    check('yahya_send_message node registered', types.includes('yahya_send_message'))
    check('browser node registered (Stagehand-style)', types.includes('browser'))
  } catch (err: any) {
    check('workflow node registry import succeeds', false, err?.message || String(err))
  }

  console.log('\n[13] LLMProviderRegistry.routeFor — smart routing fallbacks')
  // No DB providers in this context → every purpose returns null
  // (not a throw). That's the "graceful no-config" path.
  const r1 = await LLMProviderRegistry.routeFor('cheap')
  const r2 = await LLMProviderRegistry.routeFor('reasoning')
  check('routeFor(cheap) returns null without throwing when no providers exist', r1 === null)
  check('routeFor(reasoning) returns null without throwing when no providers exist', r2 === null)

  console.log('\n[14] Letta-style core memory MCP tools registered')
  try {
    const aiMcp: any = require('../services/AiMcpTools')
    const core: any = require('@buildlish/core')
    // build() clears + rebuilds the catalog from ModelRegistry. Call
    // it BEFORE our custom registration so our tools don't get wiped
    // by a subsequent listTools() triggering a lazy rebuild.
    core.MCPServer.build()
    aiMcp.registerAiMcpTools()
    const toolNames = core.MCPServer.listTools().map((t: any) => t.name)
    check('core_memory_append registered', toolNames.includes('core_memory_append'))
    check('core_memory_replace registered', toolNames.includes('core_memory_replace'))
    check('memory_graph registered', toolNames.includes('memory_graph'))
    check('workflow_transition registered', toolNames.includes('workflow_transition'))
  } catch (err: any) {
    check('AiMcpTools registration succeeds', false, err?.message || String(err))
  }

  console.log('\n[15] WorkflowExecutor.resumeInterrupted — public API exists')
  try {
    const { WorkflowExecutor } = require('../../workflow/src/WorkflowExecutor')
    check('resumeInterrupted is a static method', typeof WorkflowExecutor.resumeInterrupted === 'function')
    // Calling with an empty interrupted list should succeed without throwing.
    const stats = await WorkflowExecutor.resumeInterrupted({ max: 0 })
    check('resumeInterrupted with max:0 returns {resumed:0,failed:0}',
      stats && stats.resumed === 0 && stats.failed === 0)
  } catch (err: any) {
    check('resumeInterrupted is callable', false, err?.message || String(err))
  }

  console.log('\n[16] Composio + Browser scaffolds load')
  try {
    const composio: any = require('../../composio/services/BridgeService')
    check('composio BridgeService loads', typeof composio.BridgeService?.sync === 'function')
    check('composio registerEnabledTools is callable', typeof composio.BridgeService?.registerEnabledTools === 'function')
  } catch (err: any) {
    check('composio module loads', false, err?.message || String(err))
  }
  try {
    const browser: any = require('../../browser/services/BrowserService')
    check('browser BrowserService loads', typeof browser.BrowserService?.act === 'function')
    check('browser primitives exposed (goto/act/extract)',
      typeof browser.BrowserService?.goto === 'function'
      && typeof browser.BrowserService?.extract === 'function')
  } catch (err: any) {
    check('browser module loads', false, err?.message || String(err))
  }

  console.log('\n[17] MemoryRetriever.decay — public API exists + safe on empty store')
  try {
    const stats = await MemoryRetriever.decay()
    check('decay() returns {promoted,demoted,archived}',
      stats && typeof stats.promoted === 'number' && typeof stats.demoted === 'number' && typeof stats.archived === 'number')
  } catch (err: any) {
    check('decay() is callable', false, err?.message || String(err))
  }

  const failed = results.filter(r => !r.ok)
  console.log(`\n=== ${results.length - failed.length}/${results.length} checks passed ===`)
  if (failed.length > 0) {
    console.log('FAILED:')
    for (const f of failed) console.log('  -', f.name, f.detail ? `(${f.detail})` : '')
    process.exit(1)
  }
}

main().catch(err => {
  console.error('verify-harness crashed:', err)
  process.exit(1)
})
