import { logger } from '@buildlish/core'

// ─── Types ──────────────────────────────────────────────────────

export interface FieldRecommendation {
  name: string
  type: string
  required: boolean
  reference?: string
  enum?: string[]
}

export interface ModelRecommendation {
  name: string
  tableName: string
  className: string
  fields: FieldRecommendation[]
  description: string
}

export interface WorkflowRecommendation {
  model: string
  field: string
  states: Record<string, { label: string; sequence: number; color: string }>
  transitions: Array<{ from: string; to: string; label: string }>
}

export interface MenuRecommendation {
  name: string
  icon: string
  children: Array<{ name: string; model: string }>
}

export interface ModuleConfig {
  name: string
  code: string
  category: string
  icon: string
  color: string
  description: string
}

export interface ArchitectureRecommendation {
  suggestedModels: ModelRecommendation[]
  suggestedWorkflows: WorkflowRecommendation[]
  suggestedMenus: MenuRecommendation[]
  suggestedDependencies: string[]
  moduleConfig: ModuleConfig
  complexity: 'simple' | 'moderate' | 'complex'
  estimatedArtifacts: number
}

// ─── Domain Pattern Definitions ─────────────────────────────────

interface DomainPattern {
  keywords: string[]
  models: Array<{
    name: string
    tableName: string
    className: string
    description: string
    fields: FieldRecommendation[]
  }>
  category: string
  icon: string
  color: string
  dependencies: string[]
}

