// Supabase (Postgres) storage for the site's documents. Tables and functions: web/supabase/schema.sql.
// Server only: uses SUPABASE_URL and the secret key, which must never reach a browser:
//   SUPABASE_SECRET_KEY (new "sb_secret_..." key, preferred) or SUPABASE_SERVICE_ROLE_KEY (legacy JWT key).
//
// The rest of the site keeps working with whole documents (load/update in lib/store.js).
// This file turns each document into rows: every list becomes a table with one row per item,
// and only the rows that changed are sent on a save, in one database transaction.

// Accepts the Project URL with or without a trailing "/" or "/rest/v1" (both are easy to paste by mistake).
const URL_ = () => String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/i, "");
const KEY = () => String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const configured = () => !!(URL_() && KEY());

// Which list in which document goes to which table, and the field that identifies an item.
const MAP = {
  users: { items: { table: "users", key: (x) => x.id } },
  admins: { items: { table: "admins", key: (x) => x.id } },
  auditlog: { items: { table: "audit_log", key: (x) => x.id } },
  messages: { items: { table: "messages", key: (x) => x.id } },
  ratings: { items: { table: "ratings", key: (x) => x.id } },
  team: { items: { table: "team_applications", key: (x) => x.id } },
  volcerts: { items: { table: "volunteer_certificates", key: (x) => x.serial } },
  moe: { items: { table: "moe_requests", key: (x) => `${x.userId}|${x.at}` } },
  push: { items: { table: "push_subscriptions", key: (x) => x.endpoint } },
  content: {
    scholarships: { table: "scholarships", key: (x) => x.id },
    announcements: { table: "announcements", key: (x) => x.id },
  },
};
const tablesOf = (name) => Object.fromEntries(Object.entries(MAP[name] || {}).map(([f, m]) => [f, m.table]));

class SupabaseError extends Error {}

// Same text for the same item whatever the key order (the database stores object keys in its own order).
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v));

