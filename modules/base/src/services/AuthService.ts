import bcrypt from "bcryptjs";
const { hash, compare } = bcrypt;
import jwt from "jsonwebtoken";
import { User, Session, Language } from "../../models";
import { config, logger, db, DomainEngine } from "@buildlish/core";
import { PermissionService } from "./PermissionService";
import { TenantContext } from "@buildlish/core";

export interface LoginCredentials {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface AuthResult {
  user: UserProfile;
  token: string;
  refreshToken: string;
  session: SessionData;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  avatar?: string;
  roles: string[];
  permissions: string[];
  groups: string[];
  companyId: string;
  departmentId?: string;
  jobTitle?: string;
  lastLoginAt?: Date;
  language?: string; // ISO locale code (e.g. "en_US", "ar_SA") resolved from languageId
  languageId?: string; // FK to languages table
  direction?: string; // "ltr" or "rtl" from the Language record
  fontFamily?: string; // Google Font family name from the Language record
}

export interface SessionData {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  device?: string;
  browser?: string;
  ipAddress?: string;
}

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
  device?: string;
  browser?: string;
  location?: any;
}

/**
 * Production Authentication Service for Buildlish
 * Handles user authentication, session management, and security
 */
export class AuthService {
  private static readonly JWT_SECRET: string = config.get(
    "JWT_SECRET",
  ) as string;
  private static readonly JWT_EXPIRES_IN =
    (config.get("JWT_EXPIRES_IN") as string) || "24h";
  private static readonly REFRESH_EXPIRES_IN = "7d";
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

