// Hand-typed database types for the Sprig schema (supabase/migrations/20261121000*.sql). No generated types exist yet:
// once the project is live, `supabase gen types typescript` can replace this file (same `Database` export).
//
// Insert / Update mirror what the column GRANTS allow a client to write, not the full row: counts, views, ids,
// timestamps and `role` are written only by triggers / SQL, so they are absent from the writable shapes on purpose.
// Keep this file in sync with the migrations.

export type ProfileRole = "reader" | "author";
export type PostKind = "article" | "note";
export type PostStatus = "draft" | "published";
export type NotificationKind = "like" | "comment";

export type ProfileRow = {
  id: string;
  handle: string;
  name: string;
  /** Object path inside the `avatars` bucket: '<uid>/<file>'. */
  avatar_path: string | null;
  bio: string;
  role: ProfileRole;
  joined_at: string;
};

export type TopicRow = {
  slug: string;
  label: string;
  description: string;
  sort: number;
  created_at: string;
};

export type PostRow = {
  id: string;
  kind: PostKind;
  slug: string | null;
  title: string | null;
  excerpt: string | null;
  /** Markdown. For a note this is the whole post (1..280 chars). */
  body: string;
  /** Object path inside the `covers` bucket (articles). */
  cover_path: string | null;
  /** Object path inside the `covers` bucket (notes). */
  image_path: string | null;
  series: string | null;
  reading_minutes: number | null;
  status: PostStatus;
  published_at: string | null;
  views: number;
  like_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
};

export type PostTagRow = { post_id: string; topic_slug: string };

export type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  like_count: number;
  created_at: string;
};

export type PostLikeRow = { user_id: string; post_id: string; created_at: string };
export type CommentLikeRow = { user_id: string; comment_id: string; created_at: string };
export type BookmarkRow = { user_id: string; post_id: string; created_at: string };

export type ReadingProgressRow = {
  user_id: string;
  post_id: string;
  pct: number;
  updated_at: string;
};

export type SubscriberRow = {
  id: string;
  email: string;
  user_id: string | null;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  kind: NotificationKind;
  actor_id: string;
  post_id: string;
  comment_id: string | null;
  read_at: string | null;
  created_at: string;
};

/** Shape for a table the client can never insert / update (writes happen in triggers or SQL only). */
type NoWrite = Record<string, never>;

type PostWritable = {
  slug: string | null;
  title: string | null;
  excerpt: string | null;
  body: string;
  cover_path: string | null;
  image_path: string | null;
  series: string | null;
  reading_minutes: number | null;
  status: PostStatus;
  published_at: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        // Rows are created by the auth.users trigger; the client may only edit these four columns (own row).
        Insert: NoWrite;
        Update: Partial<Pick<ProfileRow, "handle" | "name" | "avatar_path" | "bio">>;
        Relationships: [];
      };
      topics: {
        Row: TopicRow;
        Insert: { slug: string; label: string; description?: string; sort?: number };
        Update: Partial<Pick<TopicRow, "slug" | "label" | "description" | "sort">>;
        Relationships: [];
      };
      posts: {
        Row: PostRow;
        Insert: { kind: PostKind } & Partial<PostWritable>;
        Update: Partial<PostWritable>;
        Relationships: [];
      };
      post_tags: {
        Row: PostTagRow;
        Insert: PostTagRow;
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "post_tags_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "post_tags_topic_slug_fkey"; columns: ["topic_slug"]; isOneToOne: false; referencedRelation: "topics"; referencedColumns: ["slug"] },
        ];
      };
      comments: {
        Row: CommentRow;
        // user_id defaults to auth.uid() and the policy forces it to equal the caller.
        Insert: { post_id: string; body: string; user_id?: string };
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "comments_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "comments_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      post_likes: {
        Row: PostLikeRow;
        Insert: { post_id: string; user_id?: string };
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "post_likes_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "post_likes_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      comment_likes: {
        Row: CommentLikeRow;
        Insert: { comment_id: string; user_id?: string };
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "comment_likes_comment_id_fkey"; columns: ["comment_id"]; isOneToOne: false; referencedRelation: "comments"; referencedColumns: ["id"] },
          { foreignKeyName: "comment_likes_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      bookmarks: {
        Row: BookmarkRow;
        Insert: { post_id: string; user_id?: string };
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "bookmarks_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "bookmarks_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      reading_progress: {
        Row: ReadingProgressRow;
        Insert: { post_id: string; pct?: number; user_id?: string };
        Update: Partial<Pick<ReadingProgressRow, "post_id" | "user_id" | "pct">>;
        Relationships: [
          { foreignKeyName: "reading_progress_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "reading_progress_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      subscribers: {
        Row: SubscriberRow;
        // anon may insert but not select: call .insert(...) without .select() (Prefer: return=minimal).
        Insert: { email: string; user_id?: string | null };
        Update: NoWrite;
        Relationships: [
          { foreignKeyName: "subscribers_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      notifications: {
        Row: NotificationRow;
        Insert: NoWrite; // written by security-definer triggers only
        Update: Partial<Pick<NotificationRow, "read_at">>;
        Relationships: [
          { foreignKeyName: "notifications_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_actor_id_fkey"; columns: ["actor_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_post_id_fkey"; columns: ["post_id"]; isOneToOne: false; referencedRelation: "posts"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_comment_id_fkey"; columns: ["comment_id"]; isOneToOne: false; referencedRelation: "comments"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      /** Bumps posts.views for a published post. Callable by anon (SECURITY DEFINER); no de-duplication. */
      increment_post_views: { Args: { post_id: string }; Returns: undefined };
      /** Newsletter signup. SECURITY DEFINER, callable by anon; invalid email raises 22023, a duplicate is silent. */
      subscribe: { Args: { p_email: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

