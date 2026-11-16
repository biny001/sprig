import Link from "next/link";
import { cn } from "@/lib/utils";

/** Centered message card (end of feed, empty states, sign-in prompts) in the ledge-card style. */
export function StateCard({
  icon,
  tone = "primary",
  title,
  body,
  children,
  className,
}: {
  icon: React.ReactNode;
  tone?: "primary" | "muted";
  title: string;
  body?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-4 py-7 text-center shadow-[0_2px_0_var(--border-shadow)]", className)}>
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-full", tone === "primary" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
        {icon}
      </span>
      <p className="mt-1 text-[14.5px] font-semibold tracking-tight text-foreground">{title}</p>
      {body ? <p className="max-w-xs text-[12.5px] leading-[18px] text-muted-foreground">{body}</p> : null}
      {children ? <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">{children}</div> : null}
    </div>
  );
}

/** Soft pill button ("Load more" style). */
export const softPillClass =
  "inline-flex cursor-pointer touch-manipulation items-center gap-2 rounded-full bg-muted/60 px-4 py-2 text-[12px] font-extrabold text-muted-foreground transition-all [-webkit-tap-highlight-color:transparent] hover:bg-muted hover:text-foreground active:opacity-70 max-sm:h-10 max-sm:px-5 max-sm:text-[13px] sm:active:scale-[0.97] sm:active:opacity-100";

/** Primary + ghost pills (the guest banner's "Join free" / "Sign in"). */
export const primaryPillClass =
  "inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:brightness-95";
export const ghostPillClass =
  "inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function SoftPillLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={softPillClass}>
      {children}
    </Link>
  );
}