  /**
   * Authenticate user and create session
   */
  static async login(
    credentials: LoginCredentials,
    metadata?: SessionMetadata,
  ): Promise<AuthResult> {
    const { username, password, rememberMe = false } = credentials;

    try {
      // Find user by username first
      let users = await User.findAll<any>({
        where: { username },
        limit: 1,
      });

      // If not found by username, try by email
      if (!users.length) {
        users = await User.findAll<any>({
          where: { email: username },
          limit: 1,
        });
      }

      const user = users[0];
      if (!user) {
        logger.warn(`Login attempt with invalid credentials: ${username}`, {
          username,
          ip: metadata?.ipAddress,
        });
        throw new Error("Invalid credentials");
      }

      // Check account status
      if (user.status !== "active") {
        logger.warn(`Login attempt for inactive account: ${user.username}`, {
          userId: user.id,
          status: user.status,
        });
        throw new Error(`Account is ${user.status}`);
      }

      // Check if account is locked
      if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
        logger.warn(`Login attempt for locked account: ${user.username}`, {
          userId: user.id,
          lockedUntil: user.lockedUntil,
        });
        throw new Error(
          "Account is temporarily locked due to too many failed attempts",
        );
      }

      // Verify password
      const isValidPassword = await compare(password, user.password);
      if (!isValidPassword) {
        await this.handleFailedLogin(user);
        logger.warn(`Failed login attempt: ${user.username}`, {
          userId: user.id,
          failedAttempts: (user.failedLoginAttempts || 0) + 1,
        });
        throw new Error("Invalid credentials");
      }

      // Reset failed attempts on successful login
      await this.handleSuccessfulLogin(user, metadata);

      // Resolve permissions, roles, and groups from DB
      const [resolvedPermissions, resolvedRoles, resolvedGroups] =
        await Promise.all([
          PermissionService.resolveUserPermissions(user.id),
          PermissionService.resolveUserRoles(user.id),
          PermissionService.resolveUserGroups(user.id),
        ]);

      // Resolve persona once and reuse for both the JWT and the
      // user-profile response, so server middleware (TenantContext) and
      // the frontend (PersonaShellRegistry) agree on the active persona.
      const resolvedPersona = await this.resolvePersonaForUser({
        id: user.id,
        type: (user as any).type || (user as any).usertype || null,
        roles: resolvedRoles,
        groups: resolvedGroups,
        companyId: user.companyId,
        departmentId: (user as any).departmentid || (user as any).departmentId,
      }).catch(() => null);

      // Generate JWT tokens
      const tokenPayload = {
        userId: user.id,
        username: user.username,
        email: user.email,
        companyId: user.companyId,
        roles: resolvedRoles,
        permissions: resolvedPermissions,
        groups: resolvedGroups,
        type: "access",
        tenantId: TenantContext.getTenantId(),
        // Optional — only present when personas module is installed
        // and at least one persona matched this user.
        personaCode: (resolvedPersona as any)?.code,
        personaShellCode: (resolvedPersona as any)?.shellCode,
      };

      const refreshPayload = {
        userId: user.id,
        type: "refresh",
        sessionId: this.generateSessionId(),
      };

      const expiresIn = rememberMe ? "30d" : this.JWT_EXPIRES_IN;
      const token = jwt.sign(tokenPayload, this.JWT_SECRET, {
        expiresIn: expiresIn as any,
      });
      const refreshToken = jwt.sign(refreshPayload, this.JWT_SECRET, {
        expiresIn: (rememberMe ? "90d" : this.REFRESH_EXPIRES_IN) as any,
      });

      // Create session record
      const sessionData = {
        userId: user.id,
        token,
        refreshToken,
        device:
          metadata?.device ||
          this.extractDeviceFromUserAgent(metadata?.userAgent),
        browser:
          metadata?.browser ||
          this.extractBrowserFromUserAgent(metadata?.userAgent),
        ipAddress: metadata?.ipAddress,
        location: metadata?.location,
        expiresAt: new Date(Date.now() + this.parseExpirationTime(expiresIn)),
        lastActivityAt: new Date(),
        isActive: true,
      };

      const session = await Session.create<any>(sessionData);

      logger.info(`Successful login: ${user.username}`, {
        userId: user.id,
        sessionId: session.id,
        ip: metadata?.ipAddress,
        rememberMe,
      });

      return {
        user: await this.formatUserProfile(user),
        token,
        refreshToken,
        session: this.formatSessionData(session),
      };
    } catch (error: any) {
      logger.error("Authentication error", { error: error.message, username });
      throw error;
    }
  }

  /**
   * Logout user and revoke session
   */
  static async logout(token: string): Promise<void> {
    try {
      // Find active session by token
      const sessions = await Session.findAll<any>({
        where: { token, isActive: true },
        limit: 1,
      });

      const session = sessions[0];
      if (session) {
        // Mark session as inactive
        await Session.update<any>(session.id, {
          isActive: false,
          revokedAt: new Date(),
          revokeReason: "user_logout",
        });

        logger.info(`User logout`, {
          userId: session.userId,
          sessionId: session.id,
        });
      }
    } catch (error: any) {
      logger.error("Logout error", { error: error.message });
      throw new Error("Logout failed");
    }
  }

  /**
   * Refresh access token using refresh token
   */
  static async refreshToken(
    refreshToken: string,
  ): Promise<{ token: string; refreshToken: string }> {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, this.JWT_SECRET) as any;

      if (decoded.type !== "refresh") {
        throw new Error("Invalid token type");
      }

      // Find user
      const user = await User.findById<any>(decoded.userId);
      if (!user || user.status !== "active") {
        throw new Error("User not found or inactive");
      }

      // Find active session with this refresh token
      const sessions = await Session.findAll<any>({
        where: {
          userId: user.id,
          refreshToken,
          isActive: true,
        },
        limit: 1,
      });

      const session = sessions[0];
      if (!session) {
        throw new Error("Invalid refresh token");
      }

      // Check if session is expired
      if (new Date(session.expiresAt) <= new Date()) {
        await Session.update<any>(session.id, {
          isActive: false,
          revokeReason: "expired",
        });
        throw new Error("Session expired");
      }

      // Resolve fresh permissions, roles, and groups from DB
      const [resolvedPermissions, resolvedRoles, resolvedGroups] =
        await Promise.all([
          PermissionService.resolveUserPermissions(user.id),
          PermissionService.resolveUserRoles(user.id),
          PermissionService.resolveUserGroups(user.id),
        ]);

      // Generate new tokens
      const tokenPayload = {
        userId: user.id,
        username: user.username,
        email: user.email,
        companyId: user.companyId,
        roles: resolvedRoles,
        permissions: resolvedPermissions,
        groups: resolvedGroups,
        type: "access",
      };

      const newRefreshPayload = {
        userId: user.id,
        type: "refresh",
        sessionId: session.id,
      };

      const newToken = jwt.sign(tokenPayload, this.JWT_SECRET, {
        expiresIn: this.JWT_EXPIRES_IN as any,
      });
      const newRefreshToken = jwt.sign(newRefreshPayload, this.JWT_SECRET, {
        expiresIn: this.REFRESH_EXPIRES_IN as any,
      });

      // Update session with new tokens
      await Session.update<any>(session.id, {
        token: newToken,
        refreshToken: newRefreshToken,
        lastActivityAt: new Date(),
      });

      logger.info(`Token refreshed`, {
        userId: user.id,
        sessionId: session.id,
      });

      return {
        token: newToken,
        refreshToken: newRefreshToken,
      };
    } catch (error: any) {
      logger.error("Token refresh error", { error: error.message });
      throw new Error("Token refresh failed");
    }
  }

  /**
   * Verify JWT token and return user data
   */
  static async verifyToken(token: string): Promise<any> {
    try {
      // Verify JWT signature and expiration
      const decoded = jwt.verify(token, this.JWT_SECRET) as any;

      if (decoded.type !== "access") {
        throw new Error("Invalid token type");
      }

      // Find active session
      const sessions = await Session.findAll<any>({
        where: {
          token,
          isActive: true,
        },
        limit: 1,
      });

      const session = sessions[0];
      if (!session) {
        throw new Error("Session not found or inactive");
      }

      // Check session expiration
      if (new Date(session.expiresAt) <= new Date()) {
        await Session.update<any>(session.id, {
          isActive: false,
          revokeReason: "expired",
        });
        throw new Error("Session expired");
      }

      // Update last activity
      await Session.update<any>(session.id, {
        lastActivityAt: new Date(),
      });

      return decoded;
    } catch (error: any) {
      if (error.name === "TokenExpiredError") {
        throw new Error("Token expired");
      } else if (error.name === "JsonWebTokenError") {
        throw new Error("Invalid token");
      }
      throw error;
    }
  }

  /**
   * Get user profile by ID
   */
  static async getProfile(userId: string): Promise<UserProfile> {
    try {
      const user = await User.findById<any>(userId);
      if (!user) {
        throw new Error("User not found");
      }

      return await this.formatUserProfile(user);
    } catch (error: any) {
      logger.error("Get profile error", { error: error.message, userId });
      throw error;
    }
  }

  /**
   * Reset user password (admin function)
   */
  static async resetPassword(
    userId: string,
    newPassword: string,
  ): Promise<void> {
    try {
      const user = await User.findById<any>(userId);
      if (!user) {
        throw new Error("User not found");
      }

      // Hash new password
      const hashedPassword = await hash(newPassword, 12);

      // Update password
      await User.update<any>(userId, {
        password: hashedPassword,
        passwordChangedAt: new Date(),
      });

      // Revoke all active sessions
      const activeSessions = await Session.findAll<any>({
        where: {
          userId,
          isActive: true,
        },
      });

      for (const session of activeSessions) {
        await Session.update<any>(session.id, {
          isActive: false,
          revokedAt: new Date(),
          revokeReason: "password_reset",
        });
      }

      logger.info(`Password reset for user`, { userId });
    } catch (error: any) {
      logger.error("Password reset error", { error: error.message, userId });
      throw error;
    }
  }

  /**
   * Change user password
   */
  static async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    try {
      const user = await User.findById<any>(userId);
      if (!user) {
        throw new Error("User not found");
      }

      // Verify current password
      const isValidPassword = await compare(currentPassword, user.password);
      if (!isValidPassword) {
        throw new Error("Current password is incorrect");
      }

      // Hash new password
      const hashedPassword = await hash(newPassword, 12);

      // Update password
      await User.update<any>(userId, {
        password: hashedPassword,
        passwordChangedAt: new Date(),
      });

      // Revoke all active sessions except current one
      const activeSessions = await Session.findAll<any>({
        where: {
          userId,
          isActive: true,
        },
      });

      for (const session of activeSessions) {
        await Session.update<any>(session.id, {
          isActive: false,
          revokedAt: new Date(),
          revokeReason: "password_changed",
        });
      }

      logger.info(`Password changed`, { userId });
    } catch (error: any) {
      logger.error("Password change error", { error: error.message, userId });
      throw error;
    }
  }

  private static async handleFailedLogin(user: any): Promise<void> {
    const failedAttempts = (user.failedLoginAttempts || 0) + 1;
    const updateData: any = { failedLoginAttempts: failedAttempts };
    if (failedAttempts >= this.MAX_FAILED_ATTEMPTS) {
      updateData.lockedUntil = new Date(Date.now() + this.LOCKOUT_DURATION);
      logger.warn(`Account locked due to ${failedAttempts} failed attempts`, {
        userId: user.id,
      });
    }
    await User.update<any>(user.id, updateData);
  }

  private static async handleSuccessfulLogin(
    user: any,
    metadata?: SessionMetadata,
  ): Promise<void> {
    await User.update<any>(user.id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastLoginIp: metadata?.ipAddress,
      loginCount: (user.loginCount || 0) + 1,
    });
  }

  /**
   * Format user profile for response
   */
  private static async formatUserProfile(user: any): Promise<UserProfile> {
    const langId = user.languageid || user.languageId;
    const userType = user.type || user.usertype || null;

    // Each call is wrapped to prevent one failure from crashing the whole profile
    const [permissions, roles, groups, lang, persona] = await Promise.all([
      PermissionService.resolveUserPermissions(user.id).catch(() => []),
      PermissionService.resolveUserRoles(user.id).catch(() => []),
      PermissionService.resolveUserGroups(user.id).catch(() => []),
      langId ? Language.findById<any>(langId).catch(() => null) : Promise.resolve(null),
      // Persona resolution is optional — the personas module may not
      // be installed. Dynamic import + try/catch keeps base independent.
      this.resolvePersonaForUser({
        id: user.id,
        type: userType,
        roles: user.roles || [],
        groups: user.groups || [],
        companyId: user.companyid || user.companyId,
        departmentId: user.departmentid || user.departmentId,
      }).catch(() => null),
    ]);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstname || user.firstName,
      lastName: user.lastname || user.lastName,
      displayName:
        user.displayname ||
        user.displayName ||
        `${user.firstname || user.firstName || ""} ${user.lastname || user.lastName || ""}`.trim() ||
        user.username,
      avatar: user.avatar,
      roles,
      permissions,
      // Group codes the user belongs to. Surfaced so the frontend can
      // gate UI behind membership checks — e.g. the "Developer" group
      // controls visibility of technical/dev-mode-only surfaces.
      groups,
      companyId: user.companyid || user.companyId,
      departmentId: user.departmentid || user.departmentId,
      jobTitle: user.jobtitle || user.jobTitle,
      lastLoginAt: user.lastloginat || user.lastLoginAt,
      languageId: langId,
      language: lang?.isocode || lang?.isoCode || "en_US",
      direction: lang?.direction || "ltr",
      fontFamily: lang?.fontfamily || lang?.fontFamily || "Inter",
      // Persona fields — drive PersonaShellRegistry lookup on the
      // frontend and ComponentRegistry persona-scoped overrides.
      // null when no persona matches (frontend shows diagnostic shell).
      type: userType,
      personaCode: (persona as any)?.code || null,
      personaShellCode: (persona as any)?.shellCode || null,
      defaultRoute: (persona as any)?.defaultRoute || null,
    } as any;
  }

  /**
   * Best-effort persona resolution.
   *
   * Looks up the `personas` model in ModelRegistry rather than
   * importing @buildlish/module-personas so base stays independent —
   * the personas module is optional. If it isn't installed (no row
   * in the registry), we return null and the user lands on the
   * PersonaDiagnosticShell, which prompts the operator to install it.
   *
   * Match rules are Buildlish Domain expressions evaluated against a
   * synthetic `user.*` projection (mirroring PersonaResolver's own
   * userContext); same DomainEngine, same semantics — no fork.
   */
  private static async resolvePersonaForUser(user: {
    id: string
    type: string | null
    roles: string[]
    groups?: any[]
    companyId?: string | null
    departmentId?: string | null
  }): Promise<{ code: string; shellCode: string; defaultRoute: string | null } | null> {
    try {
      // Query personas directly via SQL rather than ModelRegistry so
      // resolution works even if the personas module's in-memory model
      // hasn't been re-registered after a gateway restart (the install
      // API creates the table but doesn't reload the model class on
      // every boot). DB-of-record is the only source of truth needed.
      const result = await db.query<any>(`
        SELECT code, matchrules, shellcode, defaultroute
        FROM personas
        WHERE isactive = true
          AND (deleted_at IS NULL)
        ORDER BY priority ASC, code ASC
        LIMIT 1000
      `).catch((err: any) => { logger.warn(`[personas] SQL failed: ${err?.message}`); return null })

      const personas = result?.rows ?? []
      if (!personas.length) return null

      // DomainEngine.evaluate resolves `user.type` via NESTED lookup
      // (record.user.type), not a flat key, so we build a nested
      // record. The DomainContext (2nd arg) carries $vars/$user
      // substitutions, which we don't use here — leave it empty.
      const record: Record<string, any> = {
        user: {
          id: user.id,
          type: user.type,
          companyId: user.companyId ?? null,
          departmentId: user.departmentId ?? null,
          roles: user.roles ?? [],
          groups: user.groups ?? [],
        },
      }

      for (const p of personas) {
        const rules = p.matchrules
        // Empty rules array = catch-all (matches everyone).
        const matches = !rules || (Array.isArray(rules) && rules.length === 0)
          ? true
          : (() => {
              try { return DomainEngine.evaluate(rules, record) }
              catch { return false }
            })()
        if (matches) {
          return {
            code: p.code,
            shellCode: p.shellcode,
            defaultRoute: p.defaultroute ?? null,
          }
        }
      }
      return null
    } catch {
      return null
    }
  }

  /**
   * Format session data for response
   */
  private static formatSessionData(session: any): SessionData {
    return {
      id: session.id,
      userId: session.userId,
      token: session.token,
      expiresAt: session.expiresAt,
      device: session.device,
      browser: session.browser,
      ipAddress: session.ipAddress,
    };
  }

  /**
   * Generate unique session ID
   */
  private static generateSessionId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Parse expiration time to milliseconds
   */
  private static parseExpirationTime(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([hdms])$/);
    if (!match) return 24 * 60 * 60 * 1000; // default 24h

    const value = parseInt(match[1]!);
    const unit = match[2]!;

    switch (unit) {
      case "h":
        return value * 60 * 60 * 1000;
      case "d":
        return value * 24 * 60 * 60 * 1000;
      case "m":
        return value * 60 * 1000;
      case "s":
        return value * 1000;
      default:
        return 24 * 60 * 60 * 1000;
    }
  }

  /**
   * Extract device info from user agent
   */
  private static extractDeviceFromUserAgent(userAgent?: string): string {
    if (!userAgent) return "Unknown";

    if (userAgent.includes("Mobile")) return "Mobile";
    if (userAgent.includes("Tablet")) return "Tablet";
    return "Desktop";
  }

  /**
   * Extract browser info from user agent
   */
  private static extractBrowserFromUserAgent(userAgent?: string): string {
    if (!userAgent) return "Unknown";

    if (userAgent.includes("Chrome")) return "Chrome";
    if (userAgent.includes("Firefox")) return "Firefox";
    if (userAgent.includes("Safari")) return "Safari";
    if (userAgent.includes("Edge")) return "Edge";
    return "Unknown";
  }
}
