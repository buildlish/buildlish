# UI Inheritance & Override System

## Core Concept
**Every UI component can be inherited, extended, and overridden** - Not like Odoo's XML templates, but using modern React/TypeScript composition with full type safety.

## Inheritance Architecture

### 1. Base Component Definition

```typescript
// packages/ui-core/src/base/BaseComponent.tsx
export interface ComponentMeta {
  id: string
  version: string
  extends?: string
  overrides?: string[]
  slots?: Record<string, React.ComponentType>
  styles?: StyleOverrides
  behaviors?: BehaviorOverrides
}

export abstract class BaseUIComponent<P = {}> {
  static meta: ComponentMeta

  // Slots that can be replaced
  protected slots: Map<string, React.ComponentType> = new Map()

  // Styles that can be overridden
  protected styles: StyleSheet = {}

  // Behaviors that can be modified
  protected behaviors: BehaviorMap = {}

  // Allow child classes to override render logic
  protected renderContent(props: P): React.ReactElement {
    return null
  }

  // Final render with inheritance chain
  render(props: P): React.ReactElement {
    return this.applyInheritance(
      this.renderContent(props)
    )
  }

  // Override any part of the component
  override<K extends keyof this>(key: K, value: this[K]): this {
    this[key] = value
    return this
  }

  // Extend with new functionality
  extend(extensions: Partial<this>): this {
    Object.assign(this, extensions)
    return this
  }

  // Replace a slot
  replaceSlot(slotName: string, component: React.ComponentType): this {
    this.slots.set(slotName, component)
    return this
  }
}
```

### 2. Inheritance Chain System

```typescript
// packages/ui-core/src/inheritance/InheritanceChain.ts
export class UIInheritanceChain {
  private chain: Map<string, ComponentClass[]> = new Map()
  private overrides: Map<string, Override[]> = new Map()

  // Register a component inheritance
  inherit(childId: string, parentId: string, overrides?: Partial<Component>) {
    const parent = this.getComponent(parentId)
    const child = class extends parent {
      static meta = {
        ...parent.meta,
        id: childId,
        extends: parentId
      }

      // Apply overrides
      constructor() {
        super()
        if (overrides) {
          Object.assign(this, overrides)
        }
      }
    }

    this.registerComponent(childId, child)
    return child
  }

  // Override specific parts without inheritance
  override(componentId: string, override: Override) {
    if (!this.overrides.has(componentId)) {
      this.overrides.set(componentId, [])
    }
    this.overrides.get(componentId).push(override)
  }

  // Get final component with all overrides applied
  resolve(componentId: string): React.ComponentType {
    let component = this.getComponent(componentId)

    // Apply inheritance chain
    const ancestors = this.getAncestors(componentId)
    ancestors.forEach(ancestor => {
      component = this.mergeComponents(component, ancestor)
    })

    // Apply overrides
    const overrides = this.overrides.get(componentId) || []
    overrides.forEach(override => {
      component = this.applyOverride(component, override)
    })

    return component
  }
}
```

### 3. Practical Inheritance Examples

```typescript
// Base Invoice Form
export class BaseInvoiceForm extends BaseUIComponent {
  static meta = {
    id: 'base-invoice-form',
    version: '1.0.0',
    slots: {
      header: 'InvoiceHeader',
      items: 'InvoiceItems',
      footer: 'InvoiceFooter',
      actions: 'InvoiceActions'
    }
  }

  protected renderContent() {
    return (
      <Form>
        <Slot name="header" />
        <Slot name="items" />
        <Slot name="footer" />
        <Slot name="actions" />
      </Form>
    )
  }
}

// Client A wants different layout
export class ClientAInvoiceForm extends BaseInvoiceForm {
  static meta = {
    ...BaseInvoiceForm.meta,
    id: 'client-a-invoice-form',
    extends: 'base-invoice-form'
  }

  protected renderContent() {
    return (
      <TwoColumnLayout>
        <LeftColumn>
          <Slot name="header" />
          <Slot name="items" />
        </LeftColumn>
        <RightColumn>
          <Slot name="sidebar" component={CustomSidebar} />
          <Slot name="footer" />
          <Slot name="actions" />
        </RightColumn>
      </TwoColumnLayout>
    )
  }
}

// Client B wants additional fields
export class ClientBInvoiceForm extends BaseInvoiceForm {
  static meta = {
    ...BaseInvoiceForm.meta,
    id: 'client-b-invoice-form',
    extends: 'base-invoice-form'
  }

  protected renderContent() {
    const baseContent = super.renderContent()

    return (
      <>
        {baseContent}
        <AdditionalFields>
          <CustomField name="project" />
          <CustomField name="department" />
        </AdditionalFields>
      </>
    )
  }
}
```

## Dynamic Override System

### 1. Runtime Override Registration

