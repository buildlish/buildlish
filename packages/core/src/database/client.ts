// @ts-nocheck
// Legacy Prisma client — not used, app uses raw pg via connection.ts
import { PrismaClient } from '@prisma/client'
import { logger } from '../logger'

declare global {
  var prisma: PrismaClient | undefined
}

class DatabaseClient {
  private client: PrismaClient
  private isConnected = false

  constructor() {
    this.client = global.prisma || new PrismaClient({
      log: [
        { level: 'query', emit: 'event' },
        { level: 'error', emit: 'event' },
        { level: 'warn', emit: 'event' }
      ],
      errorFormat: 'minimal'
    })

    if (process.env.NODE_ENV !== 'production') {
      global.prisma = this.client
    }

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    this.client.$on('query' as never, (e: any) => {
      if (process.env.LOG_QUERIES === 'true') {
        logger.debug('Database Query', {
          query: e.query,
          params: e.params,
          duration: e.duration
        })
      }
    })

    this.client.$on('error' as never, (e: any) => {
      logger.error('Database Error', e)
    })

    this.client.$on('warn' as never, (e: any) => {
      logger.warn('Database Warning', e)
    })
  }

  async connect(): Promise<void> {
    if (this.isConnected) return

    try {
      await this.client.$connect()
      this.isConnected = true
      logger.info('Database connected successfully')
    } catch (error) {
      logger.error('Failed to connect to database', error)
      throw error
    }
  }

  async disconnect(): Promise<void> {
    if (!this.isConnected) return

    try {
      await this.client.$disconnect()
      this.isConnected = false
      logger.info('Database disconnected successfully')
    } catch (error) {
      logger.error('Failed to disconnect from database', error)
      throw error
    }
  }

  async executeTransaction<T>(
    fn: (prisma: PrismaClient) => Promise<T>
  ): Promise<T> {
    return await this.client.$transaction(async (prisma: any) => {
      return await fn(prisma as PrismaClient)
    })
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`
      return true
    } catch {
      return false
    }
  }

  getClient(): PrismaClient {
    return this.client
  }

  async withRetry<T>(
    fn: () => Promise<T>,
    retries = 3,
    delay = 1000
  ): Promise<T> {
    try {
      return await fn()
    } catch (error) {
      if (retries === 0) throw error

      logger.warn(`Database operation failed, retrying... (${retries} left)`)
      await new Promise(resolve => setTimeout(resolve, delay))
      return this.withRetry(fn, retries - 1, delay * 2)
    }
  }
}

export const db = new DatabaseClient()
export const prisma = db.getClient()