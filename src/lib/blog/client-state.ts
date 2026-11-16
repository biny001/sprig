"use client";
// Viewer-local state (likes, bookmarks, reading progress) persisted in localStorage.
// Phase 2 replaces the storage with Supabase rows; components keep using these hooks.
import { useCallback, useSyncExternalStore } from "react";

type Store = Record<string, number>; // id -> value (1 = on for sets, 0..100 for progress)

const listeners = new Set<() => void>();
const cache = new Map<string, Store>();
const EMPTY: Store = {};

function read(key: string): Store {
  if (cache.has(key)) return cache.get(key)!;
  let value: Store = {};
  try {
    value = JSON.parse(localStorage.getItem(key) ?? "{}") as Store;
  } catch {}
  cache.set(key, value);
  return value;
}

function write(key: string, next: Store) {
  cache.set(key, next);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function useStore(key: string) {
  return useSyncExternalStore(subscribe, () => read(key), () => EMPTY);
}

function useToggleSet(key: string) {
  const store = useStore(key);
  const toggle = useCallback((id: string) => {
    const cur = read(key);
    const next = { ...cur };
    if (next[id]) delete next[id];
    else next[id] = 1;
    write(key, next);
  }, [key]);
  return { has: (id: string) => Boolean(store[id]), toggle, ids: Object.keys(store) };
}

/** Post ids the viewer has bookmarked. */
export const useBookmarks = () => useToggleSet("sprig:bookmarks");
/** Post ids the viewer has liked (UI adds +1 to the server count when liked). */
export const useLikes = () => useToggleSet("sprig:likes");

/** Reading progress 0..100 per article slug — drives the progress bar on article cards. */
export function useReadProgress() {
  const store = useStore("sprig:progress");
  const set = useCallback((slug: string, pct: number) => {
    const cur = read("sprig:progress");
    const v = Math.max(cur[slug] ?? 0, Math.round(Math.min(100, Math.max(0, pct))));
    if (v !== cur[slug]) write("sprig:progress", { ...cur, [slug]: v });
  }, []);
  return { get: (slug: string) => store[slug] ?? 0, set };
}
