// Moves the old data from Vercel Blob (db/<name>.json and giveaway/<id>/u<user>.json) into Supabase.
// Safe to run many times:
//   * nothing on Vercel Blob is changed or deleted (it stays as a backup);
//   * a document that is already in the database is skipped (unless overwrite = true),
//     so newer data saved in the database is never replaced by the old copy;
//   * giveaway entries that already exist are kept.
// write = false only reads and compares (a dry run).
// Blob cost: 2 list calls (Advanced Operations) + one read per file (Simple Operations).
const { list } = require("@vercel/blob");
const { blobStore } = require("./store");
const sb = require("./supabase");

const { canon } = sb;
// How many old Blob items are not in the database (by their id/serial/endpoint), per list.
// This stays 0 after a good move even when people have saved new things in the database since.
function missingIn(name, blobDoc, dbDoc) {
  const out = {};
  for (const [field, m] of Object.entries(sb.MAP[name] || {})) {
    const a = Array.isArray(blobDoc && blobDoc[field]) ? blobDoc[field] : [];
    const b = Array.isArray(dbDoc && dbDoc[field]) ? dbDoc[field] : [];
    const have = new Set(sb._test.keysOf(b, m.key));
    out[field] = sb._test.keysOf(a, m.key).filter((k) => !have.has(k)).length;
  }
  return out;
}
const sizes = (name, d) => Object.fromEntries(Object.keys(sb.MAP[name] || {}).map((f) => [f, Array.isArray(d && d[f]) ? d[f].length : 0]));

async function listAll(prefix) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs.map((b) => b.pathname));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

async function migrate({ write = false, overwrite = false } = {}) {
  if (!sb.configured()) throw Object.assign(new Error("أضف SUPABASE_URL و SUPABASE_SECRET_KEY في Vercel أولاً"), { status: 400 });
  if (!(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN)) throw Object.assign(new Error("BLOB_READ_WRITE_TOKEN is not set"), { status: 400 });
  const blob = blobStore();
  const db = sb.docBackend({ conflict: () => new Error("conflict") });
  const report = { write, overwrite, docs: [], giveaway: [], ok: true };

  const files = await listAll("db/");
  const names = files.map((p) => (p.match(/^db\/(.+)\.json$/) || [])[1]).filter(Boolean).sort();
  for (const name of names) {
    const row = { name, blob: null, db: null, action: "skip", match: null, missing: null };
    try {
      const data = (await blob.read(name)).data;
      row.blob = sizes(name, data);
      const v = await sb.rpc("doc_version", { p_name: name });
      if (v != null && !overwrite) row.action = "already in database";
      else if (data == null) row.action = "empty on Blob";
      else if (write) {
        await db.write(name, data, { version: null, snap: null }, { force: v != null });
        row.action = v != null ? "replaced" : "copied";
      } else row.action = v != null ? "would replace" : "would copy";
      const now = v != null || write ? (await db.read(name)).data : null;
      if (now) {
        row.db = sizes(name, now);
        const norm = (d) => ({ ...d, ...Object.fromEntries(Object.keys(sb.MAP[name] || {}).map((f) => [f, (d && d[f]) || []])) });
        row.match = data == null ? null : canon(norm(now)) === canon(norm(data));
        row.missing = data == null ? null : missingIn(name, data, now);
      }
    } catch (e) { row.action = "error"; row.error = String(e.message || e).slice(0, 200); report.ok = false; }
    report.docs.push(row);
  }

  const entries = await listAll("giveaway/");
  const byGiveaway = new Map();
  for (const p of entries) {
    const m = p.match(/^giveaway\/([^/]+)\/u(\d+)\.json$/);
    if (m) byGiveaway.set(m[1], [...(byGiveaway.get(m[1]) || []), { path: p, user: Number(m[2]) }]);
  }
  const { get } = require("@vercel/blob");
  for (const [gid, items] of byGiveaway) {
    const row = { id: gid, blob: items.length, db: null, copied: 0, errors: 0 };
    if (write) {
      for (let i = 0; i < items.length; i += 10) {
        await Promise.all(items.slice(i, i + 10).map(async ({ path, user }) => {
          try {
            const r = await get(path, { access: "private", useCache: false });
            if (!r || r.statusCode !== 200) return;
            const entry = JSON.parse(await new Response(r.stream).text());
            const res = await sb.giveaway.enter(gid, user, entry);
            if (res && res.created) row.copied++;
          } catch (e) { row.errors++; report.ok = false; }
        }));
      }
    }
    row.db = await sb.giveaway.count(gid).catch(() => null);
    report.giveaway.push(row);
  }
  // One answer for "is every old item in the database now?" (counts only, no data).
  const sum = (o) => (o ? Object.values(o).reduce((t, x) => t + x, 0) : 0);
  report.missing = report.docs.reduce((t, d) => t + sum(d.missing), 0);
  report.complete = report.docs.every((d) => !["error", "would copy"].includes(d.action) && (d.blob == null || sum(d.blob) === 0 || d.missing != null) && sum(d.missing) === 0)
    && report.giveaway.every((g) => !g.errors && g.db != null && g.db >= g.blob);
  return report;
}

module.exports = { migrate, canon, missingIn };
