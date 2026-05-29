import Link from 'next/link'

export default function SignupPage() {
  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="text-2xl font-semibold tracking-tight">Create a workspace</h1>
      <p className="mt-2 text-sm text-foreground/60">
        One workspace = one business. You can invite teammates and spin up
        environments right after.
      </p>
      <form className="mt-8 space-y-4" action="/api/auth/signup" method="post">
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Workspace name</span>
          <input
            type="text" name="workspaceName" required autoFocus
            className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
            placeholder="Acme Motors"
          />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Slug</span>
          <div className="mt-1 flex items-center rounded-md border border-foreground/15 bg-background focus-within:border-foreground/40">
            <input
              type="text" name="workspaceSlug" required pattern="[a-z0-9-]+"
              className="flex-1 h-10 px-3 bg-transparent focus:outline-none"
              placeholder="acme"
            />
            <span className="px-3 text-sm text-foreground/45">.buildlish.app</span>
          </div>
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Email</span>
          <input
            type="email" name="email" required
            className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Password</span>
          <input
            type="password" name="password" required minLength={10}
            className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
          />
        </label>
        <button type="submit" className="btn-brand inline-flex h-10 w-full items-center justify-center rounded-md font-medium">
          Create workspace
        </button>
      </form>
      <p className="mt-6 text-sm text-foreground/60">
        Already have one? <Link href="/login" className="text-foreground hover:underline">Sign in</Link>.
      </p>
    </section>
  )
}
