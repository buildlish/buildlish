/**
 * Bootstrap — Auto-discovers module component overrides/extensions/slots,
 * registers built-in views and fields as defaults, and discovers widgets.
 *
 * Called once at app startup (main.tsx) BEFORE rendering.
 * Uses import.meta.glob({ eager: true }) so everything is synchronous.
 *
 * ## Auto-discovery conventions:
 *
 *   modules/<module>/components/overrides/<key>.tsx
 *   → export default Component
 *   → export const key = 'view.list'           (optional, inferred from filename)
 *   → export const scope = 'crm_leads'         (optional, model-scoped override)
 *   → export const priority = 20               (optional, default 10)
 *   → export const mode = 'override' | 'extend' | 'slot'  (default 'override')
 *
 * ## Examples:
 *
 *   modules/crm/components/overrides/view.form.tsx
 *     → Overrides FormView globally
 *
 *   modules/crm/components/overrides/lead_form_header.tsx
 *     → export const key = 'view.form.header'
 *     → export const scope = 'crm_leads'
 *     → Overrides form header only for crm_leads
 *
 *   modules/pos/components/overrides/form_sidebar_widget.tsx
 *     → export const key = 'slot.form.sidebar'
 *     → export const mode = 'slot'
 *     → Injects into the form sidebar slot
 */

import { ComponentRegistry } from './ComponentRegistry'
import { PersonaShellRegistry } from './PersonaShellRegistry'
import { registerBuiltinViewTypes } from './ViewKit'
import { registerBuiltinThemes } from './ThemeKit'
import { loadModelRegistry } from '../lib/modelRegistry'

// ── App-level component imports ──────────────────────────────────────
import { LoginView } from '../components/auth/LoginView'
import { OnboardingWizard } from '../components/auth/OnboardingWizard'
import { AppShell } from '../components/layout/AppShell'
import { AppLauncher } from '../components/layout/AppLauncher'
import { HomeShell } from '../components/home/HomeShell'
import { registerHomeBuiltins } from '../components/home/registerHomeBuiltins'
import { Navigation } from '../components/layout/Navigation'
import { PersonaDiagnosticShell } from '../components/layout/PersonaDiagnosticShell'

// ── Built-in view imports ────────────────────────────────────────────
import { ListView } from '../components/views/list/ListView'
import { FormView } from '../components/views/form/FormView'
import { KanbanView } from '../components/views/kanban/KanbanView'
import { CalendarView } from '../components/views/calendar/CalendarView'
import { DashboardView } from '../components/views/dashboard/DashboardView'
import { InsightsView } from '../components/views/dashboard/InsightsView'
import { TreeView } from '../components/views/tree/TreeView'
import { GanttView } from '../components/views/gantt/GanttView'
import { PivotView } from '../components/views/pivot/PivotView'
import { GalleryView } from '../components/views/gallery/GalleryView'
import { GraphView } from '../components/views/graph/GraphView'
import { MapView } from '../components/views/map/MapView'
import { TimelineView } from '../components/views/activity/TimelineView'
import { SearchView } from '../components/views/search/SearchView'
import { ReportView } from '../components/views/report/ReportView'
import { TableView } from '../components/views/table/TableView'
import { TimelineView as HTimelineView } from '../components/views/timeline/TimelineView'
import { DocView } from '../components/views/doc/DocView'
import { EmbedView } from '../components/views/embed/EmbedView'
import { HeatmapView } from '../components/views/heatmap/HeatmapView'
import { BoxView } from '../components/views/box/BoxView'
import { FunnelView } from '../components/views/funnel/FunnelView'
import { ChatView } from '../components/views/chat/ChatView'
import { StreamView } from '../components/views/stream/StreamView'
import { OrgChartView } from '../components/views/org_chart/OrgChartView'
import { WorkloadView } from '../components/views/workload/WorkloadView'
import { ModalView } from '../components/views/modal/ModalView'
import { SpreadsheetView } from '../components/views/spreadsheet/SpreadsheetView'
import { MindmapView } from '../components/views/mindmap/MindmapView'
import { WhiteboardView } from '../components/views/whiteboard/WhiteboardView'
import { UnsupportedView } from '../components/views/UnsupportedView'

// ── Built-in field imports ───────────────────────────────────────────
import {
  StringField, EmailField, PasswordField, BooleanField,
  SelectionField, TextField, NumberField, DateField,
  Many2OneField, PhoneField, UrlField, ColorField,
  SlugField, HtmlField, TimeField, MoneyField,
  JsonField, FileField, UuidField, One2ManyField,
  RatingField, Many2ManyField, SignatureField, DurationField,
  DynamicLinkField, TagField, BarcodeField, AddressField,
  ImageCropperField, PercentageField, ComputeField,
} from '../components/views/fields'

