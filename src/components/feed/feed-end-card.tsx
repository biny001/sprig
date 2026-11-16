import { CheckCheck } from "lucide-react";
import { SoftPillLink, StateCard } from "./state-card";

/** End of the feed (no infinite scroll): "You're all caught up". */
export function FeedEndCard({
  title = "You’re all caught up",
  body = "That’s every post for now. New ones land most weeks.",
  href = "/archive",
  cta = "Browse the archive",
  className,
}: {
  title?: string;
  body?: string;
  href?: string;
  cta?: string;
  className?: string;
}) {
  return (
    <StateCard icon={<CheckCheck className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />} title={title} body={body} className={className}>
      {href ? <SoftPillLink href={href}>{cta}</SoftPillLink> : null}
    </StateCard>
  );
}
