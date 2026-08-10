import { logger, Express } from '@buildlish/core'

export class OpenApiModule {
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    // No models, no DDL — this module is purely an introspection
    // layer. initialize() exists only to satisfy the lifecycle.
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    try {
      logger.info('[openapi] mounting routes...')
      const { createOpenApiRouter } = await import('./routes/openapi.js')
      // Mount at the root so /openapi.json, /docs, /redoc all live at
      // the canonical paths tools like Postman / Stoplight / Swagger
      // CLI auto-detect.
      app.use('/', createOpenApiRouter())
      this.apisGenerated = true
      logger.info('[openapi] mounted: /openapi.json, /openapi.yaml, /openapi/:moduleCode, /docs, /redoc')
    } catch (err: any) {
      logger.error('[openapi] failed to mount routes', { error: err?.message })
    }
  }

  static async seed(): Promise<void> {
    // No seed.
  }
}
