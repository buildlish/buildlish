import Link from 'next/link'
import { ArrowRight, ExternalLink } from 'lucide-react'

export function CTA() {
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-brand-500/[0.06] rounded-full blur-[120px]" />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
        <h2 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
          Start building today
        </h2>
        <p className="text-base text-gray-400 mb-10 max-w-md mx-auto">
          Open source. MIT licensed. Run locally, deploy anywhere.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="https://github.com/buildlish/buildlish" className="group flex items-center gap-2.5 bg-white text-[#09090b] font-semibold rounded-xl px-8 py-3.5 text-sm hover:bg-gray-200 transition-colors">
            <svg width={17} height={17} viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
            Get Started
            <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
          </a>
          <Link href="/docs" className="flex items-center gap-2 border border-white/10 text-gray-300 font-medium rounded-xl px-8 py-3.5 text-sm hover:bg-white/[0.04] hover:border-white/20 transition-all">
            Documentation <ExternalLink size={13} />
          </Link>
        </div>
      </div>
    </section>
  )
}
