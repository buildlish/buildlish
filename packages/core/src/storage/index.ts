import { config } from '../config'
import { createReadStream, createWriteStream, promises as fs } from 'fs'
import { join } from 'path'
import { pipeline } from 'stream/promises'

export interface StorageFile {
  name: string
  path: string
  size: number
  mimetype: string
  url?: string
  metadata?: Record<string, any>
}

export interface StorageProvider {
  upload(file: Buffer | NodeJS.ReadableStream, path: string, options?: any): Promise<StorageFile>
  download(path: string): Promise<Buffer>
  stream(path: string): NodeJS.ReadableStream
  delete(path: string): Promise<boolean>
  exists(path: string): Promise<boolean>
  getUrl(path: string): string
  list(prefix: string): Promise<StorageFile[]>
  copy(source: string, destination: string): Promise<boolean>
  move(source: string, destination: string): Promise<boolean>
}

class LocalStorageProvider implements StorageProvider {
  private basePath: string

  constructor(basePath = './storage') {
    this.basePath = basePath
    this.ensureDirectory()
  }

  private async ensureDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.basePath, { recursive: true })
    } catch (error) {
      console.error('Failed to create storage directory', error)
    }
  }

  private getFullPath(path: string): string {
    return join(this.basePath, path)
  }

  async upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any
  ): Promise<StorageFile> {
    const fullPath = this.getFullPath(path)
    const dir = join(fullPath, '..')

    await fs.mkdir(dir, { recursive: true })

    if (Buffer.isBuffer(file)) {
      await fs.writeFile(fullPath, file)
    } else {
      const writeStream = createWriteStream(fullPath)
      await pipeline(file, writeStream)
    }

    const stats = await fs.stat(fullPath)

    return {
      name: path.split('/').pop() || '',
      path,
      size: stats.size,
      mimetype: options?.mimetype || 'application/octet-stream',
      metadata: options?.metadata
    }
  }

  async download(path: string): Promise<Buffer> {
    const fullPath = this.getFullPath(path)
    return await fs.readFile(fullPath)
  }

  stream(path: string): NodeJS.ReadableStream {
    const fullPath = this.getFullPath(path)
    return createReadStream(fullPath)
  }

  async delete(path: string): Promise<boolean> {
    try {
      const fullPath = this.getFullPath(path)
      await fs.unlink(fullPath)
      return true
    } catch {
      return false
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      const fullPath = this.getFullPath(path)
      await fs.access(fullPath)
      return true
    } catch {
      return false
    }
  }

  getUrl(path: string): string {
    return `/storage/${path}`
  }

  async list(prefix: string): Promise<StorageFile[]> {
    const fullPath = this.getFullPath(prefix)
    const files: StorageFile[] = []

    try {
      const entries = await fs.readdir(fullPath, { withFileTypes: true })

      for (const entry of entries) {
        if (entry.isFile()) {
          const filePath = join(prefix, entry.name)
          const stats = await fs.stat(this.getFullPath(filePath))

          files.push({
            name: entry.name,
            path: filePath,
            size: stats.size,
            mimetype: 'application/octet-stream'
          })
        }
      }
    } catch {
      // Directory doesn't exist
    }

    return files
  }

  async copy(source: string, destination: string): Promise<boolean> {
    try {
      const sourcePath = this.getFullPath(source)
      const destPath = this.getFullPath(destination)
      const destDir = join(destPath, '..')

      await fs.mkdir(destDir, { recursive: true })
      await fs.copyFile(sourcePath, destPath)
      return true
    } catch {
      return false
    }
  }

  async move(source: string, destination: string): Promise<boolean> {
    try {
      const sourcePath = this.getFullPath(source)
      const destPath = this.getFullPath(destination)
      const destDir = join(destPath, '..')

      await fs.mkdir(destDir, { recursive: true })
      await fs.rename(sourcePath, destPath)
      return true
    } catch {
      return false
    }
  }
}

class S3StorageProvider implements StorageProvider {
  async upload(_file: Buffer | NodeJS.ReadableStream, _path: string, _options?: any): Promise<StorageFile> {
    throw new Error('S3 storage not implemented')
  }

