'use client'
import { useState, useCallback, useRef } from 'react'
import {
  Code2, Database, Radio, Layout, Bot, Zap, Wand2, Sparkles,
  Table2, GripVertical, Kanban, BarChart3,
  Search, Plus, FileDown, FileText, Activity, MessageSquare,
  CheckCircle, Bell, Lock, Send, Copy, Play, Eye, X,
  ArrowLeft, ChevronRight,
} from 'lucide-react'

/* ═══════════════════════════════════════════════════════════════
   FULLY INTERACTIVE PLAYGROUND
   Shared state — actions in any panel reflect everywhere
   ═══════════════════════════════════════════════════════════════ */

type Tab = 'code' | 'database' | 'apis' | 'views' | 'ai' | 'events' | 'builder' | 'maker'

interface Product {
  id: string; name: string; price: number; category: string; status: 'draft' | 'active' | 'archived'; image?: string
}

interface EventLog {
  id: string; event: string; detail: string; time: string; color: string
}

interface AuditEntry {
  action: 'CREATE' | 'UPDATE' | 'DELETE'; model: string; detail: string; user: string; time: string
}

// Initial data
const INITIAL_PRODUCTS: Product[] = [
  { id: '1', name: 'MacBook Pro 16"', price: 2499, category: 'Electronics', status: 'active' },
  { id: '2', name: 'Herman Miller Aeron', price: 1295, category: 'Furniture', status: 'active' },
  { id: '3', name: 'Moleskine Notebook Set', price: 24.99, category: 'Supplies', status: 'draft' },
  { id: '4', name: 'Sony WH-1000XM5', price: 349.99, category: 'Electronics', status: 'active' },
  { id: '5', name: 'Autonomous SmartDesk', price: 799, category: 'Furniture', status: 'archived' },
  { id: '6', name: 'iPad Pro 12.9"', price: 1099, category: 'Electronics', status: 'active' },
  { id: '7', name: 'Logitech MX Master 3', price: 99.99, category: 'Electronics', status: 'active' },
]

