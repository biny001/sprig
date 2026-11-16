import { siteContainerClass } from "@/components/shell/layout-classes";
import { cn } from "@/lib/utils";

/**
 * Reading page grid (article + note pages): a centred 42rem column (~70 characters of 19px body text) and, at xl,
 * an optional slim rail in the right gutter. Below xl the rail is dropped; the end-of-article sections cover discovery.
 */
export function ReadingLayout({ children, rail, className }: { children: React.ReactNode; rail?: React.ReactNode; className?: string }) {
  return (
    <div className={cn(siteContainerClass, "grid xl:grid-cols-[minmax(0,1fr)_minmax(0,42rem)_minmax(0,1fr)] xl:gap-x-10", className)}>
      <div className="mx-auto w-full max-w-[42rem] min-w-0 xl:col-start-2 xl:row-start-1">{children}</div>
      {rail ? (
        <aside className="sticky top-24 hidden max-w-60 self-start xl:col-start-3 xl:row-start-1 xl:block xl:justify-self-end">{rail}</aside>
      ) : null}
    </div>
  );
}
