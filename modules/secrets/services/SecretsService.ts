/**
 * SecretsService — public API every module imports to read/write credentials.
 *
 * Two main entry points other modules use:
 *
 *   import { SecretsService } from '@buildlish/module-secrets'
 *
 *   // Read with scope hierarchy + env-var fallback
 *   const apiKey = await SecretsService.get('e2b.api_key', {
 *     userId, companyId, moduleCode: 'website', fallbackEnv: 'E2B_API_KEY'
 *   })
 *
 *   // Write (e.g. from a settings page)
 *   await SecretsService.set('e2b.api_key', plaintext, {
 *     scope: 'company', companyId, name: 'E2B API Key', provider: 'e2b'
 *   })
 *
 * The service is *the* boundary: callers never touch ciphertext or the
 * encryption key directly. Access checks + audit logging happen here.
 */

import { logger } from '@buildlish/core'
import { createHash } from 'node:crypto'
import { Secret } from '../models/Secret.model'
import { SecretAccessLog } from '../models/SecretAccessLog.model'
import { EncryptionService } from './EncryptionService'
import { AccessControl, type SecretActorContext } from './AccessControl'

const SHORT_TTL_MS = 30_000

interface CacheEntry {
  value: string
  resolvedScope: string
  fetchedAt: number
  secretId: string | null
}

const valueCache = new Map<string, CacheEntry>()

function cacheKey(code: string, ctx: SecretActorContext, env?: string): string {
  return [code, ctx.userId ?? '_', ctx.projectId ?? '_', ctx.companyId ?? '_', env ?? '_'].join('|')
}

function previewOf(value: string): string {
  if (!value) return ''
  if (value.length <= 8) return '****'
  return `${value.slice(0, 4)}…${value.slice(-4)}`
}

