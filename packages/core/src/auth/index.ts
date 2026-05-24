import jwt from 'jsonwebtoken'
import { config } from '../config'
import { TenantContext } from '../database/tenant'
import { z } from 'zod'

export interface TokenPayload {
  userId: string
  tenantId: string
  email: string
  roles?: string[]
  permissions?: string[]
  companyId?: string
  departmentId?: string
  branchId?: string
  /** Resolved persona code at login time. Drives menu visibility, view scope,
   *  and the React shell the frontend mounts. */
  personaCode?: string
  /** Resolved shell code derived from the persona. Frontend uses this to
   *  look up which AppShell to render via PersonaShellRegistry. */
  personaShellCode?: string
  metadata?: Record<string, any>
}

export const tokenPayloadSchema = z.object({
  userId: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email(),
  roles: z.array(z.string()).optional(),
  permissions: z.array(z.string()).optional(),
  companyId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  personaCode: z.string().optional(),
  personaShellCode: z.string().optional(),
  metadata: z.record(z.any()).optional()
})

export class AuthService {
  private readonly secret: string
  private readonly expiresIn: string

  constructor() {
    this.secret = config.get('JWT_SECRET')
    this.expiresIn = config.get('JWT_EXPIRES_IN')
  }

  generateToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: this.expiresIn as any,
      issuer: 'buildlish',
      audience: 'buildlish-api'
    })
  }

  generateRefreshToken(userId: string): string {
    return jwt.sign({ userId, type: 'refresh' }, this.secret, {
      expiresIn: '30d',
      issuer: 'buildlish'
    })
  }

  verifyToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, {
        issuer: 'buildlish',
        audience: 'buildlish-api'
      }) as TokenPayload

      const validated = tokenPayloadSchema.parse(decoded)
      return validated
    } catch (error) {
      throw new Error('Invalid token')
    }
  }

  verifyRefreshToken(token: string): { userId: string } {
    try {
      const decoded = jwt.verify(token, this.secret, {
        issuer: 'buildlish'
      }) as any

      if (decoded.type !== 'refresh') {
        throw new Error('Invalid refresh token')
      }

      return { userId: decoded.userId }
    } catch (error) {
      throw new Error('Invalid refresh token')
    }
  }

  decodeToken(token: string): TokenPayload | null {
    try {
      return jwt.decode(token) as TokenPayload
    } catch {
      return null
    }
  }

  setAuthContext(payload: TokenPayload): void {
    TenantContext.run(
      {
        tenantId: payload.tenantId,
        userId: payload.userId,
        permissions: payload.permissions,
        personaCode: payload.personaCode,
        personaShellCode: payload.personaShellCode,
      },
      () => {}
    )
  }

  clearAuthContext(): void {
    TenantContext.clear()
  }

  hasPermission(permission: string): boolean {
    return TenantContext.hasPermission(permission)
  }

  requirePermission(permission: string): void {
    if (!this.hasPermission(permission)) {
      throw new Error(`Missing required permission: ${permission}`)
    }
  }

  requirePermissions(permissions: string[]): void {
    for (const permission of permissions) {
      if (!this.hasPermission(permission)) {
        throw new Error(`Missing required permission: ${permission}`)
      }
    }
  }

  hasAnyPermission(permissions: string[]): boolean {
    return permissions.some(p => this.hasPermission(p))
  }

  hasAllPermissions(permissions: string[]): boolean {
    return permissions.every(p => this.hasPermission(p))
  }
}

export const auth = new AuthService()

export class SessionManager {
  private sessions = new Map<string, any>()

  create(userId: string, data: any): string {
    const sessionId = crypto.randomUUID()
    this.sessions.set(sessionId, {
      userId,
      data,
      createdAt: new Date(),
      lastAccess: new Date()
    })
    return sessionId
  }

  get(sessionId: string): any {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.lastAccess = new Date()
    }
    return session
  }

  update(sessionId: string, data: any): void {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.data = { ...session.data, ...data }
      session.lastAccess = new Date()
    }
  }

  destroy(sessionId: string): void {
    this.sessions.delete(sessionId)
  }

  destroyUserSessions(userId: string): void {
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(sessionId)
      }
    }
  }

  cleanup(maxAge: number = 3600000): void {
    const now = Date.now()
    for (const [sessionId, session] of this.sessions.entries()) {
      if (now - session.lastAccess.getTime() > maxAge) {
        this.sessions.delete(sessionId)
      }
    }
  }
}

export const sessions = new SessionManager()