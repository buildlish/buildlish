const stats = [
  { value: '418+', label: 'Auto-Generated Tools' },
  { value: '14', label: 'View Types' },
  { value: '36+', label: 'Field Widgets' },
  { value: '8', label: 'API Protocols' },
  { value: '80+', label: 'MCP Resources' },
]

export function Stats() {
  return (
    <section className="border-y border-white/[0.04]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 text-center stagger">
          {stats.map(s => (
            <div key={s.label}>
              <div className="text-3xl sm:text-4xl font-bold bg-gradient-to-b from-white to-gray-400 bg-clip-text text-transparent mb-1">{s.value}</div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
