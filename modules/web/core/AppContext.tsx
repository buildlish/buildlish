/**
 * AppContext — Auth & session state for the entire app.
 *
 * Follows industry-standard patterns that React developers already know:
 *
 * ┌─────────────────────┬──────────────────────────────────────────────┐
 * │ Buildlish hook       │ Industry equivalent                        │
 * ├─────────────────────┼──────────────────────────────────────────────┤
 * │ useSession()        │ NextAuth useSession(), Refine useGetIdentity│
 * │ useAuth()           │ React-Admin useAuthState(), Refine useLogin  │
 * │ useCurrentUser()    │ React-Admin useGetIdentity()                │
 * │ useToken()          │ (common in enterprise React apps)           │
 * └─────────────────────┴──────────────────────────────────────────────┘
 *
 * Usage:
 *
 *   // In a widget that needs the current user (most common):
 *   const user = useCurrentUser();
 *
 *   // In a custom login page:
 *   const { login, isAuthenticated } = useAuth();
 *
 *   // In an API-calling component:
 *   const token = useToken();
 *
 *   // Full access (rarely needed):
 *   const session = useSession();
 */
import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import {
  applyPreferences,
  startPreferenceSync,
  stopPreferenceSync,
} from "@/stores/preferences";
import { useNavigationStore } from "@/stores/navigation";
import { DevModeProvider } from "@/lib/devMode";

// ── Types ────────────────────────────────────────────────────────────

/**
 * App lifecycle screen — the state machine driving top-level routing.
 *
 *   initializing → setup | login | loading_profile
 *   loading_profile → authenticated | login
 *   setup → login
 *   login → authenticated
 *   authenticated → login
 */
export type AppScreen = "initializing" | "setup" | "login" | "loading_profile" | "authenticated";

/** User profile shape — extensible via [key: string] */
export interface AppUser {
  id: string;
  username: string;
  displayName?: string;
  email?: string;
  /** Group codes the user belongs to. Empty array when not loaded yet.
   *  Used by useDevMode() / <DevOnly> to gate technical UI. */
  groups?: string[];
  [key: string]: any;
}

/** Full session context (internal — prefer focused hooks below) */
export interface SessionContextValue {
  screen: AppScreen;
  token: string | null;
  user: AppUser | null;
  login: (data: { username: string; password: string; rememberMe?: boolean }) => Promise<void>;
  logout: () => void;
  updateUser: (user: AppUser) => void;
  setupAdmin: (data: Record<string, any>) => Promise<void>;
}

const SessionCtx = createContext<SessionContextValue | null>(null);

// ── Focused hooks (what developers should use) ──────────────────────

/**
 * useSession — Full session object. Like NextAuth's `useSession()`.
 *
 * @example
 * const { user, token, screen } = useSession();
 * if (screen === "authenticated") { ... }
 */
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error("useSession() must be used within <AppProvider>");
  return ctx;
}

/**
 * useAuth — Auth actions + status. Like React-Admin's `useAuthState()` + Refine's `useLogin()`.
 *
 * @example
 * const { login, logout, isAuthenticated } = useAuth();
 * await login({ username: "admin", password: "secret" });
 */
export function useAuth() {
  const ctx = useSession();
  return useMemo(() => ({
    login: ctx.login,
    logout: ctx.logout,
    setupAdmin: ctx.setupAdmin,
    isAuthenticated: ctx.screen === "authenticated",
    isLoading: ctx.screen === "initializing" || ctx.screen === "loading_profile",
    screen: ctx.screen,
  }), [ctx.login, ctx.logout, ctx.setupAdmin, ctx.screen]);
}

/**
 * useCurrentUser — Current user profile. Like React-Admin's `useGetIdentity()`.
 * Returns null when not logged in.
 *
 * @example
 * const user = useCurrentUser();
 * return <span>{user?.displayName}</span>;
 */
export function useCurrentUser(): AppUser | null {
  return useSession().user;
}

/**
 * useToken — Current auth token. For components that make API calls.
 *
 * @example
 * const token = useToken();
 * fetch("/api/data/users", { headers: { Authorization: `Bearer ${token}` } });
 */
export function useToken(): string | null {
  return useSession().token;
}

/**
 * useUpdateUser — Update the current user profile (after edit, avatar change, etc.).
 *
 * @example
 * const updateUser = useUpdateUser();
 * updateUser({ ...user, displayName: "New Name" });
 */