const DOMAIN_PATTERNS: DomainPattern[] = [
  {
    keywords: ['inventory', 'stock', 'warehouse', 'product', 'sku', 'barcode', 'goods'],
    models: [
      {
        name: 'Product',
        tableName: '{code}_products',
        className: '{Code}Product',
        description: 'Core product catalog with pricing and categorization',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'sku', type: 'string', required: true },
          { name: 'barcode', type: 'string', required: false },
          { name: 'description', type: 'text', required: false },
          { name: 'categoryId', type: 'uuid', required: false, reference: '{code}_product_categories' },
          { name: 'unitPrice', type: 'money', required: true },
          { name: 'costPrice', type: 'money', required: false },
          { name: 'quantity', type: 'integer', required: true },
          { name: 'minQuantity', type: 'integer', required: false },
          { name: 'unit', type: 'string', required: false },
          { name: 'isActive', type: 'boolean', required: false },
          { name: 'image', type: 'file', required: false },
        ],
      },
      {
        name: 'Product Category',
        tableName: '{code}_product_categories',
        className: '{Code}ProductCategory',
        description: 'Hierarchical product categorization',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: false },
          { name: 'parentId', type: 'uuid', required: false, reference: '{code}_product_categories' },
          { name: 'description', type: 'text', required: false },
          { name: 'color', type: 'color', required: false },
        ],
      },
      {
        name: 'Warehouse',
        tableName: '{code}_warehouses',
        className: '{Code}Warehouse',
        description: 'Physical warehouse locations',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: true },
          { name: 'address', type: 'text', required: false },
          { name: 'managerId', type: 'uuid', required: false, reference: 'users' },
          { name: 'isActive', type: 'boolean', required: false },
        ],
      },
      {
        name: 'Stock Move',
        tableName: '{code}_stock_moves',
        className: '{Code}StockMove',
        description: 'Tracks all inventory movements between locations',
        fields: [
          { name: 'reference', type: 'string', required: true },
          { name: 'productId', type: 'uuid', required: true, reference: '{code}_products' },
          { name: 'sourceWarehouseId', type: 'uuid', required: false, reference: '{code}_warehouses' },
          { name: 'destinationWarehouseId', type: 'uuid', required: true, reference: '{code}_warehouses' },
          { name: 'quantity', type: 'integer', required: true },
          { name: 'moveType', type: 'enum', required: true, enum: ['incoming', 'outgoing', 'internal', 'adjustment'] },
          { name: 'status', type: 'enum', required: true, enum: ['draft', 'confirmed', 'done', 'cancelled'] },
          { name: 'scheduledDate', type: 'date', required: false },
          { name: 'completedDate', type: 'date', required: false },
          { name: 'notes', type: 'text', required: false },
        ],
      },
    ],
    category: 'Inventory & Logistics',
    icon: 'package',
    color: '#f59e0b',
    dependencies: ['base'],
  },
  {
    keywords: ['crm', 'lead', 'contact', 'pipeline', 'opportunity', 'prospect', 'deal', 'sales pipeline'],
    models: [
      {
        name: 'Lead',
        tableName: '{code}_leads',
        className: '{Code}Lead',
        description: 'Sales leads and opportunities in the pipeline',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'email', type: 'email', required: false },
          { name: 'phone', type: 'phone', required: false },
          { name: 'company', type: 'string', required: false },
          { name: 'jobTitle', type: 'string', required: false },
          { name: 'source', type: 'enum', required: false, enum: ['website', 'referral', 'cold_call', 'social_media', 'advertisement', 'other'] },
          { name: 'stageId', type: 'uuid', required: false, reference: '{code}_stages' },
          { name: 'assignedToId', type: 'uuid', required: false, reference: 'users' },
          { name: 'expectedRevenue', type: 'money', required: false },
          { name: 'probability', type: 'integer', required: false },
          { name: 'priority', type: 'enum', required: false, enum: ['low', 'medium', 'high', 'urgent'] },
          { name: 'notes', type: 'text', required: false },
          { name: 'expectedCloseDate', type: 'date', required: false },
          { name: 'lostReason', type: 'string', required: false },
        ],
      },
      {
        name: 'Contact',
        tableName: '{code}_contacts',
        className: '{Code}Contact',
        description: 'Customer and prospect contact information',
        fields: [
          { name: 'firstName', type: 'string', required: true },
          { name: 'lastName', type: 'string', required: true },
          { name: 'email', type: 'email', required: false },
          { name: 'phone', type: 'phone', required: false },
          { name: 'mobile', type: 'phone', required: false },
          { name: 'company', type: 'string', required: false },
          { name: 'jobTitle', type: 'string', required: false },
          { name: 'address', type: 'text', required: false },
          { name: 'website', type: 'url', required: false },
          { name: 'tags', type: 'jsonb', required: false },
          { name: 'notes', type: 'text', required: false },
        ],
      },
      {
        name: 'Stage',
        tableName: '{code}_stages',
        className: '{Code}Stage',
        description: 'Pipeline stages for lead progression',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'sequence', type: 'integer', required: true },
          { name: 'color', type: 'color', required: false },
          { name: 'probability', type: 'integer', required: false },
          { name: 'isClosed', type: 'boolean', required: false },
          { name: 'isWon', type: 'boolean', required: false },
        ],
      },
    ],
    category: 'Sales & CRM',
    icon: 'users',
    color: '#6366f1',
    dependencies: ['base'],
  },
  {
    keywords: ['hr', 'human resource', 'employee', 'payroll', 'leave', 'attendance', 'staff', 'personnel'],
    models: [
      {
        name: 'Employee',
        tableName: '{code}_employees',
        className: '{Code}Employee',
        description: 'Employee records with personal and job information',
        fields: [
          { name: 'firstName', type: 'string', required: true },
          { name: 'lastName', type: 'string', required: true },
          { name: 'employeeNumber', type: 'string', required: true },
          { name: 'email', type: 'email', required: true },
          { name: 'phone', type: 'phone', required: false },
          { name: 'departmentId', type: 'uuid', required: false, reference: '{code}_departments' },
          { name: 'managerId', type: 'uuid', required: false, reference: '{code}_employees' },
          { name: 'jobTitle', type: 'string', required: false },
          { name: 'hireDate', type: 'date', required: true },
          { name: 'salary', type: 'money', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['active', 'on_leave', 'suspended', 'terminated'] },
          { name: 'address', type: 'text', required: false },
          { name: 'dateOfBirth', type: 'date', required: false },
          { name: 'emergencyContact', type: 'string', required: false },
          { name: 'emergencyPhone', type: 'phone', required: false },
          { name: 'photo', type: 'file', required: false },
        ],
      },
      {
        name: 'Department',
        tableName: '{code}_departments',
        className: '{Code}Department',
        description: 'Organizational department structure',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: true },
          { name: 'parentId', type: 'uuid', required: false, reference: '{code}_departments' },
          { name: 'headId', type: 'uuid', required: false, reference: '{code}_employees' },
          { name: 'description', type: 'text', required: false },
          { name: 'color', type: 'color', required: false },
        ],
      },
      {
        name: 'Leave Request',
        tableName: '{code}_leave_requests',
        className: '{Code}LeaveRequest',
        description: 'Employee time-off and leave requests',
        fields: [
          { name: 'employeeId', type: 'uuid', required: true, reference: '{code}_employees' },
          { name: 'leaveType', type: 'enum', required: true, enum: ['annual', 'sick', 'personal', 'maternity', 'paternity', 'unpaid', 'other'] },
          { name: 'startDate', type: 'date', required: true },
          { name: 'endDate', type: 'date', required: true },
          { name: 'days', type: 'decimal', required: true },
          { name: 'reason', type: 'text', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['draft', 'submitted', 'approved', 'rejected', 'cancelled'] },
          { name: 'approvedById', type: 'uuid', required: false, reference: 'users' },
        ],
      },
      {
        name: 'Attendance',
        tableName: '{code}_attendance',
        className: '{Code}Attendance',
        description: 'Daily attendance tracking for employees',
        fields: [
          { name: 'employeeId', type: 'uuid', required: true, reference: '{code}_employees' },
          { name: 'date', type: 'date', required: true },
          { name: 'checkIn', type: 'timestamptz', required: false },
          { name: 'checkOut', type: 'timestamptz', required: false },
          { name: 'workedHours', type: 'decimal', required: false },
          { name: 'overtime', type: 'decimal', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['present', 'absent', 'late', 'half_day', 'holiday'] },
          { name: 'notes', type: 'text', required: false },
        ],
      },
    ],
    category: 'Human Resources',
    icon: 'user-check',
    color: '#22c55e',
    dependencies: ['base'],
  },
  {
    keywords: ['project', 'task', 'milestone', 'sprint', 'kanban', 'backlog', 'project management', 'agile'],
    models: [
      {
        name: 'Project',
        tableName: '{code}_projects',
        className: '{Code}Project',
        description: 'Project container with timelines and team assignments',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: true },
          { name: 'description', type: 'html', required: false },
          { name: 'managerId', type: 'uuid', required: false, reference: 'users' },
          { name: 'startDate', type: 'date', required: false },
          { name: 'endDate', type: 'date', required: false },
          { name: 'budget', type: 'money', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['planning', 'active', 'on_hold', 'completed', 'cancelled'] },
          { name: 'priority', type: 'enum', required: false, enum: ['low', 'medium', 'high', 'critical'] },
          { name: 'color', type: 'color', required: false },
        ],
      },
      {
        name: 'Task',
        tableName: '{code}_tasks',
        className: '{Code}Task',
        description: 'Individual work items within a project',
        fields: [
          { name: 'title', type: 'string', required: true },
          { name: 'description', type: 'html', required: false },
          { name: 'projectId', type: 'uuid', required: true, reference: '{code}_projects' },
          { name: 'stageId', type: 'uuid', required: false, reference: '{code}_task_stages' },
          { name: 'assigneeId', type: 'uuid', required: false, reference: 'users' },
          { name: 'parentId', type: 'uuid', required: false, reference: '{code}_tasks' },
          { name: 'priority', type: 'enum', required: false, enum: ['low', 'medium', 'high', 'urgent'] },
          { name: 'dueDate', type: 'date', required: false },
          { name: 'estimatedHours', type: 'decimal', required: false },
          { name: 'actualHours', type: 'decimal', required: false },
          { name: 'tags', type: 'jsonb', required: false },
          { name: 'sequence', type: 'integer', required: false },
        ],
      },
      {
        name: 'Task Stage',
        tableName: '{code}_task_stages',
        className: '{Code}TaskStage',
        description: 'Kanban stages for task progression',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'sequence', type: 'integer', required: true },
          { name: 'color', type: 'color', required: false },
          { name: 'isClosed', type: 'boolean', required: false },
          { name: 'foldInKanban', type: 'boolean', required: false },
        ],
      },
      {
        name: 'Milestone',
        tableName: '{code}_milestones',
        className: '{Code}Milestone',
        description: 'Key project milestones and deliverables',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'projectId', type: 'uuid', required: true, reference: '{code}_projects' },
          { name: 'dueDate', type: 'date', required: true },
          { name: 'status', type: 'enum', required: true, enum: ['pending', 'in_progress', 'completed', 'overdue'] },
          { name: 'description', type: 'text', required: false },
        ],
      },
    ],
    category: 'Project Management',
    icon: 'folder-kanban',
    color: '#3b82f6',
    dependencies: ['base'],
  },
  {
    keywords: ['helpdesk', 'ticket', 'support', 'issue', 'sla', 'customer support', 'service desk'],
    models: [
      {
        name: 'Ticket',
        tableName: '{code}_tickets',
        className: '{Code}Ticket',
        description: 'Customer support tickets',
        fields: [
          { name: 'subject', type: 'string', required: true },
          { name: 'description', type: 'html', required: true },
          { name: 'contactEmail', type: 'email', required: false },
          { name: 'contactName', type: 'string', required: false },
          { name: 'categoryId', type: 'uuid', required: false, reference: '{code}_ticket_categories' },
          { name: 'assigneeId', type: 'uuid', required: false, reference: 'users' },
          { name: 'priority', type: 'enum', required: true, enum: ['low', 'medium', 'high', 'critical'] },
          { name: 'status', type: 'enum', required: true, enum: ['new', 'open', 'in_progress', 'waiting', 'resolved', 'closed'] },
          { name: 'slaDeadline', type: 'timestamptz', required: false },
          { name: 'resolvedAt', type: 'timestamptz', required: false },
          { name: 'rating', type: 'rating', required: false },
          { name: 'tags', type: 'jsonb', required: false },
        ],
      },
      {
        name: 'Ticket Category',
        tableName: '{code}_ticket_categories',
        className: '{Code}TicketCategory',
        description: 'Categories for organizing tickets',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: false },
          { name: 'description', type: 'text', required: false },
          { name: 'color', type: 'color', required: false },
          { name: 'slaHours', type: 'integer', required: false },
        ],
      },
      {
        name: 'Ticket Reply',
        tableName: '{code}_ticket_replies',
        className: '{Code}TicketReply',
        description: 'Replies and internal notes on tickets',
        fields: [
          { name: 'ticketId', type: 'uuid', required: true, reference: '{code}_tickets' },
          { name: 'authorId', type: 'uuid', required: false, reference: 'users' },
          { name: 'body', type: 'html', required: true },
          { name: 'isInternal', type: 'boolean', required: false },
          { name: 'attachments', type: 'jsonb', required: false },
        ],
      },
    ],
    category: 'Helpdesk & Support',
    icon: 'life-buoy',
    color: '#ec4899',
    dependencies: ['base'],
  },
  {
    keywords: ['ecommerce', 'e-commerce', 'shop', 'store', 'cart', 'order', 'checkout', 'payment', 'online store'],
    models: [
      {
        name: 'Product',
        tableName: '{code}_products',
        className: '{Code}Product',
        description: 'E-commerce product listings with pricing and variants',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'slug', type: 'slug', required: true },
          { name: 'description', type: 'html', required: false },
          { name: 'categoryId', type: 'uuid', required: false, reference: '{code}_categories' },
          { name: 'price', type: 'money', required: true },
          { name: 'compareAtPrice', type: 'money', required: false },
          { name: 'sku', type: 'string', required: false },
          { name: 'quantity', type: 'integer', required: true },
          { name: 'isPublished', type: 'boolean', required: false },
          { name: 'images', type: 'jsonb', required: false },
          { name: 'tags', type: 'jsonb', required: false },
          { name: 'weight', type: 'decimal', required: false },
        ],
      },
      {
        name: 'Category',
        tableName: '{code}_categories',
        className: '{Code}Category',
        description: 'Product categories for the storefront',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'slug', type: 'slug', required: true },
          { name: 'parentId', type: 'uuid', required: false, reference: '{code}_categories' },
          { name: 'image', type: 'file', required: false },
          { name: 'description', type: 'text', required: false },
          { name: 'sequence', type: 'integer', required: false },
        ],
      },
      {
        name: 'Order',
        tableName: '{code}_orders',
        className: '{Code}Order',
        description: 'Customer orders with line items and payment info',
        fields: [
          { name: 'orderNumber', type: 'string', required: true },
          { name: 'customerEmail', type: 'email', required: true },
          { name: 'customerName', type: 'string', required: true },
          { name: 'shippingAddress', type: 'text', required: false },
          { name: 'billingAddress', type: 'text', required: false },
          { name: 'subtotal', type: 'money', required: true },
          { name: 'tax', type: 'money', required: false },
          { name: 'shippingCost', type: 'money', required: false },
          { name: 'total', type: 'money', required: true },
          { name: 'status', type: 'enum', required: true, enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'] },
          { name: 'paymentStatus', type: 'enum', required: true, enum: ['pending', 'paid', 'failed', 'refunded'] },
          { name: 'paymentMethod', type: 'string', required: false },
          { name: 'notes', type: 'text', required: false },
        ],
      },
      {
        name: 'Order Line',
        tableName: '{code}_order_lines',
        className: '{Code}OrderLine',
        description: 'Individual line items within an order',
        fields: [
          { name: 'orderId', type: 'uuid', required: true, reference: '{code}_orders' },
          { name: 'productId', type: 'uuid', required: true, reference: '{code}_products' },
          { name: 'productName', type: 'string', required: true },
          { name: 'quantity', type: 'integer', required: true },
          { name: 'unitPrice', type: 'money', required: true },
          { name: 'subtotal', type: 'money', required: true },
          { name: 'discount', type: 'decimal', required: false },
        ],
      },
    ],
    category: 'E-Commerce',
    icon: 'shopping-cart',
    color: '#f97316',
    dependencies: ['base'],
  },
  {
    keywords: ['accounting', 'invoice', 'payment', 'billing', 'ledger', 'journal', 'chart of accounts', 'accounts receivable', 'accounts payable', 'financial'],
    models: [
      {
        name: 'Account',
        tableName: '{code}_accounts',
        className: '{Code}Account',
        description: 'Chart of accounts entries',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'code', type: 'string', required: true },
          { name: 'accountType', type: 'enum', required: true, enum: ['asset', 'liability', 'equity', 'income', 'expense'] },
          { name: 'parentId', type: 'uuid', required: false, reference: '{code}_accounts' },
          { name: 'balance', type: 'money', required: false },
          { name: 'isActive', type: 'boolean', required: false },
          { name: 'description', type: 'text', required: false },
        ],
      },
      {
        name: 'Invoice',
        tableName: '{code}_invoices',
        className: '{Code}Invoice',
        description: 'Customer and vendor invoices',
        fields: [
          { name: 'number', type: 'string', required: true },
          { name: 'invoiceType', type: 'enum', required: true, enum: ['customer', 'vendor', 'credit_note'] },
          { name: 'partnerId', type: 'uuid', required: false, reference: '{code}_partners' },
          { name: 'invoiceDate', type: 'date', required: true },
          { name: 'dueDate', type: 'date', required: true },
          { name: 'subtotal', type: 'money', required: true },
          { name: 'taxAmount', type: 'money', required: false },
          { name: 'total', type: 'money', required: true },
          { name: 'amountPaid', type: 'money', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled'] },
          { name: 'notes', type: 'text', required: false },
        ],
      },
      {
        name: 'Partner',
        tableName: '{code}_partners',
        className: '{Code}Partner',
        description: 'Customers and vendors for invoicing',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'email', type: 'email', required: false },
          { name: 'phone', type: 'phone', required: false },
          { name: 'partnerType', type: 'enum', required: true, enum: ['customer', 'vendor', 'both'] },
          { name: 'taxId', type: 'string', required: false },
          { name: 'address', type: 'text', required: false },
          { name: 'isActive', type: 'boolean', required: false },
        ],
      },
      {
        name: 'Journal Entry',
        tableName: '{code}_journal_entries',
        className: '{Code}JournalEntry',
        description: 'Double-entry accounting journal entries',
        fields: [
          { name: 'number', type: 'string', required: true },
          { name: 'date', type: 'date', required: true },
          { name: 'description', type: 'string', required: true },
          { name: 'debitAccountId', type: 'uuid', required: true, reference: '{code}_accounts' },
          { name: 'creditAccountId', type: 'uuid', required: true, reference: '{code}_accounts' },
          { name: 'amount', type: 'money', required: true },
          { name: 'invoiceId', type: 'uuid', required: false, reference: '{code}_invoices' },
          { name: 'status', type: 'enum', required: true, enum: ['draft', 'posted', 'cancelled'] },
        ],
      },
    ],
    category: 'Accounting & Finance',
    icon: 'calculator',
    color: '#10b981',
    dependencies: ['base'],
  },
  {
    keywords: ['fleet', 'vehicle', 'car', 'maintenance', 'driver', 'fuel', 'transport'],
    models: [
      {
        name: 'Vehicle',
        tableName: '{code}_vehicles',
        className: '{Code}Vehicle',
        description: 'Company fleet vehicles',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'licensePlate', type: 'string', required: true },
          { name: 'make', type: 'string', required: false },
          { name: 'model', type: 'string', required: false },
          { name: 'year', type: 'integer', required: false },
          { name: 'vin', type: 'string', required: false },
          { name: 'driverId', type: 'uuid', required: false, reference: 'users' },
          { name: 'status', type: 'enum', required: true, enum: ['available', 'in_use', 'maintenance', 'retired'] },
          { name: 'mileage', type: 'integer', required: false },
          { name: 'fuelType', type: 'enum', required: false, enum: ['gasoline', 'diesel', 'electric', 'hybrid'] },
          { name: 'color', type: 'color', required: false },
          { name: 'image', type: 'file', required: false },
        ],
      },
      {
        name: 'Maintenance Log',
        tableName: '{code}_maintenance_logs',
        className: '{Code}MaintenanceLog',
        description: 'Vehicle maintenance and service records',
        fields: [
          { name: 'vehicleId', type: 'uuid', required: true, reference: '{code}_vehicles' },
          { name: 'serviceType', type: 'enum', required: true, enum: ['oil_change', 'tire_rotation', 'brake_service', 'inspection', 'repair', 'other'] },
          { name: 'description', type: 'text', required: false },
          { name: 'serviceDate', type: 'date', required: true },
          { name: 'nextServiceDate', type: 'date', required: false },
          { name: 'cost', type: 'money', required: false },
          { name: 'mileageAtService', type: 'integer', required: false },
          { name: 'vendor', type: 'string', required: false },
          { name: 'status', type: 'enum', required: true, enum: ['scheduled', 'in_progress', 'completed'] },
        ],
      },
      {
        name: 'Fuel Log',
        tableName: '{code}_fuel_logs',
        className: '{Code}FuelLog',
        description: 'Vehicle fueling records and costs',
        fields: [
          { name: 'vehicleId', type: 'uuid', required: true, reference: '{code}_vehicles' },
          { name: 'date', type: 'date', required: true },
          { name: 'liters', type: 'decimal', required: true },
          { name: 'cost', type: 'money', required: true },
          { name: 'mileage', type: 'integer', required: false },
          { name: 'station', type: 'string', required: false },
          { name: 'fullTank', type: 'boolean', required: false },
        ],
      },
    ],
    category: 'Fleet Management',
    icon: 'car',
    color: '#8b5cf6',
    dependencies: ['base'],
  },
  {
    keywords: ['booking', 'reservation', 'appointment', 'schedule', 'calendar', 'slot', 'availability'],
    models: [
      {
        name: 'Resource',
        tableName: '{code}_resources',
        className: '{Code}Resource',
        description: 'Bookable resources (rooms, equipment, staff)',
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'resourceType', type: 'enum', required: true, enum: ['room', 'equipment', 'staff', 'vehicle', 'other'] },
          { name: 'description', type: 'text', required: false },
          { name: 'capacity', type: 'integer', required: false },
          { name: 'location', type: 'string', required: false },
          { name: 'hourlyRate', type: 'money', required: false },
          { name: 'isActive', type: 'boolean', required: false },
          { name: 'color', type: 'color', required: false },
          { name: 'image', type: 'file', required: false },
        ],
      },
      {
        name: 'Booking',
        tableName: '{code}_bookings',
        className: '{Code}Booking',
        description: 'Reservations for resources with time slots',
        fields: [
          { name: 'title', type: 'string', required: true },
          { name: 'resourceId', type: 'uuid', required: true, reference: '{code}_resources' },
          { name: 'bookedById', type: 'uuid', required: false, reference: 'users' },
          { name: 'contactName', type: 'string', required: false },
          { name: 'contactEmail', type: 'email', required: false },
          { name: 'contactPhone', type: 'phone', required: false },
          { name: 'startTime', type: 'timestamptz', required: true },
          { name: 'endTime', type: 'timestamptz', required: true },
          { name: 'status', type: 'enum', required: true, enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'] },
          { name: 'notes', type: 'text', required: false },
          { name: 'totalAmount', type: 'money', required: false },
        ],
      },
    ],
    category: 'Booking & Scheduling',
    icon: 'calendar-check',
    color: '#0ea5e9',
    dependencies: ['base'],
  },
]

