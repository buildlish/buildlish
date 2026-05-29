import Link from 'next/link'

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-sm text-foreground/60">
        Welcome back. Enter the email tied to your workspace.
      </p>
      <form className="mt-8 space-y-4" action="/api/auth/login" method="post">
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Email</span>
          <input
            type="email"
            name="email"
            required
            autoFocus
            className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wider text-foreground/55">Password</span>
          <input
            type="password"
            name="password"
            required
            className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
          />
        </label>
        <button type="submit" className="btn-brand inline-flex h-10 w-full items-center justify-center rounded-md font-medium">
          Sign in
        </button>
      </form>
      <p className="mt-6 text-sm text-foreground/60">
        New to Buildlish? <Link href="/signup" className="text-foreground hover:underline">Create a workspace</Link>.
      </p>
    </section>
  )
}