// ── Auto-discover module overrides (synchronous — eager glob) ────────

interface OverrideModule {
  default: any
  key?: string
  scope?: string
  priority?: number
  mode?: 'override' | 'extend' | 'slot'
}

/**
 * Register app-level components as defaults.
 * These are the top-level building blocks: login, setup, shell, launcher, navigation.
 * Modules can override any of them (e.g., a SaaS module replacing LoginView with a branded one).
 */
function registerAppComponents(): void {
  const appComponents: Record<string, any> = {
    'app.login': LoginView,
    'app.setup': OnboardingWizard,
    // The default `app.shell` is the diagnostic — if no persona shell
    // resolves, the operator gets actionable feedback instead of a
    // blank screen. AppRouter prefers PersonaShellRegistry lookup
    // first, falling back to ComponentRegistry only when no shell
    // matches the user's personaShellCode.
    'app.shell': PersonaDiagnosticShell,
    // HomeShell is the new composable home (HomeRegistry-driven).
    // AppLauncher is kept as a fallback so any tenant that pinned the
    // legacy flat grid via ComponentRegistry override keeps working.
    'app.launcher': HomeShell,
    'app.launcher.legacy': AppLauncher,
    'layout.navigation': Navigation,
  }
  for (const [key, comp] of Object.entries(appComponents)) {
    ComponentRegistry.registerDefault(key, comp)
  }
}

/**
 * Register the shells modules/web ships natively. Other modules can
 * register their own shells (portal, dealer, kiosk, …) by importing
 * PersonaShellRegistry and calling `.register('<code>', Shell)` in
 * their own boot path.
 */
function registerBuiltinShells(): void {
  PersonaShellRegistry.register('admin', AppShell, {
    label: 'Admin console',
    module: '@buildlish/module-web',
  })
}

/**
 * Register all built-in view components as defaults in ComponentRegistry.
 * These serve as the lowest-priority fallback — any override wins.
 */
function registerBuiltinViews(): void {
  const builtins: Record<string, any> = {
    'view.list': ListView,
    'view.form': FormView,
    'view.kanban': KanbanView,
    'view.calendar': CalendarView,
    // Two distinct surfaces, two distinct components. Both compose the
    // shared <DashboardCanvas> for the grid + edit + filter machinery,
    // but their toolbars and behaviour are tuned for different
    // audiences:
    //   • Dashboard — manual canvas. No AI toggle, no insights panel.
    //   • Insights  — AI-by-default. Auto-builds from the model schema
    //                 and surfaces a rule-based callout panel.
    'view.dashboard': DashboardView,
    'view.insights': InsightsView,
    'view.tree': TreeView,
    'view.gantt': GanttView,
    'view.pivot': PivotView,
    'view.gallery': GalleryView,
    'view.graph': GraphView,
    'view.map': MapView,
    'view.activity': TimelineView,
    'view.search': SearchView,
    'view.report': ReportView,
    'view.table': TableView,
    // Spreadsheet — distinct virtualized variant for 10k+ rows. Table
    // stays the dense-grid default for small to mid datasets.
    'view.spreadsheet': SpreadsheetView,
    // Modal — Form view wrapped in a Dialog. Quick-create / quick-edit.
    'view.modal': ModalView,
    // ── New v0.2 view types ─────────────────────────────────────────
    'view.timeline': HTimelineView,
    'view.doc': DocView,
    'view.page': DocView,                                                 // alias
    'view.embed': EmbedView,
    'view.heatmap': HeatmapView,
    'view.box': BoxView,
    'view.card': BoxView,                                                 // alias
    'view.funnel': FunnelView,
    'view.chat': ChatView,
    'view.thread': ChatView,                                              // alias
    'view.stream': StreamView,
    'view.inbox': StreamView,                                             // alias
    'view.org_chart': OrgChartView,
    'view.hierarchy': OrgChartView,                                       // alias (top-down hierarchy)
    'view.workload': WorkloadView,
    'view.roadmap': GanttView,                                            // alias of gantt
    'view.board': KanbanView,                                              // alias of kanban
    'view.mindmap': MindmapView,                                           // radial node graph (xyflow)
    'view.whiteboard': WhiteboardView,                                     // freeform canvas (HTML5 canvas)
  }
  for (const [key, comp] of Object.entries(builtins)) {
    ComponentRegistry.registerDefault(key, comp)
  }
}
// `UnsupportedView` stays imported as a defensive fallback —
// `ComponentRegistry.resolve` returns null for unknown keys and the
// renderer shows it via the not-implemented card. Keeping the import
// makes it cheap for a module author to opt into the fallback by
// registering `view.<custom>` themselves.
void UnsupportedView;