// ─── Workflow Pattern Definitions ───────────────────────────────

interface WorkflowPattern {
  keywords: string[]
  field: string
  states: Record<string, { label: string; sequence: number; color: string }>
  transitions: Array<{ from: string; to: string; label: string }>
}

const WORKFLOW_PATTERNS: WorkflowPattern[] = [
  {
    keywords: ['approval', 'approve', 'review', 'request'],
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 1, color: '#94a3b8' },
      submitted: { label: 'Submitted', sequence: 2, color: '#3b82f6' },
      under_review: { label: 'Under Review', sequence: 3, color: '#f59e0b' },
      approved: { label: 'Approved', sequence: 4, color: '#22c55e' },
      rejected: { label: 'Rejected', sequence: 5, color: '#ef4444' },
    },
    transitions: [
      { from: 'draft', to: 'submitted', label: 'Submit' },
      { from: 'submitted', to: 'under_review', label: 'Start Review' },
      { from: 'under_review', to: 'approved', label: 'Approve' },
      { from: 'under_review', to: 'rejected', label: 'Reject' },
      { from: 'rejected', to: 'draft', label: 'Revise' },
    ],
  },
  {
    keywords: ['pipeline', 'stage', 'funnel', 'progression'],
    field: 'stageId',
    states: {
      new: { label: 'New', sequence: 1, color: '#6366f1' },
      qualified: { label: 'Qualified', sequence: 2, color: '#3b82f6' },
      proposition: { label: 'Proposition', sequence: 3, color: '#f59e0b' },
      negotiation: { label: 'Negotiation', sequence: 4, color: '#f97316' },
      won: { label: 'Won', sequence: 5, color: '#22c55e' },
      lost: { label: 'Lost', sequence: 6, color: '#ef4444' },
    },
    transitions: [
      { from: 'new', to: 'qualified', label: 'Qualify' },
      { from: 'qualified', to: 'proposition', label: 'Propose' },
      { from: 'proposition', to: 'negotiation', label: 'Negotiate' },
      { from: 'negotiation', to: 'won', label: 'Win' },
      { from: 'negotiation', to: 'lost', label: 'Lose' },
      { from: 'qualified', to: 'lost', label: 'Lose' },
    ],
  },
  {
    keywords: ['status', 'state', 'workflow', 'process', 'lifecycle'],
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 1, color: '#94a3b8' },
      active: { label: 'Active', sequence: 2, color: '#3b82f6' },
      in_progress: { label: 'In Progress', sequence: 3, color: '#f59e0b' },
      done: { label: 'Done', sequence: 4, color: '#22c55e' },
      cancelled: { label: 'Cancelled', sequence: 5, color: '#ef4444' },
    },
    transitions: [
      { from: 'draft', to: 'active', label: 'Activate' },
      { from: 'active', to: 'in_progress', label: 'Start' },
      { from: 'in_progress', to: 'done', label: 'Complete' },
      { from: 'active', to: 'cancelled', label: 'Cancel' },
      { from: 'in_progress', to: 'cancelled', label: 'Cancel' },
      { from: 'draft', to: 'cancelled', label: 'Cancel' },
    ],
  },
  {
    keywords: ['order', 'purchase', 'fulfillment', 'shipping', 'delivery'],
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 1, color: '#94a3b8' },
      confirmed: { label: 'Confirmed', sequence: 2, color: '#3b82f6' },
      processing: { label: 'Processing', sequence: 3, color: '#f59e0b' },
      shipped: { label: 'Shipped', sequence: 4, color: '#8b5cf6' },
      delivered: { label: 'Delivered', sequence: 5, color: '#22c55e' },
      cancelled: { label: 'Cancelled', sequence: 6, color: '#ef4444' },
    },
    transitions: [
      { from: 'draft', to: 'confirmed', label: 'Confirm' },
      { from: 'confirmed', to: 'processing', label: 'Process' },
      { from: 'processing', to: 'shipped', label: 'Ship' },
      { from: 'shipped', to: 'delivered', label: 'Deliver' },
      { from: 'draft', to: 'cancelled', label: 'Cancel' },
      { from: 'confirmed', to: 'cancelled', label: 'Cancel' },
    ],
  },
]