```typescript
// packages/ui-core/src/overrides/OverrideManager.ts
export class UIOverrideManager {
  private overrides = new Map<string, OverrideConfig[]>()

  // Register an override at runtime
  registerOverride(config: OverrideConfig) {
    const { target, type, value } = config

    if (!this.overrides.has(target)) {
      this.overrides.set(target, [])
    }

    this.overrides.get(target).push(config)

    // Apply immediately if component is already rendered
    if (type === 'immediate') {
      this.applyImmediateOverride(target, value)
    }
  }

  // Override types
  overrideComponent(target: string, component: React.ComponentType) {
    this.registerOverride({
      target,
      type: 'component',
      value: component
    })
  }

  overrideStyle(target: string, styles: StyleOverride) {
    this.registerOverride({
      target,
      type: 'style',
      value: styles
    })
  }

  overrideBehavior(target: string, behavior: BehaviorOverride) {
    this.registerOverride({
      target,
      type: 'behavior',
      value: behavior
    })
  }

  overrideSlot(target: string, slotName: string, component: React.ComponentType) {
    this.registerOverride({
      target,
      type: 'slot',
      value: { slotName, component }
    })
  }
}

// Global override manager
export const UIOverrides = new UIOverrideManager()
```

### 2. Override Hooks

```typescript
// packages/ui-core/src/hooks/useOverride.ts
export function useOverride(componentId: string) {
  const [overrides, setOverrides] = useState<Override[]>([])

  useEffect(() => {
    // Listen for override changes
    const unsubscribe = UIOverrides.subscribe(componentId, (newOverrides) => {
      setOverrides(newOverrides)
    })

    return unsubscribe
  }, [componentId])

  return {
    overrides,
    applyOverride: (override: Override) => {
      UIOverrides.registerOverride({
        target: componentId,
        ...override
      })
    },
    removeOverride: (overrideId: string) => {
      UIOverrides.removeOverride(componentId, overrideId)
    }
  }
}

// Usage in component
export const InvoiceForm = () => {
  const { overrides } = useOverride('invoice-form')

  // Apply overrides to component
  const FinalForm = useMemo(() => {
    return applyOverrides(BaseInvoiceForm, overrides)
  }, [overrides])

  return <FinalForm />
}
```

### 3. Conditional Overrides

```typescript
// packages/ui-core/src/overrides/ConditionalOverride.ts
export class ConditionalOverride {
  constructor(
    private condition: () => boolean,
    private override: Override
  ) {}

  apply(component: React.ComponentType): React.ComponentType {
    if (this.condition()) {
      return applyOverride(component, this.override)
    }
    return component
  }
}

// Usage: Override based on user role
const adminOverride = new ConditionalOverride(
  () => user.role === 'admin',
  {
    type: 'slot',
    value: {
      slotName: 'actions',
      component: AdminActions
    }
  }
)

// Usage: Override based on feature flag
const betaOverride = new ConditionalOverride(
  () => featureFlags.has('new-ui'),
  {
    type: 'component',
    value: BetaInvoiceForm
  }
)
```

## Style Inheritance System

### 1. Cascading Styles

```typescript
// packages/ui-core/src/styles/StyleInheritance.ts
export class StyleInheritance {
  private styleChain: Map<string, StyleSheet[]> = new Map()

  inherit(childId: string, parentId: string, styles?: StyleSheet) {
    const parentStyles = this.getStyles(parentId)
    const childStyles = {
      ...parentStyles,
      ...styles
    }

    this.styleChain.set(childId, [parentStyles, childStyles])
    return childStyles
  }

  override(componentId: string, overrides: StyleOverride) {
    const current = this.getStyles(componentId)

    return {
      ...current,
      ...overrides,
      // Deep merge for nested styles
      ...(overrides.nested && {
        nested: deepMerge(current.nested, overrides.nested)
      })
    }
  }

  // Get computed styles with inheritance
  compute(componentId: string): ComputedStyles {
    const chain = this.styleChain.get(componentId) || []

    return chain.reduce((computed, styles) => {
      return mergeStyles(computed, styles)
    }, {} as ComputedStyles)
  }
}
```

### 2. Theme-based Style Override

```typescript
// packages/ui-core/src/styles/ThemeOverride.ts
export class ThemeOverride {
  constructor(private theme: Theme) {}

  override(component: string, variant?: string): StyleSheet {
    // Get base component styles
    const baseStyles = this.theme.components[component]?.base || {}

    // Get variant styles if specified
    const variantStyles = variant
      ? this.theme.components[component]?.variants?.[variant] || {}
      : {}

    // Merge with overrides
    const overrides = this.theme.overrides?.[component] || {}

    return {
      ...baseStyles,
      ...variantStyles,
      ...overrides
    }
  }
}

// Usage
const theme = {
  overrides: {
    InvoiceForm: {
      padding: '2rem',
      background: 'custom-gradient'
    }
  }
}
```

## Behavior Inheritance

### 1. Behavior Composition

