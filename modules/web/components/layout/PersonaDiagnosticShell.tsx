import React from 'react'
import { useCurrentUser, useAuth } from '@/core/AppContext'
import { PersonaShellRegistry } from '@/core/PersonaShellRegistry'
import { Button } from '@/components/ui/button'
import { AlertTriangle, LogOut } from 'lucide-react'

/**
 * PersonaDiagnosticShell — Rendered when an authenticated user resolves
 * to a persona whose `shellCode` has no registered shell, OR when the
 * user matches no persona at all (PersonaResolver returned null).
 *
 * This is intentionally NOT a "log in as admin" screen and NOT a silent
 * fallback to the AppShell. Both behaviors would hide real
 * misconfiguration:
 *   - silent fallback ships the wrong UI to the wrong audience
 *   - auto-redirect to admin loses the operator's signal about which
 *     module is missing
 *
 * Instead it shows the operator exactly what went wrong and what to do:
 *   - the user's resolved persona (or "none")
 *   - the shellCode the persona is asking for
 *   - the list of shellCodes that ARE registered, so they can see if
 *     a module needs to be installed or the persona's shellCode needs
 *     a typo fix
 *   - a logout button so the operator can switch users
 *
 * If the operator is the admin they go fix the persona row. If they're
 * a regular user they hand the screen to support.
 */
export function PersonaDiagnosticShell() {
  const user = useCurrentUser()
  const { logout } = useAuth()

  const personaCode = (user as any)?.personaCode || null
  const expectedShell = (user as any)?.personaShellCode || null
  const available = PersonaShellRegistry.list()

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-2xl w-full border border-border rounded-lg bg-card text-card-foreground shadow-sm">
        <div className="p-6 border-b border-border flex items-start gap-4">
          <AlertTriangle className="h-6 w-6 text-amber-500 flex-shrink-0 mt-1" />
          <div className="flex-1">
            <h1 className="text-lg font-semibold">No shell registered for this persona</h1>
            <p className="text-sm text-muted-foreground mt-1">
              You are logged in, but the frontend doesn't know which UI to render for your
              persona. This is a configuration issue, not a permission issue.
            </p>
          </div>
        </div>

        <dl className="p-6 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
          <dt className="text-muted-foreground">User</dt>
          <dd className="col-span-2 font-mono">{user?.email || user?.username || user?.id || '—'}</dd>

          <dt className="text-muted-foreground">Resolved persona</dt>
          <dd className="col-span-2 font-mono">
            {personaCode || <span className="text-amber-600">none — no persona matched this user</span>}
          </dd>

          <dt className="text-muted-foreground">Expected shellCode</dt>
          <dd className="col-span-2 font-mono">
            {expectedShell || <span className="text-muted-foreground">—</span>}
          </dd>

          <dt className="text-muted-foreground">Available shells</dt>
          <dd className="col-span-2">
            {available.length === 0 ? (
              <span className="text-amber-600">
                None. No frontend module has called <code>PersonaShellRegistry.register()</code>.
              </span>
            ) : (
              <ul className="space-y-1">
                {available.map((s) => (
                  <li key={s.code} className="font-mono">
                    {s.code}
                    {s.label && <span className="text-muted-foreground"> — {s.label}</span>}
                    {s.module && <span className="text-muted-foreground"> ({s.module})</span>}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </dl>

        <div className="p-6 border-t border-border bg-muted/30">
          <h2 className="text-sm font-medium mb-2">How to fix</h2>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            {!personaCode && (
              <li>
                Open the <strong>Personas</strong> admin and confirm at least one persona's
                <code className="mx-1 px-1 bg-background rounded">matchRules</code>
                evaluates true for this user. An empty <code>matchRules</code> array is a
                catch-all.
              </li>
            )}
            {personaCode && expectedShell && !available.some((s) => s.code === expectedShell) && (
              <li>
                The persona <code className="mx-1 px-1 bg-background rounded">{personaCode}</code> is
                pointing at shellCode <code className="mx-1 px-1 bg-background rounded">{expectedShell}</code>,
                but no frontend module has registered that shell. Install the module that
                owns it, or edit the persona to point at one of the available shells above.
              </li>
            )}
            {available.length === 0 && (
              <li>
                Confirm <code className="mx-1 px-1 bg-background rounded">modules/web</code> is
                installed and that <code>registerPersonaShells()</code> runs at boot. The
                default admin shell registers under code{' '}
                <code className="mx-1 px-1 bg-background rounded">admin</code>.
              </li>
            )}
          </ol>

          <div className="mt-4 flex justify-end">
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
