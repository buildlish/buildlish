import { createCipheriv, createDecipheriv, randomBytes, scrypt, createHash } from 'crypto'
import { promisify } from 'util'
import { config } from '../config'

const scryptAsync = promisify(scrypt)

export class Crypto {
  private static algorithm = 'aes-256-gcm'
  private static saltLength = 32
  private static tagLength = 16
  private static ivLength = 16
  private static keyLength = 32

  private static async deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    return (await scryptAsync(password, salt, this.keyLength)) as Buffer
  }

  static async encrypt(text: string, password?: string): Promise<string> {
    const pass = password || config.get('ENCRYPTION_KEY')
    const salt = randomBytes(this.saltLength)
    const iv = randomBytes(this.ivLength)

    const key = await this.deriveKey(pass, salt)
    const cipher = createCipheriv(this.algorithm, key, iv) as ReturnType<typeof createCipheriv> & { getAuthTag(): Buffer }

    const encrypted = Buffer.concat([
      cipher.update(text, 'utf8'),
      cipher.final()
    ])

    const tag = cipher.getAuthTag()

    const result = Buffer.concat([salt, iv, tag, encrypted])
    return result.toString('base64')
  }

  static async decrypt(encryptedText: string, password?: string): Promise<string> {
    const pass = password || config.get('ENCRYPTION_KEY')
    const buffer = Buffer.from(encryptedText, 'base64')

    const salt = buffer.subarray(0, this.saltLength)
    const iv = buffer.subarray(this.saltLength, this.saltLength + this.ivLength)
    const tag = buffer.subarray(
      this.saltLength + this.ivLength,
      this.saltLength + this.ivLength + this.tagLength
    )
    const encrypted = buffer.subarray(this.saltLength + this.ivLength + this.tagLength)

    const key = await this.deriveKey(pass, salt)
    const decipher = createDecipheriv(this.algorithm, key, iv) as ReturnType<typeof createDecipheriv> & { setAuthTag(tag: Buffer): void }
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ])

    return decrypted.toString('utf8')
  }

  static hash(text: string, algorithm: string = 'sha256'): string {
    return createHash(algorithm).update(text).digest('hex')
  }

  static md5(text: string): string {
    return this.hash(text, 'md5')
  }

  static sha256(text: string): string {
    return this.hash(text, 'sha256')
  }

  static sha512(text: string): string {
    return this.hash(text, 'sha512')
  }

  static generateRandomString(length: number = 32): string {
    return randomBytes(length).toString('hex')
  }

  static generateRandomBytes(length: number = 32): Buffer {
    return randomBytes(length)
  }

  static async encryptObject(obj: any, password?: string): Promise<string> {
    const json = JSON.stringify(obj)
    return this.encrypt(json, password)
  }

  static async decryptObject<T>(encryptedText: string, password?: string): Promise<T> {
    const json = await this.decrypt(encryptedText, password)
    return JSON.parse(json) as T
  }

  static base64Encode(text: string): string {
    return Buffer.from(text).toString('base64')
  }

  static base64Decode(encoded: string): string {
    return Buffer.from(encoded, 'base64').toString('utf8')
  }

  static base64UrlEncode(text: string): string {
    return this.base64Encode(text)
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
  }

  static base64UrlDecode(encoded: string): string {
    encoded = (encoded + '===').slice(0, encoded.length + (encoded.length % 4))
    encoded = encoded.replace(/-/g, '+').replace(/_/g, '/')
    return this.base64Decode(encoded)
  }

  static async compareHash(text: string, hash: string): Promise<boolean> {
    return this.hash(text) === hash
  }

  static createHmac(text: string, secret?: string): string {
    const key = secret || config.get('SESSION_SECRET')
    const hmac = createHash('sha256')
    hmac.update(key + text)
    return hmac.digest('hex')
  }

  static verifyHmac(text: string, hmac: string, secret?: string): boolean {
    return this.createHmac(text, secret) === hmac
  }

  static async encryptField(value: any): Promise<string> {
    if (value === null || value === undefined) {
      return value
    }

    const stringValue = typeof value === 'string' ? value : JSON.stringify(value)
    return await this.encrypt(stringValue)
  }

  static async decryptField(encryptedValue: string): Promise<any> {
    if (!encryptedValue) {
      return null
    }

    try {
      const decrypted = await this.decrypt(encryptedValue)

      try {
        return JSON.parse(decrypted)
      } catch {
        return decrypted
      }
    } catch {
      return null
    }
  }
}