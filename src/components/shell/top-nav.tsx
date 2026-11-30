"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookmarksIcon, CheckIcon, MailIcon, NotificationIcon, PenIcon } from "@/components/icons/shell-icons";
import { UnreadBadge, useUnreadBadge } from "@/components/notifications/notification-badge";
import { useSubscribed } from "@/components/rail/use-subscribed";
import { ThemeToggle } from "@/components/theme-toggle";
import { loginHref } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";
import { NavAccountMenu } from "./nav-account-menu";
import { siteContainerClass } from "./layout-classes";
import { isActive, topNavFor } from "./nav-config";
import { Skeleton } from "./skeleton";
import { SubscribePopover } from "./subscribe-popover";
import { Wordmark } from "./wordmark";

const ledgeButton =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[14px] font-extrabold tracking-tight outline-none transition-all focus-visible:ring-2 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none";
const primaryButton = cn(ledgeButton, "bg-primary text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] hover:brightness-105");
const iconButton =
  "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full text-foreground/70 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40";

/**
 * Desktop top bar (md+): wordmark, the public reading routes, then the viewer's actions on the right.
 * Below md the mobile app bar + tab bar take over. Actions wait for `ready` so previews never flash the guest set.
 */
export function TopNav() {
  const pathname = usePathname();
  const { viewer, role, ready } = useViewer();

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border/60 bg-background/80 backdrop-blur-xl backdrop-saturate-150 md:block">
      <div className={cn(siteContainerClass, "flex h-16 items-center gap-6 lg:gap-8")}>
        <Link href="/" aria-label="Sprig home" className="flex shrink-0 items-center rounded-lg transition-opacity hover:opacity-80">
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="flex min-w-0 items-center gap-0.5">
          {topNavFor(role).map(({ href, label }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center whitespace-nowrap rounded-full px-3 text-[14.5px] tracking-tight outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 lg:px-3.5",
                  active ? "bg-muted font-extrabold text-foreground" : "font-semibold text-foreground/70 hover:bg-muted/70 hover:text-foreground",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {!ready ? (
            <ActionsSkeleton />
          ) : role === "author" && viewer ? (
            <>
              <NotificationsLink active={isActive(pathname, "/notifications")} />
              <Link href="/write" className={cn(primaryButton, "ml-1.5")}>
                <PenIcon className="h-4 w-4" />
                Write
              </Link>
              <NavAccountMenu viewer={viewer} role={role} />
            </>
          ) : role === "reader" && viewer ? (
            <>
              <Link
                href="/bookmarks"
                aria-label="Bookmarks"
                title="Bookmarks"
                aria-current={isActive(pathname, "/bookmarks") ? "page" : undefined}
                className={cn(iconButton, isActive(pathname, "/bookmarks") && "bg-muted text-primary")}
              >
                <BookmarksIcon className="h-[21px] w-[21px]" strokeWidth={1.9} />
              </Link>
              <NotificationsLink active={isActive(pathname, "/notifications")} />
              <SubscribeButton className="ml-1.5" />
              <NavAccountMenu viewer={viewer} role={role} />
            </>
          ) : (
            <>
              <ThemeToggle className={iconButton} />
              <Link
                href={loginHref(pathname)}
                className="inline-flex h-9 items-center rounded-full px-3.5 text-[14px] font-bold tracking-tight text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
              >
                Sign in
              </Link>
              <SubscribeButton />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function NotificationsLink({ active }: { active: boolean }) {
  // Unread count: re-read on navigation and window focus (no realtime). The link's name carries it for screen readers.
  const { count, label } = useUnreadBadge();
  return (
    <Link
      href="/notifications"
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(iconButton, active && "bg-muted text-primary")}
    >
      <NotificationIcon className="h-[21px] w-[21px]" strokeWidth={1.9} />
      <UnreadBadge count={count} />
    </Link>
  );
}

/** Subscribe (mock newsletter): opens the popover under the button. Shares state with the author card. */
function SubscribeButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const { subscribed } = useSubscribed();
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          primaryButton,
          subscribed && "border border-primary/30 bg-primary/10 text-primary shadow-[0_2px_0_var(--border-shadow)] hover:bg-primary/15 hover:brightness-100",
          className,
        )}
      >
        {subscribed ? <CheckIcon className="h-4 w-4" strokeWidth={2.6} /> : <MailIcon className="h-4 w-4" />}
        {subscribed ? "Subscribed" : "Subscribe"}
      </button>
      <SubscribePopover open={open} onClose={close} anchorRef={ref} placement="below" />
    </>
  );
}

/** Footprint of the widest action set (two icons, a button, the avatar) while the viewer resolves. */
function ActionsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading account" className="flex items-center gap-1.5">
      <Skeleton className="size-9" />
      <Skeleton className="size-9" />
      <Skeleton className="ml-1.5 h-9 w-[7.5rem]" />
      <Skeleton className="ml-1 size-9" />
    </div>
  );
}
