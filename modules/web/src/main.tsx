/**
 * main.tsx — Application entry point
 *
 * Architecture (inspired by Next.js layouts + Odoo service layer + React-Admin providers):
 *
 *   <Providers>                    ← QueryClient, Theme, Locale, Direction, i18n, Toaster
 *     <AppProvider>                ← Auth state machine (like Odoo's WebClient / React-Admin's authProvider)
 *       <AppRouter />             ← Thin screen switch (like Odoo's ActionManager / Next.js layout routing)
 *         screen=initializing  → resolve("app.loader")   or spinner
 *         screen=setup         → resolve("app.setup")    (DatabaseSetupView)
 *         screen=login         → resolve("app.login")    (LoginView)
 *         screen=loading_profile → spinner
 *         screen=authenticated → PersonaShellRegistry(user.personaShellCode)
 *                                  → falls back to resolve("app.shell", {persona})
 *                                  → falls back to PersonaDiagnosticShell
 *     </AppProvider>
 *   </Providers>
 *
 * Key principles:
 * 1. Zero prop threading — every component uses useAuth()/useSession()/useToken() hooks
 * 2. Every screen is replaceable via ComponentRegistry
 * 3. Providers mount once at root, never re-mount on navigation
 * 4. AppRouter is a pure function of screen state — no side effects
 */
import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/globals.css";
import { Toaster } from "@/components/ui/sonner";
import { useThemeStore } from "@/stores/theme";
import { useLocaleStore } from "@/stores/locale";
import { DirectionProvider } from "@radix-ui/react-direction";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// i18n auto-loads all modules/*/i18n/*.ts via import.meta.glob
import "@/lib/i18n";
// Page registry auto-discovers modules/*/components/pages/*.tsx
import "@/lib/pageRegistry";
// Component registry — bootstraps all defaults + discovers overrides
import { bootstrapComponentRegistry } from "@/core/bootstrap";
import { ComponentRegistry } from "@/core/ComponentRegistry";
import { PersonaShellRegistry } from "@/core/PersonaShellRegistry";
import { TranslationProvider } from "@/lib/TranslationContext";
import { AppProvider, useAuth, useCurrentUser, useToken } from "@/core/AppContext";
import { BrandProvider } from "@/core/BrandContext";
import { SurfaceProvider, useSurfaceKey } from "@/core/SurfaceContext";
import { useCustomizationStore } from "@/stores/customization";
import { CustomizationPanel } from "@/components/customization";
import { ErrorBoundary as RootErrorBoundary } from "@/components/dev/ErrorBoundary";
import { ErrorDebugger } from "@/components/dev/ErrorDebugger";
import { installErrorCapture } from "@/lib/errorCapture";
import { installDeveloperShortcut } from "@/stores/developer";

// Cmd/Ctrl+Shift+D toggles developer mode at runtime. Gating the
// debugger UI + error capture behind a runtime flag means end users
// see a clean app, engineers can flip it on to investigate without
// rebuilding, and the same shortcut works in dev and prod builds.
installDeveloperShortcut();

// Install global error capture BEFORE the React tree mounts so every
// uncaught error, unhandled rejection, console.error, and failed
// fetch lands in the Error Debugger store — but the capture funnel
// is gated on `isDeveloperModeEnabled()` per-event, so end users
// never see anything until they hit the shortcut.
installErrorCapture({
  devServerErrors: (import.meta as any).env?.DEV ?? true,
  getAuthToken: () => {
    try { return localStorage.getItem("buildlish-token") } catch { return null }
  },
});

// ── TanStack Query client ──
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // 30s before background refetch
      gcTime: 5 * 60_000, // 5 min garbage collection
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

// ── Global fetch interceptor: auto-add X-Locale header on API requests ──
const _origFetch = window.fetch;
window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : (input as Request).url;
  if (url.includes("/api/")) {
    const locale = useLocaleStore.getState().locale || "en_US";
    const headers = new Headers(init?.headers);
    if (!headers.has("X-Locale")) {
      headers.set("X-Locale", locale);
    }
    init = { ...init, headers };
  }
  return _origFetch.call(window, input, init);
};

function ThemeInitializer() {
  const applyTheme = useThemeStore((s) => s.applyTheme);
  React.useEffect(() => {
    applyTheme();
  }, [applyTheme]);
  return null;
}

function LocaleInitializer() {
  const applyDirection = useLocaleStore((s) => s.applyDirection);
  React.useEffect(() => {
    applyDirection();
  }, [applyDirection]);
  return null;
}

/**
 * Loads persisted UI customizations from the backend and applies them to
 * the live ComponentRegistry as soon as the user is authenticated.
 * Customizations are scoped per tenant / role / user, so we need a token.
 */
