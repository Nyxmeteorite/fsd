import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { api, ApiError, getToken, setToken, type ServerUser } from "./api";

/* ------------------------------------------------------------------ */
/*  Auth store: real accounts via the Express backend.                 */
/*                                                                     */
/*  The JWT lives in localStorage (see api.ts); the user profile is    */
/*  cached here so the UI renders instantly on reload, then verified   */
/*  against the server by restoreSession().                            */
/* ------------------------------------------------------------------ */

export type DemoUser = ServerUser; // (name kept so older imports keep working)

interface AuthState {
  user: DemoUser | null;
  signUp: (data: { name: string; email: string; password: string; college?: string }) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  updateProfile: (patch: { name?: string; college?: string }) => Promise<void>;
  /** Re-checks the saved session with the server (call once at startup). */
  restoreSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,

      signUp: async ({ name, email, password, college }) => {
        const r = await api.register({ name: name.trim(), email: email.trim(), password, college: college?.trim() });
        setToken(r.token);
        set({ user: r.user });
      },

      signIn: async (email, password) => {
        const r = await api.login({ email: email.trim(), password });
        setToken(r.token);
        set({ user: r.user });
      },

      signOut: () => {
        setToken(null);
        set({ user: null });
      },

      updateProfile: async (patch) => {
        const before = get().user;
        if (!before) return;
        set({ user: { ...before, ...patch } }); // optimistic
        try {
          const r = await api.updateProfile(patch);
          set({ user: r.user });
        } catch (err) {
          set({ user: before }); // roll back
          throw err;
        }
      },

      restoreSession: async () => {
        const { user } = get();
        if (!getToken()) {
          if (user) set({ user: null }); // stale pre-backend demo profile: no real account behind it
          return;
        }
        try {
          const r = await api.me();
          set({ user: r.user });
        } catch (err) {
          // Only drop the session if the server said the token is bad; keep it if we are merely offline.
          if (err instanceof ApiError && err.status === 401) get().signOut();
        }
      },
    }),
    {
      name: "asa-auth-store",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: () => ({ user: null }), // v1 held a client-only demo profile
      partialize: (s) => ({ user: s.user }),
    }
  )
);

/** Two-letter initials for avatar chips. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
