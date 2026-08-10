/**
 * PostQuantumCrypto — hybrid KEM seal/open + hybrid signatures.
 * Pure crypto logic, no database required.
 */
import { describe, it, expect } from 'vitest'
import { PostQuantumCrypto, PQC_ALGORITHMS } from '../../modules/encryption/src/pqc'

describe('PostQuantumCrypto — hybrid public-key encryption', () => {
  it('round-trips a sealed message for the right recipient', () => {
    const kp = PostQuantumCrypto.generateSealKeypair()
    const msg = 'tenant DEK · highly sensitive · حساس'
    const sealed = PostQuantumCrypto.seal(kp.publicKey, msg)
    expect(PostQuantumCrypto.isSealed(sealed)).toBe(true)
    expect(sealed.startsWith('pqc-seal:v1:')).toBe(true)
    const opened = PostQuantumCrypto.open(kp.secretKey, sealed)
    expect(opened.toString('utf8')).toBe(msg)
  })

  it('round-trips raw binary payloads', () => {
    const kp = PostQuantumCrypto.generateSealKeypair()
    const payload = Buffer.from([0, 1, 2, 253, 254, 255, 128, 64])
    const opened = PostQuantumCrypto.open(kp.secretKey, PostQuantumCrypto.seal(kp.publicKey, payload))
    expect(opened.equals(payload)).toBe(true)
  })

  it('cannot be opened with a different secret key', () => {
    const a = PostQuantumCrypto.generateSealKeypair()
    const b = PostQuantumCrypto.generateSealKeypair()
    const sealed = PostQuantumCrypto.seal(a.publicKey, 'secret')
    expect(() => PostQuantumCrypto.open(b.secretKey, sealed)).toThrow()
  })

  it('rejects tampered ciphertext (GCM auth)', () => {
    const kp = PostQuantumCrypto.generateSealKeypair()
    const sealed = PostQuantumCrypto.seal(kp.publicKey, 'integrity matters')
    const parts = sealed.split(':')
    // Flip a byte in the ciphertext (last segment).
    const ct = Buffer.from(parts[5]!, 'base64')
    ct[0] = ct[0]! ^ 0xff
    parts[5] = ct.toString('base64')
    expect(() => PostQuantumCrypto.open(kp.secretKey, parts.join(':'))).toThrow()
  })

  it('produces a fresh KEM encapsulation per seal (no key reuse)', () => {
    const kp = PostQuantumCrypto.generateSealKeypair()
    const s1 = PostQuantumCrypto.seal(kp.publicKey, 'same plaintext')
    const s2 = PostQuantumCrypto.seal(kp.publicKey, 'same plaintext')
    expect(s1).not.toBe(s2)
    expect(PostQuantumCrypto.open(kp.secretKey, s1).toString()).toBe('same plaintext')
    expect(PostQuantumCrypto.open(kp.secretKey, s2).toString()).toBe('same plaintext')
  })

  it('rejects malformed envelopes', () => {
    const kp = PostQuantumCrypto.generateSealKeypair()
    expect(() => PostQuantumCrypto.open(kp.secretKey, 'not-a-seal')).toThrow(/malformed|unsupported/)
  })
})

describe('PostQuantumCrypto — hybrid digital signatures', () => {
  it('signs and verifies with both classical + PQ halves', () => {
    const kp = PostQuantumCrypto.generateSignKeypair()
    const pub = PostQuantumCrypto.signPublicKey(kp)
    const msg = 'esign certificate · envelope #42'
    const sig = PostQuantumCrypto.sign(kp, msg)
    expect(PostQuantumCrypto.isHybridSignature(sig)).toBe(true)
    expect(PostQuantumCrypto.verify(pub, msg, sig)).toBe(true)
  })

  it('fails verification when the message changes', () => {
    const kp = PostQuantumCrypto.generateSignKeypair()
    const pub = PostQuantumCrypto.signPublicKey(kp)
    const sig = PostQuantumCrypto.sign(kp, 'original document hash')
    expect(PostQuantumCrypto.verify(pub, 'tampered document hash', sig)).toBe(false)
  })

  it('fails verification with the wrong public key', () => {
    const signer = PostQuantumCrypto.generateSignKeypair()
    const other = PostQuantumCrypto.generateSignKeypair()
    const msg = 'audit anchor'
    const sig = PostQuantumCrypto.sign(signer, msg)
    expect(PostQuantumCrypto.verify(PostQuantumCrypto.signPublicKey(other), msg, sig)).toBe(false)
  })

  it('fails if the post-quantum half is stripped/replaced', () => {
    const kp = PostQuantumCrypto.generateSignKeypair()
    const pub = PostQuantumCrypto.signPublicKey(kp)
    const msg = 'must require BOTH signatures'
    const sig = PostQuantumCrypto.sign(kp, msg)
    const parts = sig.split(':')
    // Corrupt the ML-DSA half only; classical half still valid.
    const pq = Buffer.from(parts[3]!, 'base64')
    pq[0] = pq[0]! ^ 0xff
    parts[3] = pq.toString('base64')
    expect(PostQuantumCrypto.verify(pub, msg, parts.join(':'))).toBe(false)
  })

  it('rejects malformed signatures without throwing', () => {
    const kp = PostQuantumCrypto.generateSignKeypair()
    const pub = PostQuantumCrypto.signPublicKey(kp)
    expect(PostQuantumCrypto.verify(pub, 'x', 'garbage')).toBe(false)
  })
})

describe('PostQuantumCrypto — metadata', () => {
  it('advertises NIST level 3 hybrid algorithms', () => {
    expect(PQC_ALGORITHMS.kem).toBe('mlkem768-x25519')
    expect(PQC_ALGORITHMS.signature).toBe('ed25519+ml-dsa-65')
    expect(PQC_ALGORITHMS.nistLevel).toBe(3)
  })
})
