/**
 * PostQuantumCrypto — hybrid (classical + post-quantum) primitives.
 *
 * WHY HYBRID, NOT PQC-ONLY: NIST's own guidance is to combine a
 * battle-tested classical algorithm with a post-quantum one so that a
 * future break in *either* leaves you protected by the other. Every
 * primitive here runs both halves; verification/decryption requires
 * both to succeed.
 *
 * WHAT THIS DEFENDS AGAINST: "Harvest Now, Decrypt Later." An adversary
 * who records sealed data today cannot recover it once a cryptographically
 * relevant quantum computer exists, because the key encapsulation is
 * protected by ML-KEM (FIPS 203) in addition to X25519.
 *
 * SCOPE — this is the asymmetric layer. It is intentionally separate
 * from FieldEncryption (AES-256-GCM), which is already quantum-resistant
 * (Grover only halves symmetric strength → AES-256 ≈ 128-bit post-quantum).
 * Use this for the asymmetric surfaces where Shor's algorithm actually
 * bites:
 *
 *   • seal()/open()  — hybrid public-key encryption. Protect data sent
 *                      across a trust boundary to a holder of the secret
 *                      key: encrypted exports, off-site backups, escrowed
 *                      DEKs, cross-service secret hand-off.
 *   • sign()/verify()— hybrid digital signatures (Ed25519 + ML-DSA-65)
 *                      for artifacts that must stay verifiable for years:
 *                      e-sign certificates, audit-log anchors, releases.
 *
 * ALGORITHMS:
 *   KEM   MLKEM768X25519  — X25519 + ML-KEM-768   (NIST level 3)
 *   DEM   AES-256-GCM with an HKDF-SHA-256–derived key
 *   SIG   Ed25519 (node:crypto) + ML-DSA-65       (FIPS 204, level 3)
 *
 * All sizes/strengths target NIST security level 3 to match AES-256.
 */
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  generateKeyPairSync,
  sign as nodeSign,
  verify as nodeVerify,
  createPublicKey,
  createPrivateKey,
  type KeyObject,
} from 'crypto'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { MLKEM768X25519 } from '@noble/post-quantum/hybrid.js'

const DEM_ALGO = 'aes-256-gcm'
const IV_LEN = 12
const DEM_KEY_LEN = 32
const SEAL_PREFIX = 'pqc-seal:v1'
const SIG_PREFIX = 'pqc-sig:v1'
const HKDF_INFO_SEAL = Buffer.from('buildlish-pqc-seal-v1')

const b64 = (u: Uint8Array): string => Buffer.from(u).toString('base64')
const fromB64 = (s: string): Buffer => Buffer.from(s, 'base64')

// ── Key material types ───────────────────────────────────────────────

/** Hybrid KEM keypair (X25519 + ML-KEM-768), base64-encoded. The
 *  secretKey MUST be stored encrypted at rest (e.g. via FieldEncryption
 *  or the secrets vault) — treat it like a root key. */
export interface SealKeypair {
  publicKey: string
  secretKey: string
}

/** Hybrid signing keypair: classical Ed25519 (DER) + ML-DSA-65, all
 *  base64. Store secret/private material encrypted at rest. */
export interface SignKeypair {
  classicalPublicKey: string // SPKI DER
  classicalPrivateKey: string // PKCS8 DER
  pqPublicKey: string
  pqSecretKey: string
}

/** Public half of a SignKeypair — all that's needed to verify. */
export interface SignPublicKey {
  classicalPublicKey: string
  pqPublicKey: string
}

export const PQC_ALGORITHMS = Object.freeze({
  kem: 'mlkem768-x25519',
  dem: DEM_ALGO,
  signature: 'ed25519+ml-dsa-65',
  nistLevel: 3,
})

export class PostQuantumCrypto {
  // ── Key generation ────────────────────────────────────────────────

  /** Generate a hybrid KEM keypair for seal()/open(). */
  static generateSealKeypair(): SealKeypair {
    const kp = MLKEM768X25519.keygen()
    return { publicKey: b64(kp.publicKey), secretKey: b64(kp.secretKey) }
  }

  /** Generate a hybrid signing keypair for sign()/verify(). */
  static generateSignKeypair(): SignKeypair {
    const ed = generateKeyPairSync('ed25519')
    const pq = ml_dsa65.keygen()
    return {
      classicalPublicKey: ed.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      classicalPrivateKey: ed.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
      pqPublicKey: b64(pq.publicKey),
      pqSecretKey: b64(pq.secretKey),
    }
  }

  /** Extract the verify-only public half of a signing keypair. */
  static signPublicKey(kp: SignKeypair): SignPublicKey {
    return { classicalPublicKey: kp.classicalPublicKey, pqPublicKey: kp.pqPublicKey }
  }

