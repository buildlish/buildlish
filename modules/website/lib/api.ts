const ERP_API_URL = process.env.ERP_API_URL || 'http://localhost:3000'

// Project slug — set via env var in dev, resolved from Host header in prod
const PROJECT_SLUG = process.env.WEB_PROJECT_SLUG || 'main'

async function erpFetch<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${ERP_API_URL}/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

// ── Interfaces ──

export interface WebProject {
  id: string
  name: string
  slug: string
  description?: string
  status: string
  defaultThemeId?: string
  homepageId?: string
  defaultHeaderNavId?: string
  defaultFooterNavId?: string
  logoUrl?: string
  faviconUrl?: string
  companyId?: string
  metadata?: Record<string, unknown>
}

export interface WebPage {
  id: string
  name: string
  slug: string
  description?: string
  keywords?: string
  ogImage?: string
  pageType: string
  status: string
  content: BlockData[] | null
  rootNodeId?: string | null
  projectId: string
  themeId?: string
  headerNavId?: string
  footerNavId?: string
  companyId?: string
  isHomepage: boolean
  publishedAt?: string
  metadata?: Record<string, unknown>
}

// ── Node Tree ──

export type WebNodeType = 'element' | 'component' | 'slot' | 'text' | 'block' | 'collection' | 'code'

export interface WebNodeData {
  id: string
  nodeType: WebNodeType
  tag?: string | null
  textContent?: string | null
  blockCode?: string | null
  name?: string | null
  parentId?: string | null
  pageId?: string | null
  symbolId?: string | null
  instanceOfSymbolId?: string | null
  codeComponentId?: string | null
  dataSourceId?: string | null
  classes?: string[] | null
  styles?: Record<string, Record<string, Record<string, string | number>>> | null
  props?: Record<string, unknown> | null
  bindings?: Record<string, unknown> | null
  slots?: Record<string, string> | null
  conditions?: unknown
  interactions?: unknown
  sortOrder?: number
  hidden?: boolean
  locked?: boolean
}

/** Fetch every WebNode belonging to a page (flat list — caller assembles the tree). */
export async function getNodesForPage(pageId: string): Promise<WebNodeData[]> {
  const data = await erpFetch<{ data: WebNodeData[] }>(
    `/data/web_nodes?pageId=${encodeURIComponent(pageId)}&limit=2000&sort=sortOrder`
  )
  return (data as any)?.data ?? []
}

/** Fetch every WebNode belonging to a symbol definition. */
export async function getNodesForSymbol(symbolId: string): Promise<WebNodeData[]> {
  const data = await erpFetch<{ data: WebNodeData[] }>(
    `/data/web_nodes?symbolId=${encodeURIComponent(symbolId)}&limit=2000&sort=sortOrder`
  )
  return (data as any)?.data ?? []
}

export interface BlockData {
  blockType: string
  props: Record<string, unknown>
  order: number
}

export interface WebTheme {
  id: string
  name: string
  code: string
  colors: {
    primary: string
    secondary: string
    accent: string
    background: string
    surface: string
    text: string
    textMuted: string
    border: string
    error: string
    success: string
    warning: string
  }
  fonts: {
    heading: string
    body: string
    mono: string
    headingWeight: string
    bodyWeight: string
  }
  headerLayout: string
  footerLayout: string
  logoUrl?: string
  faviconUrl?: string
  customCss?: string
}

export interface WebNavItem {
  id: string
  name: string
  label: string
  url: string
  target: string
  navType: string
  icon?: string
  sortOrder: number
  parent_id?: string
  children?: WebNavItem[]
}

// ── Project Resolution ──

let _cachedProject: WebProject | null = null
let _projectResolved = false

/** Resolve the current project by slug (cached per request lifecycle) */
export async function resolveCurrentProject(): Promise<WebProject | null> {
  if (_projectResolved) return _cachedProject
  const data = await erpFetch<{ data: WebProject[] }>(
    `/data/web_projects?slug=${encodeURIComponent(PROJECT_SLUG)}&status=active&limit=1`
  )
  _cachedProject = (data as any)?.data?.[0] ?? null
  _projectResolved = true
  return _cachedProject
}

// ── Page Fetches (project-scoped) ──

/** Fetch a published page by slug within the current project */
export async function getPageBySlug(slug: string): Promise<WebPage | null> {
  const project = await resolveCurrentProject()
  if (!project) return null
  const data = await erpFetch<{ data: WebPage[] }>(
    `/data/web_pages?projectId=${project.id}&slug=${encodeURIComponent(slug)}&status=published&limit=1`
  )
  return (data as any)?.data?.[0] ?? null
}

/** Fetch the homepage for the current project */
export async function getHomepage(): Promise<WebPage | null> {
  const project = await resolveCurrentProject()
  if (!project) return null

  // If project has an explicit homepage, fetch it
  if (project.homepageId) {
    const page = await erpFetch<{ data: WebPage }>(
      `/data/web_pages/${project.homepageId}`
    )
    return (page as any)?.data ?? null
  }

  // Fallback: first published page with isHomepage=true in this project
  const data = await erpFetch<{ data: WebPage[] }>(
    `/data/web_pages?projectId=${project.id}&isHomepage=true&status=published&limit=1`
  )
  return (data as any)?.data?.[0] ?? null
}

