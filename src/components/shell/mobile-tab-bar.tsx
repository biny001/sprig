"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LockBadgeIcon } from "@/components/icons/shell-icons";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";
import { isActive, mobileTabsFor } from "./nav-config";

const spring = { transitionTimingFunction: "cubic-bezier(0.34, 1.36, 0.64, 1)" } as const;

/** Floating glass tab bar below md. */
export function MobileTabBar() {
  const { role, ready } = useViewer();
  const mobileTabs = mobileTabsFor(role);
  const pathname = usePathname();
  const activeIndex = mobileTabs.findIndex((t) => isActive(pathname, t.href));

  return (
    <>
      <div
        aria-hidden="true"
        data-tab-bar-backdrop="true"
        className="pointer-events-none fixed inset-x-0 -bottom-0.5 z-30 h-[calc(4.5rem+2px+env(safe-area-inset-bottom))] bg-background/65 backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-300 [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_16px,black_100%)] [mask-image:linear-gradient(to_bottom,transparent_0%,black_16px,black_100%)] md:hidden"
      />
      <nav
        aria-label="Primary navigation"
        style={spring}
        className="fixed bottom-[max(0.25rem,calc(env(safe-area-inset-bottom)-0.75rem))] left-3 right-3 z-40 mx-auto flex max-w-md items-stretch rounded-full bg-background/70 p-1 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.35),0_0_0_0.5px_var(--border),0_12px_36px_-8px_rgba(20,30,16,0.25),0_4px_12px_-4px_rgba(20,30,16,0.12)] backdrop-blur-2xl backdrop-saturate-[1.8] transition-transform duration-300 md:hidden"
      >
        <span
          aria-hidden="true"
          data-tab-lens="true"
          className={cn(
            "pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-primary/12 transition-[transform,opacity] duration-[420ms]",
            activeIndex < 0 && "opacity-0",
          )}
          style={{
            ...spring,
            width: `calc((100% - 0.5rem) / ${mobileTabs.length})`,
            transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
          }}
        />
        {mobileTabs.map(({ href, label, icon: Icon, locked }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className="relative z-10 flex min-w-0 flex-1 select-none [-webkit-touch-callout:none]"
            >
              <span
                style={spring}
                className="flex flex-1 flex-col items-center justify-center rounded-full px-1 py-2.5 transition-transform duration-300 active:scale-[0.88]"
              >
                <span className={cn("relative inline-flex", active && "animate-tab-bounce motion-reduce:animate-none")}>
                  <Icon
                    active={active}
                    className={cn(
                      "h-[23px] w-[23px] shrink-0 transition-colors duration-200",
                      active ? "text-primary" : locked && ready ? "text-muted-foreground/60" : "text-foreground/70",
                    )}
                  />
                  {locked && ready ? (
                    <span className="absolute -right-1.5 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-background bg-muted">
                      <LockBadgeIcon className="h-2 w-2 text-muted-foreground" />
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "mt-[3px] text-[10px] font-medium leading-none tracking-[-0.01em] transition-colors duration-200",
                    active ? "text-primary" : "text-foreground/70",
                  )}
                >
                  {label}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
