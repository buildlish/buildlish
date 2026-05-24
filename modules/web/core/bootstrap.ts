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

// ── App-level component imports ──────────────────────────────────────
import { LoginView } from '../components/auth/LoginView'
import { DatabaseSetupView } from '../components/auth/DatabaseSetupView'
import { AppShell } from '../components/layout/AppShell'
import { AppLauncher } from '../components/layout/AppLauncher'
import { Navigation } from '../components/layout/Navigation'
import { PersonaDiagnosticShell } from '../components/layout/PersonaDiagnosticShell'

// ── Built-in view imports ────────────────────────────────────────────
import { ListView } from '../components/views/list/ListView'
import { FormView } from '../components/views/form/FormView'
import { KanbanView } from '../components/views/kanban/KanbanView'
import { CalendarView } from '../components/views/calendar/CalendarView'
import { DashboardView } from '../components/views/dashboard/DashboardView'
import { TreeView } from '../components/views/tree/TreeView'
import { GanttView } from '../components/views/gantt/GanttView'
import { PivotView } from '../components/views/pivot/PivotView'
import { GalleryView } from '../components/views/gallery/GalleryView'
import { GraphView } from '../components/views/graph/GraphView'
import { MapView } from '../components/views/map/MapView'
import { TimelineView } from '../components/views/activity/TimelineView'
import { SearchView } from '../components/views/search/SearchView'
import { ReportView } from '../components/views/report/ReportView'

// ── Built-in field imports ───────────────────────────────────────────
import {
  StringField, EmailField, PasswordField, BooleanField,
  SelectionField, TextField, NumberField, DateField,
  Many2OneField, PhoneField, UrlField, ColorField,
  SlugField, HtmlField, TimeField, MoneyField,
  JsonField, FileField, UuidField, One2ManyField,
  RatingField, Many2ManyField, SignatureField, DurationField,
  DynamicLinkField, TagField, BarcodeField, AddressField,
  ImageCropperField,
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
    'app.setup': DatabaseSetupView,
    // The default `app.shell` is the diagnostic — if no persona shell
    // resolves, the operator gets actionable feedback instead of a
    // blank screen. AppRouter prefers PersonaShellRegistry lookup
    // first, falling back to ComponentRegistry only when no shell
    // matches the user's personaShellCode.
    'app.shell': PersonaDiagnosticShell,
    'app.launcher': AppLauncher,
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
    'view.dashboard': DashboardView,
    'view.tree': TreeView,
    'view.gantt': GanttView,
    'view.pivot': PivotView,
    'view.gallery': GalleryView,
    'view.graph': GraphView,
    'view.map': MapView,
    'view.activity': TimelineView,
    'view.search': SearchView,
    'view.report': ReportView,
  }
  for (const [key, comp] of Object.entries(builtins)) {
    ComponentRegistry.registerDefault(key, comp)
  }
}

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

/**
 * Auto-discover persona shells from `modules/{mod}/shells/{Code}Shell.tsx`.
 *
 * Each file exports:
 *   - default: ComponentType — the shell
 *   - shellCode?: string     — explicit code; defaults to the filename
 *                              with the trailing `Shell` stripped and
 *                              lowercased (`PortalShell.tsx` → `portal`)
 *   - label?: string         — human-readable label for tooling
 *
 * Lets a module ship a portal/kiosk/dealer shell by dropping one file in
 * the right folder — no boot-time wiring required from the host app.
 */
async function discoverPersonaShells(): Promise<void> {
  const shellLoaders: Record<
    string,
    () => Promise<{ default: any; shellCode?: string; label?: string }>
  > = (import.meta as any).glob('../../*/shells/*.tsx')

  for (const [filePath, loader] of Object.entries(shellLoaders)) {
    try {
      const mod = await loader()
      if (!mod.default) continue

      const filenameMatch = filePath.match(/\/([^/]+)\.tsx$/)
      const inferredCode =
        mod.shellCode ||
        filenameMatch?.[1]?.replace(/Shell$/, '').toLowerCase() ||
        null
      if (!inferredCode) continue

      const moduleMatch = filePath.match(/\.\.\/\.\.\/([^/]+)\//)
      const moduleName = moduleMatch ? `@buildlish/module-${moduleMatch[1]}` : undefined

      PersonaShellRegistry.register(inferredCode, mod.default, {
        label: mod.label,
        module: moduleName,
      })
    } catch (e) {
      console.warn(`[bootstrap] Failed to load shell ${filePath}:`, e)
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

  // 2. Register the shells modules/web ships natively under their codes
  //    so PersonaShellRegistry can resolve them at render time.
  registerBuiltinShells()

  // 3. Register built-in view & field defaults (lowest priority)
  registerBuiltinViews()
  registerBuiltinFields()

  // 4. Discover module overrides, persona shells, and field widgets in
  //    the background (errors isolated per-file).
  discoverModuleOverrides().catch(e => console.warn('[bootstrap] Module override discovery failed:', e))
  discoverPersonaShells().catch(e => console.warn('[bootstrap] Persona shell discovery failed:', e))
  discoverFieldWidgets().catch(e => console.warn('[bootstrap] Widget discovery failed:', e))
}
