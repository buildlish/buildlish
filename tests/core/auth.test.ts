/**
 * AuthService & SessionManager tests — validates JWT generation, verification,
 * token decoding, refresh tokens, and session lifecycle.
 * These tests mock the config module to avoid requiring a .env file.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'

const TEST_SECRET = 'a]'.repeat(32) // 64-char secret
const TEST_EXPIRES_IN = '1h'

vi.mock('@buildlish/core', async () => {
  const actual = await vi.importActual('@buildlish/core') as any
  return {
    ...actual,
    config: {
      get: vi.fn((key: string) => {
        if (key === 'JWT_SECRET') return TEST_SECRET
        if (key === 'JWT_EXPIRES_IN') return TEST_EXPIRES_IN
        return undefined
      }),
    },
    db: {
      query: vi.fn().mockResolvedValue({ rows: [] }),
    },
  }
})

import { AuthService, SessionManager } from '@buildlish/core'

const VALID_PAYLOAD = {
  userId: '550e8400-e29b-41d4-a716-446655440000',
  tenantId: '550e8400-e29b-41d4-a716-446655440001',
  email: 'test@buildlish.com',
  roles: ['admin'],
  permissions: ['read', 'write'],
}

// ─── AuthService ────────────────────────────────────────────

describe('AuthService', () => {
  let auth: AuthService

  beforeEach(() => {
    auth = new AuthService()
  })

  describe('generateToken / verifyToken', () => {
    it('generates a JWT that can be verified', () => {
      const token = auth.generateToken(VALID_PAYLOAD)
      expect(typeof token).toBe('string')
      expect(token.split('.')).toHaveLength(3) // JWT has 3 parts

      const decoded = auth.verifyToken(token)
      expect(decoded.userId).toBe(VALID_PAYLOAD.userId)
      expect(decoded.tenantId).toBe(VALID_PAYLOAD.tenantId)
      expect(decoded.email).toBe(VALID_PAYLOAD.email)
      expect(decoded.roles).toEqual(['admin'])
      expect(decoded.permissions).toEqual(['read', 'write'])
    })

    it('throws on invalid token', () => {
      expect(() => auth.verifyToken('invalid.token.here')).toThrow('Invalid token')
    })

    it('throws on tampered token', () => {
      const token = auth.generateToken(VALID_PAYLOAD)
      const tampered = token.slice(0, -5) + 'XXXXX'
      expect(() => auth.verifyToken(tampered)).toThrow('Invalid token')
    })
  })

  describe('generateRefreshToken / verifyRefreshToken', () => {
    it('generates and verifies a refresh token', () => {
      const token = auth.generateRefreshToken(VALID_PAYLOAD.userId)
      expect(typeof token).toBe('string')

      const decoded = auth.verifyRefreshToken(token)
      expect(decoded.userId).toBe(VALID_PAYLOAD.userId)
    })

    it('rejects a regular token as refresh token', () => {
      const token = auth.generateToken(VALID_PAYLOAD)
      expect(() => auth.verifyRefreshToken(token)).toThrow('Invalid refresh token')
    })
  })

  describe('decodeToken', () => {
    it('decodes without verification', () => {
      const token = auth.generateToken(VALID_PAYLOAD)
      const decoded = auth.decodeToken(token)
      expect(decoded).not.toBeNull()
      expect(decoded!.email).toBe(VALID_PAYLOAD.email)
    })

    it('returns null for garbage input', () => {
      const decoded = auth.decodeToken('not-a-jwt')
      expect(decoded).toBeNull()
    })
  })
})

// ─── SessionManager ─────────────────────────────────────────

describe('SessionManager', () => {
  let sessions: SessionManager

  beforeEach(() => {
    sessions = new SessionManager()
  })

  it('creates a session and retrieves it', () => {
    const id = sessions.create('user-1', { theme: 'dark' })
    expect(typeof id).toBe('string')

    const session = sessions.get(id)
    expect(session).toBeDefined()
    expect(session.userId).toBe('user-1')
    expect(session.data.theme).toBe('dark')
  })

  it('returns undefined for unknown session', () => {
    const session = sessions.get('nonexistent')
    expect(session).toBeUndefined()
  })

  it('updates session data (merge)', () => {
    const id = sessions.create('user-1', { theme: 'dark' })
    sessions.update(id, { locale: 'ar' })

    const session = sessions.get(id)
    expect(session.data.theme).toBe('dark')
    expect(session.data.locale).toBe('ar')
  })

  it('destroys a session', () => {
    const id = sessions.create('user-1', {})
    sessions.destroy(id)
    expect(sessions.get(id)).toBeUndefined()
  })

  it('destroys all sessions for a user', () => {
    const id1 = sessions.create('user-1', {})
    const id2 = sessions.create('user-1', {})
    const id3 = sessions.create('user-2', {})

    sessions.destroyUserSessions('user-1')

    expect(sessions.get(id1)).toBeUndefined()
    expect(sessions.get(id2)).toBeUndefined()
    expect(sessions.get(id3)).toBeDefined()
  })

  it('cleanup removes expired sessions', () => {
    const id = sessions.create('user-1', {})
    // Manually set lastAccess to the past
    const session = sessions.get(id)
    session.lastAccess = new Date(Date.now() - 7200000) // 2 hours ago

    sessions.cleanup(3600000) // 1 hour max age
    expect(sessions.get(id)).toBeUndefined()
  })

  it('cleanup keeps active sessions', () => {
    const id = sessions.create('user-1', {})
    sessions.cleanup(3600000)
    expect(sessions.get(id)).toBeDefined()
  })
})
