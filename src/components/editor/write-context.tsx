"use client";
// Editor state for /write and /write/[id], shared by the editor (centre column), the publishing checklist and the
// article list (rail).
//
// mode "server" (Supabase configured): save / publish / unpublish / delete call the author Server Actions
//   (src/lib/blog/actions-author.ts, which re-verify the caller); covers upload straight to Storage (see
//   src/lib/supabase/storage.ts for why). A new article becomes /write/[id] after its first save.
// mode "local" (no Supabase): the old demo. The draft lives in localStorage and "Publish" only shows a card.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/shell/toast";
import { createArticle, deleteArticle, publishArticle, unpublishArticle, updateArticle } from "@/lib/blog/actions-author";
import {
  countWords,
  readingMinutesForWords,
  toStoredMediaPath,
  validateImageFile,
  type ArticleInput,
  type ArticleStatus,
} from "@/lib/blog/author-rules";
import type { Topic } from "@/lib/blog/types";
import { removeUploadedCover, uploadCover } from "@/lib/supabase/storage";
import type { EditorCover, EditorPost, PostListItem } from "./types";

export type Draft = { title: string; excerpt: string; body: string; tags: string[]; cover: EditorCover | null };
export type WriteMode = "server" | "local";
export type Busy = "save" | "publish" | "unpublish" | "delete";
export type WriteError = { message: string; field?: string };

type PostMeta = { id: string; slug: string; status: ArticleStatus };
/** Set right after publishing: shows the "Published" card. `slug` / `id` are null in the local demo. */
type Published = { title: string; slug: string | null; id: string | null };

const EMPTY: Draft = { title: "", excerpt: "", body: "", tags: [], cover: null };
const KEY = "sprig:draft";
const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

type WriteState = {
  mode: WriteMode;
  topics: readonly Topic[];
  /** The author's saved articles (server mode), newest edit first. */
  posts: readonly PostListItem[];
  /** The saved article being edited, null for a new one. */
  post: PostMeta | null;
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  words: number;
  /** Reading time at 200 words a minute (what the server stores), 0 while empty. */
  minutes: number;
  /** Last successful save (ms), null = never saved. */
  savedAt: number | null;
  dirty: boolean;
  busy: Busy | null;
  error: WriteError | null;
  /** Cover upload state: `pendingCover` is the local preview while the file uploads. */
  uploading: boolean;
  pendingCover: string | null;
  coverError: string | null;
  pickCoverFile: (file: File) => void;
  pickSample: (url: string | null) => void;
  clearCover: () => void;
  save: () => Promise<boolean>;
  publish: () => Promise<void>;
  unpublish: () => Promise<void>;
  remove: () => Promise<void>;
  published: Published | null;
  /** "Keep editing" on the published card. */
  dismissPublished: () => void;
  startOver: () => void;
  canPublish: boolean;
};

const WriteContext = createContext<WriteState | null>(null);

type ProviderProps = {
  mode: WriteMode;
  topics: readonly Topic[];
  initial: EditorPost | null;
  posts: readonly PostListItem[];
  children: React.ReactNode;
};

