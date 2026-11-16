import Link from "next/link";
import { cn } from "@/lib/utils";
import { MobileAccountButton } from "./mobile-account";
import { Wordmark } from "./wordmark";

/**
 * Mobile app bar (below md): centred wordmark on a frosted strip, account button on the right (opens the account
 * sheet). Default margins cancel the dashboard column padding (-mx-4 sm:-mx-5 -mt-2).
 */
export function MobileHeader({ className }: { className?: string }) {
  return (
    <header
      data-app-bar="true"
      className={cn(
        "sticky top-[var(--site-banner-offset,0px)] z-30 -mx-4 -mt-2 flex min-h-9 items-center justify-center gap-3 bg-background/80 px-5 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur-xl backdrop-saturate-150 sm:-mx-5 md:hidden",
        className,
      )}
    >
      <Link href="/" aria-label="Sprig home" className="flex items-center transition-opacity hover:opacity-80">
        <Wordmark size="sm" />
      </Link>
      <MobileAccountButton />
    </header>
  );
}
