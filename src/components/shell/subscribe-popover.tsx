"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CheckIcon, MailIcon } from "@/components/icons/shell-icons";
import { useSubscribed } from "@/components/rail/use-subscribed";
import { subscribe as subscribeByEmail } from "@/lib/blog/actions-reader";
import { checkEmail } from "@/lib/blog/reader-input";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

// Newsletter signup. With Supabase configured it calls the `subscribe` server action (public.subscribe RPC: a duplicate
// looks exactly like a new address, so nothing about the list leaks); without it, the old mock (local flag only).
// Shares `useSubscribed` so every Subscribe button agrees. No confirmation email is sent yet, so the copy never claims one,
// and there is no unsubscribe link yet either (the list is only editable by the author), so the remote panel offers
// "Use a different email" instead of "Unsubscribe".

const WIDTH = 304;
const GAP = 12;
const EDGE = 12;

// transition-none: `duration-150` (for animate-in) would otherwise transition `all`, so the panel slid in from
// left/top 0 and stayed visibility:hidden for a frame (which also swallowed the input's autofocus).
const popoverClass =
  "fixed z-50 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_2px_0_var(--border-shadow),0_18px_40px_-12px_rgba(0,0,0,0.45)] transition-none animate-in fade-in-0 zoom-in-95 duration-150";
const inputClass =
  "h-11 w-full min-w-0 rounded-2xl border border-input bg-transparent px-4 text-[14.5px] caret-primary outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 dark:bg-input/30";
const primaryLedgeButtonClass =
  "inline-flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] outline-none transition-all hover:brightness-105 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-60";
const secondaryLedgeButtonClass =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border-2 border-border bg-card text-[15px] font-extrabold text-foreground shadow-[0_3px_0_var(--border)] outline-none transition-all hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none";

/**
 * Small subscribe dialog anchored to its trigger (portalled, fixed). `placement="right"` sits beside the trigger;
 * `"below"` drops under it, end-aligned (top bar, author card on /about).
 */
export function SubscribePopover({
  open,
  onClose,
  anchorRef,
  placement = "right",
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  placement?: "right" | "below";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const { subscribed, set: setSubscribed } = useSubscribed();
  const remote = isSupabaseConfigured();
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [email, setEmail] = useState("");
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Fresh placement + no stale error each time it opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setPos(null);
      setError(null);
    }
  }

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      const h = panelRef.current?.offsetHeight ?? 0;
      if (!a) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (placement === "right") {
        const top = Math.min(Math.max(EDGE, a.top + a.height / 2 - h / 2), vh - h - EDGE);
        setPos({ left: Math.min(a.right + GAP, vw - WIDTH - EDGE), top });
      } else {
        const left = Math.min(Math.max(EDGE, a.right - WIDTH), vw - WIDTH - EDGE);
        const below = a.bottom + 8;
        setPos({ left, top: below + h > vh - EDGE ? Math.max(EDGE, a.top - h - 8) : below });
      }
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, placement, anchorRef, subscribed, error]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      anchorRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchorRef]);

  const placed = open && pos !== null;
  useEffect(() => {
    if (!placed) return;
    if (subscribed) panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    else inputRef.current?.focus();
  }, [placed, subscribed]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const checked = checkEmail(email);
    if (!checked.ok) {
      setError(checked.message);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setSending(true);

    if (!remote) {
      window.setTimeout(() => {
        setSending(false);
        setConfirmedEmail(checked.value);
        setSubscribed(true);
      }, 650);
      return;
    }

    const result = await subscribeByEmail(checked.value).catch(() => null);
    setSending(false);
    if (result?.ok) {
      setConfirmedEmail(checked.value);
      setSubscribed(true);
      return;
    }
    setError(result ? result.message : "Couldn't reach the server. Check your connection, then try again.");
    inputRef.current?.focus();
  }

  // Preview: unsubscribe. Remote: only clears this browser's flag so another address can be entered (the address already
  // sent stays on the list until the author removes it), so the button says that instead.
  function resetSubscription() {
    setSubscribed(false);
    setConfirmedEmail(null);
    setEmail("");
  }

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      style={{ width: WIDTH, left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}
      className={cn(popoverClass, placement === "right" ? "origin-left" : "origin-top-right")}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-2.5 top-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" strokeWidth={2.2} />
      </button>

      {subscribed ? (
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)]">
            <CheckIcon className="h-6 w-6" strokeWidth={2.6} />
          </span>
          <p id={titleId} className="mt-3.5 text-[16px] font-extrabold tracking-tight text-foreground">
            {confirmedEmail ? "You’re on the list" : "You’re subscribed"}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {confirmedEmail ? (
              <>
                {remote ? "New articles will go to " : "We sent a confirmation link to "}
                <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{confirmedEmail}</span>.
              </>
            ) : (
              "New articles land in your inbox, about once a week."
            )}
          </p>
          <button type="button" data-autofocus onClick={onClose} className={cn(secondaryLedgeButtonClass, "mt-4")}>
            Done
          </button>
          <button
            type="button"
            onClick={resetSubscription}
            className="mt-2 cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            {remote ? "Use a different email" : "Unsubscribe"}
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void submit(e)}>
          <div className="flex items-center gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <MailIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p id={titleId} className="text-[15px] font-extrabold leading-tight tracking-tight text-foreground">
                Subscribe to Sprig
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">New articles by email, about once a week.</p>
            </div>
          </div>
          <label htmlFor={`${titleId}-email`} className="sr-only">
            Email
          </label>
          <input
            ref={inputRef}
            id={`${titleId}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="name@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${titleId}-error` : undefined}
            className={cn(inputClass, "mt-4", error && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40")}
          />
          {error ? (
            <p id={`${titleId}-error`} role="alert" className="mt-1.5 px-1 text-[12px] font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={sending} className={cn(primaryLedgeButtonClass, "mt-3")}>
            {sending ? "Subscribing…" : "Subscribe"}
          </button>
          <p className="mt-2.5 text-center text-[11.5px] text-muted-foreground">{remote ? "Free. No spam." : "Free. No spam. Unsubscribe anytime."}</p>
        </form>
      )}
    </div>,
    document.body,
  );
}
