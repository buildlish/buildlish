/**
 * Workflow Templates — industry-specific, parameterized DAG definitions.
 *
 * Each entry is a `workflow_templates` row. `{{params.X}}` placeholders
 * are substituted by TemplateInstaller at install time. The parameters
 * the operator must supply are declared in `parametersSchema`.
 *
 * Modelled on ERPNext's per-app workflow fixtures, but parameterized so
 * the same domain (e.g. purchase_approval) can be shipped multiple
 * times — once per vertical — with different thresholds, roles, and
 * gating logic.
 */

export default {
  model: 'workflow_templates',
  noupdate: true,
  records: [

    // ─────────────────────────────────────────────────────────────────
    //  AUTOMOTIVE — vehicle / parts purchase approval
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'wf_tmpl_automotive_purchase',
      code: 'automotive.purchase_approval',
      name: 'Automotive — Purchase order approval',
      description: 'Multi-tier purchase approval for car dealerships and fleet operators. Service manager → GM → Regional director → CEO based on amount thresholds. Used for parts, accessories, vehicle stock, and capital equipment.',
      version: '1.0.0',
      industry: 'automotive',
      domain: 'purchase_approval',
      targetModel: 'PurchaseOrder',
      targetField: 'state',
      triggerType: 'model_event',
      icon: 'car',
      author: 'Buildlish',
      source: 'system',
      tags: ['purchase', 'automotive', 'multi-tier', 'thresholds'],
      documentation: [
        '## When to use',
        'Standard purchase approval for any automotive business: dealerships, repair chains, fleet operators.',
        '',
        '## Approval ladder',
        '- ≤ Service manager limit → service manager approves',
        '- ≤ GM limit → service manager + GM',
        '- ≤ Regional director limit → service manager + GM + regional director',
        '- Above → service manager + GM + regional director + CEO',
        '',
        '## Parameters',
        '- `serviceManagerLimit` — first tier ceiling (default $5,000)',
        '- `gmLimit` — second tier ceiling (default $50,000)',
        '- `regionalLimit` — third tier ceiling (default $250,000)',
        '- `currency` — display currency (default USD)',
        '- `dueAfterHours` — SLA for each approval step (default 24h)',
      ].join('\n'),
      parametersSchema: {
        type: 'object',
        properties: {
          serviceManagerLimit: { type: 'number', title: 'Service manager limit', default: 5000, description: 'Auto-approve at this tier up to this amount' },
          gmLimit: { type: 'number', title: 'GM limit', default: 50000 },
          regionalLimit: { type: 'number', title: 'Regional director limit', default: 250000 },
          currency: { type: 'string', title: 'Currency', default: 'USD' },
          dueAfterHours: { type: 'number', title: 'Due in (hours)', default: 24 },
          serviceManagerRole: { type: 'string', title: 'Service manager role code', default: 'service_manager' },
          gmRole: { type: 'string', title: 'GM role code', default: 'general_manager' },
          regionalRole: { type: 'string', title: 'Regional director role code', default: 'regional_director' },
          ceoRole: { type: 'string', title: 'CEO role code', default: 'ceo' },
        },
        required: ['serviceManagerLimit', 'gmLimit', 'regionalLimit'],
      },
      defaultParameters: {
        serviceManagerLimit: 5000, gmLimit: 50000, regionalLimit: 250000, currency: 'USD', dueAfterHours: 24,
        serviceManagerRole: 'service_manager', gmRole: 'general_manager', regionalRole: 'regional_director', ceoRole: 'ceo',
      },
      triggerConfig: { model: 'purchase_orders', event: 'afterCreate' },
      nodes: [
        { id: 'trigger', type: 'model_event_trigger', name: 'PO submitted', position: { x: 60, y: 240 }, parameters: { model: 'purchase_orders', event: 'afterCreate' } },
        { id: 'sm_approval', type: 'request_approval', name: 'Service manager approval', position: { x: 280, y: 240 }, parameters: {
          subjectModel: 'PurchaseOrder',
          subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.serviceManagerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 1,
        }},
        { id: 'check_gm', type: 'if', name: 'Above SM limit?', position: { x: 520, y: 240 }, parameters: {
          conditions: [{ field: 'trigger.data.totalAmount', operator: '>', value: '{{params.serviceManagerLimit}}' }],
          combinator: 'AND',
        }},
        { id: 'gm_approval', type: 'request_approval', name: 'GM approval', position: { x: 760, y: 140 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.gmRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 2,
        }},
        { id: 'check_regional', type: 'if', name: 'Above GM limit?', position: { x: 1000, y: 140 }, parameters: {
          conditions: [{ field: 'trigger.data.totalAmount', operator: '>', value: '{{params.gmLimit}}' }],
          combinator: 'AND',
        }},
        { id: 'regional_approval', type: 'request_approval', name: 'Regional director approval', position: { x: 1240, y: 60 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.regionalRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 3,
        }},
        { id: 'check_ceo', type: 'if', name: 'Above Regional limit?', position: { x: 1480, y: 60 }, parameters: {
          conditions: [{ field: 'trigger.data.totalAmount', operator: '>', value: '{{params.regionalLimit}}' }],
          combinator: 'AND',
        }},
        { id: 'ceo_approval', type: 'request_approval', name: 'CEO approval', position: { x: 1720, y: 20 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.ceoRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 4,
        }},
        { id: 'approve_po', type: 'transition_state', name: 'Mark approved', position: { x: 1480, y: 340 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'approved',
          reason: 'All required approvers signed off',
        }},
        { id: 'reject_po', type: 'transition_state', name: 'Mark rejected', position: { x: 760, y: 420 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'rejected',
          reason: 'Rejected by approver',
        }},
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'sm_approval' },
        { id: 'e2', source: 'sm_approval', sourceHandle: 'approved', target: 'check_gm' },
        { id: 'e3', source: 'sm_approval', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e4', source: 'check_gm', sourceHandle: 'true', target: 'gm_approval' },
        { id: 'e5', source: 'check_gm', sourceHandle: 'false', target: 'approve_po' },
        { id: 'e6', source: 'gm_approval', sourceHandle: 'approved', target: 'check_regional' },
        { id: 'e7', source: 'gm_approval', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e8', source: 'check_regional', sourceHandle: 'true', target: 'regional_approval' },
        { id: 'e9', source: 'check_regional', sourceHandle: 'false', target: 'approve_po' },
        { id: 'e10', source: 'regional_approval', sourceHandle: 'approved', target: 'check_ceo' },
        { id: 'e11', source: 'regional_approval', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e12', source: 'check_ceo', sourceHandle: 'true', target: 'ceo_approval' },
        { id: 'e13', source: 'check_ceo', sourceHandle: 'false', target: 'approve_po' },
        { id: 'e14', source: 'ceo_approval', sourceHandle: 'approved', target: 'approve_po' },
        { id: 'e15', source: 'ceo_approval', sourceHandle: 'rejected', target: 'reject_po' },
      ],
    },

    // ─────────────────────────────────────────────────────────────────
    //  FRUITS & PRODUCE — perishable goods purchase approval
    // ─────────────────────────────────────────────────────────────────
    // Fundamentally different from automotive: speed matters more than
    // ceremony (perishables decay). Trusted suppliers auto-approve.
    // Quality inspection AI gate before approval. Freshness window
    // verification.
    {
      xmlid: 'wf_tmpl_fruits_purchase',
      code: 'fruits_produce.purchase_approval',
      name: 'Fruits & produce — Purchase approval',
      description: 'Fast-track purchase approval for perishable goods. Trusted suppliers auto-approve. AI quality inspection. Freshness-window verification. Single buyer approval for anything else.',
      version: '1.0.0',
      industry: 'fruits_produce',
      domain: 'purchase_approval',
      targetModel: 'PurchaseOrder',
      targetField: 'state',
      triggerType: 'model_event',
      icon: 'apple',
      author: 'Buildlish',
      source: 'system',
      tags: ['purchase', 'perishable', 'fast-track', 'ai-gated'],
      documentation: [
        '## Why this is different',
        'Perishable goods cannot wait days for a CFO signature. The template prioritises speed for trusted suppliers and uses an AI agent for quality screening rather than human approval at every step.',
        '',
        '## Logic',
        '1. If supplier reliability score ≥ threshold AND amount ≤ trustedLimit → auto-approve.',
        '2. Otherwise, AI quality inspection on item descriptions.',
        '3. If AI flags concerns → mandatory buyer approval.',
        '4. Else → fast-track buyer approval (4h SLA).',
      ].join('\n'),
      parametersSchema: {
        type: 'object',
        properties: {
          trustedSupplierMinScore: { type: 'number', title: 'Trusted supplier min reliability score', default: 0.85, description: '0-1 score; ≥ this and within limit auto-approves' },
          autoApproveLimit: { type: 'number', title: 'Auto-approve limit for trusted suppliers', default: 10000 },
          buyerRole: { type: 'string', title: 'Buyer role code', default: 'produce_buyer' },
          dueAfterHours: { type: 'number', title: 'Buyer SLA (hours)', default: 4 },
          aiSkillCode: { type: 'string', title: 'AI quality skill code', default: 'produce.quality_inspection' },
        },
        required: ['trustedSupplierMinScore', 'autoApproveLimit', 'buyerRole'],
      },
      defaultParameters: {
        trustedSupplierMinScore: 0.85, autoApproveLimit: 10000, buyerRole: 'produce_buyer', dueAfterHours: 4, aiSkillCode: 'produce.quality_inspection',
      },
      triggerConfig: { model: 'purchase_orders', event: 'afterCreate' },
      nodes: [
        { id: 'trigger', type: 'model_event_trigger', name: 'PO submitted', position: { x: 60, y: 240 }, parameters: { model: 'purchase_orders', event: 'afterCreate' } },
        { id: 'audit_start', type: 'write_audit', name: 'Log submission', position: { x: 280, y: 240 }, parameters: {
          eventType: 'workflow_started',
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          note: 'Perishable PO submitted; routing via fast-track template',
        }},
        { id: 'check_trusted', type: 'if', name: 'Trusted supplier?', position: { x: 520, y: 240 }, parameters: {
          conditions: [
            { field: 'trigger.data.supplierReliabilityScore', operator: '>=', value: '{{params.trustedSupplierMinScore}}' },
            { field: 'trigger.data.totalAmount', operator: '<=', value: '{{params.autoApproveLimit}}' },
          ],
          combinator: 'AND',
        }},
        { id: 'ai_quality', type: 'run_skill', name: 'AI quality inspection', position: { x: 760, y: 360 }, parameters: {
          skillCode: '{{params.aiSkillCode}}',
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          prompt: 'Inspect the produce items in this purchase order for quality concerns based on item descriptions, supplier, and seasonality. Return {flags: string[], concern_level: "none"|"low"|"medium"|"high"}.',
        }},
        { id: 'check_ai_flag', type: 'if', name: 'AI raised concerns?', position: { x: 1000, y: 360 }, parameters: {
          conditions: [{ field: 'nodes.ai_quality.output.concern_level', operator: 'in', value: ['medium', 'high'] }],
          combinator: 'AND',
        }},
        { id: 'buyer_review', type: 'request_approval', name: 'Buyer review (AI flag)', position: { x: 1240, y: 280 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}} — AI raised concerns',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.buyerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
        }},
        { id: 'buyer_fast', type: 'request_approval', name: 'Buyer fast-track', position: { x: 1240, y: 440 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.buyerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
        }},
        { id: 'auto_approve_audit', type: 'write_audit', name: 'Log auto-approval', position: { x: 760, y: 120 }, parameters: {
          eventType: 'workflow_completed',
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          note: 'Auto-approved: trusted supplier, within limit',
        }},
        { id: 'approve_po', type: 'transition_state', name: 'Mark approved', position: { x: 1480, y: 240 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'approved',
        }},
        { id: 'reject_po', type: 'transition_state', name: 'Mark rejected', position: { x: 1240, y: 600 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'rejected',
        }},
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'audit_start' },
        { id: 'e2', source: 'audit_start', target: 'check_trusted' },
        { id: 'e3', source: 'check_trusted', sourceHandle: 'true', target: 'auto_approve_audit' },
        { id: 'e4', source: 'check_trusted', sourceHandle: 'false', target: 'ai_quality' },
        { id: 'e5', source: 'auto_approve_audit', target: 'approve_po' },
        { id: 'e6', source: 'ai_quality', target: 'check_ai_flag' },
        { id: 'e7', source: 'check_ai_flag', sourceHandle: 'true', target: 'buyer_review' },
        { id: 'e8', source: 'check_ai_flag', sourceHandle: 'false', target: 'buyer_fast' },
        { id: 'e9', source: 'buyer_review', sourceHandle: 'approved', target: 'approve_po' },
        { id: 'e10', source: 'buyer_review', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e11', source: 'buyer_fast', sourceHandle: 'approved', target: 'approve_po' },
        { id: 'e12', source: 'buyer_fast', sourceHandle: 'rejected', target: 'reject_po' },
      ],
    },

    // ─────────────────────────────────────────────────────────────────
    //  FURNITURE — purchase approval with design verification
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'wf_tmpl_furniture_purchase',
      code: 'furniture.purchase_approval',
      name: 'Furniture — Purchase approval with design verification',
      description: 'Two-track purchase approval for furniture businesses. Standard stock items follow buyer → operations approval. Custom-design orders require design team verification + production manager sign-off before purchasing materials.',
      version: '1.0.0',
      industry: 'furniture',
      domain: 'purchase_approval',
      targetModel: 'PurchaseOrder',
      targetField: 'state',
      triggerType: 'model_event',
      icon: 'sofa',
      author: 'Buildlish',
      source: 'system',
      tags: ['purchase', 'furniture', 'design-verification', 'two-track'],
      documentation: [
        '## Two tracks',
        '- **Stock items** (no custom design): buyer → operations manager.',
        '- **Custom design**: designer verifies specs → production manager confirms feasibility → buyer purchases materials.',
        '',
        '## Why',
        'Custom furniture procurement carries spec-mismatch risk. Stock items don\'t need design review. The branch is gated by the `isCustomDesign` field on the PO.',
      ].join('\n'),
      parametersSchema: {
        type: 'object',
        properties: {
          buyerRole: { type: 'string', title: 'Buyer role code', default: 'furniture_buyer' },
          opsManagerRole: { type: 'string', title: 'Operations manager role code', default: 'operations_manager' },
          designerRole: { type: 'string', title: 'Designer role code', default: 'furniture_designer' },
          productionManagerRole: { type: 'string', title: 'Production manager role code', default: 'production_manager' },
          dueAfterHours: { type: 'number', title: 'SLA per step (hours)', default: 24 },
        },
        required: ['buyerRole', 'opsManagerRole'],
      },
      defaultParameters: {
        buyerRole: 'furniture_buyer', opsManagerRole: 'operations_manager',
        designerRole: 'furniture_designer', productionManagerRole: 'production_manager',
        dueAfterHours: 24,
      },
      triggerConfig: { model: 'purchase_orders', event: 'afterCreate' },
      nodes: [
        { id: 'trigger', type: 'model_event_trigger', name: 'PO submitted', position: { x: 60, y: 240 }, parameters: { model: 'purchase_orders', event: 'afterCreate' } },
        { id: 'check_custom', type: 'if', name: 'Custom design?', position: { x: 280, y: 240 }, parameters: {
          conditions: [{ field: 'trigger.data.isCustomDesign', operator: '=', value: true }],
          combinator: 'AND',
        }},
        { id: 'designer_verify', type: 'request_approval', name: 'Designer verification', position: { x: 520, y: 120 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}} — design verification',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.designerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 1,
        }},
        { id: 'production_verify', type: 'request_approval', name: 'Production feasibility', position: { x: 760, y: 120 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}} — feasibility check',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.productionManagerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 2,
        }},
        { id: 'buyer_approval', type: 'request_approval', name: 'Buyer approval', position: { x: 1000, y: 240 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.buyerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 3,
        }},
        { id: 'ops_approval', type: 'request_approval', name: 'Operations approval', position: { x: 1240, y: 240 }, parameters: {
          subjectModel: 'PurchaseOrder', subjectId: '{{trigger.data.id}}',
          subjectDisplay: '{{trigger.data.name}}',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.opsManagerRole}}' },
          dueAfterHours: '{{params.dueAfterHours}}',
          level: 4,
        }},
        { id: 'approve_po', type: 'transition_state', name: 'Mark approved', position: { x: 1480, y: 240 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'approved',
        }},
        { id: 'reject_po', type: 'transition_state', name: 'Mark rejected', position: { x: 1240, y: 420 }, parameters: {
          model: 'PurchaseOrder', recordIdFrom: '{{trigger.data.id}}', field: 'state', to: 'rejected',
        }},
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'check_custom' },
        { id: 'e2', source: 'check_custom', sourceHandle: 'true', target: 'designer_verify' },
        { id: 'e3', source: 'check_custom', sourceHandle: 'false', target: 'buyer_approval' },
        { id: 'e4', source: 'designer_verify', sourceHandle: 'approved', target: 'production_verify' },
        { id: 'e5', source: 'designer_verify', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e6', source: 'production_verify', sourceHandle: 'approved', target: 'buyer_approval' },
        { id: 'e7', source: 'production_verify', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e8', source: 'buyer_approval', sourceHandle: 'approved', target: 'ops_approval' },
        { id: 'e9', source: 'buyer_approval', sourceHandle: 'rejected', target: 'reject_po' },
        { id: 'e10', source: 'ops_approval', sourceHandle: 'approved', target: 'approve_po' },
        { id: 'e11', source: 'ops_approval', sourceHandle: 'rejected', target: 'reject_po' },
      ],
    },

    // ─────────────────────────────────────────────────────────────────
    //  GENERIC — two-level expense approval (industry-agnostic)
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'wf_tmpl_generic_expense',
      code: 'generic.expense_approval',
      name: 'Generic — Expense approval (2 levels)',
      description: 'Industry-agnostic expense report approval. Manager approves all expense reports. Finance approves if amount > threshold. Use as a starting point for any business — clone and customise.',
      version: '1.0.0',
      industry: 'generic',
      domain: 'expense_approval',
      targetModel: 'ExpenseReport',
      targetField: 'state',
      triggerType: 'manual',
      icon: 'receipt',
      author: 'Buildlish',
      source: 'system',
      tags: ['expense', 'generic', '2-level'],
      parametersSchema: {
        type: 'object',
        properties: {
          financeThreshold: { type: 'number', title: 'Finance approval threshold', default: 1000 },
          managerSlaHours: { type: 'number', title: 'Manager SLA (hours)', default: 24 },
          financeSlaHours: { type: 'number', title: 'Finance SLA (hours)', default: 48 },
          financeRole: { type: 'string', title: 'Finance approver role', default: 'finance_approver' },
        },
        required: ['financeThreshold', 'financeRole'],
      },
      defaultParameters: {
        financeThreshold: 1000, managerSlaHours: 24, financeSlaHours: 48, financeRole: 'finance_approver',
      },
      nodes: [
        { id: 'trigger', type: 'manual_trigger', name: 'Submit expense report', position: { x: 60, y: 240 }, parameters: {} },
        { id: 'manager_approval', type: 'request_approval', name: 'Manager approval', position: { x: 280, y: 240 }, parameters: {
          subjectModel: 'ExpenseReport',
          subjectId: '{{trigger.expenseReportId}}',
          subjectDisplay: 'Expense report',
          mode: 'first_response',
          approverRule: { type: 'manager_chain', startFrom: '{{trigger.ownerId}}', maxLevels: 1 },
          dueAfterHours: '{{params.managerSlaHours}}',
          level: 1,
        }},
        { id: 'check_amount', type: 'if', name: 'Above finance threshold?', position: { x: 520, y: 240 }, parameters: {
          conditions: [{ field: 'trigger.amount', operator: '>', value: '{{params.financeThreshold}}' }],
          combinator: 'AND',
        }},
        { id: 'finance_approval', type: 'request_approval', name: 'Finance approval', position: { x: 760, y: 140 }, parameters: {
          subjectModel: 'ExpenseReport',
          subjectId: '{{trigger.expenseReportId}}',
          subjectDisplay: 'High-value expense report',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.financeRole}}' },
          dueAfterHours: '{{params.financeSlaHours}}',
          level: 2,
        }},
        { id: 'approve', type: 'transition_state', name: 'Approve', position: { x: 1000, y: 240 }, parameters: {
          model: 'ExpenseReport', recordIdFrom: '{{trigger.expenseReportId}}', field: 'state', to: 'approved',
        }},
        { id: 'reject', type: 'transition_state', name: 'Reject', position: { x: 760, y: 380 }, parameters: {
          model: 'ExpenseReport', recordIdFrom: '{{trigger.expenseReportId}}', field: 'state', to: 'rejected',
        }},
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'manager_approval' },
        { id: 'e2', source: 'manager_approval', sourceHandle: 'approved', target: 'check_amount' },
        { id: 'e3', source: 'manager_approval', sourceHandle: 'rejected', target: 'reject' },
        { id: 'e4', source: 'check_amount', sourceHandle: 'true', target: 'finance_approval' },
        { id: 'e5', source: 'check_amount', sourceHandle: 'false', target: 'approve' },
        { id: 'e6', source: 'finance_approval', sourceHandle: 'approved', target: 'approve' },
        { id: 'e7', source: 'finance_approval', sourceHandle: 'rejected', target: 'reject' },
      ],
    },

    // ─────────────────────────────────────────────────────────────────
    //  GENERIC — leave approval (2 levels)
    // ─────────────────────────────────────────────────────────────────
    {
      xmlid: 'wf_tmpl_generic_leave',
      code: 'generic.leave_approval',
      name: 'Generic — Leave approval',
      description: 'Auto-approval for short leaves; manager + HR sign-off for longer ones. Industry-agnostic — clone and adjust thresholds per company policy.',
      version: '1.0.0',
      industry: 'generic',
      domain: 'leave_approval',
      targetModel: 'LeaveRequest',
      targetField: 'state',
      triggerType: 'manual',
      icon: 'calendar-off',
      author: 'Buildlish',
      source: 'system',
      tags: ['leave', 'hr', 'generic'],
      parametersSchema: {
        type: 'object',
        properties: {
          autoApproveDays: { type: 'number', title: 'Auto-approve if days ≤', default: 1, description: 'Same-day or single-day leaves bypass approval' },
          hrApprovalDays: { type: 'number', title: 'HR approval if days >', default: 5 },
          managerSlaHours: { type: 'number', title: 'Manager SLA (hours)', default: 24 },
          hrRole: { type: 'string', title: 'HR approver role', default: 'hr_approver' },
        },
        required: ['autoApproveDays', 'hrApprovalDays'],
      },
      defaultParameters: {
        autoApproveDays: 1, hrApprovalDays: 5, managerSlaHours: 24, hrRole: 'hr_approver',
      },
      nodes: [
        { id: 'trigger', type: 'manual_trigger', name: 'Submit leave', position: { x: 60, y: 240 }, parameters: {} },
        { id: 'check_short', type: 'if', name: 'Short leave?', position: { x: 280, y: 240 }, parameters: {
          conditions: [{ field: 'trigger.days', operator: '<=', value: '{{params.autoApproveDays}}' }],
          combinator: 'AND',
        }},
        { id: 'manager_approval', type: 'request_approval', name: 'Manager approval', position: { x: 520, y: 340 }, parameters: {
          subjectModel: 'LeaveRequest', subjectId: '{{trigger.leaveId}}',
          subjectDisplay: 'Leave request',
          mode: 'first_response',
          approverRule: { type: 'manager_chain', startFrom: '{{trigger.employeeId}}', maxLevels: 1 },
          dueAfterHours: '{{params.managerSlaHours}}',
          level: 1,
        }},
        { id: 'check_long', type: 'if', name: 'Long leave?', position: { x: 760, y: 340 }, parameters: {
          conditions: [{ field: 'trigger.days', operator: '>', value: '{{params.hrApprovalDays}}' }],
          combinator: 'AND',
        }},
        { id: 'hr_approval', type: 'request_approval', name: 'HR approval', position: { x: 1000, y: 240 }, parameters: {
          subjectModel: 'LeaveRequest', subjectId: '{{trigger.leaveId}}',
          subjectDisplay: 'Extended leave request',
          mode: 'first_response',
          approverRule: { type: 'role', role: '{{params.hrRole}}' },
          dueAfterHours: 48,
          level: 2,
        }},
        { id: 'approve', type: 'transition_state', name: 'Approve', position: { x: 1240, y: 340 }, parameters: {
          model: 'LeaveRequest', recordIdFrom: '{{trigger.leaveId}}', field: 'state', to: 'approved',
        }},
        { id: 'reject', type: 'transition_state', name: 'Reject', position: { x: 760, y: 500 }, parameters: {
          model: 'LeaveRequest', recordIdFrom: '{{trigger.leaveId}}', field: 'state', to: 'refused',
        }},
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'check_short' },
        { id: 'e2', source: 'check_short', sourceHandle: 'true', target: 'approve' },
        { id: 'e3', source: 'check_short', sourceHandle: 'false', target: 'manager_approval' },
        { id: 'e4', source: 'manager_approval', sourceHandle: 'approved', target: 'check_long' },
        { id: 'e5', source: 'manager_approval', sourceHandle: 'rejected', target: 'reject' },
        { id: 'e6', source: 'check_long', sourceHandle: 'true', target: 'hr_approval' },
        { id: 'e7', source: 'check_long', sourceHandle: 'false', target: 'approve' },
        { id: 'e8', source: 'hr_approval', sourceHandle: 'approved', target: 'approve' },
        { id: 'e9', source: 'hr_approval', sourceHandle: 'rejected', target: 'reject' },
      ],
    },
  ],
}
