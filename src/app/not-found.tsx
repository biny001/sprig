import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { ContentPage } from "@/components/shell/content-page";
import { StateCard, ghostPillClass, primaryPillClass } from "@/components/feed/state-card";

export const metadata: Metadata = { title: "Page not found" };

// Global 404 (also used by notFound() in /p, /n, /t) — same column + rail as the rest of the app.
export default function NotFound() {
  return (
    <ContentPage title="Page not found" description="This link doesn't lead anywhere (anymore).">
      <StateCard
        icon={<Compass className="h-5 w-5" strokeWidth={1.8} />}
        title="This page wandered off"
        body="It may have been moved or never existed. The newest posts are always on the home feed."
      >
        <Link href="/" className={primaryPillClass}>Back to home</Link>
        <Link href="/archive" className={ghostPillClass}>Browse the archive</Link>
      </StateCard>
    </ContentPage>
  );
}
