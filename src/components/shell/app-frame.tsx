"use client";

import { usePathname } from "next/navigation";
import { ViewerProvider } from "@/lib/viewer-context";
import { MobileHeader } from "./mobile-header";
import { MobileTabBar } from "./mobile-tab-bar";
import { SiteFooter } from "./site-footer";
import { Toaster } from "./toast";
import { TopNav } from "./top-nav";

// Routes that render full-bleed without the site chrome.
const BARE_ROUTES = ["/login", "/signup"];

/**
 * Site chrome for every non-auth route: sticky top bar (md+), footer, mobile tab bar (<md) and the toast outlet.
 * Pages built on <DashboardShell>/<ContentPage> or the home page own the mobile app bar (marked with
 * [data-swipe-surface]); other pages get the plain one from here. Top bar, tab bar and the app bar's account button
 * read the role from useViewer().
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <ViewerProvider>
      <Frame>{children}</Frame>
    </ViewerProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (BARE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))) return <>{children}</>;

  return (
    // Bottom padding below md keeps the footer clear of the floating tab bar.
    <div
      data-app-frame=""
      className="relative flex min-h-screen flex-col overflow-x-clip bg-background pb-[calc(5.5rem+env(safe-area-inset-bottom))] selection:bg-primary/20 md:pb-0"
    >
      <TopNav />
      <main data-page-root="true" className="min-w-0 flex-1">
        <MobileHeader className="mx-0 mt-0 sm:mx-0 [main:has([data-swipe-surface])>&]:hidden" />
        {children}
      </main>
      <SiteFooter />
      <MobileTabBar />
      <Toaster />
    </div>
  );
}
