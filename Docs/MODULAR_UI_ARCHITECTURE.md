# Modular UI Architecture

## Core UI Philosophy
**Every UI element is a module** - Base components compose into features, features into modules, modules into apps

## UI Module System Architecture

### 1. Base Layer (Foundation)

```typescript
// packages/ui-core/src/primitives/
export const UICore = {
  // Atomic Components (Cannot be broken down further)
  primitives: {
    Button: BaseButton,
    Input: BaseInput,
    Select: BaseSelect,
    Checkbox: BaseCheckbox,
    Radio: BaseRadio,
    Switch: BaseSwitch,
    Label: BaseLabel,
    Text: BaseText,
    Icon: BaseIcon,
    Spinner: BaseSpinner,
    Avatar: BaseAvatar,
    Badge: BaseBadge,
  },

  // Layout Primitives
  layout: {
    Box: BaseBox,
    Flex: BaseFlex,
    Grid: BaseGrid,
    Stack: BaseStack,
    Container: BaseContainer,
    Divider: BaseDivider,
    Spacer: BaseSpacer,
  },

  // Style System
  styles: {
    colors: ColorTokens,
    spacing: SpacingScale,
    typography: TypographyScale,
    shadows: ShadowScale,
    radii: RadiusScale,
    breakpoints: Breakpoints,
  }
}
```

### 2. Component Layer (Building Blocks)

```typescript
// packages/ui-components/src/
export const UIComponents = {
  // Composite Components (Built from primitives)
  forms: {
    TextField: ComposeTextField,         // Input + Label + Error
    SelectField: ComposeSelectField,     // Select + Label + Error
    DatePicker: ComposeDatePicker,       // Input + Calendar
    TimePicker: ComposeTimePicker,       // Input + Time selector
    FileUpload: ComposeFileUpload,       // Input + Drag & Drop
    RichTextEditor: ComposeRichText,     // Toolbar + Editor
    FormGroup: ComposeFormGroup,         // Label + Input + Helper
  },

  feedback: {
    Alert: ComposeAlert,                 // Icon + Text + Close
    Toast: ComposeToast,                 // Alert + Auto-dismiss
    Modal: ComposeModal,                 // Overlay + Content + Actions
    Drawer: ComposeDrawer,               // Slide panel
    Tooltip: ComposeTooltip,            // Hover content
    Popover: ComposePopover,             // Click content
    Progress: ComposeProgress,           // Bar/Circle progress
  },

  navigation: {
    Menu: ComposeMenu,                   // List + Items
    Tabs: ComposeTabs,                   // Tab list + Panels
    Breadcrumb: ComposeBreadcrumb,       // Path navigation
    Pagination: ComposePagination,       // Page navigation
    Stepper: ComposeStepper,            // Step indicator
    Sidebar: ComposeSidebar,            // Collapsible nav
  },

  data: {
    Table: ComposeTable,                 // Header + Body + Footer
    DataGrid: ComposeDataGrid,          // Advanced table
    List: ComposeList,                  // Item list
    Card: ComposeCard,                  // Content container
    Stat: ComposeStat,                  // Number display
    Chart: ComposeChart,                // Data visualization
  }
}
```

### 3. Feature Layer (Business Components)

```typescript
// packages/ui-features/src/
export const UIFeatures = {
  // Domain-specific components
  financial: {
    InvoiceForm: FinancialInvoiceForm,
    PaymentCard: FinancialPaymentCard,
    TransactionList: FinancialTransactionList,
    AccountSelector: FinancialAccountSelector,
    CurrencyInput: FinancialCurrencyInput,
    TaxCalculator: FinancialTaxCalculator,
  },

  inventory: {
    ProductCard: InventoryProductCard,
    StockIndicator: InventoryStockIndicator,
    WarehouseMap: InventoryWarehouseMap,
    BarcodeScanner: InventoryBarcodeScanner,
    StockMovement: InventoryStockMovement,
  },

  crm: {
    ContactCard: CRMContactCard,
    LeadPipeline: CRMLeadPipeline,
    ActivityTimeline: CRMActivityTimeline,
    CustomerProfile: CRMCustomerProfile,
    InteractionLog: CRMInteractionLog,
  },

  // Shared business features
  shared: {
    SearchBar: SharedSearchBar,
    FilterPanel: SharedFilterPanel,
    ExportDialog: SharedExportDialog,
    ImportWizard: SharedImportWizard,
    AuditLog: SharedAuditLog,
    CommentThread: SharedCommentThread,
  }
}
```

