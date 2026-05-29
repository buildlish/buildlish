import { BaseModel, Model } from '@buildlish/core'

/**
 * WorkflowTemplate — installable, parameterized workflow definitions
 * organized by industry vertical and domain.
 *
 * Modelled on ERPNext's workflow fixtures pattern: industry-specific
 * apps ship JSON workflow definitions and tenants instantiate them.
 * Unlike ERPNext, our templates are:
 *
 *   - Parameterized — a `parametersSchema` declares variables like
 *     `firstApprovalThreshold` or `qualityRoleCode` that the installer
 *     substitutes into `{{params.X}}` placeholders in the definition.
 *   - Bound to industry + domain — `(industry, domain)` is the lookup
 *     axis: pick "automotive.purchase_approval" for a car dealership,
 *     "fruits_produce.purchase_approval" for a produce wholesaler.
 *   - Versioned + clone-on-install — installing creates a tenant-owned
 *     Workflow row in draft state; editing the workflow never touches
 *     the source template.
 */
@Model({
  tableName: 'workflow_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class WorkflowTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    code: { type: 'string', required: true, length: 200, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    version: { type: 'string', length: 20, default: '1.0.0' },

    // Taxonomy — industry × domain is how operators discover templates
    industry: {
      type: 'enum',
      enumName: 'wf_template_industry_enum',
      enum: [
        'generic',
        'automotive',
        'fruits_produce',
        'furniture',
        'real_estate',
        'retail',
        'manufacturing',
        'services',
        'hospitality',
        'healthcare',
        'education',
        'logistics',
        'construction',
        'fintech',
      ],
      required: true,
      default: 'generic',
    },
    domain: {
      type: 'enum',
      enumName: 'wf_template_domain_enum',
      enum: [
        'purchase_approval',
        'sales_order_approval',
        'invoice_approval',
        'expense_approval',
        'leave_approval',
        'employee_onboarding',
        'contract_approval',
        'kyc',
        'document_review',
        'incident_response',
        'lead_qualification',
        'inventory_adjustment',
        'asset_disposal',
        'discount_approval',
        'production_release',
        'quality_inspection',
        'generic_state_machine',
      ],
      required: true,
    },

    // What this template governs
    targetModel: { type: 'string', length: 100 },
    targetField: { type: 'string', length: 100, default: 'state' },

    // Parameter schema — JSON Schema. The installer renders a form
    // from this and substitutes values into the definition at install
    // time. Example shape:
    //   {
    //     "type": "object",
    //     "properties": {
    //       "firstThreshold":  { "type": "number", "title": "Manager limit",    "default": 5000 },
    //       "secondThreshold": { "type": "number", "title": "Director limit",   "default": 50000 },
    //       "currency":        { "type": "string", "title": "Currency", "default": "USD" }
    //     },
    //     "required": ["firstThreshold", "secondThreshold"]
    //   }
    parametersSchema: { type: 'jsonb' },
    defaultParameters: { type: 'jsonb' },

    // Workflow definition with {{params.X}} placeholders
    triggerType: {
      type: 'enum',
      enumName: 'wf_template_trigger_enum',
      enum: ['manual', 'schedule', 'webhook', 'model_event', 'mcp_tool'],
      default: 'manual',
      required: true,
    },
    triggerConfig: { type: 'jsonb' },
    nodes: { type: 'jsonb', required: true },
    edges: { type: 'jsonb', required: true },
    settings: { type: 'jsonb' },

    // Discoverability + marketplace metadata
    tags: { type: 'jsonb', default: [] },
    icon: { type: 'string', length: 100 },
    previewImage: { type: 'text' },
    documentation: { type: 'text' },

    // Provenance
    author: { type: 'string', length: 200 },
    source: {
      type: 'enum',
      enumName: 'wf_template_source_enum',
      enum: ['system', 'module', 'tenant', 'marketplace'],
      default: 'system',
    },
    sourceModule: { type: 'string', length: 100 },

    // Stats
    installCount: { type: 'integer', default: 0 },
    lastInstalledAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['industry', 'domain'], name: 'idx_wf_template_industry_domain' },
    { columns: ['targetModel'] },
    { columns: ['source'] },
    { columns: ['code'], unique: true },
  ]

  static actions = {
    install: {
      label: 'Install',
      method: 'action_install',
      multi: false,
      confirm: 'Create a new workflow from this template?',
    },
    duplicate: {
      label: 'Duplicate as template',
      method: 'action_duplicate',
      multi: false,
    },
  }

  /**
   * Install a template — opens the parameters wizard then materialises a
   * draft Workflow. Defaults are pulled from `defaultParameters`.
   */
  static async action_install(ids: string[]) {
    const tmpl: any = await WorkflowTemplate.findById(ids[0]!)
    if (!tmpl) throw new Error('Template not found')

    const schema = tmpl.parametersSchema?.properties || {}
    const defaults = tmpl.defaultParameters || {}
    const wizardFields: Record<string, any> = {}
    for (const [key, def] of Object.entries(schema)) {
      const d: any = def
      wizardFields[key] = {
        type: d.type === 'number' ? 'integer' : d.type === 'boolean' ? 'boolean' : 'string',
        string: d.title || key,
        required: (tmpl.parametersSchema?.required || []).includes(key),
        default: defaults[key] ?? d.default,
        help: d.description,
      }
    }
    wizardFields['workflowCode'] = {
      type: 'string',
      string: 'New workflow code',
      required: true,
      default: tmpl.code + '_' + Date.now().toString(36),
      help: 'Unique code for the installed workflow',
    }
    wizardFields['workflowName'] = {
      type: 'string',
      string: 'New workflow name',
      required: true,
      default: tmpl.name,
    }

    return {
      effect: 'wizard',
      title: `Install: ${tmpl.name}`,
      size: 'md',
      fields: wizardFields,
      onSubmit: 'action_install_apply',
    }
  }

  static async action_install_apply(ids: string[], params: Record<string, any>) {
    const { TemplateInstaller } = await import('../src/TemplateInstaller')
    const wf = await TemplateInstaller.install(ids[0]!, {
      workflowCode: params.workflowCode,
      workflowName: params.workflowName,
      parameters: params,
    })
    return {
      effect: 'notification',
      type: 'success',
      message: `Workflow "${wf.name}" created in draft. Review and activate.`,
    }
  }

  static async action_duplicate(ids: string[], params?: any) {
    const tmpl: any = await WorkflowTemplate.findById(ids[0]!)
    if (!tmpl) throw new Error('Template not found')
    const copy: any = await WorkflowTemplate.create({
      code: tmpl.code + '_copy_' + Date.now().toString(36),
      name: (params?.name || tmpl.name) + ' (copy)',
      description: tmpl.description,
      version: '1.0.0',
      industry: tmpl.industry,
      domain: tmpl.domain,
      targetModel: tmpl.targetModel,
      targetField: tmpl.targetField,
      parametersSchema: tmpl.parametersSchema,
      defaultParameters: tmpl.defaultParameters,
      triggerType: tmpl.triggerType,
      triggerConfig: tmpl.triggerConfig,
      nodes: tmpl.nodes,
      edges: tmpl.edges,
      settings: tmpl.settings,
      tags: tmpl.tags,
      icon: tmpl.icon,
      source: 'tenant',
    })
    return { effect: 'redirect', url: `/workflow_template/${copy.id}` }
  }
}
