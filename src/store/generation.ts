"use client";
import { create } from "zustand";
import type { ModelRole } from "@/lib/models";

export type GenerationMode = "site" | "creative" | "planner";

export interface ReferenceFile {
  id: string;
  name: string;
  kind: "text" | "doc" | "image";
  size: number;
  text?: string;          // p/ text/doc
  imageDataUrl?: string;  // p/ image
}

export interface Generation {
  id: string;
  mode: GenerationMode;
  title: string;
  brief: string;
  model: string;
  output: string;
  createdAt: number;
  template?: string;
  images?: string[];
  refs?: ReferenceFile[]; // arquivos usados nessa geração
}

interface GenState {
  generations: Generation[];
  currentOutput: string;
  currentImages: string[];
  streaming: boolean;
  abortController: AbortController | null;
  hydrated: boolean;
  refs: ReferenceFile[]; // anexos ativos

  setOutput: (s: string) => void;
  appendOutput: (s: string) => void;
  setImages: (imgs: string[]) => void;
  addImage: (img: string) => void;
  setStreaming: (b: boolean) => void;
  setAbort: (c: AbortController | null) => void;

  addRef: (f: ReferenceFile) => void;
  removeRef: (id: string) => void;
  clearRefs: () => void;

  save: (g: Omit<Generation, "id" | "createdAt">) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  hydrate: () => Promise<void>;
}

const SERVER = "/api/history";
async function postHistory(body: any) {
  try { await fetch(SERVER, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch {}
}

export const useGen = create<GenState>((set, get) => ({
  generations: [],
  currentOutput: "",
  currentImages: [],
  streaming: false,
  abortController: null,
  hydrated: false,
  refs: [],

  setOutput: (s) => set({ currentOutput: s }),
  appendOutput: (s) => set((st) => ({ currentOutput: st.currentOutput + s })),
  setImages: (imgs) => set({ currentImages: imgs }),
  addImage: (img) => set((st) => ({ currentImages: [img, ...st.currentImages] })),
  setStreaming: (b) => set({ streaming: b }),
  setAbort: (c) => set({ abortController: c }),

  addRef: (f) =>
    set((st) => {
      // dedup por nome+tamanho; máximo 8 refs
      const exists = st.refs.some((r) => r.name === f.name && r.size === f.size);
      if (exists) return st;
      return { refs: [...st.refs, f].slice(-8) };
    }),
  removeRef: (id) => set((st) => ({ refs: st.refs.filter((r) => r.id !== id) })),
  clearRefs: () => set({ refs: [] }),

  save: async (g) => {
    const local: Generation = { ...g, id: crypto.randomUUID(), createdAt: Date.now() };
    set((st) => ({ generations: [local, ...st.generations].slice(0, 50) }));
    await postHistory({ action: "add", item: g });
  },

  remove: async (id) => {
    set((st) => ({ generations: st.generations.filter((g) => g.id !== id) }));
    await postHistory({ action: "remove", id });
  },

  clear: async () => {
    set({ generations: [] });
    await postHistory({ action: "clear" });
  },

  hydrate: async () => {
    if (get().hydrated) return;
    try {
      const r = await fetch(SERVER);
      const j = await r.json();
      const items = (j.items ?? []).map((it: any) => ({
        id: it._id,
        mode: it.mode,
        title: it.title,
        brief: it.brief,
        model: it.model,
        output: it.output,
        images: it.images,
        refs: it.refs,
        createdAt: it._savedAt ?? it.createdAt,
      }));
      set({ generations: items, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));

export const ROLE_FOR_MODE: Record<GenerationMode, ModelRole> = {
  site: "code",
  creative: "creative",
  planner: "planner",
};
