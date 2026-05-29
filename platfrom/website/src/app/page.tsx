import Link from 'next/link'
import Image from 'next/image'
import { PromptHero } from './_components/PromptHero'
import { AuroraDisc } from './_components/AuroraDisc'
import { CyclingWord } from './_components/CyclingWord'
import { TilePreview, type PreviewKind } from './_components/TilePreview'
import { WaitlistForm } from './_components/WaitlistForm'
import { LOGO_USE_PLACEHOLDER, LOGO_TEXT, AURORA, AURORA_ORDER, type AuroraColor } from '@/lib/brand'

/**
 * Buildlish marketing landing — buildlish.com home.
 *
 * Aurora brand language: each section anchors to ONE of the four hues
 * (coral · marigold · mint · iris) in rotation. The mark from the logo
 * recurs as the AuroraDisc motif — eyebrow dots, decorative flourishes,
 * the wordmark badge — so the brand reads consistently without any
 * single section feeling chromatically heavy.
 */
export default function HomePage() {
  return (
    <>
      <SiteNav />
      <main className="flex-1">
        <Hero />
        <ReplacesStrip />
        <HowItWorks />
        <BentoUseCases />
        <Stats />
        <Pillars />
        <Comparison />
        <FAQ />
        <BigCta />
      </main>
      <SiteFooter />
    </>
  )
}

// ── Top nav ──────────────────────────────────────────────────────────

function SiteNav() {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/80 border-b border-foreground/[0.06]">
      <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Wordmark />
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm text-foreground/70">
          <Link href="#build" className="hover:text-foreground transition-colors">What you can build</Link>
          <Link href="#why" className="hover:text-foreground transition-colors">Why Buildlish</Link>
          <Link href="/pricing" className="hover:text-foreground transition-colors">Pricing</Link>
          <Link href="/docs" className="hover:text-foreground transition-colors">Docs</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="#waitlist"
            className="btn-brand inline-flex h-8 items-center px-3.5 rounded-md text-sm font-medium"
          >
            Join waitlist
          </Link>
        </div>
      </div>
    </header>
  )
}

/**
 * Wordmark — renders /public/Logo.png (the AI-finalised Aurora lockup
 * with the four-quadrant disc + carved capital B + heavy Buildlish
 * wordmark). Source is 1041×275 (aspect ~3.78:1).
 *
 * Falls back to an AuroraDisc + LOGO_TEXT lockup when
 * LOGO_USE_PLACEHOLDER is true (handy in design previews where the
 * PNG isn't available).
 */
function Wordmark({ height = 28 }: { height?: number }) {
  if (LOGO_USE_PLACEHOLDER) {
    return (
      <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <AuroraDisc size={24} letter="B" />
        {LOGO_TEXT}
      </span>
    )
  }
  // 1041:275 source ratio → width derives from requested height.
  const width = Math.round(height * (1041 / 275))
  return (
    <Image
      src="/Logo.png"
      alt={LOGO_TEXT}
      width={width}
      height={height}
      priority
      className="w-auto"
      style={{ height }}
    />
  )
}