export function useUpdateUser(): (user: AppUser) => void {
  return useSession().updateUser;
}

// ── Provider ─────────────────────────────────────────────────────────

/**
 * AppProvider — Wraps the entire app, owns the auth lifecycle.
 *
 * Like:
 * - NextAuth's `<SessionProvider>`
 * - React-Admin's `<Admin authProvider={...}>`
 * - Refine's `<Refine authProvider={...}>`
 *
 * Mounts once at the root. Children use useAuth(), useSession(),
 * useCurrentUser(), useToken() to access state — zero prop threading.
 */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreen] = useState<AppScreen>("initializing");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);

  const clearSession = useCallback(() => {
    stopPreferenceSync();
    setToken(null);
    setUser(null);
    setScreen("login");
    localStorage.removeItem("authToken");
  }, []);

  const fetchProfile = useCallback(async (authToken: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/profile", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return false;
      const result = await res.json();
      const profile = result.data || result;
      if (profile?.id) {
        setUser(profile);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const login = useCallback(async (data: { username: string; password: string; rememberMe?: boolean }) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Login failed");
    }

    const result = await response.json();
    const newToken = result.token || result.data?.token;
    if (!newToken) throw new Error("No token received");

    setToken(newToken);

    const userProfile = result.user || result.data?.user;
    if (userProfile) setUser(userProfile);

    // Apply DB-stored preferences
    const prefs = result.data?.preferences || result.preferences;
    if (prefs) {
      try { applyPreferences(prefs); } catch { /* ignore */ }
    }

    startPreferenceSync(newToken);

    // Always persist token so refresh doesn't log out.
    // "Remember me" only controls session expiry on the server side.
    localStorage.setItem("authToken", newToken);

    setScreen("authenticated");
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const updateUser = useCallback((updated: AppUser) => {
    setUser(updated);
  }, []);

  const setupAdmin = useCallback(async (data: Record<string, any>) => {
    // Map frontend field names to backend schema
    const payload = {
      username: data.adminUsername || data.username,
      email: data.adminEmail || data.email,
      password: data.adminPassword || data.password,
      firstName: data.adminFirstName || data.firstName,
      lastName: data.adminLastName || data.lastName,
      companyName: data.companyName,
      companyCode: data.companyCode,
      timezone: data.timezone,
      currency: data.currency,
      language: data.language,
      enableDemo: data.enableDemo,
      enableMultiTenant: data.enableMultiTenant,
      enableAudit: data.enableAudit,
    };
    const res = await fetch("/api/auth/setup-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || "Setup failed");
    }
    setScreen("login");
  }, []);

  // ── Init on mount ──
  React.useEffect(() => {
    useNavigationStore.getState().initFromHash();

    const init = async () => {
      // Check if database setup is needed
      // Wait for backend to be ready (may still be creating 200+ tables on first run)
      let setupChecked = false;
      const maxAttempts = 40; // ~60s total (1.5s between retries)
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          if (attempt > 0) await new Promise((r) => setTimeout(r, 1500));
          const setupRes = await fetch("/api/auth/setup-status");
          if (setupRes.ok) {
            const setupData = await setupRes.json();
            if (setupData.data?.needsSetup) {
              setScreen("setup");
              return;
            }
            setupChecked = true;
            break;
          }
          // Server returned error (e.g. 500 from DB still initializing) — retry
        } catch {
          // Network error (ECONNREFUSED — server not ready yet) — retry
        }
      }

      // If we never got a successful response, show setup (safe default)
      if (!setupChecked) {
        setScreen("setup");
        return;
      }

      // Try restoring session from localStorage
      const savedToken = localStorage.getItem("authToken");
      if (savedToken) {
        setScreen("loading_profile");
        const ok = await fetchProfile(savedToken);
        if (ok) {
          setToken(savedToken);
          startPreferenceSync(savedToken);
          setScreen("authenticated");
          return;
        }
      }
      setScreen("login");
    };

    init();
  }, []);

  const value: SessionContextValue = {
    screen,
    token,
    user,
    login,
    logout,
    updateUser,
    setupAdmin,
  };

  // DevModeProvider must sit INSIDE SessionCtx because it reads the
  // current user's groups. Mounted here (not at the app root) so every
  // child of <AppProvider> has access to <DevOnly> and useDevMode().
  return (
    <SessionCtx.Provider value={value}>
      <DevModeProvider>{children}</DevModeProvider>
    </SessionCtx.Provider>
  );
}
