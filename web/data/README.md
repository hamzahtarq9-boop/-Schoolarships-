# web/data — static snapshot of the site data (optional)

Put a copy of a Blob document here as `<name>.json` (for example `content.json` = `db/content.json`
from the Blob store `tawjihi-channel-data`). It is used:

- as a fallback when Vercel Blob cannot be reached (no token, quota blocked, network error), and
- as the only data source when the Vercel env var `STORE_BACKEND=static` is set (read-only site).

Never put `users.json`, `admin.json`, `admins.json`, `push.json` or other private documents here:
this folder is public in the Git repository. `content.json` (scholarships and news) is safe.