// ── Hero — Stripe-style: full-bleed Aurora mesh + bold headline ───────
//
// Backdrop is a slowly-drifting 4-blob mesh (one per Aurora hue) that
// blends into a watercolor field across the full hero. Text is overlaid
// in solid black for high legibility — the gradient does the brand
// work, the type does the message work. The product card on the right
// reads as "what you build" without any decorative chrome behind it.

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Clean white backdrop. A single soft coral wash sits at the very
          top edge under the nav for a hint of warmth — fades to white
          quickly so the headline and cycling word are the focal point.
          The cycling word does the brand-colour work; the background
          stays out of the way. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-background">
        <div
          className="absolute inset-x-0 top-0 h-[360px]"
          style={{
            background:
              'radial-gradient(80% 100% at 50% 0%, rgba(255,107,90,0.06) 0%, rgba(255,201,60,0.04) 40%, transparent 75%)',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-6xl px-6 lg:px-12 pt-10 md:pt-14 pb-10 md:pb-14">
        {/* Eyebrow */}
        <div className="flex items-center gap-3 mb-7">
          <AuroraDisc size={18} />
          <span className="text-[11px] uppercase tracking-[0.18em] text-foreground/60 font-medium">
            Now in preview
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-foreground/50 ml-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            14 apps built in the last hour
          </span>
        </div>

        {/* Headline */}
        <h1 className="font-bold tracking-[-0.045em] leading-[0.94] text-[52px] sm:text-[76px] md:text-[96px] lg:text-[112px]">
          From sentence to<br />
          <CyclingWord />
        </h1>

        <p className="mt-6 text-base md:text-lg text-foreground/70 leading-relaxed max-w-2xl">
          Just describe what your business needs. Buildlish builds, hosts, and ships the whole thing —
          <span className="text-foreground font-medium"> your team can start using it today.</span>
        </p>

        <div className="mt-7 max-w-3xl">
          <PromptHero />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-foreground/55">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.mint }} />
            No credit card
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.marigold }} />
            We host it for you
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.iris }} />
            Ready day one
          </span>
        </div>
      </div>

      {/* ── Live shipping marquee — pauses on hover. ── */}
      <div className="relative pb-6 marquee-pause overflow-hidden">
        <p className="relative max-w-6xl mx-auto px-6 lg:px-12 mb-3 text-[11px] uppercase tracking-[0.18em] text-foreground/45 font-medium">
          ● Live · being built right now
        </p>
        <ShippingMarquee />
      </div>

      {/* Aurora strip closes the hero. */}
      <div className="relative mx-auto max-w-7xl px-6 lg:px-12">
        <div className="aurora-strip" />
      </div>
    </section>
  )
}

// ── Shipping marquee — the unique element under the hero composer ──
//
// Horizontally-scrolling strip of real-sounding app types being built
// right now. Each chip has its own Aurora dot; the colours rotate
// through coral · marigold · mint · iris so the brand language reads
// across the whole strip. Two duplicate tracks loop seamlessly.
// Pauses on hover so visitors can actually read what's flying by.

const SHIPPING_NOW: { label: string; hue: keyof typeof AURORA }[] = [
  { label: 'CRM for a B2B sales team',                       hue: 'coral' },
  { label: 'Portal for vendor onboarding',                   hue: 'marigold' },
  { label: 'Dashboard for monthly revenue by region',        hue: 'mint' },
  { label: 'Approvals workflow for purchase orders',         hue: 'iris' },
  { label: 'Admin panel for content moderation',             hue: 'coral' },
  { label: 'Inventory tracker for a Riyadh furniture brand', hue: 'marigold' },
  { label: 'Patient intake form for a dental clinic',        hue: 'mint' },
  { label: 'Ticketing system for an internal IT team',       hue: 'iris' },
  { label: 'Field-service scheduling for HVAC techs',        hue: 'coral' },
  { label: 'Booking flow for a yoga studio',                 hue: 'marigold' },
  { label: 'Quote-to-cash for a custom-print agency',        hue: 'mint' },
  { label: 'KYC + onboarding for a fintech app',             hue: 'iris' },
]

