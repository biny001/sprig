import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/shell/wordmark";

/**
 * /login: one centred card (the site's ledge-shadow card) with the wordmark on top, on the muted page background.
 * Below md the card chrome drops away and the form sits straight on the tinted page, with the grouped iOS-style fields.
 * The route renders chromeless (no top bar / footer), see BARE_ROUTES in shell/app-frame.tsx.
 */
export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-10 text-foreground max-md:items-start max-md:bg-[color-mix(in_oklab,var(--foreground)_4%,var(--background))] max-md:pt-[calc(env(safe-area-inset-top)+max(2rem,7dvh))] md:bg-muted">
      <main className="w-full max-w-[400px] animate-in duration-300 fade-in md:rounded-3xl md:border md:border-border md:bg-card md:px-8 md:pt-9 md:pb-8 md:shadow-[0_2px_0_var(--border-shadow)]">
        <Link
          href="/"
          aria-label="Sprig home"
          className="mx-auto mb-7 flex w-fit rounded-lg outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <Wordmark />
        </Link>
        {children}
      </main>
    </div>
  );
}

/** Centred heading above the form. */
export function AuthHeading({ title }: { title: string }) {
  return (
    <h1 className="mb-7 text-center text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-foreground max-md:text-[28px] max-md:tracking-[-0.02em]">
      {title}
    </h1>
  );
}
