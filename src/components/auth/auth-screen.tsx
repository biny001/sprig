import Link from "next/link";
import type { ReactNode } from "react";
import { AuthCarousel } from "./auth-carousel";
import { SprigMark, SprigTile } from "./sprig-mark";

const SWITCH = {
  login: { prompt: "New to Sprig?", cta: "Join free", href: "/signup" },
  signup: { prompt: "Already a reader?", cta: "Sign in", href: "/login" },
} as const;

const switchLinkClass =
  "font-bold text-primary underline-offset-4 hover:underline max-md:transition-opacity max-md:active:opacity-50";

/**
 * Full-viewport split layout for /login and /signup: carousel panel (lg+) on the left,
 * form panel on the right. Mobile drops the carousel and header, form sits on a tinted page.
 */
export function AuthScreen({ mode, children }: { mode: "login" | "signup"; children: ReactNode }) {
  const s = SWITCH[mode];
  return (
    <div className="flex min-h-dvh text-foreground max-md:bg-[color-mix(in_oklab,var(--foreground)_4%,var(--background))] md:h-dvh md:gap-3 md:bg-muted md:p-3">
      <aside className="relative hidden flex-1 flex-col items-center justify-end overflow-hidden rounded-[28px] bg-[#e5eee3] px-10 pb-14 ring-1 ring-black/[0.04] lg:flex dark:bg-[#0f1211] dark:ring-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 dark:hidden"
          style={{
            background:
              "radial-gradient(120% 70% at 30% 0%, color-mix(in srgb, var(--brand) 24%, transparent), transparent 70%), linear-gradient(145deg, #f0f5ed 0%, #e1ebdf 78%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block"
          style={{
            background: "radial-gradient(120% 70% at 30% 0%, color-mix(in srgb, var(--brand) 38%, transparent), transparent 70%)",
          }}
        />
        <div className="relative">
          <div className="flex flex-col items-center text-center">
            <SprigTile />
            <AuthCarousel />
          </div>
        </div>
      </aside>

      <div className="flex w-full flex-col md:overflow-y-auto md:rounded-[28px] md:bg-background lg:w-[min(620px,52%)] lg:shrink-0">
        <header className="px-6 max-md:hidden sm:px-8" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.25rem)" }}>
          <div className="flex h-11 items-center justify-between gap-4">
            <Link aria-label="Sprig" href="/">
              <SprigMark className="h-8 w-auto" />
            </Link>
            <p className="text-[14px] text-muted-foreground">
              {s.prompt}{" "}
              <Link className="font-bold text-primary underline-offset-4 hover:underline" href={s.href}>
                {s.cta}
              </Link>
            </p>
          </div>
        </header>

        <main className="flex flex-1 items-center px-5 py-10 max-md:items-start max-md:pt-[calc(env(safe-area-inset-top)+max(2rem,7dvh))] max-md:pb-6 sm:px-8">
          <div className="mx-auto w-full max-w-[380px] animate-in duration-300 fade-in">
            {children}
            <p className="mt-8 text-center text-[15px] text-muted-foreground md:hidden">
              {s.prompt}{" "}
              <Link className={switchLinkClass} href={s.href}>
                {s.cta}
              </Link>
            </p>
          </div>
        </main>

        <footer className="px-6 sm:px-8" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1.25rem)" }}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground max-md:justify-center">
            <span>© 2026 Sprig</span>
            <div className="flex gap-4">
              {/* TODO: real Privacy / Terms pages. */}
              <Link className="transition-colors hover:text-foreground" href="/about">About</Link>
              <a className="transition-colors hover:text-foreground" href="#">Privacy</a>
              <a className="transition-colors hover:text-foreground" href="#">Terms</a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

/** Centered heading block above the form (mobile shows the app tile above it). */
export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8 text-center">
      <SprigTile size="md" className="mx-auto mb-5 md:hidden" />
      <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-foreground max-md:text-[28px] max-md:tracking-[-0.02em]">
        {title}
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">{subtitle}</p>
    </div>
  );
}
