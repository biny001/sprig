"use client";
// Editor state for /write, shared by the editor (centre column) and the publishing checklist (rail).
// Drafts persist to localStorage; Phase 2 swaps save/publish for server actions.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { countWords } from "@/components/article/format";

export type Draft = { title: string; excerpt: string; body: string; tags: string[]; cover: string | null };

const EMPTY: Draft = { title: "", excerpt: "", body: "", tags: [], cover: null };
const KEY = "sprig:draft";

type WriteState = {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  words: number;
  /** Last successful "Save draft" (ms), null = never saved. */
  savedAt: number | null;
  dirty: boolean;
  save: () => boolean;
  /** Title of the article that was just published (mock), null while editing. */
  published: string | null;
  publish: () => void;
  startOver: () => void;
  canPublish: boolean;
};

const WriteContext = createContext<WriteState | null>(null);

export function WriteProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [published, setPublished] = useState<string | null>(null);

  // Restore the saved draft once on the client (same effect flush as the gate's mount, so no flash).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<Draft> & { savedAt?: number };
      setDraft({
        title: typeof saved.title === "string" ? saved.title : "",
        excerpt: typeof saved.excerpt === "string" ? saved.excerpt : "",
        body: typeof saved.body === "string" ? saved.body : "",
        tags: Array.isArray(saved.tags) ? saved.tags.filter((t): t is string => typeof t === "string") : [],
        cover: typeof saved.cover === "string" && saved.cover.startsWith("/") ? saved.cover : null,
      });
      setSavedAt(typeof saved.savedAt === "number" ? saved.savedAt : null);
    } catch {}
  }, []);

  // Uploaded covers are object URLs; release the old one whenever it is replaced.
  useEffect(() => {
    const cover = draft.cover;
    return () => {
      if (cover?.startsWith("blob:")) URL.revokeObjectURL(cover);
    };
  }, [draft.cover]);

  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  }, []);

  const save = useCallback(() => {
    const at = Date.now();
    try {
      // Object-URL covers die with the tab, so only public scene paths are stored.
      const cover = draft.cover?.startsWith("/") ? draft.cover : null;
      localStorage.setItem(KEY, JSON.stringify({ ...draft, cover, savedAt: at }));
    } catch {
      return false;
    }
    setSavedAt(at);
    setDirty(false);
    return true;
  }, [draft]);

  const words = useMemo(() => countWords(draft.body), [draft.body]);
  const canPublish = draft.title.trim().length > 0 && words > 0;

  const publish = useCallback(() => {
    if (!canPublish) return;
    setPublished(draft.title.trim());
    try {
      localStorage.removeItem(KEY);
    } catch {}
    window.scrollTo({ top: 0 });
  }, [canPublish, draft.title]);

  const startOver = useCallback(() => {
    setDraft(EMPTY);
    setSavedAt(null);
    setDirty(false);
    setPublished(null);
  }, []);

  const value = useMemo(
    () => ({ draft, update, words, savedAt, dirty, save, published, publish, startOver, canPublish }),
    [draft, update, words, savedAt, dirty, save, published, publish, startOver, canPublish],
  );
  return <WriteContext.Provider value={value}>{children}</WriteContext.Provider>;
}

export function useWrite() {
  const ctx = useContext(WriteContext);
  if (!ctx) throw new Error("useWrite must be used inside <WriteProvider>");
  return ctx;
}

/** False during SSR/hydration, true after the first client effect flush. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
