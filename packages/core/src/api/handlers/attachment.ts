import { Request, Response } from "express";
import crypto from "crypto";
import { ModelRegistry } from "../../model/registry";
import { TenantContext } from "../../database/tenant";
import { storage, MediaUrlSigner } from "../../storage";
import { config } from "../../config";
import { ApiValidationError } from "../../security/errors";

// Default TTL for signed download URLs — 5 minutes. Short enough that a
// leaked URL is short-lived, long enough for normal page navigation, image
// previews and PDF viewers to load without re-issuing.
const DEFAULT_DOWNLOAD_URL_TTL_SECONDS = 300;
const MAX_DOWNLOAD_URL_TTL_SECONDS = 24 * 60 * 60;

/**
 * Resolve the Attachment model from registry.
 */
function getAttachmentModel() {
  const model = ModelRegistry.getAllModels().get("attachments");
  if (!model) throw new ApiValidationError("Attachment model not registered");
  return model;
}

/**
 * Issue a fresh, time-limited URL the client can fetch directly without an
 * Authorization header.
 *
 *   - S3 / S3-compatible: native presigned GET URL. Works for private
 *     buckets; bytes are served straight from the bucket / CDN.
 *   - DB / local storage: HMAC-signed proxy URL. The download endpoint
 *     verifies the signature instead of requiring a JWT, so no token
 *     leaks into URL/log/history.
 *
 * The list and meta endpoints attach this URL as `downloadUrl` so common
 * cases (rendering a list of links, <img src=>) don't have to round-trip
 * a second request per attachment.
 */
async function issueDownloadUrl(
  record: any,
  ttlSeconds: number,
): Promise<{ url: string; expiresAt: number }> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;

  if (record.storageType === "s3" && record.storePath) {
    const signed = await storage.getSignedDownloadUrl(record.storePath, ttlSeconds);
    if (signed) return { url: signed, expiresAt: exp };
    // Fall through to proxy if presigning failed.
  }

  const signed = MediaUrlSigner.signDownloadUrl({
    attachmentId: record.id,
    ttlSeconds,
  });
  return { url: signed.url, expiresAt: signed.expiresAt };
}

function clampTtl(input: unknown): number {
  const n = Number(input);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DOWNLOAD_URL_TTL_SECONDS;
  return Math.min(Math.floor(n), MAX_DOWNLOAD_URL_TTL_SECONDS);
}

/**
 * POST /api/v1/attachments/upload
 *
 * Accepts multipart file upload via multer.
 * Stores binary in DB (bytea), local filesystem, or S3 based on STORAGE_PROVIDER.
 *
 * Body fields (multipart):
 *   - file: the uploaded file
 *   - Model (optional): related model table name
 *   - Id (optional): related record UUID
 *   - Field (optional): related field name
 *   - isPublic (optional): 'true'/'false'
 */
export async function handleAttachmentUpload(req: Request, res: Response) {
  const file = (req as any).file as Express.Multer.File | undefined;
  if (!file) {
    throw new ApiValidationError("No file uploaded");
  }

  const tenant = TenantContext.getCurrentTenant();
  const storageProvider = config.get("STORAGE_PROVIDER") || "db";

  const buffer = file.buffer;
  const checksum = crypto.createHash("sha256").update(buffer).digest("hex");
  const fileName = file.originalname;
  const mimeType = file.mimetype;
  const fileSize = file.size;
  const name = req.body.name || fileName;

  const record: Record<string, any> = {
    name,
    fileName,
    mimeType,
    fileSize,
    checksum,
    resModel: req.body.resModel || null,
    resId: req.body.resId || null,
    resField: req.body.resField || null,
    isPublic: req.body.isPublic === "true",
    companyId: tenant?.companyId || null,
    created_by: tenant?.userId || null,
    updated_by: tenant?.userId || null,
  };

  // Default: DB-backed storage. We only fall back to DB if S3 is either
  // not configured or its upload fails — otherwise the file is stored on
  // S3 and the client receives a URL it can fetch directly (no Express
  // proxy / binary streaming).
  record.storageType = "db";
  record.dbData = buffer;

  if (storageProvider === "s3" || storageProvider === "s3api") {
    try {
      const storagePath = storage.generatePath("attachments", fileName);
      const result = await storage.upload(buffer, storagePath, {
        mimetype: mimeType,
      });
      record.storageType = "s3";
      record.storePath = storagePath;
      record.url = result.url || storage.getUrl(storagePath);
      // Don't duplicate the binary in Postgres when S3 owns the bytes —
      // this is what made every download stream through Express even
      // though an S3 copy existed.
      record.dbData = null;
    } catch (s3Error) {
      console.error(
        "S3 upload failed, falling back to DB-backed storage:",
        s3Error,
      );
    }
  }

  const Attachment = getAttachmentModel();
  const created = await Attachment.create(record);

  // Don't return dbData in the response (binary blob)
  const response = { ...(created as any) };
  delete response.dbData;

  const { url, expiresAt } = await issueDownloadUrl(
    response,
    DEFAULT_DOWNLOAD_URL_TTL_SECONDS,
  );

  res.status(201).json({
    success: true,
    data: { ...response, downloadUrl: url, downloadUrlExpiresAt: expiresAt },
  });
}

