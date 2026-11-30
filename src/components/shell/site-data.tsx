"use client";
// Site-wide author + topics for client components, so they never import the mock data.
//
// The root layout (a Server Component) awaits getAuthor() / getTopics() (cached, cookie-free, so pages stay static) and
// hands the results to <SiteDataProvider>. Client components read them with useAuthor() / useTopics() / useTopicLabel(),
// or render <TopicLabel slug="..." /> (usable from Server Components too: it is just text). Server Components that need
// the full author or topic list call the async getters in @/lib/blog/data directly instead.
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Topic } from "@/lib/blog/types";
import { topicLabelFor, type SiteAuthor } from "@/lib/blog/site-data";

type SiteData = { author: SiteAuthor; topics: readonly Topic[] };

const SiteDataContext = createContext<SiteData | null>(null);

export function SiteDataProvider({ author, topics, children }: { author: SiteAuthor; topics: readonly Topic[]; children: ReactNode }) {
  const value = useMemo(() => ({ author, topics }), [author, topics]);
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
}

function useSiteData(): SiteData {
  const value = useContext(SiteDataContext);
  if (!value) throw new Error("useAuthor / useTopics must be used inside <SiteDataProvider> (mounted in src/app/layout.tsx).");
  return value;
}

/** The blog's one author (name, handle, initial, bio). */
export const useAuthor = (): SiteAuthor => useSiteData().author;

/** All topics, in the order the database (or the mock list) returns them. */
export const useTopics = (): readonly Topic[] => useSiteData().topics;

/** `(slug) => label`; a slug missing from the list renders humanised ("build-notes" -> "Build notes"). */
export function useTopicLabel(): (slug: string) => string {
  const topics = useTopics();
  return useCallback((slug: string) => topicLabelFor(topics, slug), [topics]);
}

/** A topic's label as text. Works in Server and client trees alike. */
export function TopicLabel({ slug }: { slug: string }) {
  return <>{useTopicLabel()(slug)}</>;
}