```typescript
// packages/ui-core/src/behaviors/BehaviorComposition.ts
export interface Behavior<T = any> {
  name: string
  handler: (context: T) => void | Promise<void>
  priority?: number
  override?: boolean
}

export class BehaviorChain {
  private behaviors = new Map<string, Behavior[]>()

  add(componentId: string, behavior: Behavior) {
    if (!this.behaviors.has(componentId)) {
      this.behaviors.set(componentId, [])
    }

    const behaviors = this.behaviors.get(componentId)

    if (behavior.override) {
      // Replace existing behavior with same name
      const index = behaviors.findIndex(b => b.name === behavior.name)
      if (index >= 0) {
        behaviors[index] = behavior
      } else {
        behaviors.push(behavior)
      }
    } else {
      // Add to chain
      behaviors.push(behavior)
    }

    // Sort by priority
    behaviors.sort((a, b) => (b.priority || 0) - (a.priority || 0))
  }

  execute(componentId: string, context: any) {
    const behaviors = this.behaviors.get(componentId) || []

    return behaviors.reduce(async (chain, behavior) => {
      await chain
      await behavior.handler(context)
    }, Promise.resolve())
  }
}
```

### 2. Event Handler Override

```typescript
// Override event handlers
export class EventHandlerOverride {
  override(
    component: React.ComponentType,
    eventName: string,
    handler: EventHandler
  ): React.ComponentType {
    return (props: any) => {
      const overriddenProps = {
        ...props,
        [eventName]: (event: Event) => {
          // Call original handler first
          if (props[eventName]) {
            props[eventName](event)
          }

          // Then call override
          handler(event, props)
        }
      }

      return React.createElement(component, overriddenProps)
    }
  }

  replace(
    component: React.ComponentType,
    eventName: string,
    handler: EventHandler
  ): React.ComponentType {
    return (props: any) => {
      const overriddenProps = {
        ...props,
        [eventName]: handler
      }

      return React.createElement(component, overriddenProps)
    }
  }
}
```

## Module-Level UI Inheritance

### 1. Module UI Extension

```typescript
// Module can extend another module's UI
export class ModuleUIExtension {
  extends: string // Parent module ID
  overrides: Map<string, Override> = new Map()

  constructor(parentModuleId: string) {
    this.extends = parentModuleId
  }

  // Override a specific component from parent module
  overrideComponent(componentPath: string, override: Override) {
    this.overrides.set(componentPath, override)
  }

  // Add new routes to parent module
  addRoutes(routes: Route[]) {
    this.overrides.set('routes', {
      type: 'extend',
      value: routes
    })
  }

  // Modify navigation
  modifyNavigation(modifier: (nav: Navigation) => Navigation) {
    this.overrides.set('navigation', {
      type: 'transform',
      value: modifier
    })
  }
}

// Usage
const customFinanceModule = new ModuleUIExtension('@tedred/finance')

customFinanceModule.overrideComponent('InvoiceForm', {
  type: 'slot',
  value: {
    slotName: 'additionalFields',
    component: CustomFields
  }
})

customFinanceModule.addRoutes([
  {
    path: '/finance/custom-report',
    component: CustomReport
  }
])
```

### 2. Tenant-Specific Overrides

```typescript
// Different UI for different tenants/clients
export class TenantUIOverride {
  private tenantOverrides = new Map<string, Map<string, Override>>()

  registerTenantOverride(
    tenantId: string,
    componentId: string,
    override: Override
  ) {
    if (!this.tenantOverrides.has(tenantId)) {
      this.tenantOverrides.set(tenantId, new Map())
    }

    this.tenantOverrides.get(tenantId).set(componentId, override)
  }

  getTenantComponent(
    tenantId: string,
    componentId: string
  ): React.ComponentType {
    const baseComponent = UIRegistry.get(componentId)
    const override = this.tenantOverrides.get(tenantId)?.get(componentId)

    if (override) {
      return applyOverride(baseComponent, override)
    }

    return baseComponent
  }
}
```

## Override Priority System

```typescript
// Priority levels for overrides
export enum OverridePriority {
  BASE = 0,
  MODULE = 100,
  TENANT = 200,
  USER = 300,
  RUNTIME = 400
}

export class PriorityOverrideResolver {
  private overrides: PriorityOverride[] = []

  add(override: Override, priority: OverridePriority) {
    this.overrides.push({ ...override, priority })
    this.overrides.sort((a, b) => b.priority - a.priority)
  }

  resolve(componentId: string): React.ComponentType {
    let component = UIRegistry.get(componentId)

    // Apply overrides from lowest to highest priority
    this.overrides
      .filter(o => o.target === componentId)
      .reverse()
      .forEach(override => {
        component = applyOverride(component, override)
      })

    return component
  }
}
```

## Configuration-Based Override

```yaml
# ui-overrides.yaml
overrides:
  - target: InvoiceForm
    type: slot
    slot: header
    component: CustomInvoiceHeader

  - target: DataTable
    type: style
    styles:
      borderRadius: 8px
      boxShadow: custom

  - target: Dashboard
    type: layout
    layout: three-column

  - target: CustomerProfile
    condition: "user.role === 'vip'"
    type: component
    component: VIPCustomerProfile
```

## Benefits

1. **Complete Flexibility**: Any component can be modified without touching source code
2. **Type Safety**: Full TypeScript support with inheritance
3. **Runtime Changes**: Apply overrides without rebuilding
4. **Multi-tenancy**: Different UI for different clients
5. **Clean Architecture**: Original components remain untouched
6. **Composable**: Mix and match overrides as needed