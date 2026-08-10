/**
 * BusinessMetrics + prom-client exposition tests.
 * Verifies product telemetry registers on the shared registry and
 * renders in Prometheus exposition format. No server required.
 */
import { describe, it, expect, beforeAll } from 'vitest'
import { BusinessMetrics, getMetrics, normalizeRoute } from '../../packages/core/src/service'

beforeAll(() => {
  BusinessMetrics.init()
})

describe('normalizeRoute — cardinality control', () => {
  it('collapses UUIDs to :id', () => {
    expect(normalizeRoute('/api/v1/users/3f2504e0-4f89-41d3-9a0c-0305e82c3301')).toBe('/api/v1/users/:id')
  })
  it('collapses numeric ids to :id', () => {
    expect(normalizeRoute('/api/orders/12345/items')).toBe('/api/orders/:id/items')
  })
  it('strips query strings', () => {
    expect(normalizeRoute('/search?q=hello&p=2')).toBe('/search')
  })
  it('caps path depth', () => {
    expect(normalizeRoute('/a/b/c/d/e/f/g')).toBe('/a/b/c/d')
  })
})

describe('BusinessMetrics — product telemetry', () => {
  it('exposes all series in Prometheus exposition format', async () => {
    const out = await getMetrics().getMetrics()
    expect(out).toContain('buildlish_apps_built_total')
    expect(out).toContain('buildlish_app_build_duration_seconds')
    expect(out).toContain('buildlish_llm_tokens_total')
    expect(out).toContain('buildlish_llm_cost_usd_total')
    expect(out).toContain('buildlish_active_tenants')
  })

  it('records an app build and reflects it in the counter', async () => {
    BusinessMetrics.recordAppBuilt('crm', 'success')
    BusinessMetrics.recordAppBuilt('crm', 'success')
    const out = await getMetrics().getMetrics()
    expect(out).toMatch(/buildlish_apps_built_total\{[^}]*template="crm"[^}]*status="success"[^}]*\}\s+[2-9]/)
  })

  it('records LLM usage: tokens + cost + request', async () => {
    BusinessMetrics.recordLlmUsage({
      provider: 'anthropic',
      model: 'claude-opus-4-8',
      inputTokens: 1200,
      outputTokens: 800,
      costUsd: 0.045,
      status: 'success',
    })
    const out = await getMetrics().getMetrics()
    expect(out).toMatch(/buildlish_llm_tokens_total\{[^}]*provider="anthropic"[^}]*type="input"[^}]*\}\s+1200/)
    expect(out).toMatch(/buildlish_llm_tokens_total\{[^}]*type="output"[^}]*\}\s+800/)
    expect(out).toMatch(/buildlish_llm_cost_usd_total\{[^}]*model="claude-opus-4-8"[^}]*\}\s+0\.045/)
  })

  it('observes build duration into the histogram', async () => {
    BusinessMetrics.observeBuildDuration(4.7, 'crm')
    const out = await getMetrics().getMetrics()
    expect(out).toContain('buildlish_app_build_duration_seconds_bucket')
    expect(out).toMatch(/buildlish_app_build_duration_seconds_count\{[^}]*template="crm"[^}]*\}\s+[1-9]/)
  })

  it('sets the active-tenants gauge', async () => {
    BusinessMetrics.setActiveTenants(2)
    const out = await getMetrics().getMetrics()
    expect(out).toMatch(/buildlish_active_tenants\s+2/)
  })

  it('includes default Node runtime metrics', async () => {
    const out = await getMetrics().getMetrics()
    expect(out).toContain('buildlish_process_cpu_user_seconds_total')
    expect(out).toContain('buildlish_nodejs_eventloop_lag_seconds')
  })
})
