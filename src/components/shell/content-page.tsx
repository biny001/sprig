import { cn } from "@/lib/utils";
import { siteContainerClass } from "./layout-classes";
import { MobileHeader } from "./mobile-header";

/**
 * SHARED PRIMITIVE for the list pages (archive, topics, tag pages, bookmarks, notifications, about): one centred
 * 42rem column under the top bar (same measure as the reading pages), with a page header in the card style.
 */
export function ContentPage({
  title,
  description,
  icon,
  actions,
  children,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(siteContainerClass, "pt-2 pb-14 md:pt-10 md:pb-20")}>
      <div data-swipe-surface="true" className="mx-auto w-full max-w-[42rem]">
        <MobileHeader className="mb-4" />
        <div className="space-y-4">
          <header className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[0_2px_0_var(--border-shadow)]">
            {icon ? (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">{icon}</span>
            ) : null}
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[17px] font-extrabold leading-6 tracking-tight text-foreground">{title}</h1>
              {description ? <p className="truncate text-[12.5px] leading-[18px] text-muted-foreground">{description}</p> : null}
            </div>
            {actions}
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
