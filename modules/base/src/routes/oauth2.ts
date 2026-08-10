import { Router, Request, Response } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
const { compare } = bcrypt;
import { config, logger } from "@buildlish/core";
import { OAuthClient } from "../../models/OAuthClient.model";
import { OAuthToken } from "../../models/OAuthToken.model";
import { OAuthCode } from "../../models/OAuthCode.model";
import { User } from "../../models/User.model";

const router = Router();

// ── Constants ──────────────────────────────────────

const ACCESS_TOKEN_EXPIRY = 3600; // 1 hour
const REFRESH_TOKEN_EXPIRY = 30 * 86400; // 30 days
const AUTH_CODE_EXPIRY = 600; // 10 minutes

// ── Helpers ────────────────────────────────────────

function validateScopes(requested: string[], allowed: string[]): string[] {
  return requested.filter((scope) => {
    const base = scope.split(":")[0]!;
    return (
      allowed.includes(scope) ||
      allowed.includes(base) ||
      allowed.includes("admin")
    );
  });
}

function generateAccessToken(client: any, user: any, scopes: string[]): string {
  const payload = {
    sub: user?.id,
    clientId: client.clientId,
    scopes,
    type: "oauth2_access",
    tenantId: user?.tenantId || "00000000-0000-0000-0000-000000000000",
    userId: user?.id,
    permissions: user?.permissions || [],
    groups: user?.groups || [],
    companyId: user?.companyId,
  };
  return jwt.sign(payload, config.get("JWT_SECRET"), {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

function generateRefreshToken(): string {
  return crypto.randomBytes(40).toString("hex");
}

function generateAuthCode(): string {
  return crypto.randomBytes(32).toString("hex");
}

function verifyPKCE(
  codeVerifier: string,
  codeChallenge: string,
  method: string,
): boolean {
  if (method === "S256") {
    const hash = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");
    return hash === codeChallenge;
  }
  return codeVerifier === codeChallenge;
}

async function authenticateClient(req: Request): Promise<any | null> {
  let clientId: string | undefined;
  let clientSecret: string | undefined;

  // Try Basic auth
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Basic ")) {
    const decoded = Buffer.from(authHeader.slice(6), "base64").toString();
    const colonIdx = decoded.indexOf(":");
    if (colonIdx > 0) {
      clientId = decoded.slice(0, colonIdx);
      clientSecret = decoded.slice(colonIdx + 1);
    }
  }

  // Fallback to body params
  if (!clientId) {
    clientId = req.body.client_id;
    clientSecret = req.body.client_secret;
  }

  if (!clientId) return null;

  const clients: any[] = await OAuthClient.findAll({
    where: { clientId, isActive: true },
    limit: 1,
  });

  const client = clients[0];
  if (!client) return null;

  // Confidential clients must provide and verify secret
  if (client.clientType === "confidential") {
    if (!clientSecret) return null;
    const valid = await compare(clientSecret, client.clientSecret);
    if (!valid) return null;
  }

  return client;
}

// ────────────────────────────────────────────────────
// POST /api/oauth2/token
// ────────────────────────────────────────────────────

router.post("/token", async (req: Request, res: Response) => {
  try {
    const client = await authenticateClient(req);
    if (!client) {
      return res.status(401).json({
        error: "invalid_client",
        error_description: "Client authentication failed",
      });
    }

    const grantType = req.body.grant_type;

    switch (grantType) {
      // ── Authorization Code ─────────────────────
      case "authorization_code": {
        if (!client.grantTypes.includes("authorization_code")) {
          return res.status(400).json({
            error: "unauthorized_client",
            error_description: "Client not authorized for this grant type",
          });
        }

        const { code, redirect_uri, code_verifier } = req.body;
        if (!code || !redirect_uri) {
          return res.status(400).json({
            error: "invalid_request",
            error_description: "code and redirect_uri required",
          });
        }

        const codes: any[] = await OAuthCode.findAll({
          where: { code, clientId: client.id, isUsed: false },
          limit: 1,
        });
        const authCode = codes[0];
        if (!authCode) {
          return res.status(400).json({
            error: "invalid_grant",
            error_description: "Invalid or expired authorization code",
          });
        }

        if (new Date(authCode.expiresAt) < new Date()) {
          return res.status(400).json({
            error: "invalid_grant",
            error_description: "Authorization code expired",
          });
        }

        if (authCode.redirectUri !== redirect_uri) {
          return res.status(400).json({
            error: "invalid_grant",
            error_description: "Redirect URI mismatch",
          });
        }

        // PKCE verification
        if (authCode.codeChallenge) {
          if (!code_verifier) {
            return res.status(400).json({
              error: "invalid_request",
              error_description: "code_verifier required for PKCE",
            });
          }
          if (
            !verifyPKCE(
              code_verifier,
              authCode.codeChallenge,
              authCode.codeChallengeMethod || "S256",
            )
          ) {
            return res.status(400).json({
              error: "invalid_grant",
              error_description: "PKCE verification failed",
            });
          }
        }

        await OAuthCode.update(authCode.id, { isUsed: true });

        const user = await User.findById(authCode.userId);
        if (!user) {
          return res.status(400).json({
            error: "invalid_grant",
            error_description: "User not found",
          });
        }

        const scopes = authCode.scopes || ["read"];
        const accessToken = generateAccessToken(client, user, scopes);
        const refreshToken = generateRefreshToken();

        await OAuthToken.create({
          accessToken,
          refreshToken,
          clientId: client.id,
          userId: (user as any).id,
          scopes,
          accessTokenExpiresAt: new Date(
            Date.now() + ACCESS_TOKEN_EXPIRY * 1000,
          ).toISOString(),
          refreshTokenExpiresAt: new Date(
            Date.now() + REFRESH_TOKEN_EXPIRY * 1000,
          ).toISOString(),
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        });

        await OAuthClient.update(client.id, {
          lastUsedAt: new Date().toISOString(),
        });

        return res.json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_EXPIRY,
          refresh_token: refreshToken,
          scope: scopes.join(" "),
        });
      }

      // ── Client Credentials ─────────────────────
      case "client_credentials": {
        if (!client.grantTypes.includes("client_credentials")) {
          return res.status(400).json({
            error: "unauthorized_client",
            error_description: "Client not authorized for this grant type",
          });
        }

        let user: any = null;
        if (client.userId) {
          user = await User.findById(client.userId);
        }

        const requestedScopes = (req.body.scope || "read").split(" ");
        const scopes = validateScopes(requestedScopes, client.scopes || []);
        const accessToken = generateAccessToken(
          client,
          user || { id: client.userId },
          scopes,
        );

        await OAuthToken.create({
          accessToken,
          clientId: client.id,
          userId: client.userId,
          scopes,
          accessTokenExpiresAt: new Date(
            Date.now() + ACCESS_TOKEN_EXPIRY * 1000,
          ).toISOString(),
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        });

        await OAuthClient.update(client.id, {
          lastUsedAt: new Date().toISOString(),
        });

        return res.json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_EXPIRY,
          scope: scopes.join(" "),
        });
      }

      // ── Refresh Token ──────────────────────────
      case "refresh_token": {
        if (!client.grantTypes.includes("refresh_token")) {
          return res.status(400).json({
            error: "unauthorized_client",
            error_description: "Client not authorized for this grant type",
          });
        }

        const { refresh_token } = req.body;
        if (!refresh_token) {
          return res.status(400).json({
            error: "invalid_request",
            error_description: "refresh_token required",
          });
        }

        const tokens: any[] = await OAuthToken.findAll({
          where: {
            refreshToken: refresh_token,
            clientId: client.id,
            isRevoked: false,
          },
          limit: 1,
        });
        const tokenRecord = tokens[0];

        if (
          !tokenRecord ||
          new Date(tokenRecord.refreshTokenExpiresAt) < new Date()
        ) {
          return res.status(400).json({
            error: "invalid_grant",
            error_description: "Invalid or expired refresh token",
          });
        }

        // Revoke old token
        await OAuthToken.update(tokenRecord.id, {
          isRevoked: true,
          revokedAt: new Date().toISOString(),
        });

        const user = tokenRecord.userId
          ? await User.findById(tokenRecord.userId)
          : null;
        const scopes = tokenRecord.scopes || ["read"];
        const newAccessToken = generateAccessToken(
          client,
          user || { id: tokenRecord.userId },
          scopes,
        );
        const newRefreshToken = generateRefreshToken();

        await OAuthToken.create({
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          clientId: client.id,
          userId: tokenRecord.userId,
          scopes,
          accessTokenExpiresAt: new Date(
            Date.now() + ACCESS_TOKEN_EXPIRY * 1000,
          ).toISOString(),
          refreshTokenExpiresAt: new Date(
            Date.now() + REFRESH_TOKEN_EXPIRY * 1000,
          ).toISOString(),
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        });

        return res.json({
          access_token: newAccessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_EXPIRY,
          refresh_token: newRefreshToken,
          scope: scopes.join(" "),
        });
      }

      default:
        return res.status(400).json({
          error: "unsupported_grant_type",
          error_description: `Grant type '${grantType}' not supported`,
        });
    }
  } catch (error: any) {
    logger.error("OAuth2 token error:", error);
    return res.status(500).json({
      error: "server_error",
      error_description: "Internal server error",
    });
  }
});

