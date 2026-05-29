import { config } from "../config";

export interface StorageFile {
  name: string;
  path: string;
  size: number;
  mimetype: string;
  url?: string;
  metadata?: Record<string, any>;
}

export interface StorageProvider {
  upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any,
  ): Promise<StorageFile>;
  download(path: string): Promise<Buffer>;
  stream(path: string): NodeJS.ReadableStream;
  delete(path: string): Promise<boolean>;
  exists(path: string): Promise<boolean>;
  getUrl(path: string): string;
  /** Time-limited URL the browser can fetch directly without an auth header.
   *  Implementations should sign the URL natively (e.g. S3 presigned URLs)
   *  so private buckets work. Returns null if signing is not supported and
   *  the caller must fall back to a proxy URL. */
  getSignedDownloadUrl?(path: string, ttlSeconds: number): Promise<string | null>;
  /** Time-limited URL for direct PUT uploads from the browser, bypassing the
   *  API server. Returns null if direct upload is not supported. */
  getSignedUploadUrl?(path: string, ttlSeconds: number, contentType?: string): Promise<string | null>;
  list(prefix: string): Promise<StorageFile[]>;
  copy(source: string, destination: string): Promise<boolean>;
  move(source: string, destination: string): Promise<boolean>;
}

class S3StorageProvider implements StorageProvider {
  private client: any;
  private bucket: string;
  private region: string;
  private endpoint?: string;

  constructor() {
    this.bucket = config.get("S3_BUCKET") || "buildlish-storage";
    this.region = config.get("S3_REGION") || "us-east-1";
    this.endpoint = config.get("S3_ENDPOINT"); // For MinIO / custom S3-compatible
    this.initClient();
  }

  private async initClient() {
    try {
      const { S3Client } = await import("@aws-sdk/client-s3");
      const clientConfig: any = {
        region: this.region,
        credentials: {
          accessKeyId: config.get("S3_ACCESS_KEY") || "",
          secretAccessKey: config.get("S3_SECRET_KEY") || "",
        },
      };
      if (this.endpoint) {
        clientConfig.endpoint = this.endpoint;
        clientConfig.forcePathStyle = true; // Required for MinIO
      }
      this.client = new S3Client(clientConfig);
    } catch {
      console.warn(
        "S3 storage configured but @aws-sdk/client-s3 not installed. Run: pnpm add @aws-sdk/client-s3",
      );
    }
  }

  private async getClient() {
    if (!this.client) {
      await this.initClient();
    }
    if (!this.client) {
      throw new Error("S3 client not available. Install @aws-sdk/client-s3");
    }
    return this.client;
  }

