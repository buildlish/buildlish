import React from 'react'
import { useNavigationStore } from '@/stores/navigation'

/**
 * Fetch installed apps (modules with `application: true`) and hydrate the
 * navigation store's `apps` list. Skips when apps are already loaded
 * (prevents a re-fetch on every shell remount), and retries on the
 * 503/404 windows that occur while the server is still booting modules.
 *
 * The `application=true` filter is the single source of truth for "this
 * is an app" — kept in sync with AppLauncher and CategoryAppRail so all
 * three surfaces show the same set.
 *
 * Lives in its own hook so AppShell's render path stays focused on
 * layout, not data plumbing.
 */
export function useAppFetch(token: string): void {
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)

  React.useEffect(() => {
    if (apps.length > 0) return
    const controller = new AbortController()
    let cancelled = false

    const fetchApps = (retries = 8) => {
      if (cancelled) return
      // `/api/modules/launcher` returns only installed+application apps
      // that own at least one menu, so ghost apps (sub-modules that
      // inherit into a parent, or pure-API modules accidentally flagged
      // application:true) never reach the launcher.
      fetch(`/api/modules/launcher`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      })
        .then((r) => {
          if (cancelled || controller.signal.aborted) return null
          if ((r.status === 503 || r.status === 404) && retries > 0) {
            setTimeout(() => fetchApps(retries - 1), 3000)
            return null
          }
          return r.json()
        })
        .then((result) => {
          if (!result || cancelled || controller.signal.aborted) return
          const appData = (result.data || []).map((a: any) => ({
            id: a.id,
            name: a.name,
            code: a.code,
            description: a.description,
            icon: a.icon,
            color: a.color,
            category: a.category,
            module: a.code,
            sequence: a.sequence || 10,
            status: 'active',
          }))
          appData.sort((a: any, b: any) => a.sequence - b.sequence)
          setApps(appData)
        })
        .catch((err: any) => {
          // AbortError is the expected path during StrictMode unmount /
          // genuine unmount. Never schedule a retry on abort — that
          // would resurrect a request whose caller is already gone —
          // and never let the rejection bubble to unhandledrejection.
          const isAbort = err?.name === 'AbortError'
            || err?.code === 20
            || controller.signal.aborted
          if (isAbort) return
          if (!cancelled && retries > 0) setTimeout(() => fetchApps(retries - 1), 3000)
        })
    }
    fetchApps()

    return () => {
      cancelled = true
      controller.abort()
    }
    // `apps` and `setApps` are stable Zustand selectors; depending only
    // on `token` is intentional — we want one fetch per session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])
}
