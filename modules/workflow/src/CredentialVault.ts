import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'
import { logger } from '@buildlish/core'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16
const TAG_LENGTH = 16

/**
 * CredentialVault — AES-256-GCM encrypted credential storage.
 * Encryption key from WORKFLOW_ENCRYPTION_KEY env var (32 bytes hex).
 */
export class CredentialVault {
  private static getKey(): Buffer {
    const key = process.env.WORKFLOW_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY
    if (!key) {
      // Generate a deterministic fallback from DATABASE_URL (not ideal, but works for dev)
      const fallback = process.env.DATABASE_URL || 'buildlish-default-key-change-me!'
      return Buffer.from(fallback.padEnd(32, '0').slice(0, 32))
    }
    // Accept hex-encoded 64-char key or raw 32-char string
    if (key.length === 64) return Buffer.from(key, 'hex')
    return Buffer.from(key.padEnd(32, '0').slice(0, 32))
  }

  static encrypt(data: Record<string, any>): string {
    const key = this.getKey()
    const iv = randomBytes(IV_LENGTH)
    const cipher = createCipheriv(ALGORITHM, key, iv)

    const plaintext = JSON.stringify(data)
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()

    // iv (16) + tag (16) + ciphertext → base64
    return Buffer.concat([iv, tag, encrypted]).toString('base64')
  }

  static decrypt(encryptedBase64: string): Record<string, any> {
    const key = this.getKey()
    const buf = Buffer.from(encryptedBase64, 'base64')

    const iv = buf.subarray(0, IV_LENGTH)
    const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
    const ciphertext = buf.subarray(IV_LENGTH + TAG_LENGTH)

    const decipher = createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(tag)

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    return JSON.parse(plaintext.toString('utf8'))
  }

  /**
   * Get decrypted credentials for a workflow node.
   */
  static async getCredential(credentialId: string): Promise<Record<string, any>> {
    const { WorkflowCredential } = await import('../models/WorkflowCredential.model')
    const record = await WorkflowCredential.findById<any>(credentialId)
    if (!record) throw new Error(`Credential ${credentialId} not found`)
    return this.decrypt(record.encryptedData)
  }

  /**
   * Store encrypted credentials.
   */
  static async storeCredential(
    name: string,
    credentialType: string,
    data: Record<string, any>,
    metadata?: Record<string, any>
  ): Promise<any> {
    const { WorkflowCredential } = await import('../models/WorkflowCredential.model')
    return WorkflowCredential.create({
      name,
      credentialType,
      encryptedData: this.encrypt(data),
      metadata: metadata || {},
    })
  }
}