  async upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any,
  ): Promise<StorageFile> {
    const s3 = await this.getClient();
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");

    let body: Buffer;
    if (Buffer.isBuffer(file)) {
      body = file;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of file) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      body = Buffer.concat(chunks);
    }

    await s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: path,
        Body: body,
        ContentType: options?.mimetype || "application/octet-stream",
      }),
    );

    return {
      name: path.split("/").pop() || "",
      path,
      size: body.length,
      mimetype: options?.mimetype || "application/octet-stream",
      url: this.getUrl(path),
      metadata: options?.metadata,
    };
  }

  async download(path: string): Promise<Buffer> {
    const s3 = await this.getClient();
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");

    const response = await s3.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: path,
      }),
    );

    const bodyStream = response.Body;
    const chunks: Buffer[] = [];
    for await (const chunk of bodyStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  stream(path: string): NodeJS.ReadableStream {
    // For streaming, we download and create a passthrough
    // A proper implementation would use GetObjectCommand directly
    const { Readable } = require("stream");
    const readable = new Readable({ read() {} });

    this.download(path)
      .then((buf) => {
        readable.push(buf);
        readable.push(null);
      })
      .catch((err) => {
        readable.destroy(err);
      });

    return readable;
  }

  async delete(path: string): Promise<boolean> {
    try {
      const s3 = await this.getClient();
      const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
      await s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: path,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      const s3 = await this.getClient();
      const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
      await s3.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: path,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  getUrl(path: string): string {
    if (this.endpoint) {
      return `${this.endpoint}/${this.bucket}/${path}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${path}`;
  }

  async getSignedDownloadUrl(
    path: string,
    ttlSeconds: number,
  ): Promise<string | null> {
    try {
      const s3 = await this.getClient();
      const { GetObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import(
        "@aws-sdk/s3-request-presigner"
      );
      const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: path });
      // Cast: dynamic imports produce structurally-identical but nominally-
      // distinct types vs. the presigner's static type expectations.
      return await getSignedUrl(s3, cmd as any, { expiresIn: ttlSeconds });
    } catch (err) {
      console.warn("S3 presigned download URL failed:", err);
      return null;
    }
  }

  async getSignedUploadUrl(
    path: string,
    ttlSeconds: number,
    contentType?: string,
  ): Promise<string | null> {
    try {
      const s3 = await this.getClient();
      const { PutObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import(
        "@aws-sdk/s3-request-presigner"
      );
      const cmd = new PutObjectCommand({
        Bucket: this.bucket,
        Key: path,
        ContentType: contentType || "application/octet-stream",
      });
      // Cast: dynamic imports produce structurally-identical but nominally-
      // distinct types vs. the presigner's static type expectations.
      return await getSignedUrl(s3, cmd as any, { expiresIn: ttlSeconds });
    } catch (err) {
      console.warn("S3 presigned upload URL failed:", err);
      return null;
    }
  }

  async list(prefix: string): Promise<StorageFile[]> {
    const s3 = await this.getClient();
    const { ListObjectsV2Command } = await import("@aws-sdk/client-s3");

    const response = await s3.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
      }),
    );

    return (response.Contents || []).map((obj: any) => ({
      name: obj.Key?.split("/").pop() || "",
      path: obj.Key || "",
      size: obj.Size || 0,
      mimetype: "application/octet-stream",
    }));
  }

  async copy(source: string, destination: string): Promise<boolean> {
    try {
      const s3 = await this.getClient();
      const { CopyObjectCommand } = await import("@aws-sdk/client-s3");
      await s3.send(
        new CopyObjectCommand({
          Bucket: this.bucket,
          CopySource: `${this.bucket}/${source}`,
          Key: destination,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async move(source: string, destination: string): Promise<boolean> {
    const copied = await this.copy(source, destination);
    if (copied) {
      return await this.delete(source);
    }
    return false;
  }
}

class SupabaseStorageProvider implements StorageProvider {
  private supabaseUrl: string;
  private supabaseKey: string;
  private bucket: string;

  constructor() {
    this.supabaseUrl = config.get("SUPABASE_URL") || "";
    this.supabaseKey =
      config.get("SUPABASE_SERVICE_KEY") ||
      config.get("SUPABASE_ANON_KEY") ||
      "";
    this.bucket = config.get("S3_BUCKET") || "buildlish-storage";

    if (!this.supabaseUrl || !this.supabaseKey) {
      console.warn(
        "Supabase storage configured but SUPABASE_URL or SUPABASE_SERVICE_KEY not set.",
      );
    }
  }

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.supabaseKey}`,
      apikey: this.supabaseKey,
    };
  }

  private storageUrl(path: string): string {
    return `${this.supabaseUrl}/storage/v1/object/${this.bucket}/${path}`;
  }

  async upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any,
  ): Promise<StorageFile> {
    let body: Buffer;
    if (Buffer.isBuffer(file)) {
      body = file;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of file) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      body = Buffer.concat(chunks);
    }

    const mimetype = options?.mimetype || "application/octet-stream";

    const response = await fetch(this.storageUrl(path), {
      method: "POST",
      headers: {
        ...this.headers,
        "Content-Type": mimetype,
        "x-upsert": "true",
      },
      body: body as unknown as BodyInit,
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Supabase Storage upload failed: ${err}`);
    }

    return {
      name: path.split("/").pop() || "",
      path,
      size: body.length,
      mimetype,
      url: this.getUrl(path),
      metadata: options?.metadata,
    };
  }

  async download(path: string): Promise<Buffer> {
    const response = await fetch(this.storageUrl(path), {
      headers: this.headers,
    });

    if (!response.ok) {
      throw new Error(`Supabase Storage download failed: ${response.statusText}`);
    }

    return Buffer.from(await response.arrayBuffer());
  }

  stream(path: string): NodeJS.ReadableStream {
    const { Readable } = require("stream");
    const readable = new Readable({ read() {} });

    this.download(path)
      .then((buf) => {
        readable.push(buf);
        readable.push(null);
      })
      .catch((err) => {
        readable.destroy(err);
      });

    return readable;
  }

  async delete(path: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.supabaseUrl}/storage/v1/object/${this.bucket}`,
        {
          method: "DELETE",
          headers: {
            ...this.headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prefixes: [path] }),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      const response = await fetch(this.storageUrl(path), {
        method: "HEAD",
        headers: this.headers,
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  getUrl(path: string): string {
    return `${this.supabaseUrl}/storage/v1/object/public/${this.bucket}/${path}`;
  }

  async getSignedDownloadUrl(
    path: string,
    ttlSeconds: number,
  ): Promise<string | null> {
    try {
      const response = await fetch(
        `${this.supabaseUrl}/storage/v1/object/sign/${this.bucket}/${path}`,
        {
          method: "POST",
          headers: {
            ...this.headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ expiresIn: ttlSeconds }),
        },
      );
      if (!response.ok) return null;
      const body: any = await response.json();
      return body.signedURL
        ? `${this.supabaseUrl}/storage/v1${body.signedURL}`
        : null;
    } catch {
      return null;
    }
  }

  async getSignedUploadUrl(
    path: string,
    _ttlSeconds: number,
  ): Promise<string | null> {
    try {
      const response = await fetch(
        `${this.supabaseUrl}/storage/v1/object/upload/sign/${this.bucket}/${path}`,
        { method: "POST", headers: this.headers },
      );
      if (!response.ok) return null;
      const body: any = await response.json();
      return body.url || null;
    } catch {
      return null;
    }
  }

  async list(prefix: string): Promise<StorageFile[]> {
    const response = await fetch(
      `${this.supabaseUrl}/storage/v1/object/list/${this.bucket}`,
      {
        method: "POST",
        headers: {
          ...this.headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefix, limit: 1000 }),
      },
    );

    if (!response.ok) return [];

    const items: any[] = await response.json();
    return items
      .filter((item: any) => item.name)
      .map((item: any) => ({
        name: item.name,
        path: prefix ? `${prefix}/${item.name}` : item.name,
        size: item.metadata?.size || 0,
        mimetype: item.metadata?.mimetype || "application/octet-stream",
      }));
  }

  async copy(source: string, destination: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.supabaseUrl}/storage/v1/object/copy`,
        {
          method: "POST",
          headers: {
            ...this.headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bucketId: this.bucket,
            sourceKey: source,
            destinationKey: destination,
          }),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  async move(source: string, destination: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.supabaseUrl}/storage/v1/object/move`,
        {
          method: "POST",
          headers: {
            ...this.headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bucketId: this.bucket,
            sourceKey: source,
            destinationKey: destination,
          }),
        },
      );
      return response.ok;
    } catch {
      return false;
    }
  }
}

class StorageManager {
  private provider: StorageProvider | null = null;

  private getProvider(): StorageProvider {
    if (this.provider) return this.provider;

    const storageType = config.get("STORAGE_PROVIDER");

    switch (storageType) {
      case "s3":
      case "s3api":
        this.provider = new S3StorageProvider();
        break;
      case "supabase":
        this.provider = new SupabaseStorageProvider();
        break;
      default:
        throw new Error(
          `Storage provider '${storageType}' not supported by StorageManager. Use 's3', 's3api', or 'supabase'.`,
        );
    }

    return this.getProvider();
  }

  async upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any,
  ): Promise<StorageFile> {
    return this.getProvider().upload(file, path, options);
  }

  async download(path: string): Promise<Buffer> {
    return this.getProvider().download(path);
  }

  stream(path: string): NodeJS.ReadableStream {
    return this.getProvider().stream(path);
  }

  async delete(path: string): Promise<boolean> {
    return this.getProvider().delete(path);
  }

  async exists(path: string): Promise<boolean> {
    return this.getProvider().exists(path);
  }

  getUrl(path: string): string {
    return this.getProvider().getUrl(path);
  }

  async getSignedDownloadUrl(
    path: string,
    ttlSeconds: number,
  ): Promise<string | null> {
    const fn = this.getProvider().getSignedDownloadUrl;
    return fn ? fn.call(this.getProvider(), path, ttlSeconds) : null;
  }

  async getSignedUploadUrl(
    path: string,
    ttlSeconds: number,
    contentType?: string,
  ): Promise<string | null> {
    const fn = this.getProvider().getSignedUploadUrl;
    return fn
      ? fn.call(this.getProvider(), path, ttlSeconds, contentType)
      : null;
  }

  async list(prefix: string): Promise<StorageFile[]> {
    return this.getProvider().list(prefix);
  }

  async copy(source: string, destination: string): Promise<boolean> {
    return this.getProvider().copy(source, destination);
  }

  async move(source: string, destination: string): Promise<boolean> {
    return this.getProvider().move(source, destination);
  }

  async uploadBase64(
    base64: string,
    path: string,
    options?: any,
  ): Promise<StorageFile> {
    const matches = base64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let buffer: Buffer;

    if (matches && matches.length === 3) {
      buffer = Buffer.from(matches[2]!, "base64");
      if (!options?.mimetype) {
        options = { ...options, mimetype: matches[1] };
      }
    } else {
      buffer = Buffer.from(base64, "base64");
    }

    return this.upload(buffer, path, options);
  }

  async uploadFromUrl(
    url: string,
    path: string,
    options?: any,
  ): Promise<StorageFile> {
    const response = await fetch(url);
    const buffer = Buffer.from(await response.arrayBuffer());

    if (!options?.mimetype) {
      const contentType = response.headers.get("content-type");
      if (contentType) {
        options = { ...options, mimetype: contentType };
      }
    }

    return this.upload(buffer, path, options);
  }

  generatePath(prefix: string, filename: string): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${prefix}/${year}/${month}/${day}/${Date.now()}-${filename}`;
  }

  getExtension(filename: string): string {
    const parts = filename.split(".");
    return parts.length > 1 ? parts[parts.length - 1]! : "";
  }

  getMimeType(filename: string): string {
    const ext = this.getExtension(filename).toLowerCase();

    const mimeTypes: Record<string, string> = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      svg: "image/svg+xml",
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      txt: "text/plain",
      json: "application/json",
      xml: "application/xml",
      zip: "application/zip",
      mp3: "audio/mpeg",
      mp4: "video/mp4",
      csv: "text/csv",
    };

    return mimeTypes[ext] || "application/octet-stream";
  }

  validateFile(
    file: { size: number; mimetype: string },
    options: {
      maxSize?: number;
      allowedTypes?: string[];
    },
  ): boolean {
    if (options.maxSize && file.size > options.maxSize) {
      return false;
    }

    if (options.allowedTypes && !options.allowedTypes.includes(file.mimetype)) {
      return false;
    }

    return true;
  }
}

export const storage = new StorageManager();
export { MediaUrlSigner } from "./MediaUrlSigner";