/**
 * Auth middleware for the download route. Tries HMAC signature first
 * (signed URL flow — no header needed), falls through to the standard
 * apiAuthenticate path so existing API clients with a JWT keep working.
 *
 * Mounted in place of the global apiAuthenticate so signed-URL requests
 * aren't rejected before the handler runs.
 */
export async function attachmentDownloadAuth(req: Request, res: Response, next: any) {
  const id = req.params.id as string;
  if (
    MediaUrlSigner.verifyDownloadUrl(
      id,
      req.query.exp as string | undefined,
      req.query.sig as string | undefined,
    )
  ) {
    return next();
  }
  // Lazy dynamic import to avoid a circular dep between this handler
  // and the middleware module.
  const { apiAuthenticate } = await import("../middleware/apiAuth.js");
  return apiAuthenticate(req, res, next);
}

/**
 * GET /api/v1/attachments/:id/download
 *
 * Streams the file content with proper Content-Type and Content-Disposition.
 */
export async function handleAttachmentDownload(req: Request, res: Response) {
  const id = req.params.id as string;
  const Attachment = getAttachmentModel();
  const record = await Attachment.findById<any>(id);

  if (!record) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const contentType = record.mimeType || "application/octet-stream";
  const isPreviewable =
    contentType.startsWith("image/") || contentType === "application/pdf";
  const disposition =
    req.query.inline === "true" || isPreviewable ? "inline" : "attachment";

  res.setHeader("Content-Type", contentType);
  res.setHeader(
    "Content-Disposition",
    `${disposition}; filename="${encodeURIComponent(record.fileName)}"`,
  );
  if (record.fileSize) res.setHeader("Content-Length", record.fileSize);

  switch (record.storageType) {
    case "db": {
      if (!record.dbData) {
        res.status(404).json({ error: "File data not found" });
        return;
      }
      // dbData comes from PostgreSQL as a Buffer
      const buf = Buffer.isBuffer(record.dbData)
        ? record.dbData
        : Buffer.from(record.dbData);
      res.send(buf);
      break;
    }
    case "local": {
      if (!record.storePath) {
        res.status(404).json({ error: "File path not found" });
        return;
      }
      const fileStream = storage.stream(record.storePath!);
      fileStream.pipe(res);
      break;
    }
    case "s3": {
      if (!record.storePath) {
        res.status(404).json({ error: "File path not found" });
        return;
      }
      // 302-redirect to a native presigned URL — works for private buckets
      // and lets the browser/CDN fetch the bytes directly without ever
      // round-tripping the binary through Express. Strip the proxy-only
      // headers set above before redirecting.
      const signed = await storage.getSignedDownloadUrl(
        record.storePath,
        DEFAULT_DOWNLOAD_URL_TTL_SECONDS,
      );
      const target = signed || record.url || storage.getUrl(record.storePath);
      res.removeHeader("Content-Type");
      res.removeHeader("Content-Disposition");
      res.removeHeader("Content-Length");
      res.redirect(302, target);
      break;
    }
    default:
      res
        .status(500)
        .json({ error: `Unknown storage type: ${record.storageType}` });
  }
}

