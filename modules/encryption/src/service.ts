/**
 * FieldEncryptionService — envelope encryption for per-field PII.
 *
 *   plaintext  →  AES-256-GCM(DEK, iv, plaintext) → ciphertext+tag
 *   DEK        →  AES-256-GCM(KEK, iv, DEK)       → wrappedDek (DB)
 *   KEK        →  process env ENCRYPTION_KEY (or KMS-fetched in prod)
 *
 * Wire format (returned by `encrypt`, accepted by `decrypt`):
 *
 *   "enc:v1:<keyVersion>:<ivBase64>:<authTagBase64>:<ciphertextBase64>"
 *
 * Prefix lets the consumer detect already-encrypted values (idempotent
 * encrypt, safe-to-call-twice) and lets `decrypt` no-op on plaintext
 * (graceful upgrade from a column that wasn't encrypted before).
 *
 * Deterministic search (`hashForSearch`) — HMAC-SHA-256 of the
 * plaintext under a per-tenant search key (derived from the DEK).
 * Lets you build an index column that supports equality lookups
 * without exposing plaintext. NOT order-preserving.
 *
 * Caching: tenant DEKs cache in-process by `(tenantId, version)`.
 * Invalidated on rotate(); cross-pod invalidation requires a Redis
 * pub/sub channel (out of scope for v1 — boot pods to roll keys).
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'crypto'
import { ModelRegistry, logger, config } from '@buildlish/core'

const ALGO = 'aes-256-gcm'
const IV_LEN = 12              // 96-bit IV is the GCM standard
const KEY_LEN = 32             // 256 bits
const PREFIX = 'enc:v1:'

type CipherWithTag = ReturnType<typeof createCipheriv> & { getAuthTag(): Buffer }
type DecipherWithTag = ReturnType<typeof createDecipheriv> & { setAuthTag(t: Buffer): void }

interface KeyCacheEntry {
  version: number
  dek: Buffer
  searchKey: Buffer
}

const cache = new Map<string, KeyCacheEntry[]>()   // tenantId → versions sorted desc

function getKEK(): Buffer {
  const raw = String(config.get('ENCRYPTION_KEY') || '')
  if (!raw) throw new Error('FieldEncryption: ENCRYPTION_KEY not set in config')
  // Accept either base64-encoded 32 bytes OR a passphrase we hash to 32.
  if (raw.length >= 44) {
    try { const b = Buffer.from(raw, 'base64'); if (b.length === KEY_LEN) return b } catch { /* fall through */ }
  }
  return createHmac('sha256', 'buildlish-kek-derive-v1').update(raw).digest()
}