/**
 * Register all built-in field components as defaults.
 * Field keys follow `field.<type>` pattern.
 * Modules can override per-model: `field.string:CrmLead`
 */
function registerBuiltinFields(): void {
  const fields: Record<string, any> = {
    'field.string': StringField,
    'field.char': StringField,
    'field.varchar': StringField,
    'field.email': EmailField,
    'field.password': PasswordField,
    'field.boolean': BooleanField,
    'field.selection': SelectionField,
    'field.enum': SelectionField,
    'field.text': TextField,
    'field.html': HtmlField,
    'field.integer': NumberField,
    'field.number': NumberField,
    'field.float': NumberField,
    'field.decimal': NumberField,
    'field.money': MoneyField,
    'field.date': DateField,
    'field.datetime': DateField,
    'field.time': TimeField,
    'field.many2one': Many2OneField,
    'field.relation': Many2OneField,
    'field.one2many': One2ManyField,
    'field.many2many': Many2ManyField,
    'field.phone': PhoneField,
    'field.url': UrlField,
    'field.color': ColorField,
    'field.slug': SlugField,
    'field.json': JsonField,
    'field.jsonb': JsonField,
    'field.file': FileField,
    'field.uuid': UuidField,
    'field.rating': RatingField,
    'field.signature': SignatureField,
    'field.duration': DurationField,
    'field.dynamic_link': DynamicLinkField,
    'field.tags': TagField,
    'field.barcode': BarcodeField,
    'field.address': AddressField,
    'field.image': ImageCropperField,
    // Computed / derived — `compute: '…'` on the schema renders here.
    'field.compute': ComputeField,
    'field.computed': ComputeField,
    // Percentage — Money's percentage cousin. Store as fraction by
    // default (0.0825 = 8.25%); set `mode: 'whole'` on the field to
    // bypass the divide.
    'field.percentage': PercentageField,
    'field.percent': PercentageField,
  }
  for (const [key, comp] of Object.entries(fields)) {
    ComponentRegistry.registerDefault(key, comp)
  }
}

