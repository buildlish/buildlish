import { logger } from '../logger'
import { BaseModel } from './BaseModel'

export interface ViewDefinition {
  [key: string]: {
    type:
      | 'list' | 'form' | 'modal' | 'search' | 'dashboard' | 'report'
      | 'kanban' | 'board'
      | 'calendar' | 'timeline' | 'gantt' | 'roadmap' | 'heatmap'
      | 'gallery' | 'box' | 'card' | 'map'
      | 'tree' | 'hierarchy' | 'org_chart' | 'mindmap'
      | 'activity' | 'stream' | 'inbox' | 'chat' | 'thread'
      | 'pivot' | 'graph' | 'chart' | 'funnel' | 'workload'
      | 'doc' | 'page' | 'whiteboard' | 'embed'
      | 'table' | 'spreadsheet'
    title?: string
    fields?: Record<string, any>
    layout?: any
    actions?: any[]
    filters?: any[]
  }
}

export class ViewValidator {
  private static debug = process.env.NODE_ENV === 'development' || process.env.BUILDLISH_DEBUG === 'true'

  static validateViews(modelName: string, views: ViewDefinition, modelClass: typeof BaseModel): void {
    if (!this.debug) return

    logger.info(`🔍 Validating views for model: ${modelName}`)

    const schema = modelClass.schema
    const validationErrors: string[] = []
    const warnings: string[] = []

    for (const [viewName, viewDef] of Object.entries(views)) {
      this.validateView(modelName, viewName, viewDef, schema, validationErrors, warnings)
    }

    if (validationErrors.length > 0) {
      logger.error(`❌ View validation errors for ${modelName}:`)
      validationErrors.forEach(error => logger.error(`  • ${error}`))
    }

    if (warnings.length > 0) {
      logger.warn(`⚠️  View validation warnings for ${modelName}:`)
      warnings.forEach(warning => logger.warn(`  • ${warning}`))
    }

    if (validationErrors.length === 0 && warnings.length === 0) {
      logger.info(`✅ All views for ${modelName} are valid`)
    }
  }

  private static validateView(
    modelName: string,
    viewName: string,
    viewDef: ViewDefinition[string],
    schema: any,
    errors: string[],
    warnings: string[]
  ): void {
    if (this.debug) {
      logger.debug(`🔍 Validating ${viewName} view for ${modelName}`)
    }

    // Validate view type
    const validTypes = [
      'list', 'form', 'modal', 'search', 'dashboard', 'report',
      'kanban', 'board',
      'calendar', 'timeline', 'gantt', 'roadmap', 'heatmap',
      'gallery', 'box', 'card', 'map',
      'tree', 'hierarchy', 'org_chart', 'mindmap',
      'activity', 'stream', 'inbox', 'chat', 'thread',
      'pivot', 'graph', 'chart', 'funnel', 'workload',
      'doc', 'page', 'whiteboard', 'embed',
      'table', 'spreadsheet',
    ]
    if (!validTypes.includes(viewDef.type)) {
      errors.push(`${viewName}: Invalid view type '${viewDef.type}'. Must be one of: ${validTypes.join(', ')}`)
    }

    // Validate fields exist in model schema
    if (viewDef.fields) {
      for (const [fieldName, fieldConfig] of Object.entries(viewDef.fields)) {
        if (!schema[fieldName]) {
          errors.push(`${viewName}: Field '${fieldName}' not found in ${modelName} model schema`)
        } else {
          this.validateFieldConfig(modelName, viewName, fieldName, fieldConfig, schema[fieldName], warnings)
        }
      }
    }

    // Validate required fields for specific view types
    this.validateViewTypeSpecificFields(modelName, viewName, viewDef, errors, warnings)

    // Validate actions
    if (viewDef.actions) {
      this.validateActions(modelName, viewName, viewDef.actions, errors, warnings)
    }

    // Validate filters
    if (viewDef.filters) {
      this.validateFilters(modelName, viewName, viewDef.filters, schema, errors, warnings)
    }
  }

  private static validateFieldConfig(
    _modelName: string,
    viewName: string,
    fieldName: string,
    fieldConfig: any,
    schemaField: any,
    warnings: string[]
  ): void {
    // Check if field type in view matches model
    if (fieldConfig.type && fieldConfig.type !== schemaField.type) {
      warnings.push(
        `${viewName}.${fieldName}: View field type '${fieldConfig.type}' differs from model type '${schemaField.type}'`
      )
    }

    // Check required fields
    if (schemaField.required && !fieldConfig.required && viewName.includes('form')) {
      warnings.push(`${viewName}.${fieldName}: Field is required in model but not marked as required in form view`)
    }

    // Check field visibility for sensitive data
    if ((fieldName === 'password' || fieldName.endsWith('Password') || fieldName.endsWith('_password')) && fieldConfig.visible !== false) {
      warnings.push(`${viewName}.${fieldName}: Password field should not be visible in views`)
    }
  }

  private static validateViewTypeSpecificFields(
    _modelName: string,
    viewName: string,
    viewDef: ViewDefinition[string],
    _errors: string[],
    warnings: string[]
  ): void {
    switch (viewDef.type) {
      case 'calendar':
        if (!viewDef.fields || !Object.keys(viewDef.fields).some(f => f.includes('date') || f.includes('time'))) {
          warnings.push(`${viewName}: Calendar view should have at least one date/time field`)
        }
        break
      case 'kanban':
        if (!viewDef.fields || !Object.keys(viewDef.fields).some(f => f.includes('status') || f.includes('stage'))) {
          warnings.push(`${viewName}: Kanban view should typically have a status or stage field`)
        }
        break
      case 'form':
        if (!viewDef.layout) {
          warnings.push(`${viewName}: Form view should define a layout structure`)
        }
        break
    }
  }