/**
 * GET /api/v1/attachments
 *
 * List attachments, optionally filtered by resModel/resId.
 * Query params: resModel, resId, resField, limit, offset
 */
export async function handleAttachmentList(req: Request, res: Response) {
  const Attachment = getAttachmentModel();
  const where: Record<string, any> = {};

  if (req.query.resModel) where.resModel = req.query.resModel;
  if (req.query.resId) where.resId = req.query.resId;
  if (req.query.resField) where.resField = req.query.resField;

  const limit = parseInt(req.query.limit as string) || 50;
  const offset = parseInt(req.query.offset as string) || 0;

  const records: any[] = await Attachment.findAll({
    where,
    orderBy: ["-created_at"],
    limit,
    offset,
    select: [
      "id",
      "name",
      "fileName",
      "mimeType",
      "fileSize",
      "checksum",
      "storageType",
      "storePath",
      "url",
      "resModel",
      "resId",
      "resField",
      "description",
      "isPublic",
      "created_by",
      "created_at",
    ],
  });

  const ttl = clampTtl(req.query.ttl);
  const enriched = await Promise.all(
    records.map(async (r) => {
      const { url, expiresAt } = await issueDownloadUrl(r, ttl);
      return { ...r, downloadUrl: url, downloadUrlExpiresAt: expiresAt };
    }),
  );

  res.json({ success: true, data: enriched });
}

/**
 * DELETE /api/v1/attachments/:id
 *
 * Deletes an attachment and its stored file.
 */
export async function handleAttachmentDelete(req: Request, res: Response) {
  const id = req.params.id as string;
  const Attachment = getAttachmentModel();
  const rows = await Attachment.findAll({
    where: { id },
    select: ["id", "storageType", "storePath"],
    limit: 1,
  });
  const record = rows[0] as any;

  if (!record) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  // Delete the stored file (local/s3)
  if (record.storageType !== "db" && record.storePath) {
    try {
      await storage.delete(record.storePath);
    } catch {
      // File may already be gone — continue with DB deletion
    }
  }

  await Attachment.delete(id);

  res.json({ success: true, message: "Attachment deleted" });
}

/**
 * GET /api/v1/attachments/:id/url?ttl=300
 *
 * Issue a fresh, time-limited URL the browser can fetch directly without
 * an Authorization header. Cheaper than /meta when the caller only needs
 * the URL (e.g. rendering an <img src> or <a href>). Returns the same
 * `downloadUrl` shape the list/meta endpoints embed.
 */
export async function handleAttachmentSignedUrl(req: Request, res: Response) {
  const { id } = req.params;
  const Attachment = getAttachmentModel();
  const rows = await Attachment.findAll({
    where: { id },
    select: ["id", "storageType", "storePath", "url", "fileName", "mimeType"],
    limit: 1,
  });
  const record = rows[0] as any;
  if (!record) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const ttl = clampTtl(req.query.ttl);
  const { url, expiresAt } = await issueDownloadUrl(record, ttl);
  res.json({
    success: true,
    data: {
      id: record.id,
      fileName: record.fileName,
      mimeType: record.mimeType,
      downloadUrl: url,
      downloadUrlExpiresAt: expiresAt,
    },
  });
}

/**
 * GET /api/v1/attachments/:id
 *
 * Get attachment metadata (without binary data).
 */
export async function handleAttachmentGet(req: Request, res: Response) {
  const { id } = req.params;
  const Attachment = getAttachmentModel();
  const rows = await Attachment.findAll({
    where: { id },
    select: [
      "id",
      "name",
      "fileName",
      "mimeType",
      "fileSize",
      "checksum",
      "storageType",
      "storePath",
      "url",
      "resModel",
      "resId",
      "resField",
      "description",
      "isPublic",
      "companyId",
      "created_by",
      "created_at",
      "updated_at",
    ],
    limit: 1,
  });
  const record = rows[0];

  if (!record) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const ttl = clampTtl(req.query.ttl);
  const { url, expiresAt } = await issueDownloadUrl(record as any, ttl);
  res.json({
    success: true,
    data: { ...(record as any), downloadUrl: url, downloadUrlExpiresAt: expiresAt },
  });
}