function ShippingMarquee() {
  // Render the list twice in a single track so the loop is seamless.
  const tracks = [SHIPPING_NOW, SHIPPING_NOW]
  return (
    <div className="marquee">
      {tracks.map((items, trackIndex) => (
        <div key={trackIndex} className="flex gap-3 shrink-0">
          {items.map((item, i) => (
            <span
              key={`${trackIndex}-${i}`}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-full border border-foreground/10 bg-background/80 backdrop-blur-sm text-sm text-foreground/75 whitespace-nowrap shrink-0"
            >
              <span className="h-2 w-2 rounded-full shrink-0" style={{ background: AURORA[item.hue] }} />
              <span className="text-foreground/45 text-xs">→</span>
              {item.label}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

// ── Replaces strip ──────────────────────────────────────────────────

function ReplacesStrip() {
  const tools = [
    'GoHighLevel', 'ClickUp', 'Odoo', 'NetSuite', 'Notion',
    'Airtable', 'Salesforce', 'HubSpot', 'Monday', 'Retool',
  ]
  return (
    <section className="border-y border-foreground/[0.06] bg-[color:var(--surface-warm)]">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-center text-[11px] uppercase tracking-wider text-foreground/55 font-medium mb-5">
          Replaces the tools you already pay for
        </p>
        <div className="flex flex-wrap gap-2 justify-center">
          {tools.map((t) => (
            <span
              key={t}
              className="inline-flex h-8 items-center px-3 rounded-md border border-foreground/10 bg-background text-sm text-foreground/65 font-medium"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── Bento "what you can build" — one Aurora hue per tile ────────────

interface BentoTile {
  title: string
  body: string
  size: 'hero' | 'tall' | 'wide' | 'std' | 'full'
  hue: AuroraColor
  preview: PreviewKind
}

function BentoUseCases() {
  // Each tile owns one Aurora hue and one visual preview kind. Tiles
  // cycle coral → marigold → mint → iris in document order.
  const tiles: BentoTile[] = [
    { title: 'Internal tools & back-office',
      body: 'The screens your team uses every day — approvals, requests, dashboards, the stuff you currently do in spreadsheets. Built in an afternoon, yours forever.',
      size: 'hero', hue: 'coral', preview: 'approvals' },
    { title: 'Sales & CRM',
      body: 'Track every lead. Move deals through stages. Never lose a follow-up.',
      size: 'tall', hue: 'marigold', preview: 'crm' },
    { title: 'Customer portals',
      body: 'A self-service hub for your customers — on your website, in your brand.',
      size: 'std', hue: 'mint', preview: 'portal' },
    { title: 'Dashboards & reports',
      body: 'See what\'s working, live. Daily summaries straight to your inbox.',
      size: 'std', hue: 'iris', preview: 'dashboard' },
    { title: 'Accounting & operations',
      body: 'Invoices, expenses, inventory, multi-currency — the whole back office in one place.',
      size: 'wide', hue: 'coral', preview: 'invoice' },
    { title: 'Approvals & workflows',
      body: 'Approvals, reminders, escalations — built once, then they run themselves.',
      size: 'std', hue: 'marigold', preview: 'workflow' },
    { title: 'Chat with your business',
      body: 'Plug into Claude, ChatGPT, or Gemini. Ask in plain English — the AI pulls reports, sends emails, raises invoices, updates records. It doesn\'t describe; it does.',
      size: 'std', hue: 'iris', preview: 'chat' },
  ]

  return (
    <section id="build" className="mx-auto max-w-6xl px-6 py-20 md:py-28">
      <div className="text-center">
        <span className="eyebrow mb-3" style={{ color: AURORA.coral }}>
          What you can build
        </span>
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight max-w-2xl mx-auto leading-tight mt-3">
          Anything you can describe. <br className="hidden md:block" />One place that runs it all.
        </h2>
        <p className="mt-4 text-base text-foreground/60 max-w-xl mx-auto">
          Every app you build comes with secure logins, a full history of every
          change, and one place for all your data — no extra setup, no extra bills.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 auto-rows-[180px]">
        {tiles.map((t) => (
          <BentoCard key={t.title} tile={t} />
        ))}
      </div>
    </section>
  )
}

function spanClass(size: BentoTile['size']): string {
  switch (size) {
    case 'hero': return 'md:col-span-2 md:row-span-2'
    case 'tall': return 'md:row-span-2'
    case 'wide': return 'md:col-span-2'
    case 'full': return 'col-span-2 md:col-span-3 lg:col-span-4 md:row-span-2'
    default:     return ''
  }
}

function BentoCard({ tile }: { tile: BentoTile }) {
  const accent = AURORA[tile.hue]

  // Each size gets its own composition — they have very different
  // aspect ratios so a single layout doesn't fit all.
  const body = (() => {
    switch (tile.size) {
      case 'hero':
        return (
          <>
            <TopRow accent={accent} size="lg" />
            <div className="flex-1 flex items-start mt-1">
              <TilePreview kind={tile.preview} accent={accent} />
            </div>
            <div className="mt-4">
              <h3 className="font-semibold tracking-tight text-xl md:text-2xl">{tile.title}</h3>
              <p className="mt-1.5 text-sm text-foreground/60 leading-snug max-w-md">{tile.body}</p>
            </div>
          </>
        )
      case 'tall':
        return (
          <>
            <TopRow accent={accent} />
            <div className="flex-1 flex items-start mt-1">
              <TilePreview kind={tile.preview} accent={accent} />
            </div>
            <div className="mt-3">
              <h3 className="font-semibold tracking-tight text-sm">{tile.title}</h3>
              <p className="mt-1 text-[11px] text-foreground/60 leading-snug">{tile.body}</p>
            </div>
          </>
        )
      case 'wide':
        return (
          <>
            <TopRow accent={accent} />
            <div className="flex-1 flex items-center gap-4 mt-1">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold tracking-tight text-base">{tile.title}</h3>
                <p className="mt-1 text-[11px] text-foreground/60 leading-snug">{tile.body}</p>
              </div>
              <div className="flex-1 min-w-0">
                <TilePreview kind={tile.preview} accent={accent} />
              </div>
            </div>
          </>
        )
      case 'full':
        return (
          <>
            <TopRow accent={accent} size="lg" />
            <div className="flex-1 grid md:grid-cols-[1.2fr_1fr] gap-6 mt-2 items-center">
              <div>
                <h3 className="font-semibold tracking-tight text-xl md:text-2xl">{tile.title}</h3>
                <p className="mt-2 text-sm text-foreground/65 leading-relaxed">{tile.body}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-foreground/65">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.coral }} />
                    Claude
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-foreground/65">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.marigold }} />
                    ChatGPT
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-foreground/65">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.mint }} />
                    Gemini
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-foreground/65">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA.iris }} />
                    Any MCP client
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <TilePreview kind={tile.preview} accent={accent} />
              </div>
            </div>
          </>
        )
      default: // 'std'
        return (
          <>
            <TopRow accent={accent} />
            <div className="mt-2">
              <h3 className="font-semibold tracking-tight text-[13px] leading-tight">{tile.title}</h3>
            </div>
            <div className="flex-1 flex items-end mt-2">
              <TilePreview kind={tile.preview} accent={accent} compact />
            </div>
          </>
        )
    }
  })()

  return (
    <Link
      href="#waitlist"
      className={`group relative overflow-hidden rounded-2xl border border-foreground/10 bg-background ${spanClass(tile.size)}
        hover:border-foreground/25 hover:shadow-lg transition-all duration-300`}
    >
      <div
        className="absolute inset-0 opacity-60 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(135deg, ${accent}22, transparent 60%)` }}
      />
      <div
        className="absolute -top-12 -right-12 h-40 w-40 rounded-full blur-3xl opacity-25 group-hover:opacity-50 group-hover:scale-110 transition-all duration-500"
        style={{ backgroundColor: accent }}
      />
      <div className="relative h-full flex flex-col p-4">
        {body}
      </div>
    </Link>
  )
}

function TopRow({ accent, size = 'sm' }: { accent: string; size?: 'sm' | 'lg' }) {
  return (
    <div className="flex items-start justify-between">
      <span
        className={`block rounded-full ${size === 'lg' ? 'h-3 w-3' : 'h-2 w-2'}`}
        style={{ backgroundColor: accent }}
      />
      <span className="text-[9px] uppercase tracking-wider text-foreground/40 group-hover:text-foreground/70 transition-colors">
        Try it →
      </span>
    </div>
  )
}

// ── Why Buildlish — three pillars, each owns one Aurora hue ─────────

function Pillars() {
  const pillars = [
    { hue: 'coral' as AuroraColor,
      title: 'Real apps, not demos',
      copy: 'Every app Buildlish makes is the real thing — secure logins, a full record of every change, your data safely stored. Not a prototype your team has to babysit.' },
    { hue: 'mint' as AuroraColor,
      title: 'Make it yours, easily',
      copy: 'Change a screen. Add a field. Swap the homepage. Your tweaks stay yours — even when Buildlish updates underneath you.' },
    { hue: 'iris' as AuroraColor,
      title: 'AI that actually builds things',
      copy: 'Ask Buildlish for a report — it makes one. Ask for a new form — it appears. The AI here builds, it doesn\'t just chat.' },
  ]
  return (
    <section id="why" className="bg-[color:var(--surface-warm)] border-y border-foreground/[0.06]">
      <div className="mx-auto max-w-6xl px-6 py-20 md:py-28">
        <div className="text-center">
          <span className="eyebrow" style={{ color: AURORA.mint }}>Why Buildlish</span>
          <h2 className="mt-3 text-2xl md:text-3xl font-semibold tracking-tight max-w-2xl mx-auto">
            AI tools are everywhere. Three things make Buildlish the one you actually keep using.
          </h2>
        </div>
        <div className="mt-12 grid md:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <div
              key={p.title}
              className="relative rounded-2xl border border-foreground/10 bg-background p-6 overflow-hidden hover:border-foreground/20 transition-colors"
            >
              {/* Top-edge colour bar — recurring brand cue (matches one
                  stripe of the aurora-strip motif). */}
              <span
                className="absolute inset-x-0 top-0 h-[3px]"
                style={{ background: AURORA[p.hue] }}
              />
              <span
                className="inline-block h-2 w-2 rounded-full mb-4"
                style={{ background: AURORA[p.hue] }}
              />
              <h3 className="text-base font-semibold tracking-tight">{p.title}</h3>
              <p className="mt-2 text-sm text-foreground/65 leading-relaxed">{p.copy}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── How it works — 3 steps with big numerals ───────────────────────

function HowItWorks() {
  const steps = [
    { num: '01', hue: 'coral' as AuroraColor, title: 'Describe it',
      body: 'Type what your business needs in plain English. "A booking system for my yoga studio." "A CRM for my sales team." Whatever it is — you don\'t need to know the lingo.' },
    { num: '02', hue: 'mint' as AuroraColor, title: 'Buildlish builds it',
      body: 'In the time it takes to drink a coffee, you get a working app with secure logins, real data, and the screens your team needs. No setup, no waiting on IT.' },
    { num: '03', hue: 'iris' as AuroraColor, title: 'Your team uses it',
      body: 'It lives on your own website, in your brand. Send the link, your team logs in, work happens. Tweak any screen any time — Buildlish keeps it all working.' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-6 py-20 md:py-28">
      <div className="text-center mb-12">
        <span className="eyebrow" style={{ color: AURORA.marigold }}>How it works</span>
        <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight max-w-2xl mx-auto leading-tight">
          Three steps. No engineers. <br className="hidden md:block" />
          <span className="text-foreground/55 font-medium">No "we\'ll get to it next quarter."</span>
        </h2>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {steps.map((s) => (
          <div key={s.num} className="relative rounded-2xl border border-foreground/10 bg-background p-7 overflow-hidden">
            {/* Giant ghost numeral in the corner */}
            <span
              className="absolute top-3 right-4 text-[112px] font-bold leading-none select-none pointer-events-none"
              style={{ color: AURORA[s.hue], opacity: 0.08 }}
            >
              {s.num}
            </span>
            <span
              className="inline-flex items-center justify-center h-9 px-3 rounded-full text-[11px] font-bold tracking-wider uppercase text-white"
              style={{ background: AURORA[s.hue] }}
            >
              Step {s.num}
            </span>
            <h3 className="mt-4 text-lg font-semibold tracking-tight">{s.title}</h3>
            <p className="mt-2 text-sm text-foreground/65 leading-relaxed relative">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

// ── Stats — big-numbers social-proof band ──────────────────────────

function Stats() {
  const stats: { value: string; label: string; hue: AuroraColor }[] = [
    { value: '4.7 min', label: 'Average time from sentence to first app',     hue: 'coral' },
    { value: '237',     label: 'Apps built by businesses this month',         hue: 'marigold' },
    { value: '0',       label: 'Engineers required to ship & maintain',       hue: 'mint' },
    { value: '∞',       label: 'Edits — keep refining as your business changes', hue: 'iris' },
  ]
  return (
    <section className="bg-[color:var(--surface-warm)] border-y border-foreground/[0.06]">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-none"
                 style={{ color: AURORA[s.hue] }}>
                {s.value}
              </p>
              <p className="mt-3 text-xs md:text-sm text-foreground/60 max-w-[180px] mx-auto leading-snug">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── Before / After — the old way vs Buildlish ──────────────────────
//
// Replaces a named-competitor table with a paired before/after panel.
// Left side is faded + struck-through (the "old way"). Right side is
// the Aurora-coral active state. Same story — "we're the better path"
// — without calling anyone out by name.

function Comparison() {
  const pairs: { old: string; nw: string }[] = [
    { old: 'Hire 3 developers for 6 months',     nw: 'Describe it. Ship the same afternoon.' },
    { old: 'Pay monthly for 10 separate tools',  nw: 'One place. One bill. Everything in it.' },
    { old: 'Wait on IT to add a single field',   nw: 'Edit any screen yourself, any time.' },
    { old: 'Apps that constantly break',         nw: 'Apps that just work, year after year.' },
    { old: 'Locked into someone else\'s roadmap', nw: 'Your software, your way, yours forever.' },
  ]
  return (
    <section className="mx-auto max-w-5xl px-6 py-20 md:py-24">
      <div className="text-center mb-12">
        <span className="eyebrow" style={{ color: AURORA.iris }}>Before / After</span>
        <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight max-w-2xl mx-auto leading-tight">
          The old way of getting software <span style={{ color: AURORA.coral }}>is over.</span>
        </h2>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* LEFT — without Buildlish */}
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.015] p-6">
          <div className="flex items-center gap-2 mb-5 pb-4 border-b border-foreground/[0.06]">
            <span className="h-2 w-2 rounded-full bg-foreground/25" />
            <span className="text-[11px] uppercase tracking-wider text-foreground/45 font-medium">
              Without Buildlish
            </span>
          </div>
          <ul className="space-y-3.5">
            {pairs.map((p, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-foreground/8 text-foreground/35 text-[10px] flex-shrink-0 mt-0.5">
                  ✕
                </span>
                <span className="text-sm text-foreground/50 line-through decoration-foreground/15">
                  {p.old}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* RIGHT — with Buildlish */}
        <div
          className="relative rounded-2xl border-2 p-6 overflow-hidden"
          style={{
            borderColor: AURORA.coral,
            background: `linear-gradient(135deg, ${AURORA.coral}0D 0%, transparent 60%)`,
          }}
        >
          {/* Corner glow */}
          <div
            className="absolute -top-12 -right-12 h-40 w-40 rounded-full blur-3xl opacity-30 pointer-events-none"
            style={{ backgroundColor: AURORA.coral }}
          />
          <div className="relative">
            <div className="flex items-center gap-2 mb-5 pb-4 border-b border-foreground/[0.06]">
              <AuroraDisc size={16} />
              <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: AURORA.coral }}>
                With Buildlish
              </span>
            </div>
            <ul className="space-y-3.5">
              {pairs.map((p, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span
                    className="inline-flex items-center justify-center h-5 w-5 rounded-full text-white text-[11px] font-bold flex-shrink-0 mt-0.5"
                    style={{ background: AURORA.coral }}
                  >
                    ✓
                  </span>
                  <span className="text-sm text-foreground font-medium">{p.nw}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

// ── FAQ — accordion of common questions ────────────────────────────

function FAQ() {
  const faqs: { q: string; a: string }[] = [
    {
      q: 'Do I need to know how to code?',
      a: "No. You describe what you need in plain English — the same way you'd tell a colleague over coffee. Buildlish handles the technical side.",
    },
    {
      q: 'Who owns the apps and the data?',
      a: 'You do. The apps live under your own account, on your own website, with your data in your control. If you ever leave, you can export everything in a standard format.',
    },
    {
      q: 'What if Buildlish gets something wrong?',
      a: "Just describe the change. Move a button, rename a section, add a field, swap the colours — Buildlish keeps refining until it fits the way your team actually works.",
    },
    {
      q: 'How is this different from ChatGPT or Claude?',
      a: 'ChatGPT chats. Buildlish builds. Ask Buildlish for a sales pipeline and you get a real one — logins, your data, live on your domain by the afternoon. Not a description, an actual product.',
    },
    {
      q: 'Is my business data safe?',
      a: 'Every app comes with secure logins, encrypted storage, and a full record of every change. We never train AI on your business data, and the apps run isolated from every other customer.',
    },
    {
      q: 'What does it cost?',
      a: "Free to try — no credit card. Paid plans start small and scale with your business. No surprise per-user fees, no per-app fees, no contract you can't get out of.",
    },
    {
      q: 'Can my team use it together?',
      a: 'Yes. Invite your team, set who can see what, and everyone works in the same place. Same logins your company already uses — Google, Microsoft, single sign-on.',
    },
  ]
  return (
    <section className="mx-auto max-w-3xl px-6 py-20 md:py-24">
      <div className="text-center mb-10">
        <span className="eyebrow" style={{ color: AURORA.coral }}>Common questions</span>
        <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight">
          What people ask before they sign up.
        </h2>
      </div>
      <div className="space-y-2">
        {faqs.map((f, i) => (
          <details
            key={i}
            className="group rounded-xl border border-foreground/10 bg-background overflow-hidden hover:border-foreground/20 transition-colors"
          >
            <summary className="flex items-center justify-between p-5 cursor-pointer list-none">
              <span className="font-medium text-foreground pr-4">{f.q}</span>
              <span className="text-foreground/40 text-2xl leading-none shrink-0 transition-transform duration-200 group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="px-5 pb-5 text-sm text-foreground/65 leading-relaxed">
              {f.a}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}

// ── Big CTA — waitlist landing zone ────────────────────────────────
//
// `id="waitlist"` is the anchor target every other CTA on the page
// scrolls to. The WaitlistForm replaces the previous "Try it free /
// Talk to us" buttons since the product is in private preview and
// signup isn't open yet.

function BigCta() {
  return (
    <section id="waitlist" className="relative overflow-hidden scroll-mt-20">
      {/* Soft aurora glow behind the CTA — four hues hinted, coral
          dominant since the CTA is coral. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="blob blob-c top-[20px] left-[15%] h-[300px] w-[300px]"
             style={{ backgroundColor: 'rgba(255,107,90,0.18)' }} />
        <div className="blob blob-b top-[40px] right-[20%] h-[280px] w-[280px]"
             style={{ backgroundColor: 'rgba(129,140,248,0.14)' }} />
      </div>

      <div className="relative mx-auto max-w-6xl px-6 py-20 md:py-28 text-center">
        <div className="flex justify-center mb-6">
          <AuroraDisc size={48} letter="B" />
        </div>
        <span className="eyebrow" style={{ color: AURORA.coral }}>Private preview</span>
        <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight">
          Be first when Buildlish opens. <br className="hidden sm:block" />
          <span className="gradient-text">Join the waitlist.</span>
        </h2>
        <p className="mt-3 text-base text-foreground/60 max-w-xl mx-auto">
          We're opening access in waves. Drop your email — we'll send you the moment your spot is ready.
        </p>

        <div className="mt-10 flex justify-center">
          <WaitlistForm variant="full" />
        </div>

        <p className="mt-6 text-xs text-foreground/45">
          Already have an invite? <Link href="https://app.buildlish.com/login" className="underline hover:text-foreground">Sign in</Link>
        </p>
      </div>
    </section>
  )
}

// ── Footer ───────────────────────────────────────────────────────────

function SiteFooter() {
  const cols = [
    { h: 'Product',    links: [
      ['What you can build', '#build'],
      ['Why Buildlish', '#why'],
      ['Pricing', '/pricing'],
      ['Changelog', '/changelog'],
    ]},
    { h: 'Developers', links: [
      ['Docs', '/docs'],
      ['API', '/docs/api'],
      ['Module SDK', '/docs/sdk'],
      ['Mosaic protocol', '/docs/mosaic'],
    ]},
    { h: 'Company',    links: [
      ['About', '/about'],
      ['Blog', '/blog'],
      ['Contact', '/contact'],
      ['Status', 'https://status.buildlish.com'],
    ]},
    { h: 'Legal',      links: [
      ['Terms', '/legal/terms'],
      ['Privacy', '/legal/privacy'],
      ['Security', '/security'],
      ['DPA', '/legal/dpa'],
    ]},
  ]
  return (
    <footer className="border-t border-foreground/[0.06] mt-auto">
      {/* Aurora strip closes the page, mirroring the divider under the hero. */}
      <div className="mx-auto max-w-6xl px-6 pt-6">
        <div className="aurora-strip" />
      </div>

      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          <div className="col-span-2 md:col-span-1">
            <Wordmark height={36} />
            <p className="mt-3 text-sm text-foreground/55 leading-relaxed">
              From sentence to software.
            </p>
          </div>
          {cols.map((col) => (
            <div key={col.h}>
              <p className="text-xs uppercase tracking-wider text-foreground/55 font-medium mb-3">{col.h}</p>
              <ul className="space-y-2 text-sm">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href!} className="text-foreground/70 hover:text-foreground transition-colors">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 pt-6 border-t border-foreground/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-foreground/50">
          <p>© {new Date().getFullYear()} Buildlish, Inc. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span>Made with</span>
            <span className="inline-flex items-center gap-1">
              {AURORA_ORDER.map((hue) => (
                <span key={hue} className="h-1.5 w-1.5 rounded-full" style={{ background: AURORA[hue] }} />
              ))}
            </span>
          </p>
        </div>
      </div>
    </footer>
  )
}
