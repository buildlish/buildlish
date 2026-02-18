import { BaseModel } from './BaseModel'
import { logger } from '../logger'

export class ModelRegistry {
  private static models = new Map<string, typeof BaseModel>()
  private static initialized = false

  static register(name: string, model: typeof BaseModel) {
    this.models.set(name, model)
    logger.info(`Model ${name} registered`)
  }

  static get(name: string): typeof BaseModel | undefined {
    return this.models.get(name)
  }

  static getAll(): Map<string, typeof BaseModel> {
    return this.models
  }

  static getAllModels(): Map<string, typeof BaseModel> {
    return new Map(this.models)
  }

  static async initialize() {
    if (this.initialized) return

    logger.info('Initializing model registry...')

    // Create all tables
    for (const [name, model] of this.models) {
      try {
        await model.createTable(model)
        logger.info(`Table for ${name} initialized`)
      } catch (error) {
        logger.error(`Failed to initialize table for ${name}`, error)
      }
    }

    this.initialized = true
    logger.info('Model registry initialized')
  }

  static async syncDatabase() {
    logger.info('Syncing database schema...')

    for (const [name, model] of this.models) {
      try {
        await model.createTable(model)
      } catch (error) {
        logger.error(`Failed to sync ${name}`, error)
      }
    }

    logger.info('Database schema synced')
  }

  static list(): string[] {
    return Array.from(this.models.keys())
  }

  static clear() {
    this.models.clear()
    this.initialized = false
  }
}