// ─── Relationship Pattern Detection ─────────────────────────────

interface RelationshipHint {
  pattern: RegExp
  type: 'many2one' | 'one2many' | 'many2many'
  fieldSuffix: string
  fieldType: string
}

const RELATIONSHIP_HINTS: RelationshipHint[] = [
  { pattern: /(\w+)\s+belongs?\s+to\s+(\w+)/i, type: 'many2one', fieldSuffix: 'Id', fieldType: 'uuid' },
  { pattern: /(\w+)\s+has\s+(?:many|multiple|several)\s+(\w+)/i, type: 'one2many', fieldSuffix: 'Id', fieldType: 'uuid' },
  { pattern: /(\w+)\s+(?:is\s+)?related\s+to\s+(\w+)/i, type: 'many2one', fieldSuffix: 'Id', fieldType: 'uuid' },
  { pattern: /(\w+)\s+(?:is\s+)?(?:assigned|linked|connected)\s+to\s+(\w+)/i, type: 'many2one', fieldSuffix: 'Id', fieldType: 'uuid' },
  { pattern: /each\s+(\w+)\s+can\s+have\s+(?:many|multiple|several)\s+(\w+)/i, type: 'one2many', fieldSuffix: 'Id', fieldType: 'uuid' },
  { pattern: /(\w+)\s+and\s+(\w+)\s+(?:have\s+a\s+)?many[- ]to[- ]many/i, type: 'many2many', fieldSuffix: 'Ids', fieldType: 'jsonb' },
]

