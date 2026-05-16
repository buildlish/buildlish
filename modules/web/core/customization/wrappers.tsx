/**
 * Declarative wrapper recipes — converts a WrapperRecipe (from a manifest)
 * into a HOC that ComponentRegistry.extend() understands.
 *
 * New recipes can be added by calling registerWrapperRecipe().
 */
import { ComponentType } from 'react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import type { WrapperRecipe } from './types'

type WrapperFactory = (recipe: any) => (Original: ComponentType<any>) => ComponentType<any>

const BANNER_VARIANT_CLASSES: Record<string, string> = {
  info:        'bg-info/10 text-info border-info/30',
  success:     'bg-success/10 text-success border-success/30',
  warning:     'bg-warning/10 text-warning border-warning/30',
  destructive: 'bg-destructive/10 text-destructive border-destructive/30',
}

const builtInRecipes: Record<string, WrapperFactory> = {
  // ─── banner ──────────────────────────────────────────────
  banner: (recipe: Extract<WrapperRecipe, { type: 'banner' }>) => (Original) => {
    const variantClass = BANNER_VARIANT_CLASSES[recipe.variant || 'info']
    const Banner = () => (
      <div className={`rounded-md border px-3 py-2 text-xs ${variantClass}`}>
        {recipe.message}
      </div>
    )
    const Wrapped: ComponentType<any> = (props) => (
      <div className="flex flex-col gap-2">
        {recipe.position !== 'bottom' && <Banner />}
        <Original {...props} />
        {recipe.position === 'bottom' && <Banner />}
      </div>
    )
    Wrapped.displayName = `Banner(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── tooltip ─────────────────────────────────────────────
  tooltip: (recipe: Extract<WrapperRecipe, { type: 'tooltip' }>) => (Original) => {
    const Wrapped: ComponentType<any> = (props) => (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Original {...props} />
            </span>
          </TooltipTrigger>
          <TooltipContent side={recipe.side || 'top'}>
            {recipe.text}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
    Wrapped.displayName = `Tooltip(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── badge ───────────────────────────────────────────────
  badge: (recipe: Extract<WrapperRecipe, { type: 'badge' }>) => (Original) => {
    const Wrapped: ComponentType<any> = (props) => (
      <div className="relative inline-block">
        <Original {...props} />
        <Badge
          variant={recipe.variant || 'default'}
          className="absolute -top-1 -end-1 text-[10px] h-4 px-1"
        >
          {recipe.label}
        </Badge>
      </div>
    )
    Wrapped.displayName = `Badge(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── padding ─────────────────────────────────────────────
  padding: (recipe: Extract<WrapperRecipe, { type: 'padding' }>) => (Original) => {
    const Wrapped: ComponentType<any> = (props) => (
      <div style={{ padding: recipe.value }}>
        <Original {...props} />
      </div>
    )
    Wrapped.displayName = `Padding(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── card ────────────────────────────────────────────────
  card: (recipe: Extract<WrapperRecipe, { type: 'card' }>) => (Original) => {
    const Wrapped: ComponentType<any> = (props) => (
      <Card>
        {(recipe.title || recipe.description) && (
          <CardHeader>
            {recipe.title && <CardTitle>{recipe.title}</CardTitle>}
            {recipe.description && <CardDescription>{recipe.description}</CardDescription>}
          </CardHeader>
        )}
        <CardContent>
          <Original {...props} />
        </CardContent>
      </Card>
    )
    Wrapped.displayName = `Card(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── conditional ─────────────────────────────────────────
  // Renders the component only when `when` expression evaluates truthy.
  // The expression has access to the incoming `props` object.
  conditional: (recipe: Extract<WrapperRecipe, { type: 'conditional' }>) => (Original) => {
    let evaluator: (props: any) => boolean
    try {
      // eslint-disable-next-line @typescript-eslint/no-implied-eval, no-new-func
      const fn = new Function('props', `return Boolean(${recipe.when})`)
      evaluator = (p) => {
        try { return !!fn(p) } catch { return true }
      }
    } catch {
      evaluator = () => true
    }
    const Wrapped: ComponentType<any> = (props) =>
      evaluator(props) ? <Original {...props} /> : null
    Wrapped.displayName = `Conditional(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── wrapElement — wrap in arbitrary tag with className ──
  wrapElement: (recipe: Extract<WrapperRecipe, { type: 'wrapElement' }>) => (Original) => {
    const Wrapped: ComponentType<any> = (props) => {
      const Tag: any = recipe.tag
      return (
        <Tag className={recipe.className}>
          <Original {...props} />
        </Tag>
      )
    }
    Wrapped.displayName = `Wrap-${String(recipe.tag)}(${Original.displayName || Original.name || 'Component'})`
    return Wrapped
  },

  // ─── custom — externally registered wrapper recipe ───────
  custom: (recipe: Extract<WrapperRecipe, { type: 'custom' }>) => (Original) => {
    const factory = wrapperRecipeRegistry.get(recipe.wrapperId)
    if (!factory) {
      const Missing: ComponentType<any> = (props) => <Original {...props} />
      Missing.displayName = `MissingCustom(${recipe.wrapperId})`
      return Missing
    }
    return factory(recipe.props || {})(Original)
  },
}

const wrapperRecipeRegistry = new Map<string, WrapperFactory>(
  Object.entries(builtInRecipes),
)

/**
 * Register a new wrapper recipe by name. Modules can extend the set of
 * wrappers users can pick from in the CustomizationPanel.
 */
export function registerWrapperRecipe(id: string, factory: WrapperFactory): void {
  wrapperRecipeRegistry.set(id, factory)
}

export function listWrapperRecipes(): string[] {
  return Array.from(wrapperRecipeRegistry.keys())
}

/**
 * Build a HOC from a WrapperRecipe.
 */
export function buildWrapper(
  recipe: WrapperRecipe,
): (Original: ComponentType<any>) => ComponentType<any> {
  const factory = wrapperRecipeRegistry.get(recipe.type)
  if (!factory) {
    return (Original) => Original
  }
  return factory(recipe)
}
