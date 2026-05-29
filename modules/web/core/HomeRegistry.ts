/**
 * HomeRegistry — the home screen as a composable canvas of widgets.
 *
 * Anyone can register a widget. Anyone can decide which widgets the
 * home shows and in what order — via a layout config. The home itself
 * is just `layout.map(slot => Registry.get(slot.widget))`.
 *
 * Why a registry instead of a hardcoded JSX tree:
 *   • Third-party modules can ship their own widgets ("Sales pipeline",
 *     "Stripe MRR", "Active incidents") without touching core.
 *   • Each tenant / persona / surface can pick a different set, and
 *     reorder, resize, hide — same engine, different home.
 *   • Persisting a layout per user is just storing a small array of
 *     { widget, span, props } objects.
 *
 * Default widgets shipped with @buildlish/module-web:
 *   home.hero               — greeting + brand command bar + ⌘K
 *   home.quick_actions      — chips for common create flows
 *   home.bento_categories   — non-uniform grid of app category groups
 *   home.ai_chat            — inline ComposerChat (Mosaic responses)
 *   home.recent_apps        — apps you opened recently
 *
 * A third-party module can replace the bento with a custom dashboard:
 *
 *   HomeRegistry.register('mycorp.kpi_dashboard', KpiDashboard, {
 *     label: 'KPI dashboard',
 *     defaultSpan: 'full',
 *   })
 *
 *   HomeRegistry.setDefaultLayout([
 *     { widget: 'home.hero' },
 *     { widget: 'mycorp.kpi_dashboard', span: 'full' },
 *     { widget: 'home.bento_categories' },
 *   ])
 */
import type { ComponentType } from 'react'

export type WidgetSpan = 'auto' | 'half' | 'full'

export interface HomeWidgetMeta {
  /** Stable identifier, e.g. `home.bento_categories`. */
  code: string
  /** React component rendered for the widget. */
  component: ComponentType<HomeWidgetProps>
  /** Human-readable label shown in the customise panel. */
  label: string
  /** Short description for the customise panel / docs. */
  description?: string
  /** Default span when this widget appears in a layout. */
  defaultSpan?: WidgetSpan
  /** Lucide icon name for the customise panel chip. */
  icon?: string
}

export interface HomeWidgetProps {
  /** Auth token for any data fetching the widget needs. */
  token: string
  /** Widget-specific props from the layout slot. */
  config?: Record<string, any>
  /** Span the widget should render at (driven by layout). */
  span?: WidgetSpan
}

export interface HomeLayoutSlot {
  widget: string
  span?: WidgetSpan
  /** Override props for this instance. Merged with widget defaults. */
  config?: Record<string, any>
}

class _HomeRegistry {
  private widgets = new Map<string, HomeWidgetMeta>()
  private defaultLayout: HomeLayoutSlot[] = []

  /** Register a widget. Last registration wins. */
  register(meta: HomeWidgetMeta): void {
    this.widgets.set(meta.code, meta)
  }

  /** Look up a registered widget by code. */
  get(code: string): HomeWidgetMeta | undefined {
    return this.widgets.get(code)
  }

  /** All registered widgets (for the customise panel). */
  list(): HomeWidgetMeta[] {
    return Array.from(this.widgets.values())
  }

  /** Set the layout the launcher uses when no per-user override exists. */
  setDefaultLayout(layout: HomeLayoutSlot[]): void {
    this.defaultLayout = layout
  }

  /** Read the default layout. */
  getDefaultLayout(): HomeLayoutSlot[] {
    return [...this.defaultLayout]
  }

  /** Persist a per-user override (localStorage; later: server-side). */
  saveLayout(userId: string, layout: HomeLayoutSlot[]): void {
    try {
      localStorage.setItem(`home.layout.${userId}`, JSON.stringify(layout))
    } catch {
      // Storage quota / disabled — silently drop, just don't persist.
    }
  }

  /** Read a per-user override; falls back to the default layout. */
  loadLayout(userId: string | undefined): HomeLayoutSlot[] {
    if (!userId) return this.getDefaultLayout()
    try {
      const raw = localStorage.getItem(`home.layout.${userId}`)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length) return parsed
      }
    } catch {
      // Ignored — fall through to default.
    }
    return this.getDefaultLayout()
  }

  /** Clear a per-user override (revert to default). */
  resetLayout(userId: string): void {
    try { localStorage.removeItem(`home.layout.${userId}`) } catch {}
  }
}

export const HomeRegistry = new _HomeRegistry()
