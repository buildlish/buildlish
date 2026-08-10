/**
 * Register the built-in home widgets + the default layout.
 *
 * Called once from bootstrap so any module that loads later can extend
 * or replace what ships here:
 *
 *   HomeRegistry.register('mycorp.kpi', KpiWidget, { label: 'KPI' })
 *   HomeRegistry.setDefaultLayout([
 *     { widget: 'home.hero' },
 *     { widget: 'home.quick_actions' },
 *     { widget: 'mycorp.kpi', span: 'full' },
 *     { widget: 'home.bento_categories' },
 *   ])
 *
 * Per-user customisation is one localStorage entry away (see
 * HomeRegistry.saveLayout / loadLayout). DB-backed layouts will plug
 * into the same API later.
 */
import { HomeRegistry } from '@/core/HomeRegistry'
import { HeroWidget } from './widgets/HeroWidget'
import { QuickActionsWidget } from './widgets/QuickActionsWidget'
import { BentoCategoriesWidget } from './widgets/BentoCategoriesWidget'
import { AIChatWidget } from './widgets/AIChatWidget'
import { RecentAppsWidget } from './widgets/RecentAppsWidget'

let registered = false

export function registerHomeBuiltins(): void {
  if (registered) return
  registered = true

  HomeRegistry.register({
    code: 'home.hero',
    component: HeroWidget,
    label: 'Hero',
    description: 'Greeting, brand headline, and the ⌘K command bar.',
    defaultSpan: 'full',
    icon: 'sparkles',
  })

  HomeRegistry.register({
    code: 'home.quick_actions',
    component: QuickActionsWidget,
    label: 'Quick actions',
    description: 'Chips for common create flows. Auto-picks installed apps.',
    defaultSpan: 'full',
    icon: 'zap',
  })

  HomeRegistry.register({
    code: 'home.recent_apps',
    component: RecentAppsWidget,
    label: 'Recent apps',
    description: 'Apps opened recently (per-device).',
    defaultSpan: 'full',
    icon: 'clock',
  })

  HomeRegistry.register({
    code: 'home.ai_chat',
    component: AIChatWidget,
    label: 'Ask AI',
    description: 'Inline ComposerChat — Mosaic UI streams back in-line.',
    defaultSpan: 'full',
    icon: 'sparkles',
  })

  HomeRegistry.register({
    code: 'home.bento_categories',
    component: BentoCategoriesWidget,
    label: 'Bento workspace',
    description: 'Non-uniform grid of app categories. Hero tile, hover-reveal.',
    defaultSpan: 'full',
    icon: 'layout-grid',
  })

  // The inline "Ask AI" widget moved out of the home and into the
  // AssistantPanel (modules/ai) — a Claude/Bolt-style side panel that
  // lives globally in the shell, not inside a home card. The widget
  // stays registered above so any tenant who customised their layout
  // to include it still works, but the default layout no longer
  // surfaces it.
  // `home.quick_actions` is intentionally NOT in the default layout —
  // it's opt-in via per-tenant config (`apps: ['code1', 'code2']`).
  // Surfacing it by default required a hardcoded shortlist
  // (Contacts/Products/Accounting), which read as broken stock chrome
  // when those apps weren't installed.
  HomeRegistry.setDefaultLayout([
    { widget: 'home.hero' },
    { widget: 'home.recent_apps' },
    { widget: 'home.bento_categories' },
  ])
}