// ─── Icon Mapping ───────────────────────────────────────────────

const ICON_KEYWORDS: Record<string, string[]> = {
  'package': ['inventory', 'stock', 'product', 'goods', 'warehouse'],
  'users': ['crm', 'lead', 'contact', 'customer', 'client'],
  'user-check': ['hr', 'employee', 'staff', 'personnel'],
  'folder-kanban': ['project', 'task', 'agile', 'sprint'],
  'life-buoy': ['helpdesk', 'ticket', 'support', 'service desk'],
  'shopping-cart': ['ecommerce', 'shop', 'store', 'cart', 'order'],
  'calculator': ['accounting', 'invoice', 'billing', 'finance', 'ledger'],
  'car': ['fleet', 'vehicle', 'transport', 'driver'],
  'calendar-check': ['booking', 'reservation', 'appointment', 'schedule'],
  'book-open': ['library', 'course', 'learning', 'education'],
  'building-2': ['real estate', 'property', 'rental', 'tenant'],
  'utensils': ['restaurant', 'food', 'menu', 'kitchen'],
  'stethoscope': ['hospital', 'clinic', 'patient', 'medical', 'health'],
  'wrench': ['maintenance', 'repair', 'service'],
  'truck': ['shipping', 'logistics', 'delivery', 'courier'],
  'layout-grid': ['general', 'custom', 'module'],
}