  async download(_path: string): Promise<Buffer> {
    throw new Error('S3 storage not implemented')
  }

  stream(_path: string): NodeJS.ReadableStream {
    throw new Error('S3 storage not implemented')
  }

  async delete(_path: string): Promise<boolean> {
    throw new Error('S3 storage not implemented')
  }

  async exists(_path: string): Promise<boolean> {
    throw new Error('S3 storage not implemented')
  }

  getUrl(_path: string): string {
    throw new Error('S3 storage not implemented')
  }

  async list(_prefix: string): Promise<StorageFile[]> {
    throw new Error('S3 storage not implemented')
  }

  async copy(_source: string, _destination: string): Promise<boolean> {
    throw new Error('S3 storage not implemented')
  }

  async move(_source: string, _destination: string): Promise<boolean> {
    throw new Error('S3 storage not implemented')
  }
}

class StorageManager {
  private provider: StorageProvider

  constructor() {
    const storageType = config.get('STORAGE_PROVIDER')

    switch (storageType) {
      case 's3':
        this.provider = new S3StorageProvider()
        break
      case 'local':
      default:
        this.provider = new LocalStorageProvider()
        break
    }
  }

  async upload(
    file: Buffer | NodeJS.ReadableStream,
    path: string,
    options?: any
  ): Promise<StorageFile> {
    return this.provider.upload(file, path, options)
  }

  async download(path: string): Promise<Buffer> {
    return this.provider.download(path)
  }

  stream(path: string): NodeJS.ReadableStream {
    return this.provider.stream(path)
  }

  async delete(path: string): Promise<boolean> {
    return this.provider.delete(path)
  }

  async exists(path: string): Promise<boolean> {
    return this.provider.exists(path)
  }

  getUrl(path: string): string {
    return this.provider.getUrl(path)
  }

  async list(prefix: string): Promise<StorageFile[]> {
    return this.provider.list(prefix)
  }

  async copy(source: string, destination: string): Promise<boolean> {
    return this.provider.copy(source, destination)
  }

  async move(source: string, destination: string): Promise<boolean> {
    return this.provider.move(source, destination)
  }

  async uploadBase64(
    base64: string,
    path: string,
    options?: any
  ): Promise<StorageFile> {
    const matches = base64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/)
    let buffer: Buffer

    if (matches && matches.length === 3) {
      buffer = Buffer.from(matches[2]!, 'base64')
      if (!options?.mimetype) {
        options = { ...options, mimetype: matches[1] }
      }
    } else {
      buffer = Buffer.from(base64, 'base64')
    }

    return this.upload(buffer, path, options)
  }

  async uploadFromUrl(url: string, path: string, options?: any): Promise<StorageFile> {
    const response = await fetch(url)
    const buffer = Buffer.from(await response.arrayBuffer())

    if (!options?.mimetype) {
      const contentType = response.headers.get('content-type')
      if (contentType) {
        options = { ...options, mimetype: contentType }
      }
    }

    return this.upload(buffer, path, options)
  }

  generatePath(prefix: string, filename: string): string {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${prefix}/${year}/${month}/${day}/${Date.now()}-${filename}`
  }

  getExtension(filename: string): string {
    const parts = filename.split('.')
    return parts.length > 1 ? parts[parts.length - 1]! : ''
  }

  getMimeType(filename: string): string {
    const ext = this.getExtension(filename).toLowerCase()

    const mimeTypes: Record<string, string> = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'svg': 'image/svg+xml',
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'txt': 'text/plain',
      'json': 'application/json',
      'xml': 'application/xml',
      'zip': 'application/zip',
      'mp3': 'audio/mpeg',
      'mp4': 'video/mp4',
      'csv': 'text/csv'
    }

    return mimeTypes[ext] || 'application/octet-stream'
  }

  validateFile(file: { size: number; mimetype: string }, options: {
    maxSize?: number
    allowedTypes?: string[]
  }): boolean {
    if (options.maxSize && file.size > options.maxSize) {
      return false
    }

    if (options.allowedTypes && !options.allowedTypes.includes(file.mimetype)) {
      return false
    }

    return true
  }
}

export const storage = new StorageManager()