### 4. Layout Layer (Application Shells)

```typescript
// packages/ui-layouts/src/
export const UILayouts = {
  // Base layouts that modules extend
  shells: {
    DashboardShell: {
      sidebar: true,
      header: true,
      footer: false,
      slots: ['nav', 'main', 'aside']
    },

    FormShell: {
      sidebar: false,
      header: true,
      footer: true,
      slots: ['header', 'form', 'actions']
    },

    ReportShell: {
      sidebar: true,
      header: true,
      footer: false,
      slots: ['filters', 'content', 'export']
    },

    WizardShell: {
      sidebar: false,
      header: true,
      footer: true,
      slots: ['steps', 'content', 'navigation']
    }
  },

  // Layout components
  components: {
    AppHeader: LayoutAppHeader,
    AppSidebar: LayoutAppSidebar,
    AppFooter: LayoutAppFooter,
    PageHeader: LayoutPageHeader,
    ContentArea: LayoutContentArea,
  }
}
```

## Module UI Registration System

### Module UI Definition

```typescript
// modules/financial/src/ui/index.ts
export const FinancialUI: UIModule = {
  id: '@tedred/financial-ui',
  name: 'Financial UI Module',

  // Register routes
  routes: [
    {
      path: '/finance/dashboard',
      component: lazy(() => import('./pages/Dashboard')),
      layout: 'DashboardShell',
      permissions: ['finance.view']
    },
    {
      path: '/finance/invoices',
      component: lazy(() => import('./pages/Invoices')),
      layout: 'DashboardShell',
      permissions: ['invoice.view']
    }
  ],

  // Register menu items
  navigation: [
    {
      id: 'finance',
      label: 'Finance',
      icon: 'DollarSign',
      children: [
        { path: '/finance/dashboard', label: 'Dashboard' },
        { path: '/finance/invoices', label: 'Invoices' },
        { path: '/finance/payments', label: 'Payments' }
      ]
    }
  ],

  // Register widgets (can be placed in dashboards)
  widgets: [
    {
      id: 'revenue-chart',
      component: RevenueChart,
      sizes: ['small', 'medium', 'large'],
      permissions: ['finance.view']
    },
    {
      id: 'pending-invoices',
      component: PendingInvoicesList,
      sizes: ['medium', 'large'],
      permissions: ['invoice.view']
    }
  ],

  // Register custom components
  components: {
    InvoiceForm,
    PaymentModal,
    TransactionTable,
    AccountSelector
  },

  // Register hooks for other modules
  hooks: {
    'dashboard.widgets': (widgets) => {
      widgets.push('revenue-chart', 'pending-invoices')
      return widgets
    },
    'customer.profile.tabs': (tabs) => {
      tabs.push({
        id: 'financial',
        label: 'Financial',
        component: CustomerFinancialTab
      })
      return tabs
    }
  }
}
```

## Dynamic UI Composition

### 1. Runtime Module Loading

```typescript
// apps/web/src/core/module-loader.ts
export class UIModuleLoader {
  private modules = new Map<string, UIModule>()
  private routes: Route[] = []
  private navigation: NavItem[] = []
  private widgets = new Map<string, Widget>()

  async loadModule(moduleId: string) {
    // Dynamic import
    const module = await import(`@tedred/modules/${moduleId}`)

    // Register module
    this.modules.set(moduleId, module.ui)

    // Merge routes
    this.routes.push(...module.ui.routes)

    // Merge navigation
    this.navigation = this.mergeNavigation(module.ui.navigation)

    // Register widgets
    module.ui.widgets.forEach(widget => {
      this.widgets.set(widget.id, widget)
    })

    // Run hooks
    this.runHooks(module.ui.hooks)
  }

  getRoutes() {
    return this.routes.filter(route =>
      this.hasPermission(route.permissions)
    )
  }

  getNavigation() {
    return this.filterNavigation(this.navigation)
  }

  getWidget(id: string) {
    return this.widgets.get(id)
  }
}
```