// ────────────────────────────────────────────────────
// GET /api/oauth2/authorize
// ────────────────────────────────────────────────────

router.get("/authorize", async (req: Request, res: Response) => {
  try {
    const { client_id, redirect_uri, response_type, scope, state } =
      req.query as Record<string, string>;

    if (response_type !== "code") {
      return res.status(400).json({ error: "unsupported_response_type" });
    }

    const clients: any[] = await OAuthClient.findAll({
      where: { clientId: client_id, isActive: true },
      limit: 1,
    });
    const client = clients[0];
    if (!client) {
      return res.status(400).json({ error: "invalid_client" });
    }

    if (!client.redirectUris.includes(redirect_uri)) {
      return res.status(400).json({
        error: "invalid_request",
        error_description: "Invalid redirect_uri",
      });
    }

    if (!client.grantTypes.includes("authorization_code")) {
      return res.status(400).json({ error: "unauthorized_client" });
    }

    // Return client info for frontend consent screen
    return res.json({
      client: { name: client.name, description: client.description },
      scopes: (scope || "read").split(" "),
      state,
      authorize_url: "/api/oauth2/authorize/confirm",
      params: { client_id, redirect_uri, scope, state },
    });
  } catch (error: any) {
    return res
      .status(500)
      .json({ error: "server_error", error_description: error.message });
  }
});

