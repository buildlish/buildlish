const ERP_API_URL = process.env.ERP_API_URL || 'http://localhost:3000'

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
  themeId?: string
  headerNavId?: string
  footerNavId?: string
  companyId?: string
  isHomepage: boolean
  publishedAt?: string
  metadata?: Record<string, unknown>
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

// Fetch a published page by slug
export async function getPageBySlug(slug: string): Promise<WebPage | null> {
  const data = await erpFetch<WebPage[]>(
    `/data/WebPage?slug=${encodeURIComponent(slug)}&status=published&limit=1`
  )
  return data?.[0] ?? null
}

// Fetch the homepage
export async function getHomepage(): Promise<WebPage | null> {
  const data = await erpFetch<WebPage[]>(
    '/data/WebPage?isHomepage=true&status=published&limit=1'
  )
  return data?.[0] ?? null
}

// Fetch all published pages (for sitemap / static generation)
export async function getAllPublishedPages(): Promise<WebPage[]> {
  const data = await erpFetch<WebPage[]>('/data/WebPage?status=published&limit=100')
  return data ?? []
}

// Fetch a theme by ID
export async function getTheme(id: string): Promise<WebTheme | null> {
  return erpFetch<WebTheme>(`/data/WebTheme/${id}`)
}

// Fetch the default theme
export async function getDefaultTheme(): Promise<WebTheme | null> {
  const data = await erpFetch<WebTheme[]>('/data/WebTheme?isDefault=true&limit=1')
  return data?.[0] ?? null
}

// Fetch navigation items by type
export async function getNavigation(navType: 'header' | 'footer'): Promise<WebNavItem[]> {
  const data = await erpFetch<WebNavItem[]>(
    `/data/WebNavigation?navType=${navType}&isActive=true&sort=sortOrder`
  )
  return data ?? []
}

// Fetch navigation by ID
export async function getNavigationById(id: string): Promise<WebNavItem[]> {
  const data = await erpFetch<WebNavItem[]>(
    `/data/WebNavigation?parent_id=${id}&isActive=true&sort=sortOrder`
  )
  return data ?? []
}

// Submit a form
export async function submitForm(formId: string, data: Record<string, unknown>, meta?: { ipAddress?: string; userAgent?: string; referrer?: string }) {
  return erpFetch('/data/WebFormSubmission', {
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

// Fetch model schema (field definitions, relations, reference options)
export async function getModelSchema(model: string): Promise<ModelSchema | null> {
  const res = await erpFetch<{ success: boolean; data: ModelSchema }>(`/schema/${model}`)
  return (res as any)?.data ?? null
}

// List all available models
export async function listModels(): Promise<{ name: string; tableName: string; fieldCount: number }[]> {
  const res = await erpFetch<{ success: boolean; data: any[] }>('/schema')
  return (res as any)?.data ?? []
}

// Submit data to any model's auto-generated API
export async function submitToModel(model: string, data: Record<string, unknown>) {
  return erpFetch(`/public/submit/${model}`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// Fetch a form definition by code
export async function getFormByCode(code: string): Promise<WebFormDef | null> {
  const data = await erpFetch<WebFormDef[]>(
    `/data/WebForm?code=${encodeURIComponent(code)}&isActive=true&limit=1`
  )
  return data?.[0] ?? null
}

// Fetch a form definition by ID
export async function getFormById(id: string): Promise<WebFormDef | null> {
  return erpFetch<WebFormDef>(`/data/WebForm/${id}`)
}

// Fetch a domain config
export async function getDomainConfig(domain: string) {
  const data = await erpFetch<Record<string, unknown>[]>(
    `/data/WebDomain?domain=${encodeURIComponent(domain)}&isActive=true&limit=1`
  )
  return data?.[0] ?? null
}