### 2. Component Registry

```typescript
// packages/ui-core/src/registry.ts
export class ComponentRegistry {
  private components = new Map<string, React.ComponentType>()
  private themes = new Map<string, Theme>()

  // Register component globally
  register(name: string, component: React.ComponentType) {
    this.components.set(name, component)
  }

  // Get component by name
  get(name: string): React.ComponentType {
    const component = this.components.get(name)
    if (!component) {
      return () => <div>Component {name} not found</div>
    }
    return component
  }

  // Register theme
  registerTheme(name: string, theme: Theme) {
    this.themes.set(name, theme)
  }

  // Override component
  override(name: string, component: React.ComponentType) {
    this.components.set(name, component)
  }
}

// Global registry instance
export const UIRegistry = new ComponentRegistry()
```

### 3. Dynamic Form Builder

```typescript
// packages/ui-forms/src/form-builder.ts
export class FormBuilder {
  private fields: FormField[] = []

  static fromSchema(schema: FormSchema): ReactElement {
    return (
      <DynamicForm
        fields={schema.fields.map(field => ({
          type: field.type,
          name: field.name,
          label: field.label,
          component: UIRegistry.get(`Field.${field.type}`),
          validation: field.validation,
          props: field.props
        }))}
      />
    )
  }

  addField(field: FormField) {
    this.fields.push(field)
    return this
  }

  build(): ReactElement {
    return <DynamicForm fields={this.fields} />
  }
}
```

## Theme System

### 1. Base Theme Definition

```typescript
// packages/ui-core/src/theme/base.ts
export const BaseTheme = {
  colors: {
    primary: {
      50: '#eff6ff',
      500: '#3b82f6',
      900: '#1e3a8a'
    },
    gray: {
      50: '#f9fafb',
      500: '#6b7280',
      900: '#111827'
    }
  },

  components: {
    Button: {
      base: 'px-4 py-2 rounded-md font-medium',
      variants: {
        primary: 'bg-primary-500 text-white',
        secondary: 'bg-gray-200 text-gray-900',
        ghost: 'bg-transparent hover:bg-gray-100'
      }
    },
    Input: {
      base: 'w-full px-3 py-2 border rounded-md',
      variants: {
        default: 'border-gray-300',
        error: 'border-red-500'
      }
    }
  }
}
```

### 2. Module Theme Extensions

```typescript
// modules/financial/src/theme/index.ts
export const FinancialTheme = {
  extends: BaseTheme,

  colors: {
    ...BaseTheme.colors,
    success: {
      500: '#10b981'
    },
    danger: {
      500: '#ef4444'
    }
  },

  components: {
    ...BaseTheme.components,
    InvoiceCard: {
      base: 'p-4 border rounded-lg',
      variants: {
        paid: 'border-green-500 bg-green-50',
        pending: 'border-yellow-500 bg-yellow-50',
        overdue: 'border-red-500 bg-red-50'
      }
    }
  }
}
```

## UI Module Communication

### 1. Event Bus for UI

```typescript
// packages/ui-core/src/events.ts
export class UIEventBus {
  private events = new Map<string, Set<Handler>>()

  on(event: string, handler: Handler) {
    if (!this.events.has(event)) {
      this.events.set(event, new Set())
    }
    this.events.get(event)!.add(handler)
  }

  emit(event: string, data?: any) {
    const handlers = this.events.get(event)
    if (handlers) {
      handlers.forEach(handler => handler(data))
    }
  }

  // Cross-module communication
  broadcast(channel: string, message: any) {
    this.emit(`broadcast:${channel}`, message)
  }
}

// Usage in modules
UIEventBus.on('invoice:created', (invoice) => {
  // Update UI components
  refreshDashboard()
  showNotification('Invoice created')
})
```

### 2. Shared State Management

