import crypto from "crypto";
import { config } from "../config";

/**
 * HMAC-signed proxy URLs for backends that don't natively support presigned
 * URLs (DB-stored bytes, local filesystem). The signature binds the URL to
 * a specific attachment ID + expiry so it cannot be replayed past TTL or
 * tampered with to target a different file.
 *
 * Signing key — separate from JWT_SECRET so URL signatures can be rotated
 * independently and so a leaked download URL never exposes the JWT signing
 * material. Falls back to JWT_SECRET if no dedicated key is configured.
 */
function getSigningKey(): string {
  return (
    (config.get("MEDIA_URL_SIGNING_KEY" as any) as string | undefined) ||
    (config.get("JWT_SECRET") as string)
  );
}

const ALGO = "sha256";

function sign(payload: string): string {
  return crypto
    .createHmac(ALGO, getSigningKey())
    .update(payload)
    .digest("base64url");
}

export interface SignedProxyUrlParams {
  /** Attachment record ID (UUID). */
  attachmentId: string;
  /** TTL from now, in seconds. */
  ttlSeconds: number;
  /** Optional disposition hint passed through to the download endpoint. */
  inline?: boolean;
}

export interface SignedProxyUrl {
  /** Relative URL the browser hits; download endpoint verifies the sig
   *  before serving. No JWT in the URL. */
  url: string;
  /** Expiry as a unix-seconds timestamp. */
  expiresAt: number;
}

export const MediaUrlSigner = {
  /**
   * Issue an expiring proxy URL for the download endpoint. Use this when the
   * underlying storage backend can't produce native presigned URLs (DB / local
   * filesystem).
   */
  signDownloadUrl(params: SignedProxyUrlParams): SignedProxyUrl {
    const exp = Math.floor(Date.now() / 1000) + params.ttlSeconds;
    const payload = `${params.attachmentId}.${exp}`;
    const sig = sign(payload);
    const qs = new URLSearchParams({
      exp: String(exp),
      sig,
    });
    if (params.inline) qs.set("inline", "true");
    return {
      url: `/api/v1/attachments/${params.attachmentId}/download?${qs.toString()}`,
      expiresAt: exp,
    };
  },

  /**
   * Verify an inbound signed URL. Returns true only if the signature matches
   * AND the URL has not expired. Constant-time comparison to avoid timing
   * leaks against the signing key.
   */
  verifyDownloadUrl(attachmentId: string, exp: string | undefined, sig: string | undefined): boolean {
    if (!exp || !sig) return false;
    const expNum = Number(exp);
    if (!Number.isFinite(expNum)) return false;
    if (expNum < Math.floor(Date.now() / 1000)) return false;
    const expected = sign(`${attachmentId}.${expNum}`);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  },
};