  // ── Hybrid public-key encryption (KEM-DEM) ────────────────────────

  /**
   * Seal `plaintext` to a recipient's KEM public key. Only the holder of
   * the matching secret key can open it. Quantum-safe via ML-KEM-768.
   *
   * Wire format:
   *   pqc-seal:v1:<kemCipherText>:<iv>:<authTag>:<ciphertext>   (all base64)
   */
  static seal(recipientPublicKey: string, plaintext: Buffer | string): string {
    const pk = fromB64(recipientPublicKey)
    const { cipherText, sharedSecret } = MLKEM768X25519.encapsulate(pk)
    // Bind the DEM key to this exact encapsulation by salting HKDF with
    // the KEM ciphertext — prevents key reuse across messages.
    const demKey = Buffer.from(
      hkdfSync('sha256', sharedSecret, cipherText, HKDF_INFO_SEAL, DEM_KEY_LEN),
    )
    const iv = randomBytes(IV_LEN)
    const cipher = createCipheriv(DEM_ALGO, demKey, iv)
    const pt = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf8') : plaintext
    const enc = Buffer.concat([cipher.update(pt), cipher.final()])
    const tag = (cipher as any).getAuthTag() as Buffer
    demKey.fill(0)
    return [SEAL_PREFIX, b64(cipherText), iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join(':')
  }

  /** Open a value produced by seal() using the recipient secret key.
   *  Throws on tamper (GCM auth) or wrong key. */
  static open(recipientSecretKey: string, sealed: string): Buffer {
    const parts = sealed.split(':')
    if (parts.length !== 6 || `${parts[0]}:${parts[1]}` !== SEAL_PREFIX) {
      throw new Error('PostQuantumCrypto.open: malformed or unsupported seal envelope')
    }
    const [, , kemCtB64, ivB64, tagB64, encB64] = parts
    const sk = fromB64(recipientSecretKey)
    const sharedSecret = MLKEM768X25519.decapsulate(fromB64(kemCtB64!), sk)
    const demKey = Buffer.from(
      hkdfSync('sha256', sharedSecret, fromB64(kemCtB64!), HKDF_INFO_SEAL, DEM_KEY_LEN),
    )
    const decipher = createDecipheriv(DEM_ALGO, demKey, fromB64(ivB64!))
    ;(decipher as any).setAuthTag(fromB64(tagB64!))
    const out = Buffer.concat([decipher.update(fromB64(encB64!)), decipher.final()])
    demKey.fill(0)
    return out
  }

  // ── Hybrid digital signatures ─────────────────────────────────────

  /**
   * Dual-sign a message with Ed25519 AND ML-DSA-65. Both signatures are
   * required at verify time, so the artifact stays trustworthy even if
   * one scheme is later broken.
   *
   * Wire format:  pqc-sig:v1:<ed25519Sig>:<mlDsaSig>   (base64)
   */
  static sign(kp: SignKeypair, message: Buffer | string): string {
    const msg = typeof message === 'string' ? Buffer.from(message, 'utf8') : message
    const edPriv: KeyObject = createPrivateKey({
      key: fromB64(kp.classicalPrivateKey),
      format: 'der',
      type: 'pkcs8',
    })
    const edSig = nodeSign(null, msg, edPriv) // Ed25519 → algorithm must be null
    const pqSig = ml_dsa65.sign(msg, fromB64(kp.pqSecretKey))
    return [SIG_PREFIX, edSig.toString('base64'), b64(pqSig)].join(':')
  }

  /**
   * Verify a hybrid signature. Returns true ONLY if BOTH the classical
   * and post-quantum signatures verify against `message`.
   */
  static verify(pub: SignPublicKey, message: Buffer | string, signature: string): boolean {
    const parts = signature.split(':')
    if (parts.length !== 4 || `${parts[0]}:${parts[1]}` !== SIG_PREFIX) return false
    const [, , edSigB64, pqSigB64] = parts
    const msg = typeof message === 'string' ? Buffer.from(message, 'utf8') : message
    try {
      const edPub: KeyObject = createPublicKey({
        key: fromB64(pub.classicalPublicKey),
        format: 'der',
        type: 'spki',
      })
      const edOk = nodeVerify(null, msg, edPub, fromB64(edSigB64!))
      if (!edOk) return false
      return ml_dsa65.verify(fromB64(pqSigB64!), msg, fromB64(pub.pqPublicKey))
    } catch {
      return false
    }
  }

  /** True if a string is a Buildlish hybrid seal envelope. */
  static isSealed(value: string): boolean {
    return typeof value === 'string' && value.startsWith(`${SEAL_PREFIX}:`)
  }

  /** True if a string is a Buildlish hybrid signature. */
  static isHybridSignature(value: string): boolean {
    return typeof value === 'string' && value.startsWith(`${SIG_PREFIX}:`)
  }
}