// ────────────────────────────────────────────────────
// POST /api/oauth2/authorize/confirm
// ────────────────────────────────────────────────────

router.post("/authorize/confirm", async (req: Request, res: Response) => {
  try {
    // User must be authenticated via existing JWT
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "access_denied",
        error_description: "User authentication required",
      });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(authHeader.slice(7), config.get("JWT_SECRET"));
    } catch {
      return res.status(401).json({
        error: "access_denied",
        error_description: "Invalid or expired token",
      });
    }

    if (!decoded.userId) {
      return res.status(401).json({
        error: "access_denied",
        error_description: "Invalid token payload",
      });
    }

    const {
      client_id,
      redirect_uri,
      scope,
      state,
      code_challenge,
      code_challenge_method,
    } = req.body;

    const clients: any[] = await OAuthClient.findAll({
      where: { clientId: client_id, isActive: true },
      limit: 1,
    });
    const client = clients[0];
    if (!client) {
      return res.status(400).json({ error: "invalid_client" });
    }

    if (!client.redirectUris.includes(redirect_uri)) {
      return res.status(400).json({
        error: "invalid_request",
        error_description: "Invalid redirect_uri",
      });
    }

    const code = generateAuthCode();
    const scopes = validateScopes(
      (scope || "read").split(" "),
      client.scopes || [],
    );

    await OAuthCode.create({
      code,
      clientId: client.id,
      userId: decoded.userId,
      redirectUri: redirect_uri,
      scopes,
      codeChallenge: code_challenge || null,
      codeChallengeMethod: code_challenge_method || null,
      expiresAt: new Date(Date.now() + AUTH_CODE_EXPIRY * 1000).toISOString(),
    });

    const redirectUrl = new URL(redirect_uri);
    redirectUrl.searchParams.set("code", code);
    if (state) redirectUrl.searchParams.set("state", state);

    return res.json({
      redirect_to: redirectUrl.toString(),
      code,
      state,
    });
  } catch (error: any) {
    return res
      .status(500)
      .json({ error: "server_error", error_description: error.message });
  }
});

