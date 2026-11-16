"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { CheckIcon, PenIcon } from "@/components/icons/shell-icons";
import { useSubscribed } from "@/components/rail/use-subscribed";
import { SubscribePopover } from "@/components/shell/subscribe-popover";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";

const ledge =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] tracking-tight outline-none transition-all select-none active:translate-y-0.5 active:shadow-none focus-visible:ring-2 focus-visible:ring-ring/40";
const primary = cn(ledge, "bg-primary font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] hover:brightness-105");
const subscribedClass = cn(
  ledge,
  "border border-primary/30 bg-primary/10 font-bold text-primary shadow-[0_2px_0_var(--border-shadow)] hover:bg-primary/15",
);

/** Author card CTA on /about: the author gets Write, everyone else Subscribe (shared mock state with the rail). */
export function AuthorActions() {
  const { role } = useViewer();
  const { subscribed } = useSubscribed();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  if (role === "author") {
    return (
      <Link href="/write" className={primary}>
        <PenIcon className="h-4 w-4 shrink-0" strokeWidth={2.4} />
        Write
      </Link>
    );
  }

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={subscribed ? subscribedClass : primary}
      >
        {subscribed ? (
          <>
            Subscribed
            <CheckIcon className="h-4 w-4 shrink-0" strokeWidth={2.6} />
          </>
        ) : (
          "Subscribe"
        )}
      </button>
      <SubscribePopover open={open} onClose={close} anchorRef={ref} placement="below" />
    </>
  );
}
