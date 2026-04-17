import {
  Nav, HeroBadge, HeroHeadline, Stats, Features,
  Playground, CTA, Footer,
} from '@/components/landing'

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Nav />

      {/* ═══ HERO ═══ */}
      <section className="relative overflow-hidden pt-32 pb-16 sm:pt-40 sm:pb-20">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-300px] left-1/2 -translate-x-1/2 w-[900px] h-[600px] bg-brand-500/[0.07] rounded-full blur-[150px] animate-glow-pulse" />
          <div className="absolute top-[50px] right-[-200px] w-[500px] h-[500px] bg-accent-500/[0.05] rounded-full blur-[120px] animate-glow-pulse" style={{ animationDelay: '1.5s' }} />
          <div className="absolute bottom-[-100px] left-[-100px] w-[400px] h-[400px] bg-emerald-500/[0.03] rounded-full blur-[100px] animate-glow-pulse" style={{ animationDelay: '3s' }} />
          <div className="absolute inset-0 opacity-[0.025]" style={{ backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`, backgroundSize: '60px 60px' }} />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <HeroBadge />
          <HeroHeadline />
        </div>
      </section>

      {/* ═══ PLAYGROUND — The full interactive demo ═══ */}
      <Playground />

      <Stats />
      <Features />
      <CTA />
      <Footer />
    </div>
  )
}
