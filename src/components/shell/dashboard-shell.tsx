import { MobileHeader } from "./mobile-header";

/**
 * Inner-page layout under the top bar: a 600px centre column + the right rail (lg+), centred on the page.
 * At lg: 62rem container - 3rem padding - 3rem gap - 18rem rail leaves ~38rem, so the 37.5rem column fits.
 *
 * - children: supply their own 600px stack (`relative mx-auto w-full max-w-2xl space-y-4 pb-10 md:max-w-[37.5rem]`).
 *   The mobile app bar sits above it with a 16px gap.
 * - rail: rendered inside the sticky, scrollable aside (w-72 pr-1, lg+ only), which clears the 64px top bar.
 */
export function DashboardShell({ children, rail }: { children: React.ReactNode; rail: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[62rem] px-4 pb-6 pt-2 sm:px-5 md:px-6 md:pb-14 md:pt-8">
      <div className="flex w-full gap-6 lg:gap-12">
        <section className="min-w-0 flex-1">
          <div data-swipe-surface="true">
            <MobileHeader className="mb-4" />
            {children}
          </div>
        </section>
        <aside className="rail-scroll sticky top-20 hidden max-h-[calc(100dvh-6rem)] w-72 shrink-0 self-start pr-1 lg:block">{rail}</aside>
      </div>
    </div>
  );
}