function Tag({ children, color = 'gray' }: { children: React.ReactNode; color?: string }) {
  const c: Record<string, string> = {
    gray: 'bg-white/5 text-gray-400 border-white/8', brand: 'bg-violet-500/10 text-violet-300 border-violet-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20', amber: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
    pink: 'bg-pink-500/10 text-pink-300 border-pink-500/20', blue: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
    rose: 'bg-rose-500/10 text-rose-300 border-rose-500/20', cyan: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
    orange: 'bg-orange-500/10 text-orange-300 border-orange-500/20',
  }
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${c[color]}`}>{children}</span>
}

const statusColor = (s: string) => s === 'active' ? 'emerald' : s === 'draft' ? 'amber' : 'rose'

export function Playground() {
  const [tab, setTab] = useState<Tab>('code')

  // ── SHARED STATE ──
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS)
  const [events, setEvents] = useState<EventLog[]>([])
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const nextId = useRef(8)

  const addEvent = useCallback((event: string, detail: string, color: string) => {
    setEvents(prev => [{ id: String(Date.now()), event, detail, time: 'now', color }, ...prev].slice(0, 20))
  }, [])

  const addAudit = useCallback((action: AuditEntry['action'], detail: string, user = 'You') => {
    setAuditLog(prev => [{ action, model: 'products', detail, user, time: 'now' }, ...prev].slice(0, 20))
  }, [])

  const createProduct = useCallback((name: string, price: number, status: Product['status'] = 'draft') => {
    const id = String(nextId.current++)
    const p: Product = { id, name, price, category: 'Uncategorized', status }
    setProducts(prev => [...prev, p])
    addEvent('products:created', name, 'bg-emerald-400')
    addAudit('CREATE', `${name} — $${price}`)
    addEvent('audit:logged', 'CREATE entry', 'bg-blue-400')
    addEvent('ws:broadcast', 'clients notified', 'bg-amber-400')
    return p
  }, [addEvent, addAudit])

  const updateProduct = useCallback((id: string, changes: Partial<Product>) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, ...changes } : p))
    const p = products.find(p => p.id === id)
    const detail = Object.entries(changes).map(([k, v]) => `${k}: ${(p as any)?.[k]} → ${v}`).join(', ')
    addEvent('products:updated', p?.name || id, 'bg-amber-400')
    addAudit('UPDATE', detail)
    addEvent('audit:logged', 'UPDATE entry', 'bg-blue-400')
  }, [products, addEvent, addAudit])

  const deleteProduct = useCallback((id: string) => {
    const p = products.find(p => p.id === id)
    setProducts(prev => prev.filter(p => p.id !== id))
    addEvent('products:deleted', p?.name || id, 'bg-rose-400')
    addAudit('DELETE', p?.name || id)
  }, [products, addEvent, addAudit])

  // ── VIEW STATE ──
  const [viewType, setViewType] = useState<'list' | 'form' | 'kanban' | 'dashboard'>('list')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [listFilter, setListFilter] = useState<string>('all')
  const selectedProduct = products.find(p => p.id === selectedId) || null

  // ── API STATE ──
  const [apiTab, setApiTab] = useState<'rest' | 'graphql' | 'ws' | 'mcp'>('rest')
  const [apiResponse, setApiResponse] = useState<string | null>(null)

  const handleApiTest = (method: string, path: string) => {
    setApiResponse(null)
    setTimeout(() => {
      let res: any
      if (path.includes(':id')) {
        res = { success: true, data: products[0] }
      } else if (path.includes('search') || method === 'GET') {
        res = { success: true, data: products, meta: { total: products.length, page: 1, limit: 20 } }
      } else if (method === 'POST' && !path.includes('search')) {
        const p = createProduct('New Product', 0)
        res = { success: true, data: p }
      } else if (method === 'DELETE') {
        res = { success: true, message: 'Record deleted' }
      } else {
        res = { success: true, data: products.slice(0, 3), meta: { total: products.length } }
      }
      setApiResponse(JSON.stringify(res, null, 2))
    }, 300)
  }

  // ── AI CHAT STATE ──
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; text: string; tool?: string }>>([])
  const [chatInput, setChatInput] = useState('')

  const handleChat = () => {
    if (!chatInput.trim()) return
    const msg = chatInput.trim().toLowerCase()
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', text: chatInput.trim() }])

    setTimeout(() => {
      if (msg.includes('active') && (msg.includes('show') || msg.includes('list') || msg.includes('find'))) {
        const active = products.filter(p => p.status === 'active')
        setChatMessages(prev => [...prev, { role: 'ai', text: `Found ${active.length} active products:\n${active.map(p => `• ${p.name} — $${p.price.toLocaleString()}`).join('\n')}`, tool: 'products_search' }])
        addEvent('mcp:tool_call', 'products_search', 'bg-emerald-400')
      } else if (msg.includes('create') || msg.includes('add') || msg.includes('new')) {
        const name = msg.replace(/create|add|new|a|an|the|product|called|named/gi, '').trim() || 'New Product'
        const p = createProduct(name.charAt(0).toUpperCase() + name.slice(1), 99)
        setChatMessages(prev => [...prev, { role: 'ai', text: `Created "${p.name}" with status: draft. You can see it in the Views tab.`, tool: 'products_create' }])
        addEvent('mcp:tool_call', 'products_create', 'bg-emerald-400')
      } else if (msg.includes('archive') || msg.includes('disable')) {
        const target = products.find(p => msg.includes(p.name.toLowerCase().split(' ')[0].toLowerCase()))
        if (target) {
          updateProduct(target.id, { status: 'archived' })
          setChatMessages(prev => [...prev, { role: 'ai', text: `Archived "${target.name}". Status changed to archived.`, tool: 'products_update' }])
        } else {
          setChatMessages(prev => [...prev, { role: 'ai', text: `I couldn't find that product. Try "archive MacBook" or "archive Aeron".`, tool: 'products_search' }])
        }
        addEvent('mcp:tool_call', 'products_update', 'bg-amber-400')
      } else if (msg.includes('delete') || msg.includes('remove')) {
        const target = products.find(p => msg.includes(p.name.toLowerCase().split(' ')[0].toLowerCase()))
        if (target) {
          deleteProduct(target.id)
          setChatMessages(prev => [...prev, { role: 'ai', text: `Deleted "${target.name}". It's been removed from the database.`, tool: 'products_delete' }])
        } else {
          setChatMessages(prev => [...prev, { role: 'ai', text: `Specify which product to delete. Try "delete Notebook".`, tool: 'system_help' }])
        }
      } else if (msg.includes('how many') || msg.includes('count') || msg.includes('total')) {
        setChatMessages(prev => [...prev, { role: 'ai', text: `There are ${products.length} products total. ${products.filter(p => p.status === 'active').length} active, ${products.filter(p => p.status === 'draft').length} draft, ${products.filter(p => p.status === 'archived').length} archived.`, tool: 'products_search' }])
      } else {
        setChatMessages(prev => [...prev, { role: 'ai', text: `I can help with products! Try:\n• "show active products"\n• "create a Standing Desk"\n• "archive the Aeron"\n• "delete Notebook"\n• "how many products?"`, tool: 'system_help' }])
      }
    }, 500)
  }

  // ── BUILDER STATE ──
  const [builderInput, setBuilderInput] = useState('')
  const [builderStep, setBuilderStep] = useState(0)
  const [builderCode, setBuilderCode] = useState('')

  const handleBuild = () => {
    if (!builderInput.trim()) return
    setBuilderStep(1)
    const name = builderInput.trim().split(' ').find(w => w.length > 3 && w[0] === w[0]) || 'custom'
    const moduleName = name.toLowerCase().replace(/[^a-z]/g, '')
    setTimeout(() => {
      setBuilderCode(`// Auto-generated: ${moduleName} module

// manifest.json
{
  "name": "${name.charAt(0).toUpperCase() + name.slice(1)}",
  "code": "${moduleName}",
  "version": "1.0.0",
  "models": ["${moduleName}_items"],
  "dependencies": ["base"],
  "app": { "icon": "box", "color": "#3b82f6" }
}

// models/${moduleName}Item.model.ts
@Model({ tableName: '${moduleName}_items', audit: true })
export class ${name.charAt(0).toUpperCase() + name.slice(1)}Item extends BaseModel {
  static schema = {
    id:     { type: 'uuid', primary: true },
    name:   { type: 'string', required: true },
    status: { type: 'enum', enum: ['draft','active','done'] },
    // ... more fields based on your description
  }
}

// views/item.views.ts
[{
  id: '${moduleName}item.list', model: '${name.charAt(0).toUpperCase() + name.slice(1)}Item',
  type: 'list', fields: { name: {}, status: { widget: 'badge' } },
  search: true, create: true,
}, {
  id: '${moduleName}item.form', type: 'form',
  header: { actions: ['complete'] },
  layout: { tabs: [{ name: 'General', fields: ['name','status'] }] },
}]

// menus/index.ts — auto-generated navigation
// i18n/en_US.ts — auto-generated translations
// data/seed.ts — sample data`)
      setBuilderStep(2)
      addEvent('builder:generated', `${moduleName} module`, 'bg-violet-400')
      addAudit('CREATE', `Generated ${moduleName} module from AI`, 'AI Builder')
    }, 1800)
  }

  // ── MAKER STATE ──
  const [makerFields, setMakerFields] = useState([
    { name: 'name', type: 'String', required: true },
    { name: 'price', type: 'Decimal', required: true },
    { name: 'status', type: 'Enum', required: false },
  ])
  const [makerGenerated, setMakerGenerated] = useState(false)

  const handleMakerSave = () => {
    setMakerGenerated(true)
    addEvent('maker:generated', `${makerFields.length} fields`, 'bg-purple-400')
    addAudit('CREATE', `No-code module with ${makerFields.length} fields`, 'Maker')
    setTimeout(() => setMakerGenerated(false), 3000)
  }

  // ── TABS ──
  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'code', label: 'Code', icon: Code2 },
    { id: 'database', label: 'Database', icon: Database },
    { id: 'apis', label: 'APIs', icon: Radio },
    { id: 'views', label: 'Views', icon: Layout },
    { id: 'ai', label: 'AI Chat', icon: Bot },
    { id: 'events', label: 'Events', icon: Zap },
    { id: 'builder', label: 'AI Builder', icon: Sparkles },
    { id: 'maker', label: 'No-Code', icon: Wand2 },
  ]

  const [copied, setCopied] = useState(false)
  const copyText = (text: string) => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }

  return (
    <section id="playground" className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">Explore the full platform</h2>
          <p className="text-base text-gray-400 max-w-lg mx-auto">Everything is connected — create a product in AI Chat, see it appear in Views.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 overflow-x-auto pb-2 justify-center">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-medium transition-all whitespace-nowrap ${tab === t.id ? 'bg-white/[0.08] text-white border border-white/[0.15]' : 'text-gray-500 hover:text-gray-200 hover:bg-white/[0.03]'}`}>
              {tab === t.id && <span className="absolute inset-x-0 -bottom-px h-[2px] bg-gradient-to-r from-violet-500 to-blue-500 rounded-full" />}
              <t.icon size={13} /> {t.label}
              {t.id === 'events' && events.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />}
            </button>
          ))}
        </div>

        {/* Main panel */}
        <div className="bg-[#0a0a0d] border border-white/[0.08] rounded-2xl overflow-hidden min-h-[520px]">

          {/* ═══ CODE ═══ */}
          {tab === 'code' && (
            <div className="grid lg:grid-cols-2 divide-x divide-white/[0.04]">
              <div>
                <div className="px-4 py-2.5 border-b border-white/[0.05] bg-white/[0.02] text-[11px] flex items-center gap-2">
                  <Code2 size={12} className="text-violet-400" /><span className="text-gray-400 font-mono">Product.model.ts</span>
                  <button onClick={() => copyText(modelCode)} className="ml-auto text-gray-600 hover:text-gray-300">{copied ? <CheckCircle size={11} className="text-emerald-400" /> : <Copy size={11} />}</button>
                </div>
                <pre className="p-5 text-[13px] font-mono text-gray-300 leading-[1.7]">{colorize(modelCode)}</pre>
              </div>
              <div>
                <div className="px-4 py-2.5 border-b border-white/[0.05] bg-white/[0.02] text-[11px] flex items-center gap-2">
                  <Layout size={12} className="text-blue-400" /><span className="text-gray-400 font-mono">product.views.ts</span>
                  <button onClick={() => copyText(viewCode)} className="ml-auto text-gray-600 hover:text-gray-300"><Copy size={11} /></button>
                </div>
                <pre className="p-5 text-[13px] font-mono text-gray-300 leading-[1.7]">{colorize(viewCode)}</pre>
              </div>
            </div>
          )}

          {/* ═══ DATABASE ═══ */}
          {tab === 'database' && (
            <div className="p-6">
              <div className="flex items-center gap-2 mb-5"><Database size={16} className="text-emerald-400" /><span className="text-[14px] font-semibold text-white">PostgreSQL</span><Tag color="emerald">{products.length} records</Tag></div>
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] p-5">
                  <div className="text-emerald-400 text-[12px] font-mono mb-3">Schema — products</div>
                  <div className="space-y-2 text-[12px] font-mono">
                    {[['id', 'uuid', 'PK'], ['name', 'varchar(255)', 'NOT NULL'], ['price', 'decimal(10,2)', ''], ['category', 'uuid', '→ categories'], ['status', 'enum', "draft|active|archived"], ['image', 'varchar(500)', ''], ['created_at', 'timestamptz', 'NOW()'], ['updated_at', 'timestamptz', 'NOW()']].map(([c, t, e]) => (
                      <div key={c} className="flex gap-3 text-gray-400"><span className="text-gray-300 w-28 shrink-0">{c}</span><span className="text-violet-400/60 w-32 shrink-0">{t}</span><span className="text-gray-600">{e}</span></div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] p-5">
                  <div className="text-[12px] font-semibold text-white mb-3">Live Data ({products.length} rows)</div>
                  <div className="space-y-1 text-[10px] font-mono max-h-[280px] overflow-auto">
                    {products.map(p => (
                      <div key={p.id} className="flex gap-3 text-gray-500 py-0.5"><span className="text-gray-600 w-6">{p.id}</span><span className="text-white w-40 truncate">{p.name}</span><span className="w-16">${p.price}</span><span><Tag color={statusColor(p.status)}>{p.status}</Tag></span></div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══ APIS ═══ */}
          {tab === 'apis' && (
            <div>
              <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.05]">
                {(['rest', 'graphql', 'ws', 'mcp'] as const).map(p => (
                  <button key={p} onClick={() => { setApiTab(p); setApiResponse(null) }} className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all ${apiTab === p ? 'bg-white/[0.08] text-white' : 'text-gray-500 hover:text-gray-300'}`}>{p.toUpperCase()}</button>
                ))}
                <div className="ml-auto flex gap-1.5 text-[10px]"><Tag color="cyan">SSE</Tag><Tag color="amber">JSON-RPC</Tag><Tag color="brand">Batch</Tag><Tag color="rose">Webhooks</Tag></div>
              </div>
              <div className="grid lg:grid-cols-2 divide-x divide-white/[0.04]">
                <div className="p-5 space-y-1.5">
                  {apiTab === 'rest' && [
                    { m: 'GET', p: '/api/v1/products', d: `List all (${products.length})` },
                    { m: 'GET', p: '/api/v1/products/:id', d: 'Get one' },
                    { m: 'POST', p: '/api/v1/products', d: 'Create (adds to state!)' },
                    { m: 'PUT', p: '/api/v1/products/:id', d: 'Update' },
                    { m: 'DELETE', p: '/api/v1/products/:id', d: 'Delete' },
                    { m: 'POST', p: '/api/v1/products/search', d: 'Search with domain' },
                  ].map(e => (
                    <button key={e.p + e.m} onClick={() => handleApiTest(e.m, e.p)} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg hover:bg-white/[0.03] transition-colors text-left group">
                      <span className={`w-12 text-center text-[9px] font-bold rounded px-1.5 py-0.5 ${e.m === 'GET' ? 'bg-emerald-500/10 text-emerald-400' : e.m === 'POST' ? 'bg-blue-500/10 text-blue-400' : e.m === 'PUT' ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-400'}`}>{e.m}</span>
                      <span className="text-[11px] font-mono text-gray-300 flex-1">{e.p}</span>
                      <span className="text-[10px] text-gray-600">{e.d}</span>
                      <Play size={10} className="text-gray-700 group-hover:text-violet-400 shrink-0" />
                    </button>
                  ))}
                  {apiTab === 'graphql' && ['query { products { id name price status } }', 'mutation { createProduct(name: "Test") { id } }'].map(q => (
                    <button key={q} onClick={() => handleApiTest('GQL', q)} className="w-full text-left px-3 py-3 rounded-lg bg-white/[0.02] border border-white/[0.04] hover:border-white/[0.08] text-[11px] font-mono text-gray-400">{q}</button>
                  ))}
                  {apiTab === 'ws' && ['products:created', 'products:updated', 'products:deleted'].map(e => (
                    <div key={e} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04] text-[11px]">
                      <span className="relative flex h-2 w-2"><span className="absolute h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" /><span className="relative h-2 w-2 rounded-full bg-amber-400" /></span>
                      <span className="font-mono text-gray-300">{e}</span>
                    </div>
                  ))}
                  {apiTab === 'mcp' && ['products_search', 'products_create', 'products_read', 'products_update', 'products_delete'].map(t => (
                    <button key={t} onClick={() => handleApiTest('MCP', t)} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/[0.03] transition-colors">
                      <Sparkles size={10} className="text-emerald-400" /><span className="text-[11px] font-mono text-gray-300">{t}</span><Play size={10} className="text-gray-700 ml-auto" />
                    </button>
                  ))}
                </div>
                <div className="p-5">
                  <div className="text-[12px] font-semibold text-white mb-3">Response {apiResponse && <Tag color="emerald">200 OK</Tag>}</div>
                  {apiResponse ? <pre className="text-[11px] font-mono text-gray-400 bg-white/[0.02] rounded-lg p-4 max-h-[380px] overflow-auto">{apiResponse}</pre> : <div className="text-[12px] text-gray-600 flex flex-col items-center py-16"><Play size={24} className="text-gray-700 mb-3" />Click an endpoint to test</div>}
                </div>
              </div>
            </div>
          )}

          {/* ═══ VIEWS ═══ */}
          {tab === 'views' && (
            <div>
              <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.05]">
                {([{ id: 'list', icon: Table2 }, { id: 'form', icon: GripVertical }, { id: 'kanban', icon: Kanban }, { id: 'dashboard', icon: BarChart3 }] as const).map(v => (
                  <button key={v.id} onClick={() => { setViewType(v.id as any); if (v.id !== 'form') setSelectedId(null) }} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all ${viewType === v.id ? 'bg-white/[0.08] text-white' : 'text-gray-500 hover:text-gray-300'}`}><v.icon size={12} /> {v.id}</button>
                ))}
                <span className="text-[10px] text-gray-600 ml-2">+10 more types</span>
              </div>

              {/* LIST */}
              {viewType === 'list' && !selectedId && (
                <div className="text-[12px]">
                  <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/[0.04] bg-white/[0.015]">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] text-gray-500 w-48"><Search size={10} /> Search...</div>
                    {['all', 'active', 'draft', 'archived'].map(f => <button key={f} onClick={() => setListFilter(f)} className={`px-2 py-0.5 rounded text-[10px] ${listFilter === f ? 'bg-violet-500/15 text-violet-300' : 'text-gray-600'}`}>{f}</button>)}
                    <button onClick={() => createProduct('New Product', 0)} className="ml-auto"><Tag color="brand"><Plus size={8} /> New</Tag></button>
                  </div>
                  {products.filter(p => listFilter === 'all' || p.status === listFilter).map(p => (
                    <div key={p.id} onClick={() => { setSelectedId(p.id); setViewType('form') }} className="grid grid-cols-[1fr,100px,100px,80px] gap-0 px-5 py-3 border-b border-white/[0.03] text-gray-300 hover:bg-white/[0.015] transition-colors cursor-pointer">
                      <span className="font-medium text-white">{p.name}</span>
                      <span className="font-mono text-[11px]">${p.price.toLocaleString()}</span>
                      <span className="text-gray-500">{p.category}</span>
                      <span><Tag color={statusColor(p.status)}>{p.status}</Tag></span>
                    </div>
                  ))}
                </div>
              )}

              {/* FORM */}
              {(viewType === 'form' || selectedId) && (
                <div className="p-6 text-[12px] space-y-4">
                  <div className="flex items-center gap-2">
                    <button onClick={() => { setSelectedId(null); setViewType('list') }} className="text-gray-500 hover:text-white"><ArrowLeft size={14} /></button>
                    <span className="font-semibold text-white">{selectedProduct?.name || 'New Product'}</span>
                    <div className="ml-auto flex gap-2">
                      {selectedProduct && ['draft', 'active', 'archived'].filter(s => s !== selectedProduct.status).map(s => (
                        <button key={s} onClick={() => updateProduct(selectedProduct.id, { status: s as any })}><Tag color={statusColor(s)}>→ {s}</Tag></button>
                      ))}
                      {selectedProduct && <button onClick={() => { deleteProduct(selectedProduct.id); setSelectedId(null); setViewType('list') }}><Tag color="rose">Delete</Tag></button>}
                    </div>
                  </div>
                  {selectedProduct && (
                    <div className="grid grid-cols-2 gap-4">
                      <div><div className="text-gray-500 text-[11px] mb-1.5">Name</div><div className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-white">{selectedProduct.name}</div></div>
                      <div><div className="text-gray-500 text-[11px] mb-1.5">Price</div><div className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-white font-mono">${selectedProduct.price.toLocaleString()}</div></div>
                      <div><div className="text-gray-500 text-[11px] mb-1.5">Category</div><div className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-gray-300">{selectedProduct.category}</div></div>
                      <div><div className="text-gray-500 text-[11px] mb-1.5">Status</div><div className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"><Tag color={statusColor(selectedProduct.status)}>{selectedProduct.status}</Tag></div></div>
                    </div>
                  )}
                </div>
              )}

              {/* KANBAN */}
              {viewType === 'kanban' && !selectedId && (
                <div className="p-6 grid grid-cols-3 gap-5">
                  {(['draft', 'active', 'archived'] as const).map(status => (
                    <div key={status}>
                      <div className="flex items-center gap-2 mb-4"><Tag color={statusColor(status)}>{status}</Tag><span className="text-[11px] text-gray-600">{products.filter(p => p.status === status).length}</span></div>
                      <div className="space-y-2">
                        {products.filter(p => p.status === status).map(p => (
                          <div key={p.id} onClick={() => { setSelectedId(p.id); setViewType('form') }} className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-4 hover:border-white/[0.12] hover:-translate-y-0.5 transition-all cursor-pointer">
                            <div className="font-medium text-white text-[12px] mb-1">{p.name}</div>
                            <div className="text-gray-500 font-mono text-[11px]">${p.price.toLocaleString()}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* DASHBOARD */}
              {viewType === 'dashboard' && (
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-4 gap-4 text-[12px]">
                    <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-5"><div className="text-gray-500 text-[11px] mb-1">Total</div><div className="text-2xl font-bold text-white">{products.length}</div></div>
                    <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-5"><div className="text-gray-500 text-[11px] mb-1">Active</div><div className="text-2xl font-bold text-emerald-400">{products.filter(p => p.status === 'active').length}</div></div>
                    <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-5"><div className="text-gray-500 text-[11px] mb-1">Draft</div><div className="text-2xl font-bold text-amber-400">{products.filter(p => p.status === 'draft').length}</div></div>
                    <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-5"><div className="text-gray-500 text-[11px] mb-1">Revenue</div><div className="text-2xl font-bold text-white">${products.filter(p => p.status === 'active').reduce((s, p) => s + p.price, 0).toLocaleString()}</div></div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══ AI CHAT ═══ */}
          {tab === 'ai' && (
            <div className="flex flex-col h-[520px]">
              <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.05]">
                <Bot size={15} className="text-emerald-400" /><span className="text-[13px] font-semibold text-white">Claude Desktop</span>
                <span className="relative flex h-2 w-2 ml-1"><span className="absolute h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative h-2 w-2 rounded-full bg-emerald-400" /></span>
                <span className="text-[10px] text-emerald-400">MCP — {products.length} products in state</span>
              </div>
              <div className="flex-1 overflow-auto p-6 space-y-4">
                {chatMessages.length === 0 && (
                  <div className="text-center py-8 text-gray-600">
                    <Bot size={28} className="mx-auto mb-3 text-gray-700" />
                    <div className="text-[12px] mb-3">Try these — they modify real state:</div>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {['Show active products', 'Create a Standing Desk', 'Archive the Aeron', 'How many products?', 'Delete Notebook'].map(s => (
                        <button key={s} onClick={() => { setChatInput(s); setTimeout(() => { setChatInput(s); handleChat() }, 50) }} className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[11px] text-gray-400 hover:text-white hover:border-white/[0.1] transition-colors">{s}</button>
                      ))}
                    </div>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`${msg.role === 'user' ? 'bg-white/[0.06] border-white/[0.08]' : 'bg-white/[0.02] border-white/[0.05]'} border rounded-2xl ${msg.role === 'user' ? 'rounded-tr-md' : 'rounded-tl-md'} px-4 py-3 max-w-[75%] text-[12px] text-gray-300 whitespace-pre-line`}>
                      {msg.tool && <div className="text-emerald-400 text-[10px] mb-1 flex items-center gap-1"><Sparkles size={9} /> {msg.tool}</div>}
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/[0.05] p-4 flex gap-2">
                <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleChat()} placeholder="Ask about products... actions modify real state!" className="flex-1 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[12px] text-gray-200 placeholder:text-gray-600 focus:outline-none focus:border-white/[0.12]" />
                <button onClick={handleChat} className="px-4 py-2.5 rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/20"><Send size={14} /></button>
              </div>
            </div>
          )}

          {/* ═══ EVENTS ═══ */}
          {tab === 'events' && (
            <div className="grid lg:grid-cols-3 divide-x divide-white/[0.04]">
              <div className="p-6">
                <div className="flex items-center gap-2 mb-4"><Bell size={15} className="text-amber-400" /><span className="text-[13px] font-semibold text-white">Live Events</span><Tag color="amber">{events.length}</Tag></div>
                {events.length === 0 ? <div className="text-[11px] text-gray-600">No events yet. Try creating a product in AI Chat or Views.</div> : (
                  <div className="space-y-2 text-[11px] font-mono max-h-[400px] overflow-auto">
                    {events.map(ev => (
                      <div key={ev.id} className="flex items-center gap-2 animate-fade-in">
                        <span className="relative flex h-2 w-2 shrink-0"><span className={`absolute h-full w-full rounded-full ${ev.color} opacity-75 animate-ping`} /><span className={`relative h-2 w-2 rounded-full ${ev.color}`} /></span>
                        <div><span className="text-gray-300">{ev.event}</span><div className="text-gray-600 text-[9px]">{ev.detail}</div></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 mb-4"><Lock size={15} className="text-rose-400" /><span className="text-[13px] font-semibold text-white">Security</span></div>
                <div className="space-y-3 text-[12px]">
                  {['JWT Authentication', 'Role-Based Access', 'Record Rules', 'Field Security', 'OAuth2 Provider', 'Rate Limiting'].map(s => (
                    <div key={s} className="flex items-center gap-3"><CheckCircle size={13} className="text-emerald-400" /><span className="text-gray-300">{s}</span></div>
                  ))}
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 mb-4"><Activity size={15} className="text-blue-400" /><span className="text-[13px] font-semibold text-white">Audit Trail</span><Tag color="blue">{auditLog.length}</Tag></div>
                {auditLog.length === 0 ? <div className="text-[11px] text-gray-600">No audit entries. Perform actions to see logs.</div> : (
                  <div className="space-y-2 max-h-[400px] overflow-auto">
                    {auditLog.map((log, i) => (
                      <div key={i} className="rounded-xl bg-white/[0.02] border border-white/[0.04] p-3 text-[11px] animate-fade-in">
                        <div className="flex items-center gap-2"><Tag color={log.action === 'CREATE' ? 'emerald' : log.action === 'UPDATE' ? 'amber' : 'rose'}>{log.action}</Tag><span className="text-gray-500">{log.model}</span></div>
                        <div className="text-gray-400 mt-1">{log.detail}</div>
                        <div className="text-gray-600 text-[9px] mt-0.5">by {log.user}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ AI BUILDER ═══ */}
          {tab === 'builder' && (
            <div className="flex flex-col h-[520px]">
              <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.05]"><Sparkles size={15} className="text-violet-400" /><span className="text-[13px] font-semibold text-white">AI Builder</span><Tag color="brand">Prompt → Full Module</Tag></div>
              {builderStep === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center p-8">
                  <Sparkles size={32} className="text-violet-400/30 mb-4" />
                  <div className="text-[14px] font-semibold text-white mb-2">Describe your module</div>
                  <div className="text-[12px] text-gray-500 mb-6 max-w-md text-center">AI generates models, views, menus, i18n, and actions — a complete module.</div>
                  <div className="flex flex-wrap gap-2 justify-center mb-6">
                    {['Project management with tasks and milestones', 'Inventory with warehouses and stock', 'HR with employees and leave requests'].map(s => (
                      <button key={s} onClick={() => setBuilderInput(s)} className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[11px] text-gray-400 hover:text-white hover:border-white/[0.1] transition-colors text-left max-w-xs">{s}</button>
                    ))}
                  </div>
                  <div className="flex gap-2 w-full max-w-xl">
                    <input value={builderInput} onChange={e => setBuilderInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleBuild()} placeholder="Describe your module..." className="flex-1 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[13px] text-gray-200 placeholder:text-gray-600 focus:outline-none focus:border-violet-500/30" />
                    <button onClick={handleBuild} className="px-5 py-3 rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/20 text-[13px] font-medium flex items-center gap-2"><Sparkles size={14} /> Generate</button>
                  </div>
                </div>
              )}
              {builderStep === 1 && (
                <div className="flex-1 flex flex-col items-center justify-center p-8 animate-fade-in">
                  <div className="w-12 h-12 border-2 border-violet-400/30 border-t-violet-400 rounded-full animate-spin mb-4" />
                  <div className="text-[14px] font-semibold text-white mb-2">Generating module...</div>
                  <div className="text-[12px] text-gray-500">&quot;{builderInput}&quot;</div>
                </div>
              )}
              {builderStep === 2 && (
                <div className="flex-1 overflow-auto">
                  <div className="flex items-center gap-2 px-6 py-3 border-b border-white/[0.05]">
                    <CheckCircle size={14} className="text-emerald-400" /><span className="text-[12px] font-semibold text-white">Generated!</span>
                    <button onClick={() => copyText(builderCode)} className="ml-auto text-[11px] text-gray-400 hover:text-white flex items-center gap-1"><Copy size={11} /> Copy code</button>
                    <button onClick={() => { setBuilderStep(0); setBuilderCode('') }} className="text-[11px] text-gray-400 hover:text-white">← New</button>
                  </div>
                  <pre className="p-5 text-[12px] font-mono text-gray-300 leading-[1.7]">{colorize(builderCode)}</pre>
                </div>
              )}
            </div>
          )}

          {/* ═══ NO-CODE MAKER ═══ */}
          {tab === 'maker' && (
            <div className="grid lg:grid-cols-5 divide-x divide-white/[0.04] min-h-[520px]">
              <div className="p-4">
                <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Drag Fields</div>
                {['String', 'Number', 'Decimal', 'Boolean', 'Date', 'Enum', 'Relation', 'Image'].map(ft => (
                  <button key={ft} onClick={() => setMakerFields(f => [...f, { name: ft.toLowerCase(), type: ft, required: false }])} className="w-full flex items-center gap-2 px-2.5 py-1.5 mb-1.5 rounded-lg bg-white/[0.02] border border-white/[0.05] text-[11px] text-gray-300 hover:border-white/[0.1] hover:bg-white/[0.04] transition-all">
                    <Plus size={9} className="text-gray-600" /> {ft}
                  </button>
                ))}
              </div>
              <div className="lg:col-span-3 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2"><Wand2 size={15} className="text-purple-400" /><span className="text-[13px] font-semibold text-white">Schema</span><Tag color="brand">{makerFields.length} fields</Tag></div>
                  <button onClick={handleMakerSave} className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px] font-medium">{makerGenerated ? '✓ Generated!' : '💾 Save & Generate'}</button>
                </div>
                <div className="space-y-2">
                  {makerFields.map((field, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.06] group hover:border-white/[0.12] transition-all">
                      <span className="text-gray-600 cursor-grab">⠿</span>
                      <div className="w-3 h-3 rounded-full bg-violet-400/40 border border-violet-400/60" />
                      <input value={field.name} onChange={e => setMakerFields(f => f.map((ff, j) => j === i ? { ...ff, name: e.target.value } : ff))} className="bg-transparent text-[12px] text-white font-medium w-28 focus:outline-none" />
                      <select value={field.type} onChange={e => setMakerFields(f => f.map((ff, j) => j === i ? { ...ff, type: e.target.value } : ff))} className="bg-transparent text-[11px] text-gray-400 border border-white/[0.06] rounded-lg px-2 py-1 focus:outline-none">
                        {['String', 'Number', 'Decimal', 'Boolean', 'Date', 'Enum', 'Relation', 'Image'].map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <label className="flex items-center gap-1 text-[10px] text-gray-500 cursor-pointer">
                        <input type="checkbox" checked={field.required} onChange={e => setMakerFields(f => f.map((ff, j) => j === i ? { ...ff, required: e.target.checked } : ff))} className="rounded border-white/20 bg-transparent w-3 h-3" /> req
                      </label>
                      <button onClick={() => setMakerFields(f => f.filter((_, j) => j !== i))} className="ml-auto text-gray-700 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"><X size={12} /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Preview</div>
                <div className="space-y-3">
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-3">
                    <div className="text-[10px] text-emerald-400 mb-1.5">Database</div>
                    <div className="text-[9px] font-mono text-gray-500 space-y-0.5">{makerFields.map(f => <div key={f.name}>{f.name} → {f.type.toLowerCase()}{f.required ? ' NOT NULL' : ''}</div>)}</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-3">
                    <div className="text-[10px] text-blue-400 mb-1.5">APIs</div>
                    <div className="text-[9px] text-gray-500">7 protocols × {makerFields.length} fields</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-3">
                    <div className="text-[10px] text-violet-400 mb-1.5">Views</div>
                    <div className="text-[9px] text-gray-500">List ({makerFields.length} cols) + Form</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-3">
                    <div className="text-[10px] text-emerald-400 mb-1.5">MCP</div>
                    <div className="text-[9px] text-gray-500">5 tools ready</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

const modelCode = `@Model({ tableName: 'products', audit: true })
export class Product extends BaseModel {
  static schema = {
    id:       { type: 'uuid', primary: true },
    name:     { type: 'string', required: true },
    price:    { type: 'decimal', precision: 10 },
    category: { type: 'many2one', ref: 'categories' },
    status:   { type: 'enum', enum: ['draft','active','archived'] },
    image:    { type: 'string', widget: 'image' },
  }

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'draft', to: 'active', label: 'Publish' },
      { from: 'active', to: 'archived', label: 'Archive' },
    ]
  }
}`

const viewCode = `[{
  id: 'product.list', model: 'Product', type: 'list',
  fields: {
    name:   { type: 'string', string: 'Name' },
    price:  { type: 'decimal', string: 'Price' },
    status: { type: 'enum', widget: 'badge' },
  },
  search: true, create: true, export: true,
  filters: [{ id: 'active', domain: [['status','=','active']] }],
}, {
  id: 'product.form', model: 'Product', type: 'form',
  header: {
    actions: ['publish', 'archive'],
    smartButtons: [{ label: 'Orders', icon: 'file-text' }],
  },
  layout: { tabs: [
    { name: 'General', fields: ['name','price','status'] },
    { name: 'Media', fields: ['image'] },
  ]},
}]`

function colorize(text: string): React.ReactNode {
  return text.split('\n').map((line, li) => (
    <div key={li}>
      {line.startsWith('//') ? <span className="text-gray-600 italic">{line}</span> : (
        line.split(/('(?:[^'\\]|\\.)*')/g).map((part, i) => {
          if (part.startsWith("'")) return <span key={i} className="text-emerald-400">{part}</span>
          const tokens = part.split(/\b(export|class|extends|static|const|type|true|false|null|@Model|\d+)\b/)
          return <span key={i}>{tokens.map((tok, j) => {
            if (/^(export|class|extends|static|const)$/.test(tok)) return <span key={j} className="text-violet-400">{tok}</span>
            if (tok === 'type') return <span key={j} className="text-violet-400">{tok}</span>
            if (tok === '@Model') return <span key={j} className="text-amber-400">{tok}</span>
            if (/^(true|false|null)$/.test(tok)) return <span key={j} className="text-blue-400">{tok}</span>
            if (/^\d+$/.test(tok)) return <span key={j} className="text-amber-300">{tok}</span>
            return <span key={j}>{tok}</span>
          })}</span>
        })
      )}
    </div>
  ))
}
