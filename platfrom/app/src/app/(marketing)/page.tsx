import Link from 'next/link'

export default function AppLandingPage() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20 md:py-28 text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-foreground/10 px-3 h-7 text-[11px] uppercase tracking-wider text-foreground/70 mb-8">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Buildlish — Control plane
      </span>
      <h1 className="text-4xl sm:text-5xl md:text-[56px] font-semibold tracking-tight leading-[1.05]">
        Sign in to <span className="gradient-text">your workspace.</span>
      </h1>
      <p className="mt-5 text-lg text-foreground/60 max-w-xl mx-auto">
        Workspaces, environments, deployments, billing — the operational
        home for your Buildlish-powered business.
      </p>
      <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/signup" className="btn-brand inline-flex h-11 items-center px-6 rounded-lg font-medium">
          Create a workspace
        </Link>
        <Link href="/login" className="inline-flex h-11 items-center px-6 rounded-lg font-medium border border-foreground/15 hover:bg-foreground/[0.04]">
          Sign in
        </Link>
      </div>
    </section>
  )
}