  private static validateActions(
    _modelName: string,
    viewName: string,
    actions: any[],
    errors: string[],
    warnings: string[]
  ): void {
    const validActionTypes = ['create', 'edit', 'delete', 'duplicate', 'export', 'import', 'print', 'custom']

    for (const action of actions) {
      if (!action.type) {
        errors.push(`${viewName}: Action missing required 'type' property`)
        continue
      }

      if (!validActionTypes.includes(action.type)) {
        warnings.push(`${viewName}: Unknown action type '${action.type}'`)
      }

      if (!action.label && !action.icon) {
        warnings.push(`${viewName}: Action '${action.type}' should have either label or icon`)
      }
    }
  }

  private static validateFilters(
    modelName: string,
    viewName: string,
    filters: any[],
    schema: any,
    errors: string[],
    warnings: string[]
  ): void {
    for (const filter of filters) {
      if (!filter.field) {
        errors.push(`${viewName}: Filter missing required 'field' property`)
        continue
      }

      if (!schema[filter.field]) {
        errors.push(`${viewName}: Filter field '${filter.field}' not found in ${modelName} model schema`)
      }

      if (!filter.operator) {
        warnings.push(`${viewName}: Filter on '${filter.field}' should specify an operator`)
      }
    }
  }

  static validateModelSchema(modelName: string, modelClass: typeof BaseModel): void {
    if (!this.debug) return

    logger.info(`🔍 Validating model schema: ${modelName}`)

    const schema = modelClass.schema
    const errors: string[] = []
    const warnings: string[] = []

    // Check if model has required fields
    const hasId = Object.values(schema).some((field: any) => field.primary)
    if (!hasId) {
      warnings.push('No primary key defined (will use auto-generated UUID)')
    }

    // createdAt/updatedAt are auto-generated when not in schema — no warning needed

    // Check field definitions
    for (const [fieldName, fieldDef] of Object.entries(schema)) {
      this.validateFieldDefinition(modelName, fieldName, fieldDef as any, errors, warnings)
    }

    // Check indexes
    if (modelClass.options?.indexes) {
      this.validateIndexes(modelName, modelClass.options.indexes, schema, errors, warnings)
    }

    if (errors.length > 0) {
      logger.error(`❌ Model validation errors for ${modelName}:`)
      errors.forEach(error => logger.error(`  • ${error}`))
    }

    if (warnings.length > 0) {
      logger.warn(`⚠️  Model validation warnings for ${modelName}:`)
      warnings.forEach(warning => logger.warn(`  • ${warning}`))
    }

    if (errors.length === 0 && warnings.length === 0) {
      logger.info(`✅ Model schema for ${modelName} is valid`)
    }
  }

  private static validateFieldDefinition(
    _modelName: string,
    fieldName: string,
    fieldDef: any,
    errors: string[],
    warnings: string[]
  ): void {
    // Check required type
    if (!fieldDef.type) {
      errors.push(`Field '${fieldName}': Missing required 'type' property`)
      return
    }

    // Check enum fields
    if (fieldDef.type === 'enum') {
      if (!fieldDef.enum || !Array.isArray(fieldDef.enum) || fieldDef.enum.length === 0) {
        errors.push(`Field '${fieldName}': Enum type requires non-empty 'enum' array`)
      }
    }

    // Check reference fields
    if (fieldDef.reference) {
      if (!fieldDef.reference.table) {
        errors.push(`Field '${fieldName}': Reference missing 'table' property`)
      }
    }

    // Check string lengths
    if (fieldDef.type === 'string' || fieldDef.type === 'varchar') {
      if (!fieldDef.length) {
        warnings.push(`Field '${fieldName}': String field should specify length (defaults to 255)`)
      } else if (fieldDef.length > 1000) {
        warnings.push(`Field '${fieldName}': Consider using 'text' type for long strings (length: ${fieldDef.length})`)
      }
    }

    // Check numeric precision
    if (fieldDef.type === 'decimal' || fieldDef.type === 'numeric') {
      if (!fieldDef.precision) {
        warnings.push(`Field '${fieldName}': Decimal field should specify precision and scale`)
      }
    }

    // Check password fields — only exact 'password' or fields ending with Password/_password
    if ((fieldName === 'password' || fieldName.endsWith('Password') || fieldName.endsWith('_password')) && fieldDef.type !== 'password') {
      warnings.push(`Field '${fieldName}': Password fields should use type 'password' for proper hashing`)
    }

    // Check email fields — only exact 'email' or fields ending with Email/_email
    if ((fieldName === 'email' || fieldName.endsWith('Email') || fieldName.endsWith('_email')) && fieldDef.type !== 'email') {
      warnings.push(`Field '${fieldName}': Email fields should use type 'email' for validation`)
    }
  }

  private static validateIndexes(
    _modelName: string,
    indexes: any[],
    schema: any,
    errors: string[],
    warnings: string[]
  ): void {
    for (const index of indexes) {
      if (!index.fields || !Array.isArray(index.fields) || index.fields.length === 0) {
        errors.push(`Index missing required 'fields' array`)
        continue
      }

      // Check if all index fields exist in schema
      for (const field of index.fields) {
        if (!schema[field]) {
          errors.push(`Index references non-existent field '${field}'`)
        }
      }

      // Check for redundant unique constraints
      if (index.unique) {
        for (const field of index.fields) {
          if (schema[field]?.unique) {
            warnings.push(`Field '${field}' already has unique constraint, index may be redundant`)
          }
        }
      }
    }
  }
}