async function rpc(fn, args) {
  if (!configured()) throw new SupabaseError("SUPABASE_URL / SUPABASE_SECRET_KEY are not set");
  const r = await fetch(`${URL_()}/rest/v1/rpc/${fn}`, {
    method: "POST",
    // New secret keys go in "apikey" only (they are not JWTs); a legacy service_role key (a JWT) also in Authorization.
    headers: { apikey: KEY(), ...(KEY().startsWith("eyJ") ? { Authorization: `Bearer ${KEY()}` } : {}), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text.slice(0, 300);
    try { const j = JSON.parse(text); msg = j.message || j.error || msg; } catch {}
    if (KEY()) msg = String(msg).split(KEY()).join("***"); // never echo the key back, even by accident
    throw new SupabaseError(`Supabase ${fn} failed (${r.status}): ${msg}`);
  }
  return text ? JSON.parse(text) : null;
}

// Keys for one list: the item's own id; a repeated or missing id gets a stable suffix.
function keysOf(list, keyFn) {
  const seen = new Map();
  return list.map((x, i) => {
    let k = x && typeof x === "object" ? keyFn(x) : undefined;
    k = k === undefined || k === null || k === "" ? `#${i}` : String(k);
    const n = seen.get(k) || 0;
    seen.set(k, n + 1);
    return n ? `${k}#${n}` : k;
  });
}

// Order inside a list: keep the old positions when the order did not change (so a new item or a
// removal touches only that row); renumber everything only when items moved.
function positions(keys, snap) {
  const old = keys.map((k) => (snap && snap.has(k) ? snap.get(k).pos : null));
  const nextOld = new Array(keys.length + 1).fill(null);
  for (let i = keys.length - 1; i >= 0; i--) nextOld[i] = old[i] != null ? old[i] : nextOld[i + 1];
  const out = [];
  let prev = null;
  for (let i = 0; i < keys.length; i++) {
    let p;
    if (old[i] != null) {
      if (prev != null && !(old[i] > prev)) return keys.map((_, j) => j);
      p = old[i];
    } else {
      const hi = nextOld[i + 1];
      if (hi == null) p = prev == null ? 0 : prev + 1;
      else {
        const lo = prev == null ? hi - 1 : prev;
        p = (lo + hi) / 2;
        if (!(p > lo && p < hi)) return keys.map((_, j) => j);
      }
    }
    out.push(p);
    prev = p;
  }
  return out;
}

// ---------- document backend for lib/store.js ----------
// read() returns { data, etag }; etag = { version, snap } where snap remembers the rows that were read,
// so write() can send only what changed. A conflicting save (someone else saved first) throws `conflict`.
function docBackend({ conflict, fallback } = {}) {
  const cache = new Map(); // name -> { version, data, snap }
  const clone = (d) => structuredClone(d);

  function build(name, res) {
    const data = { ...(res.meta || {}) };
    const snap = {};
    for (const [field, rows] of Object.entries(res.rows || {})) {
      data[field] = rows.map((r) => r[2]);
      snap[field] = new Map(rows.map((r) => [r[0], { pos: Number(r[1]), json: canon(r[2]) }]));
    }
    return { version: Number(res.version), data, snap };
  }

  async function read(name, { fresh = false } = {}) {
    const c = cache.get(name);
    if (c) {
      // Cheap check first: only download the document when it changed.
      const v = await rpc("doc_version", { p_name: name });
      if (v != null && Number(v) === c.version) return { data: clone(c.data), etag: { version: c.version, snap: c.snap } };
    }
    const res = await rpc("load_document", { p_name: name, p_tables: tablesOf(name) });
    if (res == null) {
      cache.delete(name);
      // Not in the database yet: read the old copy (Vercel Blob) so nothing is lost before it is moved.
      // The first save then creates it in the database.
      const old = fallback ? await fallback(name) : null;
      return { data: old, etag: { version: null, snap: null }, fromFallback: old != null };
    }
    const b = build(name, res);
    cache.set(name, b);
    return { data: clone(b.data), etag: { version: b.version, snap: b.snap } };
  }

  async function write(name, data, etag, { force = false } = {}) {
    const map = MAP[name] || {};
    const isNew = !etag || etag.version == null;
    const meta = { ...data };
    const changes = [];
    const snapNew = {};
    for (const [field, m] of Object.entries(map)) {
      delete meta[field];
      const list = Array.isArray(data[field]) ? data[field] : [];
      const old = !isNew && !force && etag.snap ? etag.snap[field] : null;
      const keys = keysOf(list, m.key);
      const pos = positions(keys, old);
      const upserts = [];
      const now = new Map();
      list.forEach((x, i) => {
        const json = canon(x);
        now.set(keys[i], { pos: pos[i], json });
        const was = old && old.get(keys[i]);
        if (!was || was.json !== json || was.pos !== pos[i]) upserts.push([keys[i], pos[i], x]);
      });
      const deletes = old ? [...old.keys()].filter((k) => !now.has(k)) : [];
      const replace = isNew || force;
      if (replace || upserts.length || deletes.length) changes.push({ table: m.table, replace, upserts, deletes });
      snapNew[field] = now;
    }
    const res = await rpc("save_document", { p_name: name, p_version: force ? -1 : isNew ? null : etag.version, p_meta: meta, p_changes: changes });
    if (!res || !res.ok) {
      cache.delete(name);
      if (res && res.conflict && conflict) throw conflict();
      throw new SupabaseError("save failed");
    }
    cache.set(name, { version: Number(res.version), data: clone(data), snap: snapNew });
  }

  return { read, write };
}

// ---------- giveaway entries ----------
const giveaway = {
  enter: (gid, userId, entry) => rpc("gw_enter", { p_giveaway: gid, p_user: userId, p_entry: entry }),
  get: (gid, userId) => rpc("gw_get", { p_giveaway: gid, p_user: userId }),
  count: async (gid) => Number(await rpc("gw_count", { p_giveaway: gid })),
  entries: (gid) => rpc("gw_entries", { p_giveaway: gid }),
};

module.exports = { configured, rpc, url: URL_, docBackend, giveaway, MAP, tablesOf, SupabaseError, canon, _test: { keysOf, positions } };
