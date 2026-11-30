"use client";

import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role, Viewer } from "@/lib/viewer";
import { useViewer } from "@/lib/viewer-context";
import { UnreadBadge, useUnreadBadge } from "@/components/notifications/notification-badge";
import { AccountAvatar, AccountItemList, AccountSubtitle, useAccountItems } from "./account-items";
import { Skeleton } from "./skeleton";
import { SubscribePopover } from "./subscribe-popover";

const EXIT_MS = 200;
const DISMISS_PX = 80;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Right edge of the mobile app bar, vertically centred under the safe area. Absolutely placed so the wordmark stays
// centred and the bar keeps its height.
const slotClass = "absolute bottom-0 right-4 top-[env(safe-area-inset-top)] flex items-center sm:right-5";

/**
 * Mobile (<md) account button + bottom sheet: the top bar's account menu, Subscribe and Notifications for phones.
 * Same items as the desktop menu (account-items.tsx); Subscribe reuses the top bar's popover, anchored here.
 */
export function MobileAccountButton() {
  const { viewer, role, ready } = useViewer();
  const { count: unread, label: bellText } = useUnreadBadge();
  const [open, setOpen] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  const closeSheet = useCallback(() => setOpen(false), []);
  const closeSubscribe = useCallback(() => setSubscribeOpen(false), []);
  const openSubscribe = useCallback(() => setSubscribeOpen(true), []);

  // Close both when navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
    if (subscribeOpen) setSubscribeOpen(false);
  }

  if (!ready) {
    return (
      <div className={slotClass}>
        <Skeleton className="size-9" />
      </div>
    );
  }

  return (
    <div className={slotClass}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Account, ${bellText}` : "Account"}
        onClick={() => {
          setSubscribeOpen(false);
          setOpen(true);
        }}
        className={cn(
          "relative flex size-9 cursor-pointer items-center justify-center rounded-full outline-none transition-[transform,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring/40 active:scale-95",
          !viewer && "[&>span]:transition-colors hover:[&>span]:bg-muted",
        )}
      >
        <AccountAvatar viewer={viewer} role={role} guest="glyph" className="size-9 [&>span]:text-[16px]" />
        <UnreadBadge count={unread} />
      </button>
      <AccountSheet
        open={open}
        onClose={closeSheet}
        onSubscribe={openSubscribe}
        viewer={viewer}
        role={role}
        triggerRef={triggerRef}
      />
      <SubscribePopover open={subscribeOpen} onClose={closeSubscribe} anchorRef={triggerRef} placement="below" />
    </div>
  );
}

function AccountSheet({
  open,
  onClose,
  onSubscribe,
  viewer,
  role,
  triggerRef,
}: {
  open: boolean;
  onClose: () => void;
  onSubscribe: () => void;
  viewer: Viewer | null;
  role: Role;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const items = useAccountItems(role, "sheet", { onSubscribe });

  // Stay mounted for the exit animation; reset any drag offset on each open.
  const [present, setPresent] = useState(open);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setPresent(true);
      setDragY(0);
    }
  }
  useEffect(() => {
    if (open || !present) return;
    const t = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, present]);
  const closing = present && !open;

  // Lock page scroll (compensating a desktop scrollbar so nothing shifts).
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    const gutter = window.innerWidth - html.clientWidth;
    const prev = { overflow: html.style.overflow, paddingRight: body.style.paddingRight };
    html.style.overflow = "hidden";
    if (gutter > 0) body.style.paddingRight = `${gutter}px`;
    return () => {
      html.style.overflow = prev.overflow;
      body.style.paddingRight = prev.paddingRight;
    };
  }, [open]);

  // Focus into the sheet, trap Tab, close on Escape; hand focus back to the trigger on close.
  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!nodes.length) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active) || active === panel;
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // Grown past md (rotation, resized window): the sheet is hidden there, so close it and release the scroll lock.
    const mq = window.matchMedia("(min-width: 768px)");
    const onMq = () => {
      if (mq.matches) onClose();
    };
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open, onClose, triggerRef]);

  // Swipe the handle area down to dismiss. Capture starts after a few px so taps (e.g. the X) still click.
  const drag = useRef<{ startY: number; active: boolean } | null>(null);
  const onDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { startY: e.clientY, active: false };
  };
  const onDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = Math.max(0, e.clientY - d.startY);
    if (!d.active && dy > 4) {
      d.active = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      setDragging(true);
    }
    if (d.active) setDragY(dy);
  };
  const onDragEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    setDragging(false);
    if (dragY > DISMISS_PX) onClose();
    else setDragY(0);
  };

  if (!present) return null;

  return createPortal(
    <div className={cn("fixed inset-0 z-50 md:hidden", closing && "pointer-events-none")}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-black/45",
          closing ? "animate-out fade-out fill-mode-forwards duration-200" : "animate-in fade-in duration-200",
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          // Explicit, because `duration-300` (for animate-in) would otherwise transition `all` and lag the drag.
          transition: dragging || closing ? "none" : "transform 200ms cubic-bezier(0.32,0.72,0,1)",
        }}
        className={cn(
          "absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-border bg-popover px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-popover-foreground shadow-[0_-18px_40px_-12px_rgba(0,0,0,0.45)] outline-none",
          closing
            ? "animate-out slide-out-to-bottom fill-mode-forwards duration-200 ease-in"
            : "animate-in slide-in-from-bottom duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
        )}
      >
        {/* Handle area: grabber + who's signed in. */}
        <div
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          className="touch-none select-none"
        >
          <div className="flex justify-center pb-2 pt-2.5">
            <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-muted-foreground/25" />
          </div>
          <div className="flex items-center gap-3 px-2 pb-3">
            <AccountAvatar viewer={viewer} role={role} guest="glyph" />
            <div className="min-w-0 flex-1">
              <p id={titleId} className="truncate text-[15px] font-extrabold tracking-tight text-foreground">
                {viewer?.name ?? "Guest"}
              </p>
              <p className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12.5px] leading-tight text-muted-foreground">
                <AccountSubtitle viewer={viewer} role={role} />
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div role="separator" className="mx-2 h-px bg-border/60" />
        <nav aria-label="Account" className="flex flex-col pt-1.5">
          <AccountItemList items={items} surface="sheet" onClose={onClose} />
        </nav>
      </div>
    </div>,
    document.body,
  );
}
