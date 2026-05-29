/**
 * EncryptionService — envelope encryption built on @buildlish/core Crypto.
 *
 * Every Secret row is wrapped under exactly one EncryptionKey (KEK). The KEK's
 * key material is resolved at runtime from a configured source (env var, AWS
 * KMS, Hashicorp Vault, etc.). The wrapped form persisted on the Secret row
 * is a base64 envelope produced by Crypto.encrypt() — salt | iv | tag | ciphertext.
 *
 * Adding a new source: extend `resolveKeyMaterial()`. Until then unsupported
 * sources fall back to `BUILDLISH_MASTER_KEY` so the system is always usable.
 */

import { Crypto, logger } from '@buildlish/core'
import { EncryptionKey } from '../models/EncryptionKey.model'

const FALLBACK_ENV_VAR = 'BUILDLISH_MASTER_KEY'

interface ActiveKey {
  id: string
  alias: string
  algorithm: string
  password: string
}

let cachedDefault: ActiveKey | null = null
let cachedById = new Map<string, ActiveKey>()

export class EncryptionService {
  /**
   * Encrypt a plaintext under the project's default active encryption key.
   * Returns the wrapped base64 envelope + the key id that should be persisted.
   */
  static async encrypt(plaintext: string, keyAlias?: string): Promise<{ ciphertext: string; encryptionKeyId: string; algorithm: string }> {
    const key = keyAlias ? await this.resolveByAlias(keyAlias) : await this.resolveDefault()
    if (!key) throw new Error('No active encryption key configured. Run secrets bootstrap or set BUILDLISH_MASTER_KEY.')
    const ciphertext = await Crypto.encrypt(plaintext, key.password)
    return { ciphertext, encryptionKeyId: key.id, algorithm: key.algorithm }
  }

  /**
   * Decrypt a wrapped payload using the key that originally wrapped it.
   */
  static async decrypt(ciphertext: string, encryptionKeyId: string): Promise<string> {
    const key = await this.resolveById(encryptionKeyId)
    if (!key) throw new Error(`Encryption key ${encryptionKeyId} not found or inactive`)
    return Crypto.decrypt(ciphertext, key.password)
  }

  /**
   * Re-wrap a ciphertext under a new key. Used by rotation.
   */
  static async rewrap(
    ciphertext: string,
    fromKeyId: string,
    toKeyAlias?: string,
  ): Promise<{ ciphertext: string; encryptionKeyId: string }> {
    const plaintext = await this.decrypt(ciphertext, fromKeyId)
    const next = await this.encrypt(plaintext, toKeyAlias)
    return { ciphertext: next.ciphertext, encryptionKeyId: next.encryptionKeyId }
  }

  /**
   * Bootstrap a default encryption key row if none exists. Safe to call on every
   * module start — idempotent.
   */
  static async bootstrap(): Promise<{ created: boolean; id: string; alias: string }> {
    const existing: any[] = await EncryptionKey.findAll({
      where: { isActive: true, isDefault: true } as never,
      limit: 1,
    }).catch(() => [])
    if (existing[0]) {
      return { created: false, id: existing[0].id, alias: existing[0].alias }
    }

    const hasEnv = !!process.env[FALLBACK_ENV_VAR]
    if (!hasEnv) {
      logger.warn(`secrets: ${FALLBACK_ENV_VAR} not set — secret writes will fail until an EncryptionKey is created.`)
    }

    const row: any = await EncryptionKey.create({
      alias: 'master.default',
      description: hasEnv
        ? `Default master key — material loaded from ${FALLBACK_ENV_VAR} env var`
        : `Default master key — material expected in ${FALLBACK_ENV_VAR} (currently unset)`,
      keyType: 'master',
      source: 'env',
      sourceRef: FALLBACK_ENV_VAR,
      algorithm: 'aes-256-gcm',
      isActive: true,
      isDefault: true,
    })
    return { created: true, id: row.id, alias: row.alias }
  }

  static clearCache(): void {
    cachedDefault = null
    cachedById = new Map()
  }

  // ── Resolution ──

  private static async resolveDefault(): Promise<ActiveKey | null> {
    if (cachedDefault) return cachedDefault
    const rows: any[] = await EncryptionKey.findAll({
      where: { isActive: true, isDefault: true } as never,
      limit: 1,
    }).catch(() => [])
    let row = rows[0]
    if (!row) {
      // Fall back to any active key
      const fallback: any[] = await EncryptionKey.findAll({ where: { isActive: true }, limit: 1 }).catch(() => [])
      row = fallback[0]
    }
    if (!row) return null
    cachedDefault = await this.materialize(row)
    return cachedDefault
  }

  private static async resolveByAlias(alias: string): Promise<ActiveKey | null> {
    const rows: any[] = await EncryptionKey.findAll({ where: { alias }, limit: 1 }).catch(() => [])
    if (!rows[0]) return null
    const k = await this.materialize(rows[0])
    cachedById.set(k.id, k)
    return k
  }

  private static async resolveById(id: string): Promise<ActiveKey | null> {
    if (cachedById.has(id)) return cachedById.get(id)!
    const row: any = await EncryptionKey.findById(id).catch(() => null)
    if (!row) return null
    const k = await this.materialize(row)
    cachedById.set(id, k)
    return k
  }

  private static async materialize(row: any): Promise<ActiveKey> {
    return {
      id: row.id,
      alias: row.alias,
      algorithm: row.algorithm ?? 'aes-256-gcm',
      password: this.resolveKeyMaterial(row),
    }
  }

  /**
   * Pull the actual key bytes for a row. Supports env vars natively; KMS / Vault
   * adapters can be added by extending this switch.
   */
  private static resolveKeyMaterial(row: any): string {
    switch (row.source) {
      case 'env': {
        const name = row.sourceRef || FALLBACK_ENV_VAR
        const v = process.env[name]
        if (!v) {
          // Fall back to BUILDLISH_MASTER_KEY so dev environments keep working
          const fb = process.env[FALLBACK_ENV_VAR]
          if (fb) return fb
          throw new Error(`Encryption key "${row.alias}" expects env var ${name} but it is unset.`)
        }
        return v
      }
      case 'literal':
        if (!row.wrappedKey) throw new Error(`Encryption key "${row.alias}" has source=literal but no wrappedKey`)
        return Buffer.from(row.wrappedKey, 'base64').toString('utf8')
      case 'aws_kms':
      case 'gcp_kms':
      case 'azure_kv':
      case 'hashicorp_vault':
        // External KMS adapters are wired in dedicated submodules; fall back to env until then.
        logger.warn(`EncryptionService: source="${row.source}" not implemented yet — falling back to ${FALLBACK_ENV_VAR}`)
        return process.env[FALLBACK_ENV_VAR] ?? ''
      default:
        return process.env[FALLBACK_ENV_VAR] ?? ''
    }
  }
}