/** Fetch all published pages for the current project */
export async function getAllPublishedPages(): Promise<WebPage[]> {
  const project = await resolveCurrentProject()
  if (!project) return []
  const data = await erpFetch<{ data: WebPage[] }>(
    `/data/web_pages?projectId=${project.id}&status=published&limit=100`
  )
  return (data as any)?.data ?? []
}

// ── Theme Fetches (project-scoped) ──

/** Fetch a theme by ID */
export async function getTheme(id: string): Promise<WebTheme | null> {
  const data = await erpFetch<{ data: WebTheme }>(`/data/web_themes/${id}`)
  return (data as any)?.data ?? null
}

/** Get the default theme for the current project */
export async function getDefaultTheme(): Promise<WebTheme | null> {
  const project = await resolveCurrentProject()

  // Use project's explicit default theme
  if (project?.defaultThemeId) {
    return getTheme(project.defaultThemeId)
  }

  // Fallback: global default theme
  const data = await erpFetch<{ data: WebTheme[] }>(
    '/data/web_themes?isDefault=true&status=active&limit=1'
  )
  return (data as any)?.data?.[0] ?? null
}

// ── Navigation Fetches (project-scoped) ──

/** Fetch navigation items by type for the current project */
export async function getNavigation(navType: 'header' | 'footer'): Promise<WebNavItem[]> {
  const project = await resolveCurrentProject()
  if (!project) return []
  const data = await erpFetch<{ data: WebNavItem[] }>(
    `/data/web_navigations?projectId=${project.id}&navType=${navType}&isActive=true&sort=sortOrder`
  )
  return (data as any)?.data ?? []
}

/** Fetch navigation by ID */
export async function getNavigationById(id: string): Promise<WebNavItem[]> {
  const data = await erpFetch<{ data: WebNavItem[] }>(
    `/data/web_navigations?parent_id=${id}&isActive=true&sort=sortOrder`
  )
  return (data as any)?.data ?? []
}

// ── Forms ──

/** Submit a form */
export async function submitForm(formId: string, data: Record<string, unknown>, meta?: { ipAddress?: string; userAgent?: string; referrer?: string }) {
  return erpFetch('/data/web_form_submissions', {
    method: 'POST',
    body: JSON.stringify({
      formId,
      data,
      status: 'new',
      ...meta,
    }),
  })
}

// Form field definition (stored in WebForm.fields JSONB)
export interface FormFieldDef {
  name: string
  type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'date' | 'url' | 'password' | 'hidden' | 'file'
  label: string
  placeholder?: string
  required?: boolean
  options?: { label: string; value: string }[]
  defaultValue?: string
  validation?: {
    min?: number
    max?: number
    minLength?: number
    maxLength?: number
    pattern?: string
  }
}

export interface WebFormDef {
  id: string
  name: string
  code: string
  description?: string
  fields: FormFieldDef[]
  targetModel?: string
  autoFields?: boolean
  fieldMapping?: Record<string, string>
  visibleFields?: string[]
  hiddenDefaults?: Record<string, unknown>
  submitAction: string
  submitConfig?: Record<string, unknown>
  successMessage: string
  successRedirect?: string
  buttonText: string
  isActive: boolean
  requireAuth?: boolean
  projectId?: string
  companyId?: string
}

// ── Model Schema Types ──

export interface ModelFieldDef {
  type: string
  required: boolean
  label: string
  maxLength?: number
  default?: unknown
  options?: string[]
  enumName?: string
  precision?: number
  scale?: number
  unique?: boolean
  reference?: { table: string; field: string }
  array?: boolean
  arrayType?: string
}

export interface ModelSchema {
  model: string
  className: string
  fields: Record<string, ModelFieldDef>
  relations: Record<string, { type: string; model: string; foreignKey: string }>
  referenceOptions: Record<string, { value: string; label: string }[]>
}

/** Fetch model schema (field definitions, relations, reference options) */
export async function getModelSchema(model: string): Promise<ModelSchema | null> {
  const res = await erpFetch<{ success: boolean; data: ModelSchema }>(`/schema/${model}`)
  return (res as any)?.data ?? null
}

/** List all available models */
export async function listModels(): Promise<{ name: string; tableName: string; fieldCount: number }[]> {
  const res = await erpFetch<{ success: boolean; data: any[] }>('/schema')
  return (res as any)?.data ?? []
}

/** Submit data to any model's auto-generated API */
export async function submitToModel(model: string, data: Record<string, unknown>) {
  return erpFetch(`/public/submit/${model}`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

/** Fetch a form definition by code */
export async function getFormByCode(code: string): Promise<WebFormDef | null> {
  const data = await erpFetch<{ data: WebFormDef[] }>(
    `/data/web_forms?code=${encodeURIComponent(code)}&isActive=true&limit=1`
  )
  return (data as any)?.data?.[0] ?? null
}

/** Fetch a form definition by ID */
export async function getFormById(id: string): Promise<WebFormDef | null> {
  const data = await erpFetch<{ data: WebFormDef }>(`/data/web_forms/${id}`)
  return (data as any)?.data ?? null
}

/** Fetch a domain config */
export async function getDomainConfig(domain: string) {
  const data = await erpFetch<{ data: Record<string, unknown>[] }>(
    `/data/web_domains?domain=${encodeURIComponent(domain)}&isActive=true&limit=1`
  )
  return (data as any)?.data?.[0] ?? null
}
