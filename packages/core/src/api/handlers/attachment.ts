import { Request, Response } from "express";
import crypto from "crypto";
import { ModelRegistry } from "../../model/registry";
import { TenantContext } from "../../database/tenant";
import { storage } from "../../storage";
import { config } from "../../config";
import { ApiValidationError } from "../../security/errors";

/**
 * Resolve the Attachment model from registry.
 */
function getAttachmentModel() {
  const model = ModelRegistry.getAllModels().get("attachments");
  if (!model) throw new ApiValidationError("Attachment model not registered");
  return model;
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

  // Always store binary in DB as primary storage
  record.storageType = "db";
  record.dbData = buffer;

  // If S3 is configured, also upload to S3 and store the URL
  if (storageProvider === "s3" || storageProvider === "s3api") {
    try {
      const storagePath = storage.generatePath("attachments", fileName);
      const result = await storage.upload(buffer, storagePath, {
        mimetype: mimeType,
      });
      record.storePath = storagePath;
      record.url = result.url || storage.getUrl(storagePath);
    } catch (s3Error) {
      console.error("S3 upload failed, file still saved to DB:", s3Error);
    }
  }

  const Attachment = getAttachmentModel();
  const created = await Attachment.create(record);

  // Don't return dbData in the response (binary blob)
  const response = { ...(created as any) };
  delete response.dbData;

  res.status(201).json({ success: true, data: response });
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
      try {
        const buf = await storage.download(record.storePath);
        res.send(buf);
      } catch {
        res.status(404).json({ error: "File not found in storage" });
      }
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

  res.json({ success: true, data: records });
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

  res.json({ success: true, data: record });
}