// ────────────────────────────────────────────────────
// POST /api/oauth2/revoke
// ────────────────────────────────────────────────────

router.post("/revoke", async (req: Request, res: Response) => {
  try {
    const client = await authenticateClient(req);
    if (!client) {
      return res.status(401).json({ error: "invalid_client" });
    }

    const { token, token_type_hint } = req.body;
    if (!token) {
      return res.status(400).json({
        error: "invalid_request",
        error_description: "token required",
      });
    }

    let query: any = { clientId: client.id, isRevoked: false };

    if (token_type_hint === "refresh_token") {
      query.refreshToken = token;
    } else {
      query.accessToken = token;
    }

    const tokens: any[] = await OAuthToken.findAll({ where: query, limit: 1 });
    let tokenRecord = tokens[0];

    // If not found by hint, try the other field
    if (!tokenRecord && !token_type_hint) {
      const altTokens: any[] = await OAuthToken.findAll({
        where: { clientId: client.id, refreshToken: token, isRevoked: false },
        limit: 1,
      });
      tokenRecord = altTokens[0];
    }

    if (tokenRecord) {
      await OAuthToken.update(tokenRecord.id, {
        isRevoked: true,
        revokedAt: new Date().toISOString(),
      });
    }

    // RFC 7009: always return 200
    return res.json({ revoked: true });
  } catch (error: any) {
    return res
      .status(500)
      .json({ error: "server_error", error_description: error.message });
  }
});

// ────────────────────────────────────────────────────
// GET /api/oauth2/tokeninfo
// ────────────────────────────────────────────────────

router.get("/tokeninfo", async (req: Request, res: Response) => {
  try {
    const token =
      (req.query.access_token as string) ||
      req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return res.json({ active: false });
    }

    const tokens: any[] = await OAuthToken.findAll({
      where: { accessToken: token, isRevoked: false },
      limit: 1,
    });
    const tokenRecord = tokens[0];

    if (
      !tokenRecord ||
      new Date(tokenRecord.accessTokenExpiresAt) < new Date()
    ) {
      return res.json({ active: false });
    }

    // Look up client info
    const clients: any[] = await OAuthClient.findAll({
      where: { id: tokenRecord.clientId },
      limit: 1,
    });
    const client = clients[0];

    return res.json({
      active: true,
      scope: (tokenRecord.scopes || []).join(" "),
      client_id: client?.clientId || tokenRecord.clientId,
      username: tokenRecord.userId,
      token_type: "Bearer",
      exp: Math.floor(
        new Date(tokenRecord.accessTokenExpiresAt).getTime() / 1000,
      ),
      iat: Math.floor(new Date(tokenRecord.createdAt).getTime() / 1000),
    });
  } catch {
    return res.json({ active: false });
  }
});

export default router;
