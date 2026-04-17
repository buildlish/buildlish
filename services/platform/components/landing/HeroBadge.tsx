export function HeroBadge() {
  return (
    <div className="flex justify-center mb-8 animate-fade-in-down">
      <div className="inline-flex items-center gap-2.5 bg-white/[0.04] border border-white/[0.08] rounded-full px-4 py-1.5 text-[13px] text-gray-300">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping-slow" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        Open Source &middot; MIT Licensed &middot; v0.1
      </div>
    </div>
  )
}
