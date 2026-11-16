"use client";
// Mock newsletter subscription, persisted in localStorage ("sprig:subscribed" = "1").
// Any Subscribe button (rail author card, top bar, mobile sheet) can share this hook so they stay in sync.
// Phase 2: replace with a `subscribers` row + server action.
import { useCallback, useSyncExternalStore } from "react";

const KEY = "sprig:subscribed";
const EVENT = "sprig:subscribed-change";
let memory = false; // fallback when storage is blocked

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return memory;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useSubscribed() {
  const subscribed = useSyncExternalStore(subscribe, read, () => false);
  const toggle = useCallback(() => {
    const next = !read();
    memory = next;
    try {
      if (next) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { subscribed, toggle };
}
