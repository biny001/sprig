"use client";

import Link from "next/link";
import { Check, LockKeyhole } from "lucide-react";
import { loginHref, readerSignInEnabled } from "@/lib/auth";
import { useViewer } from "@/lib/viewer-context";
import { Editor } from "./editor";
import type { WriteAccess } from "./write-rail";
import { useMounted, useWrite } from "./write-context";

const primaryBtn =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-primary px-5 text-[15px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none]";
const secondaryBtn =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-border bg-card px-5 text-[14.5px] font-bold tracking-tight text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none";

/**
 * /write centre column: author → editor (or the "published" card); everyone else → locked card.
 * With Supabase connected the server already decided `access` (and the page is not even loaded for non-authors); in the
 * local demo ("preview") the `?as=` role is resolved on the client, so the column waits one frame before choosing.
 */
export function WriteGate({ access }: { access: WriteAccess }) {
  const mounted = useMounted();
  const { role } = useViewer();
  const { published } = useWrite();

  const effective = access === "preview" ? (mounted ? role : null) : access;

  return (
    <div className="relative mx-auto w-full max-w-2xl pb-10 md:max-w-[37.5rem]">
      {effective === null ? (
        // The preview role resolves on the client; hold an empty column for one frame instead of flashing the lock.
        <div className="min-h-[60vh]" aria-busy="true" />
      ) : effective !== "author" ? (
        <LockedCard reader={effective === "reader"} />
      ) : published !== null ? (
        <PublishedCard title={published.title} slug={published.slug} />
      ) : (
        <Editor />
      )}
    </div>
  );
}

function CenterCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-12rem)] items-center justify-center py-8 md:min-h-[calc(100dvh-6rem)]">
      <div className="w-full max-w-[22rem] rounded-2xl border border-border bg-card px-6 pt-7 pb-6 text-center shadow-[0_2px_0_var(--border-shadow)] animate-in fade-in zoom-in-95 duration-200">
        {children}
      </div>
    </div>
  );
}

function LockedCard({ reader }: { reader: boolean }) {
  return (
    <CenterCard>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <LockKeyhole className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-[19px] leading-6 font-extrabold tracking-tight text-balance text-foreground">Only the author can write here</h1>
      <p className="mt-1.5 text-[13.5px] leading-5 text-pretty text-muted-foreground">
        {reader
          ? "You're signed in as a reader. Likes, comments and bookmarks are all yours."
          : readerSignInEnabled()
            ? "Sprig has one writer. Sign in to like, comment and save posts."
            : "Sprig has one writer. Sign in if that's you."}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <Link href={loginHref("/write")} className={primaryBtn}>
          {reader ? "Switch account" : "Sign in"}
        </Link>
        <Link href="/" className={secondaryBtn}>
          Back to home
        </Link>
      </div>
    </CenterCard>
  );
}

function PublishedCard({ title, slug }: { title: string; slug: string | null }) {
  const { startOver, dismissPublished } = useWrite();
  return (
    <CenterCard>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)]">
        <Check className="h-6 w-6" strokeWidth={3} aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-[19px] leading-6 font-extrabold tracking-tight text-foreground">Published</h1>
      <p className="mt-1.5 text-[13.5px] leading-5 text-pretty text-muted-foreground">
        <span className="font-semibold text-foreground">“{title}”</span> is live for your readers.
      </p>
      {slug === null ? <p className="mt-2 text-[11.5px] leading-4 text-muted-foreground/80">Preview mode: nothing left this browser.</p> : null}
      <div className="mt-5 flex flex-col gap-2.5">
        {slug !== null ? (
          <Link href={`/p/${slug}`} className={primaryBtn}>
            View article
          </Link>
        ) : (
          <Link href="/" className={primaryBtn}>
            Back to home
          </Link>
        )}
        {slug !== null ? (
          <button type="button" onClick={dismissPublished} className={secondaryBtn}>
            Keep editing
          </button>
        ) : null}
        <button type="button" onClick={startOver} className={secondaryBtn}>
          Write another
        </button>
        {slug !== null ? (
          <Link href="/" className={secondaryBtn}>
            Back to home
          </Link>
        ) : null}
      </div>
    </CenterCard>
  );
}

/** /write/[id] for an article that was deleted or never existed (a deleted article's own editor re-renders into this). */
export function MissingPostCard() {
  return (
    <div className="relative mx-auto w-full max-w-2xl pb-10 md:max-w-[37.5rem]">
      <CenterCard>
        <h1 className="text-[19px] leading-6 font-extrabold tracking-tight text-foreground">Article not found</h1>
        <p className="mt-1.5 text-[13.5px] leading-5 text-pretty text-muted-foreground">It may have been deleted.</p>
        <div className="mt-5 flex flex-col gap-2.5">
          <Link href="/write" className={primaryBtn}>
            Write a new article
          </Link>
        </div>
      </CenterCard>
    </div>
  );
}
