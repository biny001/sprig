# Third-party notices

Sprig includes or is built with the third-party material listed below. Each item stays under its own license.
Everything not listed here (icons, illustrations, code) is original to this project.

---

## Lucide (lucide-react 1.66.0): ISC

- Used as an npm dependency (`lucide-react`) for many UI icons.
- Source: https://github.com/lucide-icons/lucide · License: https://lucide.dev/license
- Some Lucide icons come from the Feather project (MIT, Copyright (c) 2013-present Cole Bemis). The full list is in
  `node_modules/lucide-react/LICENSE`.

```
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

```
The MIT License (MIT) (for the Lucide icons derived from Feather)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Hugeicons free icons (@hugeicons/core-free-icons 4.4.0): MIT

- **Not** installed as a dependency. The SVG path data of the icons below is copied into
  `src/components/icons/*.tsx`. Stroke widths are adjusted, and each copied icon has a
  `// Hugeicons free (MIT): <IconName>` comment above it.
- Only icons from the **free** set are used. No Hugeicons Pro icons are included.
- Source: https://www.npmjs.com/package/@hugeicons/core-free-icons · https://hugeicons.com

| Hugeicons free icon | Sprig component (file) |
|---|---|
| `Home01Icon` (outline) + `Home12Icon` (smile stroke only) | `HomeIcon` (shell-icons.tsx) |
| `Notification01Icon` | `NotificationIcon` (shell-icons.tsx) |
| `LockIcon` | `LockBadgeIcon` (shell-icons.tsx) |
| `ImageAdd01Icon` | `ImageAddIcon` (feed-icons.tsx) |
| `BubbleChatIcon` | `CommentIcon` (feed-icons.tsx) |
| `Share08Icon` | `ShareIcon` (feed-icons.tsx) |

```
MIT License

Copyright (c) 2025 Hugeicons

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Fonts: DM Sans and Nunito (SIL Open Font License 1.1)

- Loaded with `next/font/google` (`src/app/layout.tsx`). Next.js downloads the font files when it builds and
  serves them from the app. The font files are not stored in this repository.
- **DM Sans**: © The DM Sans Project Authors. https://github.com/googlefonts/dm-fonts.
  License text: https://github.com/google/fonts/blob/main/ofl/dmsans/OFL.txt
- **Nunito**: © The Nunito Project Authors. https://github.com/googlefonts/nunito.
  License text: https://github.com/google/fonts/blob/main/ofl/nunito/OFL.txt
- SIL Open Font License 1.1: https://openfontlicense.org/open-font-license-official-text/

---

## Demo photos (Unsplash License)

The sample covers and note images in `public/demo/` are photographs from Unsplash (fetched through Lorem Picsum),
used under the Unsplash License: https://unsplash.com/license. Phase 2 replaces them with the author's own uploads.

| File | Photographer | Source |
|---|---|---|
| `cafe-table.jpg` | Luke Chesser | https://unsplash.com/photos/KR2mdHJ5qMg |
| `studio-desk.jpg` | Aleks Dorohovich | https://unsplash.com/photos/nJdwUHmaY8A |
| `open-book.jpg` | Alejandro Escamilla | https://unsplash.com/photos/cZhUxIQjILg |
| `notebook-writing.jpg` | Alejandro Escamilla | https://unsplash.com/photos/y83Je1OC6Wc |
| `desk-setup.jpg` | Vadim Sherbakov | https://unsplash.com/photos/Hi9GSwWkCJk |
| `laptop-typing.jpg` | Alejandro Escamilla | https://unsplash.com/photos/LNRyGwIJr5c |
| `red-coffee.jpg` | Justin Leibow | https://unsplash.com/photos/ZJsseAxEcqM |
| `forest-path.jpg` | Paul Jarvis | https://unsplash.com/photos/Ven2CV8IJ5A |