function wrapDek(dek: Buffer): string {
  const iv = randomBytes(IV_LEN)
  const cipher = createCipheriv(ALGO, getKEK(), iv) as CipherWithTag
  const enc = Buffer.concat([cipher.update(dek), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`
}

function unwrapDek(wrapped: string): Buffer {
  const [iv, tag, enc] = wrapped.split('.')
  if (!iv || !tag || !enc) throw new Error('FieldEncryption: malformed wrapped DEK')
  const decipher = createDecipheriv(ALGO, getKEK(), Buffer.from(iv, 'base64')) as DecipherWithTag
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(enc, 'base64')), decipher.final()])
}

async function loadKeys(tenantId: string): Promise<KeyCacheEntry[]> {
  const cached = cache.get(tenantId)
  if (cached && cached.length > 0) return cached
  const M = ModelRegistry.getAllModels().get('tenant_encryption_keys')
  if (!M) throw new Error('FieldEncryption: tenant_encryption_keys model not registered')
  const rows: any[] = await M.findAll({ where: { tenantId }, orderBy: { version: 'desc' } })
  if (rows.length === 0) {
    // First-touch: lazily create the v1 DEK for this tenant.
    const dek = randomBytes(KEY_LEN)
    const wrapped = wrapDek(dek)
    const created: any = await M.create({ tenantId, version: 1, wrappedDek: wrapped, algorithm: ALGO, status: 'active' })
    const entry: KeyCacheEntry = { version: 1, dek, searchKey: deriveSearchKey(dek) }
    cache.set(tenantId, [entry])
    return [entry]
  }
  const entries: KeyCacheEntry[] = []
  for (const r of rows) {
    try {
      const dek = unwrapDek(r.wrappedDek)
      entries.push({ version: Number(r.version), dek, searchKey: deriveSearchKey(dek) })
    } catch (err: any) {
      logger.warn(`[encryption] unwrap failed for tenant=${tenantId} v=${r.version}: ${err?.message}`)
    }
  }
  cache.set(tenantId, entries)
  return entries
}

function deriveSearchKey(dek: Buffer): Buffer {
  // HKDF-style salting so a leaked search index never reveals the
  // DEK itself. The constant ties this purpose to "search" so the
  // same DEK can derive other purpose-keys later (signing, etc.)
  // without crossing wires.
  return createHmac('sha256', 'buildlish-search-v1').update(dek).digest()
}

export class FieldEncryption {
  /** Encrypt a plaintext value. Idempotent: returns as-is if already
   *  in the `enc:v1:` envelope. Empty / null values pass through. */
  static async encrypt(tenantId: string, plaintext: string | null | undefined): Promise<string | null> {
    if (plaintext == null) return null
    const s = String(plaintext)
    if (s === '') return ''
    if (s.startsWith(PREFIX)) return s
    const [active] = await loadKeys(tenantId)
    if (!active) throw new Error('FieldEncryption: no active key for tenant')
    const iv = randomBytes(IV_LEN)
    const cipher = createCipheriv(ALGO, active.dek, iv) as CipherWithTag
    const enc = Buffer.concat([cipher.update(s, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return `${PREFIX}${active.version}:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`
  }

  /** Decrypt an enveloped value. Plaintext passes through unchanged
   *  (graceful migration from unencrypted columns). */
  static async decrypt(tenantId: string, value: string | null | undefined): Promise<string | null> {
    if (value == null || value === '') return value ?? null
    const s = String(value)
    if (!s.startsWith(PREFIX)) return s   // not encrypted — return raw
    const [, , versionStr, ivB64, tagB64, encB64] = s.split(':')
    const version = Number(versionStr)
    const keys = await loadKeys(tenantId)
    const key = keys.find((k) => k.version === version)
    if (!key) throw new Error(`FieldEncryption: key version ${version} not found for tenant`)
    const decipher = createDecipheriv(ALGO, key.dek, Buffer.from(ivB64!, 'base64')) as DecipherWithTag
    decipher.setAuthTag(Buffer.from(tagB64!, 'base64'))
    const plain = Buffer.concat([decipher.update(Buffer.from(encB64!, 'base64')), decipher.final()])
    return plain.toString('utf8')
  }

  /** Deterministic hash of plaintext suitable for an equality-search
   *  index column. Same input → same output (per tenant), so you can
   *  query "WHERE ssn_hash = $1" without ever seeing plaintext at the
   *  DB layer. NOT reversible; cannot be used to brute-force a value
   *  without already knowing it. */
  static async hashForSearch(tenantId: string, plaintext: string): Promise<string> {
    if (plaintext == null || plaintext === '') return ''
    const [active] = await loadKeys(tenantId)
    return createHmac('sha256', active!.searchKey).update(String(plaintext), 'utf8').digest('base64')
  }

  /** Rotate the active key: marks the current one as retired and
   *  creates a v+1 active key. Old ciphertext continues to decrypt
   *  via the retired key; new writes use the new key. */
  static async rotate(tenantId: string, opts: { notes?: string } = {}): Promise<{ newVersion: number }> {
    const M = ModelRegistry.getAllModels().get('tenant_encryption_keys')
    if (!M) throw new Error('FieldEncryption: tenant_encryption_keys model not registered')
    const existing: any[] = await M.findAll({ where: { tenantId, status: 'active' }, orderBy: { version: 'desc' } })
    if (existing.length > 0) {
      await M.update(existing[0].id, { status: 'retired', rotatedAt: new Date().toISOString() })
    }
    const newVersion = (existing[0]?.version ?? 0) + 1
    const dek = randomBytes(KEY_LEN)
    await M.create({
      tenantId,
      version: newVersion,
      wrappedDek: wrapDek(dek),
      algorithm: ALGO,
      status: 'active',
      notes: opts.notes,
    })
    cache.delete(tenantId)   // force a reload on next access
    return { newVersion }
  }

  /** Test hook + cross-pod invalidation entry-point. */
  static invalidateCache(tenantId?: string): void {
    if (tenantId) cache.delete(tenantId)
    else cache.clear()
  }

  /** Encrypt every field in `row` whose name is in `fields`. Common
   *  helper for model hooks: just call `await FieldEncryption.encryptFields(tenantId, data, [...])`
   *  in your `beforeCreate` / `beforeUpdate`. */
  static async encryptFields(tenantId: string, row: Record<string, any>, fields: string[]): Promise<void> {
    for (const f of fields) {
      if (row[f] != null) row[f] = await this.encrypt(tenantId, row[f])
    }
  }

  /** Mirror of encryptFields for read-path hooks (afterRead / mapRow). */
  static async decryptFields(tenantId: string, row: Record<string, any>, fields: string[]): Promise<void> {
    for (const f of fields) {
      if (row[f] != null) row[f] = await this.decrypt(tenantId, row[f])
    }
  }
}