function hashOf(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

// ── Public types ──

export interface GetOptions extends SecretActorContext {
  /** Optional env var to fall back to when no Secret row matches. */
  fallbackEnv?: string
  /** When true, do not cache the result. */
  noCache?: boolean
  /** Filter by environment ('production' | 'staging' | 'development'). */
  environment?: string
  /** Skip access checks — for system / bootstrap callers. */
  asSystem?: boolean
}

export interface SetOptions extends SecretActorContext {
  scope?: 'system' | 'company' | 'project' | 'user' | 'module'
  vaultId?: string
  name?: string
  description?: string
  provider?: string
  secretType?: string
  environment?: string
  expiresAt?: string | Date | null
  rotateAfterDays?: number
  tags?: string[]
  /** If a secret with this code already exists in scope, overwrite vs. fail. */
  upsert?: boolean
  /** Skip access checks — for system / bootstrap callers. */
  asSystem?: boolean
}

export interface ListFilter extends SecretActorContext {
  provider?: string
  environment?: string
  scope?: string
  vaultId?: string
  status?: string
  search?: string
  limit?: number
}

// ── Service ──

export class SecretsService {
  /**
   * Resolve a secret by code. Walks scope hierarchy user → project → company →
   * system, applies access control, falls back to the env var when supplied.
   * Returns the plaintext value or `null` when nothing matches and access is
   * denied.
   */
  static async get(code: string, opts: GetOptions): Promise<string | null> {
    if (!code) return null
    const key = cacheKey(code, opts, opts.environment)
    const cached = !opts.noCache ? valueCache.get(key) : undefined
    if (cached && Date.now() - cached.fetchedAt < SHORT_TTL_MS) {
      void this.recordAccess(cached.secretId, code, 'read', opts, true, cached.resolvedScope)
      return cached.value
    }

    const ordered = await this.findCandidates(code, opts)
    for (const row of ordered) {
      const ok = opts.asSystem || (await AccessControl.can(row, opts, 'use'))
      if (!ok) continue
      try {
        const plaintext = await EncryptionService.decrypt(row.encryptedValue, row.encryptionKeyId)
        if (!opts.noCache) {
          valueCache.set(key, {
            value: plaintext,
            resolvedScope: row.scope,
            fetchedAt: Date.now(),
            secretId: row.id,
          })
        }
        void Secret.update(row.id, {
          lastUsedAt: new Date().toISOString(),
          accessCount: (row.accessCount ?? 0) + 1,
        }).catch(() => {})
        void this.recordAccess(row.id, code, 'read', opts, true, row.scope)
        return plaintext
      } catch (err: any) {
        logger.warn(`SecretsService: decrypt failed for "${code}"`, err)
        void this.recordAccess(row.id, code, 'decrypt_failed', opts, false, row.scope, err?.message)
      }
    }

    if (opts.fallbackEnv && process.env[opts.fallbackEnv]) {
      const fallback = process.env[opts.fallbackEnv]!
      if (!opts.noCache) {
        valueCache.set(key, { value: fallback, resolvedScope: 'env', fetchedAt: Date.now(), secretId: null })
      }
      void this.recordAccess(null, code, 'read', opts, true, 'env')
      return fallback
    }

    void this.recordAccess(null, code, 'read', opts, false, 'none', 'not_found')
    return null
  }

  /**
   * Create or update a secret in the given scope.
   */
  static async set(code: string, plaintext: string, opts: SetOptions): Promise<{ id: string; created: boolean }> {
    if (!code) throw new Error('secret code is required')
    if (typeof plaintext !== 'string' || plaintext.length === 0) throw new Error('plaintext is required')

    const scope = opts.scope ?? 'company'
    const where: Record<string, unknown> = { code, scope }
    if (scope === 'company') where.companyId = opts.companyId ?? null
    if (scope === 'user') where.userId = opts.userId ?? null
    if (scope === 'project') where.projectId = opts.projectId ?? null
    if (scope === 'module') where.moduleCode = opts.moduleCode ?? null
    if (opts.environment) where.environment = opts.environment

    const { ciphertext, encryptionKeyId } = await EncryptionService.encrypt(plaintext)
    const valueHash = hashOf(plaintext)
    const valuePreview = previewOf(plaintext)

    const existing: any[] = await Secret.findAll({ where: where as never, limit: 1 }).catch(() => [])

    if (existing[0] && opts.upsert !== false) {
      const row = existing[0]
      const allowed = opts.asSystem || (await AccessControl.can(row, opts, 'manage'))
      if (!allowed) throw new Error('Not allowed to update this secret')

      await Secret.update(row.id, {
        encryptedValue: ciphertext,
        encryptionKeyId,
        valueHash,
        valuePreview,
        name: opts.name ?? row.name,
        description: opts.description ?? row.description,
        provider: opts.provider ?? row.provider,
        secretType: opts.secretType ?? row.secretType,
        environment: opts.environment ?? row.environment,
        expiresAt: opts.expiresAt ?? row.expiresAt,
        rotateAfterDays: opts.rotateAfterDays ?? row.rotateAfterDays,
        tags: opts.tags ?? row.tags,
        lastRotatedAt: new Date().toISOString(),
        status: 'active',
      })
      this.invalidate(code)
      void this.recordAccess(row.id, code, 'update', opts, true, row.scope)
      return { id: row.id, created: false }
    }

    const created: any = await Secret.create({
      name: opts.name ?? code,
      code,
      description: opts.description ?? null,
      secretType: opts.secretType ?? 'api_key',
      provider: opts.provider ?? null,
      environment: opts.environment ?? null,
      scope,
      vaultId: opts.vaultId ?? null,
      companyId: scope === 'company' ? opts.companyId ?? null : null,
      userId: scope === 'user' ? opts.userId ?? null : null,
      projectId: scope === 'project' ? opts.projectId ?? null : null,
      moduleCode: scope === 'module' ? opts.moduleCode ?? null : null,
      encryptedValue: ciphertext,
      encryptionKeyId,
      valueHash,
      valuePreview,
      expiresAt: opts.expiresAt ?? null,
      rotateAfterDays: opts.rotateAfterDays ?? null,
      tags: opts.tags ?? null,
      createdBy: opts.userId ?? null,
      status: 'active',
    })
    this.invalidate(code)
    void this.recordAccess(created.id, code, 'create', opts, true, scope)
    return { id: created.id, created: true }
  }

  /**
   * Rotate a secret — write a new value and re-wrap under the active key.
   */
  static async rotate(secretId: string, newValue: string, opts: SecretActorContext): Promise<void> {
    const row: any = await Secret.findById(secretId)
    if (!row) throw new Error('Secret not found')
    const allowed = opts.isAdmin || (await AccessControl.can(row, opts, 'rotate'))
    if (!allowed) throw new Error('Not allowed to rotate this secret')

    const { ciphertext, encryptionKeyId } = await EncryptionService.encrypt(newValue)
    await Secret.update(secretId, {
      encryptedValue: ciphertext,
      encryptionKeyId,
      valueHash: hashOf(newValue),
      valuePreview: previewOf(newValue),
      lastRotatedAt: new Date().toISOString(),
      status: 'active',
    })
    this.invalidate(row.code)
    void this.recordAccess(secretId, row.code, 'rotate', opts, true, row.scope)
  }

  /**
   * Re-wrap every active secret under the current default encryption key.
   * Use after rotating the master key. Returns counts.
   */
  static async rewrapAll(opts: { asSystem: true; batchSize?: number }): Promise<{ rewrapped: number; failed: number }> {
    let rewrapped = 0, failed = 0
    const batch = opts.batchSize ?? 200
    let offset = 0
    while (true) {
      const rows: any[] = await Secret.findAll({ where: { status: 'active' } as never, limit: batch, offset } as never).catch(() => [])
      if (rows.length === 0) break
      for (const row of rows) {
        try {
          const next = await EncryptionService.rewrap(row.encryptedValue, row.encryptionKeyId)
          await Secret.update(row.id, {
            encryptedValue: next.ciphertext,
            encryptionKeyId: next.encryptionKeyId,
          })
          rewrapped++
        } catch (err) {
          logger.warn(`SecretsService.rewrapAll: failed for ${row.id}`, err)
          failed++
        }
      }
      if (rows.length < batch) break
      offset += batch
    }
    this.invalidateAll()
    return { rewrapped, failed }
  }

  /**
   * Revoke a secret — keeps the row for audit, drops it from cache, blocks reads.
   */
  static async revoke(secretId: string, opts: SecretActorContext, reason?: string): Promise<void> {
    const row: any = await Secret.findById(secretId)
    if (!row) return
    const allowed = opts.isAdmin || (await AccessControl.can(row, opts, 'manage'))
    if (!allowed) throw new Error('Not allowed to revoke this secret')
    await Secret.update(secretId, { status: 'revoked' })
    this.invalidate(row.code)
    void this.recordAccess(secretId, row.code, 'revoke', opts, true, row.scope, reason)
  }

  /**
   * List secrets visible to the caller. Plaintext is NEVER returned here —
   * only metadata + valuePreview.
   */
  static async list(filter: ListFilter): Promise<any[]> {
    const where: Record<string, unknown> = {}
    if (filter.provider) where.provider = filter.provider
    if (filter.environment) where.environment = filter.environment
    if (filter.scope) where.scope = filter.scope
    if (filter.vaultId) where.vaultId = filter.vaultId
    if (filter.status) where.status = filter.status

    const rows: any[] = await Secret.findAll({ where: where as never, limit: filter.limit ?? 200 }).catch(() => [])

    // Filter by access
    const out: any[] = []
    for (const row of rows) {
      if (filter.isAdmin || (await AccessControl.can(row, filter, 'read'))) {
        out.push(this.sanitize(row))
      }
    }
    return out
  }

  // ── Cache helpers ──

  static invalidate(code: string): void {
    for (const k of Array.from(valueCache.keys())) {
      if (k.startsWith(`${code}|`)) valueCache.delete(k)
    }
  }
  static invalidateAll(): void { valueCache.clear() }

  // ── Internal ──

  private static async findCandidates(code: string, opts: GetOptions): Promise<any[]> {
    const baseFilter: Record<string, unknown> = { code, status: 'active' }
    if (opts.environment) baseFilter.environment = opts.environment

    const queries: Array<Record<string, unknown>> = []
    if (opts.userId) queries.push({ ...baseFilter, scope: 'user', userId: opts.userId })
    if (opts.projectId) queries.push({ ...baseFilter, scope: 'project', projectId: opts.projectId })
    if (opts.companyId) queries.push({ ...baseFilter, scope: 'company', companyId: opts.companyId })
    if (opts.moduleCode) queries.push({ ...baseFilter, scope: 'module', moduleCode: opts.moduleCode })
    queries.push({ ...baseFilter, scope: 'system' })

    const out: any[] = []
    for (const q of queries) {
      const rows: any[] = await Secret.findAll({ where: q as never, limit: 1 }).catch(() => [])
      if (rows[0]) out.push(rows[0])
    }
    return out
  }

  private static sanitize(row: any) {
    const { encryptedValue, valueHash, encryptionKeyId, ...rest } = row
    void encryptedValue; void valueHash; void encryptionKeyId
    return rest
  }

  private static async recordAccess(
    secretId: string | null,
    code: string,
    action: string,
    ctx: SecretActorContext,
    success: boolean,
    resolvedScope: string,
    error?: string,
  ): Promise<void> {
    try {
      await SecretAccessLog.create({
        secretId,
        secretCode: code,
        action,
        actorType: ctx.moduleCode ? 'module' : ctx.userId ? 'user' : 'system',
        actorId: ctx.userId ?? ctx.moduleCode ?? 'system',
        moduleCode: ctx.moduleCode ?? null,
        resolvedScope,
        success,
        error: error ?? null,
        companyId: ctx.companyId ?? null,
        timestamp: new Date().toISOString(),
      })
    } catch {
      /* never fail an op because audit failed */
    }
  }
}