export function WriteProvider({ mode, topics, initial, posts, children }: ProviderProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() =>
    initial
      ? { title: initial.title, excerpt: initial.excerpt, body: initial.body, tags: initial.tags, cover: initial.cover }
      : EMPTY,
  );
  const [post, setPost] = useState<PostMeta | null>(() => (initial ? { id: initial.id, slug: initial.slug, status: initial.status } : null));
  const [savedAt, setSavedAt] = useState<number | null>(() => (initial ? Date.parse(initial.updatedAt) || null : null));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [error, setError] = useState<WriteError | null>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingCover, setPendingCover] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);

  // Cover path as stored in the database. An uploaded file that is not this one was never saved, so replacing it deletes it.
  const persistedCover = useRef<string | null>(initial?.cover?.path ?? null);
  // Synchronous double-submit guard (state updates land a render later).
  const working = useRef(false);
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Local demo only: restore the saved draft once on the client.
  useEffect(() => {
    if (mode !== "local") return;
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<Record<keyof Draft, unknown>> & { savedAt?: unknown };
      const cover = typeof saved.cover === "string" && saved.cover.startsWith("/") ? saved.cover : null;
      setDraft({
        title: typeof saved.title === "string" ? saved.title : "",
        excerpt: typeof saved.excerpt === "string" ? saved.excerpt : "",
        body: typeof saved.body === "string" ? saved.body : "",
        tags: Array.isArray(saved.tags) ? saved.tags.filter((t): t is string => typeof t === "string") : [],
        cover: cover ? { path: toStoredMediaPath(cover), url: cover } : null,
      });
      setSavedAt(typeof saved.savedAt === "number" ? saved.savedAt : null);
    } catch {}
  }, [mode]);

  // Local previews are object URLs; release the old one whenever the cover changes (and on unmount).
  const coverUrl = draft.cover?.url;
  useEffect(() => {
    return () => {
      if (coverUrl?.startsWith("blob:")) URL.revokeObjectURL(coverUrl);
    };
  }, [coverUrl]);

  // Closing the tab with unsaved work asks first (in-app navigation is not intercepted).
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setError(null);
  }, []);

  // ---- cover -----------------------------------------------------------------------------------------------------

  /** Swap the cover, deleting the previous one if it was uploaded in this session and never saved. */
  const replaceCover = useCallback(
    (next: EditorCover | null) => {
      const previous = draftRef.current.cover;
      update({ cover: next });
      setCoverError(null);
      if (previous && previous.path && previous.path !== persistedCover.current) void removeUploadedCover(previous.path);
    },
    [update],
  );

  const pickCoverFile = useCallback(
    (file: File) => {
      setCoverError(null);
      const checked = validateImageFile(file);
      if (!checked.ok) {
        setCoverError(checked.error);
        return;
      }
      const preview = URL.createObjectURL(file);
      if (mode === "local") {
        replaceCover({ path: "", url: preview });
        return;
      }
      setUploading(true);
      setPendingCover(preview);
      void uploadCover(file).then((result) => {
        setUploading(false);
        setPendingCover(null);
        if (!result.ok) {
          URL.revokeObjectURL(preview);
          setCoverError(result.error);
          return;
        }
        replaceCover({ path: result.path, url: preview });
      });
    },
    [mode, replaceCover],
  );

  const pickSample = useCallback(
    (url: string | null) => replaceCover(url ? { path: toStoredMediaPath(url), url } : null),
    [replaceCover],
  );
  const clearCover = useCallback(() => replaceCover(null), [replaceCover]);

  // ---- server actions --------------------------------------------------------------------------------------------

  /** Runs one action at a time; a thrown error (network, stale deploy) becomes a plain message. */
  const run = useCallback(async <T,>(kind: Busy, task: () => Promise<T>): Promise<T | null> => {
    if (working.current) return null;
    working.current = true;
    setBusy(kind);
    setError(null);
    try {
      return await task();
    } catch {
      setError({ message: NETWORK_ERROR });
      return null;
    } finally {
      working.current = false;
      setBusy(null);
    }
  }, []);

  const payload = useCallback(
    (status?: ArticleStatus): ArticleInput => ({
      title: draft.title,
      excerpt: draft.excerpt,
      body: draft.body,
      tags: draft.tags,
      cover: draft.cover?.path || null,
      ...(status ? { status } : {}),
    }),
    [draft],
  );

  /** Create or update the article. Resolves with the saved identity, or null (the error is already set). */
  const persist = useCallback(
    async (kind: Busy, status?: ArticleStatus) => {
      if (uploading) return null;
      return run(kind, async () => {
        const result = post ? await updateArticle(post.id, payload(status)) : await createArticle(payload(status));
        if (!result.ok) {
          setError({ message: result.error, field: result.field });
          return null;
        }
        persistedCover.current = draft.cover?.path || null;
        setPost({ id: result.id, slug: result.slug, status: result.status });
        setSavedAt(Date.parse(result.updatedAt) || Date.now());
        setDirty(false);
        return result;
      });
    },
    [uploading, run, post, payload, draft.cover],
  );

  const words = useMemo(() => countWords(draft.body), [draft.body]);
  const minutes = words === 0 ? 0 : readingMinutesForWords(words);
  const canPublish = draft.title.trim().length > 0 && words > 0;

  const saveLocal = useCallback((): boolean => {
    const at = Date.now();
    try {
      // Object-URL covers die with the tab, so only the sample photos are stored.
      const cover = draft.cover?.url.startsWith("/") ? draft.cover.url : null;
      localStorage.setItem(KEY, JSON.stringify({ title: draft.title, excerpt: draft.excerpt, body: draft.body, tags: draft.tags, cover, savedAt: at }));
    } catch {
      return false;
    }
    setSavedAt(at);
    setDirty(false);
    return true;
  }, [draft]);

  const save = useCallback(async (): Promise<boolean> => {
    if (mode === "local") return saveLocal();
    const wasNew = post === null;
    const saved = await persist("save");
    if (!saved) return false;
    toast(saved.status === "published" ? "Changes saved" : "Draft saved");
    // A new article now has an address: continue on it, so a reload or a second save edits the same article.
    if (wasNew) router.replace(`/write/${saved.id}`);
    return true;
  }, [mode, saveLocal, post, persist, router]);

  const publish = useCallback(async () => {
    if (!canPublish) return;
    if (mode === "local") {
      setPublished({ title: draft.title.trim(), slug: null, id: null });
      try {
        localStorage.removeItem(KEY);
      } catch {}
      window.scrollTo({ top: 0 });
      return;
    }
    // Nothing unsaved on a saved article: flip the status only. Otherwise save the text and publish in one request.
    const saved =
      post && !dirty
        ? await run("publish", async () => {
            const result = await publishArticle(post.id);
            if (!result.ok) {
              setError({ message: result.error, field: result.field });
              return null;
            }
            setPost({ id: result.id, slug: result.slug, status: result.status });
            setSavedAt(Date.parse(result.updatedAt) || Date.now());
            return result;
          })
        : await persist("publish", "published");
    if (!saved) return;
    setPublished({ title: draft.title.trim(), slug: saved.slug, id: saved.id });
    window.scrollTo({ top: 0 });
  }, [canPublish, mode, draft.title, post, dirty, run, persist]);

  const unpublish = useCallback(async () => {
    if (!post || mode === "local") return;
    const done = await run("unpublish", async () => {
      const result = await unpublishArticle(post.id);
      if (!result.ok) {
        setError({ message: result.error, field: result.field });
        return false;
      }
      setPost({ id: result.id, slug: result.slug, status: result.status });
      return true;
    });
    if (done) toast("Unpublished. It's a draft again.");
  }, [post, mode, run]);

  const remove = useCallback(async () => {
    if (!post || mode === "local") return;
    const done = await run("delete", async () => {
      const result = await deleteArticle(post.id);
      if (!result.ok) {
        setError({ message: result.error, field: result.field });
        return false;
      }
      return true;
    });
    if (!done) return;
    setDirty(false);
    toast("Article deleted");
    router.replace("/write");
  }, [post, mode, run, router]);

  const reset = useCallback(() => {
    setDraft(EMPTY);
    setPost(null);
    setSavedAt(null);
    setDirty(false);
    setError(null);
    setCoverError(null);
    setPublished(null);
    persistedCover.current = null;
  }, []);

  const startOver = useCallback(() => {
    // On /write/[id] the address names an article: go back to the blank editor instead of blanking this one.
    if (initial) router.push("/write");
    else reset();
  }, [initial, router, reset]);

  const dismissPublished = useCallback(() => {
    // A brand-new article was published without leaving /write: open it on its own address.
    if (published?.id && !initial) router.replace(`/write/${published.id}`);
    else setPublished(null);
  }, [published, initial, router]);

  const value = useMemo<WriteState>(
    () => ({
      mode,
      topics,
      posts,
      post,
      draft,
      update,
      words,
      minutes,
      savedAt,
      dirty,
      busy,
      error,
      uploading,
      pendingCover,
      coverError,
      pickCoverFile,
      pickSample,
      clearCover,
      save,
      publish,
      unpublish,
      remove,
      published,
      dismissPublished,
      startOver,
      canPublish,
    }),
    [
      mode, topics, posts, post, draft, update, words, minutes, savedAt, dirty, busy, error, uploading, pendingCover,
      coverError, pickCoverFile, pickSample, clearCover, save, publish, unpublish, remove, published, dismissPublished,
      startOver, canPublish,
    ],
  );
  return <WriteContext.Provider value={value}>{children}</WriteContext.Provider>;
}

export function useWrite() {
  const ctx = useContext(WriteContext);
  if (!ctx) throw new Error("useWrite must be used inside <WriteProvider>");
  return ctx;
}

/** False during SSR/hydration, true after the first client effect flush. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