// ─── CoPilotAnalyzer Service ────────────────────────────────────

export class CoPilotAnalyzer {

  /**
   * Analyze a natural language description and return architecture recommendations.
   * This is a LOCAL analysis using pattern matching and heuristics — no LLM call.
   */
  static analyzeRequirements(description: string): ArchitectureRecommendation {
    const descLower = description.toLowerCase()
    const words = descLower.split(/\s+/)

    logger.info(`CoPilotAnalyzer: Analyzing requirements (${description.length} chars)`)

    // 1. Match domain patterns
    const matchedDomains = this.matchDomainPatterns(descLower)

    // 2. Build suggested models from matched domains
    const moduleCode = this.extractModuleCode(descLower)
    const codePascal = moduleCode.charAt(0).toUpperCase() + moduleCode.slice(1).replace(/[-_](\w)/g, (_, c) => c.toUpperCase())

    let suggestedModels: ModelRecommendation[] = []
    const suggestedDependencies = new Set<string>(['base'])
    let primaryCategory = 'Custom'
    let primaryIcon = 'layout-grid'
    let primaryColor = '#6366f1'

    for (const domain of matchedDomains) {
      if (suggestedModels.length === 0) {
        primaryCategory = domain.category
        primaryIcon = domain.icon
        primaryColor = domain.color
      }
      for (const dep of domain.dependencies) {
        suggestedDependencies.add(dep)
      }

      for (const model of domain.models) {
        suggestedModels.push({
          name: model.name,
          tableName: model.tableName.replace(/\{code\}/g, moduleCode),
          className: model.className.replace(/\{Code\}/g, codePascal),
          description: model.description,
          fields: model.fields.map(f => ({
            ...f,
            reference: f.reference ? f.reference.replace(/\{code\}/g, moduleCode) : undefined,
          })),
        })
      }
    }

    // 3. Detect additional models from explicit entity mentions in the description
    const additionalModels = this.detectExplicitEntities(descLower, moduleCode, codePascal, suggestedModels)
    suggestedModels.push(...additionalModels)

    // 4. Detect and apply explicit relationship hints
    const relationshipFields = this.detectRelationships(description, suggestedModels)
    for (const { modelClassName, field } of relationshipFields) {
      const model = suggestedModels.find(m => m.className === modelClassName)
      if (model && !model.fields.some(f => f.name === field.name)) {
        model.fields.push(field)
      }
    }

    // 5. Match workflow patterns
    const suggestedWorkflows = this.matchWorkflowPatterns(descLower, suggestedModels)

    // 6. Build menus
    const suggestedMenus = this.buildMenus(moduleCode, codePascal, suggestedModels)

    // 7. Determine complexity
    const complexity = this.assessComplexity(suggestedModels, suggestedWorkflows, descLower)

    // 8. Estimate artifact count (model files + view files + menus + manifest + index + package.json + i18n)
    const estimatedArtifacts =
      suggestedModels.length +           // model files
      1 +                                 // models/index.ts
      suggestedModels.length +            // view files (one per model)
      1 +                                 // views/index.ts
      1 +                                 // menus/index.ts
      1 +                                 // manifest.json
      1 +                                 // index.ts
      1 +                                 // package.json
      2                                   // i18n (en_US, ar_SA)

    // 9. Determine icon from description
    const detectedIcon = this.detectIcon(descLower) || primaryIcon

    const moduleName = moduleCode
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())

    const recommendation: ArchitectureRecommendation = {
      suggestedModels,
      suggestedWorkflows,
      suggestedMenus,
      suggestedDependencies: Array.from(suggestedDependencies),
      moduleConfig: {
        name: moduleName,
        code: moduleCode,
        category: primaryCategory,
        icon: detectedIcon,
        color: primaryColor,
        description: this.generateModuleDescription(descLower, suggestedModels),
      },
      complexity,
      estimatedArtifacts,
    }

    logger.info(
      `CoPilotAnalyzer: Recommended ${suggestedModels.length} models, ` +
      `${suggestedWorkflows.length} workflows, complexity=${complexity}, ` +
      `~${estimatedArtifacts} artifacts`
    )

