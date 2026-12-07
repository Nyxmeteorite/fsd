import { create } from "zustand";
import { api } from "./api";

/** Is the backend reachable, and is real AI switched on there? (not persisted) */
interface BackendState {
  /** null = not checked yet */
  online: boolean | null;
  aiEnabled: boolean;
  model: string | null;
  /** bumped whenever the saved-documents list should be re-fetched */
  docsVersion: number;
  check: () => Promise<void>;
  bumpDocs: () => void;
}

export const useBackend = create<BackendState>()((set) => ({
  online: null,
  aiEnabled: false,
  model: null,
  docsVersion: 0,
  check: async () => {
    try {
      const h = await api.health();
      set({ online: true, aiEnabled: h.ai.enabled, model: h.ai.model });
    } catch {
      set({ online: false, aiEnabled: false, model: null });
    }
  },
  bumpDocs: () => set((s) => ({ docsVersion: s.docsVersion + 1 })),
}));
