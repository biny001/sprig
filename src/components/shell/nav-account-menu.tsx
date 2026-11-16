"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Role, Viewer } from "@/lib/viewer";
import { AccountAvatar, AccountItemList, AccountSubtitle, useAccountItems } from "./account-items";

/** Signed-in avatar button in the top bar + its account menu (drops below, right-aligned). */
export function NavAccountMenu({ viewer, role }: { viewer: Viewer; role: Role }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const pathname = usePathname();
  const items = useAccountItems(role, "menu");
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  // Close when navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  return (
    <div className="relative ml-1">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex cursor-pointer rounded-full outline-none ring-offset-2 ring-offset-background transition-[box-shadow,transform] hover:ring-2 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-95",
          open && "ring-2 ring-border",
        )}
      >
        <AccountAvatar viewer={viewer} role={role} className="size-9 [&>span]:text-[16px]" />
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-50 mt-2.5 w-60 origin-top-right rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-[0_2px_0_var(--border-shadow),0_18px_40px_-12px_rgba(0,0,0,0.45)] animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150"
        >
          <div className="mb-1 border-b border-border/60 px-3 pb-2.5 pt-2">
            <p className="truncate text-[14.5px] font-extrabold tracking-tight text-foreground">{viewer.name}</p>
            <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[12.5px] leading-tight text-muted-foreground">
              <AccountSubtitle viewer={viewer} role={role} />
            </p>
          </div>
          <AccountItemList items={items} surface="menu" onClose={close} />
        </div>
      ) : null}
    </div>
  );
}