// Auto-discover module overrides from modules/{mod}/components/overrides/{file}.tsx
async function discoverModuleOverrides(): Promise<void> {
  const overrideLoaders: Record<string, () => Promise<OverrideModule>> = (import.meta as any).glob(
    '../../*/components/overrides/*.tsx',
  )

  for (const [path, loader] of Object.entries(overrideLoaders)) {
    try {
      const mod = await loader()
      if (!mod.default) continue

      // Extract key from export or filename
      // Path: ../../crm/components/overrides/view.list.tsx → "view.list"
      const filenameMatch = path.match(/\/([^/]+)\.tsx$/)
      const componentKey = mod.key || (filenameMatch ? filenameMatch[1]!.replace(/_/g, '.') : null)
      if (!componentKey) continue

      const fullKey = mod.scope ? `${componentKey}:${mod.scope}` : componentKey
      const mode = mod.mode || 'override'
      const priority = mod.priority ?? 10

      // Extract module name from path: ../../crm/components/overrides/... → "crm"
      const moduleMatch = path.match(/\.\.\/\.\.\/([^/]+)\//)
      const moduleName = moduleMatch ? moduleMatch[1] : undefined

      switch (mode) {
        case 'override':
          ComponentRegistry.override(fullKey, mod.default, { priority, module: moduleName })
          break

        case 'extend':
          ComponentRegistry.extend(componentKey, mod.default, { priority, module: moduleName })
          break

        case 'slot':
          ComponentRegistry.slot(fullKey, mod.default, { priority, module: moduleName })
          break
      }
    } catch (e) {
      console.warn(`[bootstrap] Failed to load override ${path}:`, e)
    }
  }
}

// Auto-discover field widgets from modules/{mod}/components/widgets/{file}.tsx
// Registered as `widget.<name>` for lookup by the widget name.
async function discoverFieldWidgets(): Promise<void> {
  const widgetLoaders: Record<string, () => Promise<{ default: any; widgetKey?: string }>> = (import.meta as any).glob(
    '../../*/components/widgets/*.tsx',
  )

  for (const [path, loader] of Object.entries(widgetLoaders)) {
    try {
      const mod = await loader()
      if (!mod.default) continue
      const match = path.match(/\/([^/]+)\.tsx$/)
      if (!match) continue

      const widgetName = match[1]!
      const moduleMatch = path.match(/\.\.\/\.\.\/([^/]+)\//)
      const moduleName = moduleMatch ? moduleMatch[1] : undefined

      // Register as widget.<name> so it can be resolved by ComponentRegistry
      ComponentRegistry.registerDefault(`widget.${widgetName}`, mod.default)

      // If the widget exports a widgetKey (e.g. 'field.string:CrmLead'), register as override
      if (mod.widgetKey) {
        ComponentRegistry.override(mod.widgetKey, mod.default, { priority: 15, module: moduleName })
      }
    } catch (e) {
      console.warn(`[bootstrap] Failed to load widget ${path}:`, e)
    }
  }
}

/**
 * Synchronous bootstrap — registers all core components immediately.
 * Call this before ReactDOM.render().
 */
export function bootstrapComponentRegistry(): void {
  // 1. Register app-level defaults (login, shell, launcher, navigation)
  registerAppComponents()

  // 1b. Register the default home widgets + layout so HomeShell has
  // something to render. Operators can call HomeRegistry.register /
  // setDefaultLayout from their own module bootstrap to extend or
  // replace these — last registration wins.
  registerHomeBuiltins()

  // 2. Register the shells modules/web ships natively under their codes
  //    so PersonaShellRegistry can resolve them at render time.
  registerBuiltinShells()

  // 3. Register built-in view & field defaults (lowest priority)
  registerBuiltinViews()
  registerBuiltinFields()

  // 3b. Promote the built-in view types into the View Kit registry so
  //     tooling (workbench tabs, slot inspector, view-type pickers)
  //     can read their metadata. The underlying ComponentRegistry
  //     defaults from step 3 stay in place — this just adds the
  //     richer ViewTypeRegistration record on top.
  registerBuiltinViewTypes()

  // 3c. Register the 10 vendored open-design themes (stripe, linear,
  //     notion, vercel, apple, airbnb, cursor, claude, arc, bento).
  //     ThemeProvider can resolve any of these by id after this runs.
  //     Setting an explicit ThemeRegistry default keeps un-themed
  //     consumers from seeing an empty registry.
  registerBuiltinThemes()

  // 4. Discover module overrides & widgets in the background (errors isolated per-file)
  discoverModuleOverrides().catch(e => console.warn('[bootstrap] Module override discovery failed:', e))
  discoverFieldWidgets().catch(e => console.warn('[bootstrap] Widget discovery failed:', e))

  // 4b. Prime the class→table lookup so modelToEndpoint can resolve
  //     class names (PaymentTerm, Employee, SalesOrder) to their actual
  //     prefixed table names (acc_payment_terms, hr_employees,
  //     ops_sales_orders). Without this, every API URL falls back to a
  //     naive pluralization that 404s for prefixed-table modules.
  //     Fire-and-forget: the lookup self-falls-back until the fetch
  //     resolves.
  loadModelRegistry().catch(e =>
    console.warn('[bootstrap] Model registry load failed:', e),
  )

  // 5. Built-in SDK extensions — registers the demonstration wizard,
  //    confirm-delete dialog and contacts actions. The side-effect
  //    import is the registration; future modules follow the same
  //    pattern from their own `extensions/` directories.
  import('../extensions').catch((e) =>
    console.warn('[bootstrap] SDK extensions failed to load:', e),
  )

  // 6. Discover module-level client bootstraps. Each module that wants
  //    to wire up channel extensions, theme overrides, custom
  //    component registry entries, etc. ships a side-effect file at:
  //
  //        modules/<m>/client-boot.ts
  //
  //    Imported eagerly so registrations happen BEFORE first render.
  //    Errors are logged but don't kill the app — a broken bootstrap
  //    in one module shouldn't blank-screen the whole shell.
  try {
    // `import.meta.glob` is Vite-only — provide a cast since the
    // workspace's tsconfig doesn't reference `vite/client` types.
    const bootModules = (import.meta as any).glob('../../*/client-boot.ts', { eager: true }) as Record<string, unknown>
    for (const [path, mod] of Object.entries(bootModules)) {
      const init = (mod as any)?.default
      if (typeof init === 'function') {
        try { init() } catch (e) { console.warn(`[bootstrap] ${path} client-boot failed:`, e) }
      }
    }
  } catch (e) {
    console.warn('[bootstrap] client-boot discovery failed:', e)
  }
}