function CustomizationInitializer() {
  const token = useToken();
  const load = useCustomizationStore((s) => s.load);
  const loaded = useCustomizationStore((s) => s.loaded);
  React.useEffect(() => {
    if (token && !loaded) load(token);
  }, [token, loaded, load]);
  return null;
}

/** Wraps all Radix UI components with the correct text direction */
function RadixDirectionProvider({ children }: { children: React.ReactNode }) {
  const direction = useLocaleStore((s) => s.direction);
  return (
    <DirectionProvider dir={direction || "ltr"}>{children}</DirectionProvider>
  );
}

// ── AppRouter ────────────────────────────────────────────────────────
/**
 * Thin screen router — reads screen state from AppContext and renders
 * the appropriate component via ComponentRegistry.
 *
 * This is the Buildlish equivalent of:
 * - Odoo's ActionManager (resolves what to display based on current action)
 * - Next.js App Router (layout → page resolution)
 * - React-Admin's CoreAdminRouter (auth check → redirect or render)
 *
 * Each resolved component accesses auth state via useAuth() / useSession() — no props needed.
 */
/**
 * PersonaAwareShell — resolves which AppShell to render for the currently
 * authenticated user. Lookup order:
 *
 *   1. PersonaShellRegistry by `user.personaShellCode` (most specific —
 *      driven by the resolved persona on the JWT).
 *   2. ComponentRegistry `app.shell` with persona context, so a module
 *      that registered an override at `app.shell:persona:<code>` still
 *      wins even without owning a PersonaShellRegistry entry.
 *   3. The `app.shell` default — which is the PersonaDiagnosticShell.
 *      Operators get an actionable error instead of a blank page when
 *      no shell matches the persona's shellCode.
 */
function PersonaAwareShell() {
  const user = useCurrentUser();
  const shellCode = (user as any)?.personaShellCode || null;
  const personaCode = (user as any)?.personaCode || undefined;
  const surfaceKey = useSurfaceKey();

  const ShellByCode = PersonaShellRegistry.resolve(shellCode);
  if (ShellByCode) return <ShellByCode />;

  const ShellByRegistry = ComponentRegistry.resolve("app.shell", { surface: surfaceKey, persona: personaCode });
  if (ShellByRegistry) return <ShellByRegistry />;

  // Last-resort fallback — ComponentRegistry always has a default
  // (PersonaDiagnosticShell) but be defensive in case bootstrap was
  // skipped in a test harness.
  return (
    <div className="min-h-screen flex items-center justify-center p-6 text-sm text-muted-foreground">
      No shell registered. Run <code className="mx-1">bootstrapComponentRegistry()</code> before rendering.
    </div>
  );
}

function AppRouter() {
  const { screen } = useAuth();
  // Active surface is passed as scope to every ComponentRegistry
  // lookup so a portal's custom login/setup/loader wins over the
  // platform default without forking AppRouter per surface.
  const surface = useSurfaceKey();

  switch (screen) {
    case "initializing":
    case "loading_profile": {
      const LoaderComp = ComponentRegistry.resolve("app.loader", { surface });
      if (LoaderComp) return <LoaderComp />;
      return (
        <div className="h-screen flex flex-col items-center justify-center bg-background gap-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          {screen === "initializing" && (
            <p className="text-sm text-muted-foreground animate-pulse">
              Connecting to server...
            </p>
          )}
        </div>
      );
    }

    case "setup": {
      const SetupComp = ComponentRegistry.resolve("app.setup", { surface })!;
      return <SetupComp />;
    }

    case "login": {
      const LoginComp = ComponentRegistry.resolve("app.login", { surface })!;
      return <LoginComp />;
    }

    case "authenticated": {
      return <PersonaAwareShell />;
    }
  }
}

// ── Mount ────────────────────────────────────────────────────────────

// Bootstrap component registry (sync core + async widget discovery in background)
bootstrapComponentRegistry();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RootErrorBoundary boundaryName="root">
      <QueryClientProvider client={queryClient}>
        <ThemeInitializer />
        <LocaleInitializer />
        <RadixDirectionProvider>
          <TranslationProvider>
            <SurfaceProvider>
              <BrandProvider>
                <AppProvider>
                  <CustomizationInitializer />
                  <AppRouter />
                  <CustomizationPanel />
                </AppProvider>
                <Toaster />
                <RootErrorBoundary
                  boundaryName="error-debugger"
                  fallback={() => null}
                >
                  <ErrorDebugger />
                </RootErrorBoundary>
              </BrandProvider>
            </SurfaceProvider>
          </TranslationProvider>
        </RadixDirectionProvider>
      </QueryClientProvider>
    </RootErrorBoundary>
  </React.StrictMode>,
);

// Tell index.html that React has mounted — fades out the pre-React loader
// and cancels the 20s "couldn't load the app" fallback. Fires on the next
// paint so the user never sees the loader disappear before content paints.
requestAnimationFrame(() => {
  (window as any).__BL_READY?.();
});
