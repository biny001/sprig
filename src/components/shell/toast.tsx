"use client";

import { useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { CheckIcon } from "@/components/icons/shell-icons";

// Tiny app-wide toast: call `toast("Link copied")` from any client component; <Toaster /> lives in the AppFrame.

type Toast = { id: number; message: string; error: boolean };

let current: Toast | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(message: string, opts?: { error?: boolean }) {
  current = { id: (current?.id ?? 0) + 1, message, error: Boolean(opts?.error) };
  emit();
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    current = null;
    emit();
  }, 2400);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function Toaster() {
  const t = useSyncExternalStore(subscribe, () => current, () => null);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 md:bottom-7"
    >
      {t ? (
        <div
          key={t.id}
          role="status"
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-popover py-2.5 pl-3 pr-4 text-[13.5px] font-semibold tracking-tight text-popover-foreground shadow-[0_2px_0_var(--border-shadow),0_18px_40px_-12px_rgba(0,0,0,0.45)] animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-200"
        >
          {t.error ? (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
              <X className="h-3 w-3" strokeWidth={3} />
            </span>
          ) : (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CheckIcon className="h-3 w-3" strokeWidth={3} />
            </span>
          )}
          <span className="truncate">{t.message}</span>
        </div>
      ) : null}
    </div>
  );
}

/** Copies text, falling back to a hidden textarea where the async clipboard is unavailable (plain-http LAN preview). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