```typescript
// packages/ui-core/src/state.ts
export const createModuleStore = <T>(name: string) => {
  return create<T>((set, get) => ({
    // Module-specific state
    ...initialState,

    // Shared actions
    subscribe: (listener: Listener) => {
      UIEventBus.on(`${name}:changed`, listener)
    },

    broadcast: (data: any) => {
      UIEventBus.emit(`${name}:changed`, data)
    }
  }))
}

// Module usage
export const useFinancialStore = createModuleStore('financial')
```

## Micro-Frontend Architecture

### 1. Module Federation Setup

```typescript
// webpack.config.js for module federation
module.exports = {
  plugins: [
    new ModuleFederationPlugin({
      name: 'financial',
      filename: 'remoteEntry.js',
      exposes: {
        './Module': './src/index',
        './InvoiceForm': './src/components/InvoiceForm',
        './PaymentModal': './src/components/PaymentModal'
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
        '@tedred/ui-core': { singleton: true }
      }
    })
  ]
}
```

### 2. Remote Module Loading

```typescript
// apps/web/src/core/remote-loader.ts
export class RemoteModuleLoader {
  async load(moduleName: string, url: string) {
    // Load remote module
    const container = await this.loadRemoteContainer(url)

    // Initialize module
    await container.init(__webpack_share_scopes__.default)

    // Get module factory
    const factory = await container.get('./Module')

    // Create module instance
    const Module = factory()

    // Register with UI system
    UIRegistry.register(moduleName, Module)

    return Module
  }

  private async loadRemoteContainer(url: string) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = url
      script.onload = () => resolve(window[moduleName])
      script.onerror = reject
      document.head.appendChild(script)
    })
  }
}
```

## Responsive & Adaptive UI

### 1. Responsive System

```typescript
// packages/ui-core/src/responsive.ts
export const ResponsiveProvider: React.FC = ({ children }) => {
  const [viewport, setViewport] = useState(getViewport())

  useEffect(() => {
    const handler = () => setViewport(getViewport())
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])

  return (
    <ResponsiveContext.Provider value={viewport}>
      {children}
    </ResponsiveContext.Provider>
  )
}

export function useResponsive() {
  const viewport = useContext(ResponsiveContext)

  return {
    isMobile: viewport.width < 768,
    isTablet: viewport.width >= 768 && viewport.width < 1024,
    isDesktop: viewport.width >= 1024,
    viewport
  }
}
```

### 2. Adaptive Components

```typescript
// Adaptive component that changes based on device
export const AdaptiveDataView: React.FC<DataViewProps> = ({ data }) => {
  const { isMobile, isTablet } = useResponsive()

  if (isMobile) {
    return <CardList data={data} />
  }

  if (isTablet) {
    return <GridView data={data} columns={2} />
  }

  return <DataTable data={data} />
}
```

## Performance Optimization

### 1. Lazy Loading

```typescript
// Lazy load modules and components
const FinancialModule = lazy(() =>
  import(/* webpackChunkName: "financial" */ '@tedred/financial')
)

const InvoiceForm = lazy(() =>
  import(/* webpackChunkName: "invoice-form" */ './InvoiceForm')
)
```

### 2. Virtual Scrolling

```typescript
// For large lists
export const VirtualList: React.FC<VirtualListProps> = ({ items }) => {
  return (
    <VirtualScroller
      items={items}
      itemHeight={50}
      renderItem={(item) => <ListItem {...item} />}
    />
  )
}
```

### 3. Memoization

```typescript
// Optimize re-renders
export const ExpensiveComponent = memo(({ data }) => {
  const processedData = useMemo(() =>
    expensiveOperation(data), [data]
  )

  return <DataView data={processedData} />
})
```

## Module UI Configuration

```typescript
// modules/financial/module.config.ts
export const config: ModuleConfig = {
  ui: {
    // Enable/disable features
    features: {
      dashboard: true,
      reports: true,
      charts: true
    },

    // Permissions required
    permissions: {
      view: 'financial.view',
      create: 'financial.create',
      edit: 'financial.edit',
      delete: 'financial.delete'
    },

    // Customization options
    customization: {
      theme: 'professional',
      layout: 'sidebar',
      density: 'comfortable'
    },

    // Module dependencies
    dependencies: [
      '@tedred/ui-core',
      '@tedred/ui-components',
      '@tedred/ui-charts'
    ]
  }
}
```