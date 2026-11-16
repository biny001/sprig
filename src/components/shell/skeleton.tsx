import { cn } from "@/lib/utils";

/**
 * Muted pulse block. Role-dependent UI renders these (inside its usual card chrome, same size) while
 * `useViewer().ready` is false, so reader/author previews never paint the guest UI first.
 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block shrink-0 animate-pulse rounded-full bg-muted motion-reduce:animate-none", className)} />;
}
