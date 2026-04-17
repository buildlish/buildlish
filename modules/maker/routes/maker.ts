import { Router, Request, Response } from 'express'
import { logger, ModelRegistry, BaseModel } from '@buildlish/core'
import { MakerModel } from '../models/MakerModel.model'
import { MakerField } from '../models/MakerField.model'
import { MakerCustomization } from '../models/MakerCustomization.model'
import { MakerAutomation } from '../models/MakerAutomation.model'
import { MakerModelLoader } from '../services/MakerModelLoader'
import { MakerFieldLoader } from '../services/MakerFieldLoader'
import { MakerViewBuilder } from '../services/MakerViewBuilder'

const router = Router()

// ─── Models ──────────────────────────────────────────────────

// List all Maker models
router.get('/models', async (_req: Request, res: Response) => {
  try {
    const result = await MakerModel.findAll<any>({
      orderBy: [{ field: 'sequence', direction: 'asc' }],
    })
    res.json({ success: true, data: result.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Create a new model
router.post('/models', async (req: Request, res: Response) => {
  try {
    const { name, tableName, className, description, schema, options } = req.body

    if (!name || !tableName || !className || !schema) {
      return res.status(400).json({ success: false, error: 'name, tableName, className, and schema are required' })
    }

    // Validate table name prefix
    if (!tableName.startsWith('mkr_')) {
      return res.status(400).json({ success: false, error: 'Table name must start with "mkr_" prefix' })
    }

    // Check if table name already exists
    if (ModelRegistry.get(tableName)) {
      return res.status(409).json({ success: false, error: `Model "${tableName}" already exists` })
    }

    // Ensure schema has an id field
    const fullSchema = {
      id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
      ...schema,
    }

    // Add timestamp fields if enabled
    if (options?.timestamps !== false) {
      fullSchema.createdAt = { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
      fullSchema.updatedAt = { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
      fullSchema.createdBy = { type: 'uuid' }
      fullSchema.updatedBy = { type: 'uuid' }
    }

    if (options?.softDelete) {
      fullSchema.deletedAt = { type: 'timestamptz' }
    }

    const record = await MakerModel.create({
      name,
      tableName,
      className,
      description,
      schema: fullSchema,
      options: options || { timestamps: true, softDelete: false, audit: false, acl: true },
      status: 'draft',
    })

    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get a model by ID
router.get('/models/:id', async (req: Request, res: Response) => {
  try {
    const record = await MakerModel.findById<any>(req.params.id)
    if (!record) {
      return res.status(404).json({ success: false, error: 'Model not found' })
    }
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update a model
router.put('/models/:id', async (req: Request, res: Response) => {
  try {
    const record = await MakerModel.update<any>(req.params.id, req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Activate a model — creates table + registers in ModelRegistry
router.post('/models/:id/activate', async (req: Request, res: Response) => {
  try {
    await MakerModelLoader.activateModel(req.params.id)
    res.json({ success: true, message: 'Model activated and table created' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Deactivate a model
router.post('/models/:id/deactivate', async (req: Request, res: Response) => {
  try {
    await MakerModelLoader.deactivateModel(req.params.id)
    res.json({ success: true, message: 'Model deactivated' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Add a field to a model's schema
router.post('/models/:id/add-field', async (req: Request, res: Response) => {
  try {
    const { fieldName, definition } = req.body
    if (!fieldName || !definition) {
      return res.status(400).json({ success: false, error: 'fieldName and definition are required' })
    }

    const record = await MakerModel.findById<any>(req.params.id)
    if (!record) {
      return res.status(404).json({ success: false, error: 'Model not found' })
    }

    // Update schema
    const updatedSchema = { ...record.schema, [fieldName]: definition }
    await MakerModel.update(req.params.id, { schema: updatedSchema })

    // If model is active, also alter the table
    if (record.status === 'active') {
      const modelClass = ModelRegistry.get(record.tableName)
      if (modelClass) {
        ModelRegistry.extend(record.tableName, { schema: { [fieldName]: definition } })
        const { DDLManager } = await import('@buildlish/core')
        await (DDLManager as any).ensureSchemaColumns(record.tableName, { [fieldName]: definition }, modelClass)
      }
    }

    res.json({ success: true, message: `Field "${fieldName}" added` })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Auto-generate views for a model
router.post('/models/:id/generate-views', async (req: Request, res: Response) => {
  try {
    const record = await MakerModel.findById<any>(req.params.id)
    if (!record) {
      return res.status(404).json({ success: false, error: 'Model not found' })
    }

    const listView = MakerViewBuilder.generateListView(record.className, record.tableName, record.schema)
    const formView = MakerViewBuilder.generateFormView(record.className, record.tableName, record.schema)

    // Save views to DB
    const View = ModelRegistry.get('views')
    if (View) {
      await (View as any).create({ ...listView, definition: JSON.stringify(listView.definition) }).catch(() =>
        (View as any).update(listView.id, { definition: JSON.stringify(listView.definition) })
      )
      await (View as any).create({ ...formView, definition: JSON.stringify(formView.definition) }).catch(() =>
        (View as any).update(formView.id, { definition: JSON.stringify(formView.definition) })
      )
    }

    res.json({ success: true, data: { listView, formView } })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Custom Fields (on existing models) ──────────────────────

// List custom fields for a table
router.get('/fields', async (req: Request, res: Response) => {
  try {
    const where: any = { status: 'active' }
    if (req.query.tableName) where.tableName = req.query.tableName
    const result = await MakerField.findAll<any>({ where })
    res.json({ success: true, data: result.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Create a custom field on an existing model
router.post('/fields', async (req: Request, res: Response) => {
  try {
    const { tableName, fieldName, label, fieldType, definition, addToViews } = req.body

    if (!tableName || !fieldName || !label || !fieldType || !definition) {
      return res.status(400).json({ success: false, error: 'tableName, fieldName, label, fieldType, and definition are required' })
    }

    // Validate x_ prefix for existing models
    const makerModel = await MakerModel.findOne<any>({ tableName })
    if (!makerModel && !fieldName.startsWith('x_')) {
      return res.status(400).json({ success: false, error: 'Custom fields on existing models must be prefixed with "x_"' })
    }

    // Check for duplicates
    const existing = await MakerField.findOne<any>({ tableName, fieldName })
    if (existing) {
      return res.status(409).json({ success: false, error: `Field "${fieldName}" already exists on "${tableName}"' ` })
    }

    // Create the record
    const record = await MakerField.create({
      tableName,
      fieldName,
      label,
      fieldType,
      definition,
      addedToViews: addToViews || [],
      relationTable: definition.reference?.table || null,
      status: 'active',
    })

    // Apply the field immediately
    await MakerFieldLoader.applyField(record)

    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update a custom field
router.put('/fields/:id', async (req: Request, res: Response) => {
  try {
    const record = await MakerField.update<any>(req.params.id, req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Delete (deactivate) a custom field
router.delete('/fields/:id', async (req: Request, res: Response) => {
  try {
    await MakerField.update(req.params.id, { status: 'inactive' })
    res.json({ success: true, message: 'Field deactivated' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Views ───────────────────────────────────────────────────

// Get all views for a model
router.get('/views/:model', async (req: Request, res: Response) => {
  try {
    const View = ModelRegistry.get('views')
    if (!View) {
      return res.status(500).json({ success: false, error: 'View model not found' })
    }
    const views = await (View as any).findAll({ where: { model: req.params.model } })
    res.json({ success: true, data: views.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Save view customization — updates the view definition directly
router.post('/views/:viewId/customize', async (req: Request, res: Response) => {
  try {
    const { operations } = req.body
    if (!operations || !Array.isArray(operations)) {
      return res.status(400).json({ success: false, error: 'operations array is required' })
    }

    const View = ModelRegistry.get('views')
    if (!View) {
      return res.status(500).json({ success: false, error: 'View model not found' })
    }

    const viewId = req.params.viewId
    const view = await (View as any).findById(viewId).catch(() => null)
    if (!view) {
      return res.status(404).json({ success: false, error: 'View not found' })
    }

    // Parse existing definition
    const def = typeof view.definition === 'string' ? JSON.parse(view.definition) : (view.definition || {})

    // Apply operations to the definition
    for (const op of operations) {
      if (op.op === 'replace_layout' && op.layout) {
        def.layout = op.layout
      }
      if (op.op === 'set_field_overrides' && op.layout) {
        def.fieldOverrides = op.layout
      }
      if (op.op === 'replace_columns') {
        if (op.fields) def.fields = op.fields
        if (op.filters) def.filters = op.filters
        if (op.orderBy) def.orderBy = op.orderBy
        if (op.limit !== undefined) def.limit = op.limit
      }
    }

    // Save updated definition back to the view
    await (View as any).update(viewId, { definition: def })

    // Log customization
    await MakerCustomization.create({
      targetType: 'view',
      targetRef: viewId,
      model: view.model,
      viewType: view.type,
      operations,
      description: `Customized view ${viewId}`,
      status: 'active',
    }).catch(() => {}) // non-critical

    res.json({ success: true, message: 'View customized' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Reset view to default (delete Maker extension)
router.post('/views/:viewId/reset', async (req: Request, res: Response) => {
  try {
    const View = ModelRegistry.get('views')
    if (!View) {
      return res.status(500).json({ success: false, error: 'View model not found' })
    }

    const extensionId = `${req.params.viewId}.__maker_ext`
    await (View as any).delete(extensionId).catch(() => {})

    res.json({ success: true, message: 'View reset to default' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Menus ───────────────────────────────────────────────────

// Get menu tree for an app
router.get('/menus', async (req: Request, res: Response) => {
  try {
    const Menu = ModelRegistry.get('menus')
    if (!Menu) {
      return res.status(500).json({ success: false, error: 'Menu model not found' })
    }

    const where: any = {}
    if (req.query.appId) where.app_id = req.query.appId

    const menus = await (Menu as any).findAll({ where, orderBy: [{ field: 'sequence', direction: 'asc' }] })
    res.json({ success: true, data: menus.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Create menu item
router.post('/menus', async (req: Request, res: Response) => {
  try {
    const Menu = ModelRegistry.get('menus')
    if (!Menu) {
      return res.status(500).json({ success: false, error: 'Menu model not found' })
    }
    const record = await (Menu as any).create(req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update menu item
router.put('/menus/:id', async (req: Request, res: Response) => {
  try {
    const Menu = ModelRegistry.get('menus')
    if (!Menu) {
      return res.status(500).json({ success: false, error: 'Menu model not found' })
    }
    const record = await (Menu as any).update(req.params.id, req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Batch reorder menus
router.post('/menus/reorder', async (req: Request, res: Response) => {
  try {
    const { items } = req.body
    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, error: 'items array is required' })
    }

    const Menu = ModelRegistry.get('menus')
    if (!Menu) {
      return res.status(500).json({ success: false, error: 'Menu model not found' })
    }

    for (const item of items) {
      await (Menu as any).update(item.id, {
        sequence: item.sequence,
        parent_id: item.parent_id || null,
      })
    }

    res.json({ success: true, message: `${items.length} menu items reordered` })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Delete menu item
router.delete('/menus/:id', async (req: Request, res: Response) => {
  try {
    const Menu = ModelRegistry.get('menus')
    if (!Menu) {
      return res.status(500).json({ success: false, error: 'Menu model not found' })
    }
    await (Menu as any).delete(req.params.id)
    res.json({ success: true, message: 'Menu item deleted' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Automations ─────────────────────────────────────────────

router.get('/automations', async (req: Request, res: Response) => {
  try {
    const where: any = {}
    if (req.query.model) where.model = req.query.model
    const result = await MakerAutomation.findAll<any>({ where })
    res.json({ success: true, data: result.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

router.post('/automations', async (req: Request, res: Response) => {
  try {
    const record = await MakerAutomation.create(req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

router.put('/automations/:id', async (req: Request, res: Response) => {
  try {
    const record = await MakerAutomation.update<any>(req.params.id, req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

router.delete('/automations/:id', async (req: Request, res: Response) => {
  try {
    await MakerAutomation.update(req.params.id, { isActive: false })
    res.json({ success: true, message: 'Automation deactivated' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Customization History ───────────────────────────────────

router.get('/customizations', async (req: Request, res: Response) => {
  try {
    const where: any = { status: 'active' }
    if (req.query.model) where.model = req.query.model
    if (req.query.targetType) where.targetType = req.query.targetType
    const result = await MakerCustomization.findAll<any>({
      where,
      orderBy: [{ field: 'createdAt', direction: 'desc' }],
    })
    res.json({ success: true, data: result.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

router.post('/customizations/:id/revert', async (req: Request, res: Response) => {
  try {
    await MakerCustomization.update(req.params.id, { status: 'reverted' })
    res.json({ success: true, message: 'Customization reverted' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Schema Info (for UI dropdowns) ──────────────────────────

router.get('/schema-info', async (_req: Request, res: Response) => {
  try {
    const models = ModelRegistry.getAll()
    const modelList = Array.from(models.entries()).map(([tableName, modelClass]) => ({
      tableName,
      className: modelClass.name,
      schema: (modelClass as any).schema || {},
      fieldCount: Object.keys((modelClass as any).schema || {}).length,
    }))

    const fieldTypes = [
      'string', 'text', 'integer', 'decimal', 'float', 'money', 'boolean',
      'date', 'time', 'timestamptz', 'email', 'phone', 'url', 'uuid',
      'enum', 'jsonb', 'json', 'password', 'color', 'slug', 'file', 'rating',
      'html', 'relation',
    ]

    const widgetTypes = [
      'badge', 'progress', 'color_picker', 'star_rating', 'image',
      'many2many_tags', 'statusbar', 'monetary', 'percentage',
      'html', 'page_builder', 'chatter',
    ]

    res.json({
      success: true,
      data: { models: modelList, fieldTypes, widgetTypes },
    })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Components (Custom UI Components) ──────────────────────

// List all custom components
router.get('/components', async (_req: Request, res: Response) => {
  try {
    const result = await MakerCustomization.findAll<any>({
      where: { targetType: 'component', status: 'active' },
      orderBy: [{ field: 'sequence', direction: 'asc' }],
    })
    res.json({ success: true, data: result.data })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Create a custom component
router.post('/components', async (req: Request, res: Response) => {
  try {
    const { targetRef, model, description, operations, metadata } = req.body
    if (!targetRef || !operations) {
      return res.status(400).json({ success: false, error: 'targetRef and operations are required' })
    }

    const record = await MakerCustomization.create({
      targetType: 'component',
      targetRef,
      model: model || null,
      description: description || '',
      operations,
      status: 'active',
      sequence: req.body.sequence || 10,
      metadata: metadata || {},
    })

    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update a custom component
router.put('/components/:id', async (req: Request, res: Response) => {
  try {
    const record = await MakerCustomization.update<any>(req.params.id, req.body)
    res.json({ success: true, data: record })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Delete a custom component
router.delete('/components/:id', async (req: Request, res: Response) => {
  try {
    await MakerCustomization.update(req.params.id, { status: 'reverted' })
    res.json({ success: true, message: 'Component removed' })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Cache Invalidation ──────────────────────────────────────

router.post('/invalidate-cache', async (_req: Request, res: Response) => {
  try {
    // Clear the server-side view cache
    const { ViewCache } = await import('@buildlish/core').catch(() => ({ ViewCache: null }))
    if (ViewCache && typeof (ViewCache as any).clear === 'function') {
      ;(ViewCache as any).clear()
    }
    res.json({ success: true, timestamp: Date.now() })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

export { router as makerRoutes }