    return recommendation
  }

  // ─── Domain Pattern Matching ─────────────────────────────────

  private static matchDomainPatterns(descLower: string): DomainPattern[] {
    const scored: Array<{ domain: DomainPattern; score: number }> = []

    for (const domain of DOMAIN_PATTERNS) {
      let score = 0
      for (const keyword of domain.keywords) {
        if (descLower.includes(keyword)) {
          // Longer keywords get higher scores (more specific)
          score += keyword.split(' ').length * 2
        }
      }
      if (score > 0) {
        scored.push({ domain, score })
      }
    }

    // Sort by score descending, take top matches
    scored.sort((a, b) => b.score - a.score)

    // Primary domain always included; secondary only if score is close
    const result: DomainPattern[] = []
    for (let i = 0; i < scored.length; i++) {
      if (i === 0) {
        result.push(scored[i].domain)
      } else if (scored[i].score >= scored[0].score * 0.5) {
        // Include secondary domains that have at least 50% of primary's score
        result.push(scored[i].domain)
      }
    }

    return result
  }

  // ─── Explicit Entity Detection ───────────────────────────────

  private static detectExplicitEntities(
    descLower: string,
    moduleCode: string,
    codePascal: string,
    existingModels: ModelRecommendation[]
  ): ModelRecommendation[] {
    const additional: ModelRecommendation[] = []
    const existingNames = new Set(existingModels.map(m => m.name.toLowerCase()))

    // Detect patterns like "a [noun] entity/model/table" or "manage [noun]s"
    const entityPatterns = [
      /(?:entity|model|table|resource)\s+(?:called|named)\s+["']?(\w+)["']?/gi,
      /(?:manage|track|store|record|handle)\s+(\w+?)(?:s\b|\b)/gi,
      /(?:each|every)\s+(\w+)\s+(?:has|contains|includes)/gi,
      /(\w+)\s+(?:management|tracking|registry|catalog|directory)/gi,
    ]

    const detectedNouns = new Set<string>()

    for (const pattern of entityPatterns) {
      let match: RegExpExecArray | null
      while ((match = pattern.exec(descLower)) !== null) {
        const noun = match[1].toLowerCase().trim()
        // Filter out common non-entity words
        const stopWords = new Set([
          'the', 'a', 'an', 'and', 'or', 'but', 'with', 'for', 'from', 'to', 'in', 'on',
          'this', 'that', 'these', 'those', 'all', 'some', 'any', 'each', 'every',
          'data', 'information', 'system', 'module', 'feature', 'function', 'process',
          'need', 'want', 'build', 'create', 'should', 'must', 'can', 'will', 'would',
          'i', 'we', 'you', 'it', 'they', 'me', 'my', 'our', 'your',
        ])
        if (noun.length >= 3 && !stopWords.has(noun) && !existingNames.has(noun)) {
          detectedNouns.add(noun)
        }
      }
    }

    for (const noun of detectedNouns) {
      const singular = noun.endsWith('ies') ? noun.slice(0, -3) + 'y'
        : noun.endsWith('ses') ? noun.slice(0, -2)
        : noun.endsWith('s') ? noun.slice(0, -1)
        : noun

      const className = codePascal + singular.charAt(0).toUpperCase() + singular.slice(1)
      const tableName = `${moduleCode}_${singular}s`

      // Skip if already covered by domain patterns
      if (existingNames.has(singular)) continue

      additional.push({
        name: singular.charAt(0).toUpperCase() + singular.slice(1),
        tableName,
        className,
        description: `${singular.charAt(0).toUpperCase() + singular.slice(1)} records`,
        fields: [
          { name: 'name', type: 'string', required: true },
          { name: 'description', type: 'text', required: false },
          { name: 'isActive', type: 'boolean', required: false },
        ],
      })

      existingNames.add(singular)
    }

    return additional
  }

  // ─── Relationship Detection ──────────────────────────────────

  private static detectRelationships(
    description: string,
    models: ModelRecommendation[]
  ): Array<{ modelClassName: string; field: FieldRecommendation }> {
    const results: Array<{ modelClassName: string; field: FieldRecommendation }> = []
    const modelNameMap = new Map<string, ModelRecommendation>()

    for (const model of models) {
      modelNameMap.set(model.name.toLowerCase(), model)
      // Also map by singular forms
      const parts = model.name.toLowerCase().split(' ')
      for (const part of parts) {
        modelNameMap.set(part, model)
      }
    }

    for (const hint of RELATIONSHIP_HINTS) {
      let match: RegExpExecArray | null
      const regex = new RegExp(hint.pattern.source, hint.pattern.flags)
      while ((match = regex.exec(description)) !== null) {
        const entity1 = match[1].toLowerCase()
        const entity2 = match[2].toLowerCase()

        const model1 = modelNameMap.get(entity1)
        const model2 = modelNameMap.get(entity2)

        if (model1 && model2 && hint.type === 'many2one') {
          // entity1 belongs to entity2 => entity1 gets a foreignKey to entity2
          const fieldName = entity2 + hint.fieldSuffix
          results.push({
            modelClassName: model1.className,
            field: {
              name: fieldName,
              type: hint.fieldType,
              required: false,
              reference: model2.tableName,
            },
          })
        } else if (model1 && model2 && hint.type === 'one2many') {
          // entity1 has many entity2 => entity2 gets a foreignKey to entity1
          const fieldName = entity1 + hint.fieldSuffix
          results.push({
            modelClassName: model2.className,
            field: {
              name: fieldName,
              type: hint.fieldType,
              required: false,
              reference: model1.tableName,
            },
          })
        } else if (model1 && model2 && hint.type === 'many2many') {
          // Store as JSONB array of IDs for simplicity
          results.push({
            modelClassName: model1.className,
            field: {
              name: entity2 + hint.fieldSuffix,
              type: hint.fieldType,
              required: false,
            },
          })
          results.push({
            modelClassName: model2.className,
            field: {
              name: entity1 + hint.fieldSuffix,
              type: hint.fieldType,
              required: false,
            },
          })
        }
      }
    }

    return results
  }

  // ─── Workflow Pattern Matching ───────────────────────────────

  private static matchWorkflowPatterns(
    descLower: string,
    models: ModelRecommendation[]
  ): WorkflowRecommendation[] {
    const workflows: WorkflowRecommendation[] = []
    const usedModels = new Set<string>()

    // Check each workflow pattern
    for (const pattern of WORKFLOW_PATTERNS) {
      const matched = pattern.keywords.some(kw => descLower.includes(kw))
      if (!matched) continue

      // Find models that have a status/stage field matching this pattern
      for (const model of models) {
        if (usedModels.has(model.className)) continue

        const statusField = model.fields.find(f =>
          f.name === pattern.field ||
          f.name === 'status' ||
          (f.type === 'enum' && f.name.toLowerCase().includes('status'))
        )

        if (statusField) {
          workflows.push({
            model: model.className,
            field: statusField.name,
            states: pattern.states,
            transitions: pattern.transitions,
          })
          usedModels.add(model.className)
        }
      }
    }

    // Also detect models with enum status fields that don't match any pattern
    // and assign a generic workflow
    for (const model of models) {
      if (usedModels.has(model.className)) continue

      const statusField = model.fields.find(f =>
        f.type === 'enum' && (f.name === 'status' || f.name === 'state')
      )

      if (statusField && statusField.enum && statusField.enum.length >= 3) {
        // Build workflow from the enum values
        const states: Record<string, { label: string; sequence: number; color: string }> = {}
        const transitions: Array<{ from: string; to: string; label: string }> = []
        const stateColors = ['#94a3b8', '#3b82f6', '#f59e0b', '#8b5cf6', '#22c55e', '#ef4444', '#f97316', '#ec4899']

        for (let i = 0; i < statusField.enum.length; i++) {
          const state = statusField.enum[i]
          const label = state
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase())
          states[state] = {
            label,
            sequence: i + 1,
            color: stateColors[i % stateColors.length],
          }

          // Create linear transitions
          if (i > 0) {
            transitions.push({
              from: statusField.enum[i - 1],
              to: state,
              label,
            })
          }
        }

        // Add cancel transition from early states if 'cancelled' exists
        const cancelledIdx = statusField.enum.indexOf('cancelled')
        if (cancelledIdx > 0) {
          for (let i = 0; i < cancelledIdx; i++) {
            const exists = transitions.some(t => t.from === statusField.enum![i] && t.to === 'cancelled')
            if (!exists) {
              transitions.push({
                from: statusField.enum[i],
                to: 'cancelled',
                label: 'Cancel',
              })
            }
          }
        }

        workflows.push({
          model: model.className,
          field: statusField.name,
          states,
          transitions,
        })
        usedModels.add(model.className)
      }
    }

    return workflows
  }

  // ─── Menu Generation ─────────────────────────────────────────

  private static buildMenus(
    moduleCode: string,
    codePascal: string,
    models: ModelRecommendation[]
  ): MenuRecommendation[] {
    if (models.length === 0) return []

    const moduleName = moduleCode
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())

    const iconPool = ['file-text', 'list', 'layers', 'tag', 'clipboard', 'folder', 'box', 'grid']
    const children = models.map((model, i) => ({
      name: model.name.endsWith('s') ? model.name : model.name + 's',
      model: model.className,
    }))

    return [{
      name: moduleName,
      icon: this.detectIcon(moduleCode.toLowerCase()) || 'layout-grid',
      children,
    }]
  }

  // ─── Complexity Assessment ───────────────────────────────────

  private static assessComplexity(
    models: ModelRecommendation[],
    workflows: WorkflowRecommendation[],
    descLower: string
  ): 'simple' | 'moderate' | 'complex' {
    let score = 0

    // Model count
    score += models.length * 2

    // Total field count
    const totalFields = models.reduce((sum, m) => sum + m.fields.length, 0)
    score += Math.floor(totalFields / 5)

    // Workflow count
    score += workflows.length * 3

    // Relationship count (foreign key references)
    const refCount = models.reduce(
      (sum, m) => sum + m.fields.filter(f => f.reference).length,
      0
    )
    score += refCount

    // Complexity keywords
    const complexKeywords = ['multi-tenant', 'multi-currency', 'real-time', 'websocket', 'api integration', 'automation', 'batch', 'scheduling', 'notification']
    for (const kw of complexKeywords) {
      if (descLower.includes(kw)) score += 3
    }

    if (score <= 10) return 'simple'
    if (score <= 25) return 'moderate'
    return 'complex'
  }

  // ─── Utility Methods ─────────────────────────────────────────

  private static extractModuleCode(descLower: string): string {
    // Try to extract a module name from the description
    const codePatterns = [
      /(?:module|app)\s+(?:called|named)\s+["']?(\w[\w-]*)["']?/i,
      /(?:build|create|make)\s+(?:a\s+)?(\w[\w-]*?)\s+(?:module|app|system)/i,
      /(\w[\w-]*?)\s+(?:management|tracking|system|platform)/i,
    ]

    for (const pattern of codePatterns) {
      const match = descLower.match(pattern)
      if (match && match[1]) {
        const code = match[1].toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
        if (code.length >= 2 && code.length <= 30) {
          return code
        }
      }
    }

    // Fallback: use the first matched domain keyword
    for (const domain of DOMAIN_PATTERNS) {
      for (const keyword of domain.keywords) {
        if (descLower.includes(keyword) && keyword.length <= 20 && !keyword.includes(' ')) {
          return keyword.replace(/[^a-z0-9]/g, '')
        }
      }
    }

    return 'custom'
  }

  private static detectIcon(descLower: string): string | null {
    for (const [icon, keywords] of Object.entries(ICON_KEYWORDS)) {
      for (const keyword of keywords) {
        if (descLower.includes(keyword)) {
          return icon
        }
      }
    }
    return null
  }

  private static generateModuleDescription(descLower: string, models: ModelRecommendation[]): string {
    if (models.length === 0) {
      return 'Custom module'
    }

    const modelNames = models.slice(0, 3).map(m => m.name)
    const suffix = models.length > 3 ? ` and ${models.length - 3} more` : ''
    return `Manages ${modelNames.join(', ')}${suffix}`
  }
}
