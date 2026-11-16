# Sprig

A personal blog: one author publishes long-form **articles** and short **notes**; readers sign in to like, comment
and save posts.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and lucide-react.

## Run it locally

```bash
npm ci
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
```

## Preview the roles

There is no backend yet: posts, comments and the signed-in viewer are mock data (`src/lib/blog/data.ts`).
Add `?as=` to any URL to preview a role:

| URL | Role |
|---|---|
| `/` | Guest (reads; prompted to sign in to like, comment or save) |
| `/?as=reader` | Signed-in reader (likes, comments, bookmarks, notifications) |
| `/?as=author` | The author (note composer, `/write` editor) |

## Roadmap

- **Backend:** Supabase (posts, comments, likes, bookmarks, subscribers) and better-auth (email + Google),
  replacing the mock data layer and the `?as=` preview.
- RSS feed at `/rss.xml`.

## Credits

Icons, fonts and demo photos are credited in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
