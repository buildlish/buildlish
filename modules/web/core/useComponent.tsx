import React, { useMemo, ComponentType, Component } from 'react'
import { ComponentRegistry, type ResolveContext } from './ComponentRegistry'
import { PropsOverrideRegistry } from './customization/PropsOverrideRegistry'

// ── Error Boundary ────────────────────────────────────────────────────

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

interface ComponentErrorBoundaryProps {
  componentKey: string
  fallback?: React.ReactNode
  children: React.ReactNode
}

class ComponentErrorBoundary extends Component<ComponentErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ComponentRegistry] Error in "${this.props.componentKey}":`, error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <strong>Component error</strong> in <code>{this.props.componentKey}</code>
          {this.state.error && <p className="mt-1 opacity-70">{this.state.error.message}</p>}
        </div>
      )
    }
    return this.props.children
  }
}

// ── Studio-aware wrapper — wraps component in error boundary + studio attributes ──

function withStudioBoundary<P>(
  Comp: ComponentType<P>,
  key: string,
  context?: ResolveContext,
): ComponentType<P> {
  const Wrapped: React.FC<P> = (props) => {
    // Merge any props-override registered via the customization manifest.
    // Scoped overrides win over global overrides; explicit props always
    // win over registered overrides.
    const overrideProps = PropsOverrideRegistry.resolve(key, context?.model)
    const mergedProps = { ...overrideProps, ...(props as any) }
    return (
      <ComponentErrorBoundary componentKey={key}>
        <div
          data-studio-id={`component:${key}${context?.model ? `:${context.model}` : ''}`}
          data-studio-type="component"
          data-component-key={key}
          data-model={context?.model || undefined}
          data-view-type={context?.viewType || undefined}
        >
          <Comp {...mergedProps} />
        </div>
      </ComponentErrorBoundary>
    )
  }
  Wrapped.displayName = `Studio(${Comp.displayName || Comp.name || key})`
  return Wrapped as ComponentType<P>
}



/**
 * React hook — resolve a component from the registry.
 * Wraps in an error boundary + studio data attributes so Studio Mode
 * can detect and select any component rendered through the registry.
 *
 * ```tsx
 * const ListViewComp = useComponent('view.list', { model: 'crm_leads' }, DefaultListView)
 * return <ListViewComp definition={def} token={token} />
 * ```
 */
export function useComponent<P = any>(
  key: string,
  context?: ResolveContext,
  fallback?: ComponentType<P>,
): ComponentType<P> | undefined {
  return useMemo(() => {
    const resolved = (ComponentRegistry.resolve(key, context) as ComponentType<P>) || fallback
    if (!resolved) return undefined
    return withStudioBoundary(resolved, key, context)
  }, [key, context?.model, context?.viewType, context?.viewId])
}

/**
 * Like useComponent but returns the raw component without error boundary or studio wrapper.
 * Use when you need full control or are wrapping manually.
 */
export function useComponentRaw<P = any>(
  key: string,
  context?: ResolveContext,
  fallback?: ComponentType<P>,
): ComponentType<P> | undefined {
  return useMemo(() => {
    return (ComponentRegistry.resolve(key, context) as ComponentType<P>) || fallback
  }, [key, context?.model, context?.viewType, context?.viewId])
}

/**
 * React hook — resolve all components injected into a named slot.
 *
 * ```tsx
 * const actions = useSlot('form.header.actions', { model: 'Company' })
 * return actions.map((Action, i) => <Action key={i} {...sharedProps} />)
 * ```
 */
export function useSlot(
  slotName: string,
  context?: ResolveContext,
): ComponentType<any>[] {
  return useMemo(() => {
    return ComponentRegistry.resolveSlot(slotName, context)
  }, [slotName, context?.model, context?.viewType, context?.viewId])
}

// ── Slot rendering props ───────────────────────────────────────────────

export interface SlotProps {
  /** The slot name to render (e.g., "form.header.actions") */
  name: string
  /** Resolve context (model, viewType, etc.) */
  context?: ResolveContext
  /** Props passed to each injected component */
  slotProps?: Record<string, any>
  /** Wrapper className around all slot children */
  className?: string
  /** Render nothing if slot is empty (default: true) */
  hideEmpty?: boolean
  /** Custom wrapper element (default: React.Fragment when no className, div when className) */
  as?: React.ElementType
}

/**
 * <Slot> component — renders all components registered for a named slot.
 * Each injected component is wrapped in an error boundary.
 * All slots are auto-detectable by Studio Mode.
 */
export const Slot: React.FC<SlotProps> = ({
  name,
  context,
  slotProps = {},
  className,
  hideEmpty = true,
  as,
}) => {
  const components = useSlot(name, context)

  // Studio attributes — always present so Studio can detect all slots
  const studioAttrs = {
    'data-studio-id': `slot:${name}`,
    'data-studio-type': 'slot' as const,
    'data-slot': name,
  }

  if (components.length === 0 && hideEmpty) {
    // Render invisible placeholder so Studio can still detect empty slots
    return <div {...studioAttrs} className="min-h-0" />
  }

  const children = components.map((Comp, i) => (
    <ComponentErrorBoundary key={`${name}-${i}`} componentKey={`${name}[${i}]`}>
      <Comp {...slotProps} />
    </ComponentErrorBoundary>
  ))

  if (as) {
    const Wrapper = as
    return <Wrapper className={className} {...studioAttrs}>{children}</Wrapper>
  }

  if (className) {
    return <div className={className} {...studioAttrs}>{children}</div>
  }

  return <div {...studioAttrs}>{children}</div>
}

/**
 * <DynamicComponent> — resolves and renders a component from the registry.
 * Automatically wraps with studio data attributes for Studio Mode detection.
 *
 * ```tsx
 * <DynamicComponent
 *   componentKey="view.form.header"
 *   context={{ model: 'CrmLead' }}
 *   fallback={<DefaultFormHeader />}
 *   token={token}
 *   recordId={id}
 * />
 * ```
 */
export const DynamicComponent: React.FC<{
  componentKey: string
  context?: ResolveContext
  fallback?: React.ReactNode
  [key: string]: any
}> = ({ componentKey, context, fallback, ...props }) => {
  const Comp = useComponent(componentKey, context)

  if (!Comp) {
    return fallback ? <>{fallback}</> : null
  }

  return <Comp {...props} />
}

// Re-export for convenience
export { ComponentErrorBoundary }
