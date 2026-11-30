"use client";
// "This browser has subscribed" flag, persisted in localStorage ("sprig:subscribed" = "1").
// Any Subscribe button (top bar, mobile sheet, /about) can share this hook so they stay in sync.
// It is only a UI hint: with Supabase configured the real signup is the `subscribe` server action (lib/blog/actions-reader),
// and the list itself can never be read from the browser, so the flag cannot (and must not) be checked against it.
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
  const set = useCallback((next: boolean) => {
    memory = next;
    try {
      if (next) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const toggle = useCallback(() => set(!read()), [set]);
  return { subscribed, toggle, set };
}
