# MinahPlus (منح بلس) — minahgaza.org

The site lives in `web/` (Vercel project `tawjihi-scholarships`). Reply to the owner in Arabic (Gaza dialect is fine).

## Standing rules from the owner

1. **Push notifications / emails: ALWAYS ask first, every single time.**
   - Never send a push notification or email blast (no `notify` on imports, no notify checkbox, no `/notify` call) unless the owner explicitly says to send it in that same request.
   - After publishing a scholarship or news item, ask: «بدك أبعت إشعار ع الجوال؟». Do not send until they answer yes.
2. **Every new scholarship gets a share cover and SEO automatically.** Don't wait to be asked.
   - **Cover:** automatic. `/og/scholarship/<id>.jpg` (1200×630 link preview) and `/og/scholarship/<id>-post.jpg` (1080×1350 poster) are drawn by `web/api/og.js`. A hand-designed `/share-*.jpg` in `imageUrl` overrides the preview. For a big or featured scholarship you may still design one, as was done for Hungary and Bangladesh.
   - **SEO:** title, description and JSON-LD are built automatically (`web/lib/cardmeta.js` → `autoSeoTitle` / `autoSeoDesc`). Add `seoTitle` / `seoDesc` when a stronger, keyword-rich text helps, e.g. country + major + year + «لطلاب غزة وفلسطين».
   - **Search engines:** IndexNow pinging and sitemap entries happen on their own.
   - **Delivery:** send the owner the cover/poster images, plus a short WhatsApp text, with the scholarship link.

## Notes

- Content shipped in code goes in `web/lib/imports.js`. Each scholarship or news item is inserted once per `key`, and `replaces: <id>` refreshes an existing scholarship.
- Never ask the owner to paste passwords or API keys into chat.
