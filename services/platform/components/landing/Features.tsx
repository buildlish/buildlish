import {
  Database, Layout, Bot, Boxes, Shield, Wand2, Globe, Zap, Cpu,
} from 'lucide-react'

const features = [
  { icon: Database, title: 'Model-Driven', desc: 'Define schema once. Get database, API, UI, and AI tools — automatically.', color: 'violet' },
  { icon: Layout, title: '14 View Types', desc: 'List, form, kanban, calendar, dashboard, pivot, graph, gallery, gantt, and more.', color: 'blue' },
  { icon: Bot, title: 'AI-Native (MCP)', desc: 'Every model becomes an MCP server. Claude, Cursor, VS Code — connect any AI client.', color: 'emerald' },
  { icon: Boxes, title: 'Modular', desc: 'Self-contained modules with models, views, menus, i18n, and data. Build your own.', color: 'amber' },
  { icon: Shield, title: 'Enterprise Security', desc: 'JWT, RBAC, record rules, field security, OAuth2, audit trail, multi-tenant.', color: 'rose' },
  { icon: Wand2, title: 'No-Code Builder', desc: 'Visual schema designer, view editor, and automation builder. No code needed.', color: 'purple' },
  { icon: Globe, title: 'Multi-Language', desc: 'Per-module i18n with RTL support. 100+ languages included out of the box.', color: 'sky' },
  { icon: Zap, title: 'Real-Time', desc: 'WebSocket events, SSE streaming, live notifications on every record change.', color: 'orange' },
  { icon: Cpu, title: 'Workflows', desc: 'Declarative state machines with transitions, guards, and lifecycle hooks.', color: 'teal' },
]

const colorMap: Record<string, string> = {
  violet: 'from-violet-500/20 to-violet-600/5 border-violet-500/20 text-violet-400',
  blue: 'from-blue-500/20 to-blue-600/5 border-blue-500/20 text-blue-400',
  emerald: 'from-emerald-500/20 to-emerald-600/5 border-emerald-500/20 text-emerald-400',
  amber: 'from-amber-500/20 to-amber-600/5 border-amber-500/20 text-amber-400',
  rose: 'from-rose-500/20 to-rose-600/5 border-rose-500/20 text-rose-400',
  purple: 'from-purple-500/20 to-purple-600/5 border-purple-500/20 text-purple-400',
  sky: 'from-sky-500/20 to-sky-600/5 border-sky-500/20 text-sky-400',
  orange: 'from-orange-500/20 to-orange-600/5 border-orange-500/20 text-orange-400',
  teal: 'from-teal-500/20 to-teal-600/5 border-teal-500/20 text-teal-400',
}

export function Features() {
  return (
    <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-24 sm:py-32">
      <div className="text-center mb-16">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">Built for serious applications</h2>
        <p className="text-base text-gray-400 max-w-lg mx-auto">
          Everything you need to build, deploy, and scale business software.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger">
        {features.map(f => {
          const colors = colorMap[f.color] || colorMap.violet
          return (
            <div key={f.title} className="group p-5 rounded-2xl border border-white/[0.04] bg-white/[0.015] hover:bg-white/[0.03] hover:border-white/[0.08] transition-all duration-300">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colors} border flex items-center justify-center mb-3.5 group-hover:scale-110 transition-transform`}>
                <f.icon size={18} />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">{f.title}</h3>
              <p className="text-[13px] text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
