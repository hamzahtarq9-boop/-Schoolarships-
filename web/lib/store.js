// Tiny JSON document store, with a safety switch for the Vercel Blob free quota.
//
// Where the data lives (STORE_BACKEND):
//   "blob"   (default)  private Vercel Blob store `tawjihi-channel-data`, documents at db/<name>.json
//   "supabase"          Supabase (Postgres) database: tables in web/supabase/schema.sql, code in lib/supabase.js.
//                       Needs SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY). Always writable (BLOB_WRITES is ignored).
//                       A document that is not in the database yet is read from Vercel Blob (old data, read only)
//                       and moved to the database on its first save; lib/migrate.js moves everything at once.
//   "static"            read-only JSON files in web/data/<name>.json (a snapshot shipped with the code)
//   LOCAL_STORE_DIR=... local JSON files for development and tests (always writable)
// Every backend has the same two methods:
//   read(name, { fresh, withEtag }) -> { data, etag }     write(name, data, etag, { force })
//
// What may be written to Blob (BLOB_WRITES env var, Vercel > Settings > Environment Variables):
//   "off"        (default) nothing is written or listed on Blob. Reads keep working from a memory cache.
//                Background saves (translation cache, activity log, push re-sync...) stay in memory only.
//                Saves a person asks for (sign-up, favourites, contact form, admin edits...) answer 503
//                with a clear Arabic message instead of crashing.
//   "essential"  saves a person asks for are written; background saves stay in memory only.
//   "on"         everything is written as before.
// BLOB_CACHE_SECONDS: how long a document stays in the memory cache
//   (default 300 when writes are off, 60 otherwise; reads that must be fresh use 5 seconds then).
//
// If Blob cannot be reached (no BLOB_READ_WRITE_TOKEN, quota blocked, network error), reads fall back to
// the last copy in memory, then to web/data/<name>.json, then to the document's starter content.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

class ConflictError extends Error {}
// Thrown when a save is needed but writing is paused or storage is unreachable (answered as HTTP 503).
class StorePausedError extends Error {
  constructor(message = "الحفظ متوقف مؤقتاً للصيانة، جرّب بعد شوي 🙏") { super(message); this.status = 503; this.extra = { paused: true }; }
}
const UNREACHABLE = "التخزين مش متاح حالياً، جرّب بعد شوي 🙏";
const stats = { conflicts: 0, skippedWrites: 0, memoryOnlyWrites: 0, fallbacks: 0 };

const KIND_SET = String(process.env.STORE_BACKEND || "blob").trim().toLowerCase();
const BACKEND_KIND = process.env.LOCAL_STORE_DIR ? "local" : ["static", "supabase"].includes(KIND_SET) ? KIND_SET : "blob";

const MODES = ["off", "essential", "on"];
const mode = () => {
  const m = String(process.env.BLOB_WRITES || "off").trim().toLowerCase();
  return MODES.includes(m) ? m : "off";
};
// kind: "user" = a save a person asked for; "background" = automatic save.
const canWrite = (kind = "user") => {
  if (BACKEND_KIND === "local" || BACKEND_KIND === "supabase") return true;
  if (BACKEND_KIND === "static") return false;
  const m = mode();
  return m === "on" || (m === "essential" && kind === "user");
};
// Listing blobs is an Advanced Operation too: allowed only when everything is on.
const canList = () => BACKEND_KIND === "local" || BACKEND_KIND === "supabase" || (BACKEND_KIND === "blob" && mode() === "on");

const DATA_DIR = path.join(__dirname, "..", "data");
// Snapshot shipped with the code (web/data/<name>.json), used as a read fallback and by STORE_BACKEND=static.
function snapshot(name) {
  try {
    const f = path.join(DATA_DIR, name + ".json");
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
  } catch (e) { console.error("store: bad snapshot", name, e.message); return null; }
}

const blobStore = () => {
  const { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } = require("@vercel/blob");
  return {
    async read(name, { fresh = false, withEtag = false } = {}) {
      // The etag used for conditional writes must come from the Blob API (head),
      // not from the download response. Take it *before* reading the data: if the
      // blob changes in between, the write is rejected and retried (never lost).
      let etag = null;
      if (withEtag) {
        try { etag = (await head(`db/${name}.json`)).etag; }
        catch (e) { if (e instanceof BlobNotFoundError) return { data: null, etag: null }; throw e; }
      }
      const r = await get(`db/${name}.json`, { access: "private", useCache: !fresh });
      if (!r || r.statusCode !== 200) return { data: null, etag: null };
      const text = await new Response(r.stream).text();
      return { data: JSON.parse(text), etag };
    },
    async write(name, data, etag, { force = false } = {}) {
      const opts = { access: "private", contentType: "application/json", addRandomSuffix: false, cacheControlMaxAge: 60 };
      if (force) opts.allowOverwrite = true;
      else if (etag) opts.ifMatch = etag;
      else opts.allowOverwrite = false;
      try {
        await put(`db/${name}.json`, JSON.stringify(data), opts);
      } catch (e) {
        if (e instanceof BlobPreconditionFailedError || /already exists|precondition/i.test(String(e && e.message))) throw new ConflictError();
        throw e;
      }
    },
  };
};

const fileStore = (dir) => {
  fs.mkdirSync(dir, { recursive: true });
  const file = (n) => path.join(dir, n + ".json");
  const tag = (s) => crypto.createHash("sha1").update(s).digest("hex");
  return {
    async read(name) {
      if (!fs.existsSync(file(name))) return { data: null, etag: null };
      const s = fs.readFileSync(file(name), "utf8");
      return { data: JSON.parse(s), etag: tag(s) };
    },
    async write(name, data, etag, { force = false } = {}) {
      const exists = fs.existsSync(file(name));
      const cur = exists ? tag(fs.readFileSync(file(name), "utf8")) : null;
      if (!force && cur !== etag) throw new ConflictError();
      fs.writeFileSync(file(name), JSON.stringify(data));
    },
  };
};

// Read-only: the JSON snapshot in web/data/ (a step towards static files or a database).
const staticStore = () => ({
  async read(name) { return { data: snapshot(name), etag: null }; },
  async write() { throw new StorePausedError(); },
});

const blobToken = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN);
// Old data, read only, for documents not moved to the database yet. "Not found" = null;
// any other error is thrown, so a save never starts from an empty document by mistake.
async function oldBlobCopy(name) {
  if (!blobToken()) return null;
  try { return (await blobStore().read(name)).data; }
  catch (e) { if (e && e.name === "BlobNotFoundError") return null; throw e; }
}
const supabaseStore = () => require("./supabase").docBackend({ conflict: () => new ConflictError(), fallback: oldBlobCopy });
const backend = BACKEND_KIND === "local" ? fileStore(process.env.LOCAL_STORE_DIR) : BACKEND_KIND === "static" ? staticStore()
  : BACKEND_KIND === "supabase" ? supabaseStore() : blobStore();
const hasToken = () => BACKEND_KIND === "supabase" ? require("./supabase").configured() : BACKEND_KIND !== "blob" || blobToken();

// ---------- memory cache (per server instance) ----------
const mem = new Map(); // name -> { data, at, stamp }
let stampSeq = 0;
const baseTtl = () => {
  const set = Number(process.env.BLOB_CACHE_SECONDS);
  return (process.env.BLOB_CACHE_SECONDS !== undefined && Number.isFinite(set) && set >= 0 ? set
    : BACKEND_KIND === "supabase" ? 30 : mode() === "off" ? 300 : 60) * 1000;
};
// While nothing can be written to Blob, the data cannot change, so "fresh" reads may use the cache too.
// Supabase: a "fresh" read always asks the database for the document's version (tiny), and downloads it only if it changed.
const ttl = (fresh) => (fresh && BACKEND_KIND === "blob" && canWrite("user") ? Math.min(baseTtl(), 5000)
  : (BACKEND_KIND === "local" || BACKEND_KIND === "supabase") && fresh ? 0 : baseTtl());
// keepMs: keep this entry for at most keepMs (used for fallbacks, so a broken store is retried soon).
function remember(name, data, keepMs) {
  const at = keepMs != null ? Date.now() - Math.max(0, baseTtl() - keepMs) : Date.now();
  mem.set(name, { data, at, stamp: ++stampSeq });
}
const clone = (d) => (d == null ? d : structuredClone(d));

const health = { degraded: false, lastError: null, at: null };
function noteError(name, e) {
  stats.fallbacks++;
  health.degraded = true; health.lastError = String((e && e.message) || e).slice(0, 200); health.at = new Date().toISOString();
  console.error(`store: storage unavailable for ${name}, serving a fallback:`, health.lastError);
}

// Reads the stored document (no starter content). Never throws on storage errors: falls back instead.
async function readDoc(name, { fresh = false } = {}) {
  const c = mem.get(name);
  if (c && Date.now() - c.at < ttl(fresh)) return c.data;
  try {
    if (!hasToken()) throw new Error(BACKEND_KIND === "supabase" ? "SUPABASE_URL / SUPABASE_SECRET_KEY are not set" : "BLOB_READ_WRITE_TOKEN is not set");
    const { data } = await backend.read(name, { fresh });
    if (BACKEND_KIND === "blob" || BACKEND_KIND === "supabase") health.degraded = false;
    if (data != null) remember(name, data);
    return data;
  } catch (e) {
    noteError(name, e);
    const fb = c ? c.data : snapshot(name);
    if (fb != null) remember(name, fb, 30000);
    return fb;
  }
}

// A change kept in this instance's memory only (nothing is written to storage).
async function memoryOnly(name, init, fn) {
  const base = await readDoc(name);
  const data = base == null ? await init() : clone(base);
  const out = await fn(data);
  remember(name, data, health.degraded ? 30000 : undefined);
  stats.memoryOnlyWrites++;
  return out === undefined ? data : out;
}

// Read a document, creating it from `init()` the first time.
// Returns a copy: changing it never changes the cache.
async function load(name, init, { fresh = false } = {}) {
  const data = await readDoc(name, { fresh });
  if (data != null) return clone(data);
  if (canWrite("background") && hasToken() && !health.degraded) return clone(await update(name, init, (d) => d, { kind: "background" }));
  const fresh0 = await init();
  remember(name, fresh0, health.degraded ? 30000 : undefined);
  return clone(fresh0);
}

// Read-modify-write with optimistic concurrency (retries on conflict).
// opts.kind: "user" (default) a save someone asked for; "background" an automatic save.
// When the save is not allowed or storage is unreachable: "background" changes are kept in this
// instance's memory only; "user" saves throw StorePausedError (HTTP 503 with a clear message).
async function update(name, init, fn, { kind = "user" } = {}) {
  if (!canWrite(kind) || !hasToken()) {
    if (kind === "background") return memoryOnly(name, init, fn);
    throw new StorePausedError(canWrite(kind) ? UNREACHABLE : undefined);
  }
  const TRIES = 5;
  for (let i = 0; i < TRIES; i++) {
    let data, etag;
    try { ({ data, etag } = await backend.read(name, { fresh: true, withEtag: true })); }
    catch (e) {
      noteError(name, e);
      if (kind === "background") return memoryOnly(name, init, fn);
      throw new StorePausedError(UNREACHABLE);
    }
    const existed = data != null;
    if (!existed) data = await init();
    const before = existed ? JSON.stringify(data) : null;
    const out = await fn(data);
    // Nothing changed: no write at all (saves an Advanced Operation).
    if (existed && JSON.stringify(data) === before) {
      stats.skippedWrites++;
      remember(name, data);
      return out === undefined ? data : out;
    }
    // Last attempt: save unconditionally rather than lose the user's change.
    const force = i === TRIES - 1;
    try {
      await backend.write(name, data, etag, { force });
      health.degraded = false;
      remember(name, data);
      return out === undefined ? data : out;
    } catch (e) {
      if (e instanceof StorePausedError) throw e;
      if (!(e instanceof ConflictError)) {
        noteError(name, e);
        if (kind === "background") { remember(name, data, 30000); return out === undefined ? data : out; }
        throw new StorePausedError(UNREACHABLE);
      }
      stats.conflicts++;
      console.warn(`store: write conflict on ${name} (attempt ${i + 1})`);
      await new Promise((r) => setTimeout(r, 60 * (i + 1) + Math.random() * 60));
    }
  }
  throw new Error("Storage is busy, please retry");
}

// Version of the cached copy of a document (changes whenever its cache entry changes).
const stamp = (name) => (mem.get(name) || {}).stamp || 0;
// Health check: asks the storage itself (one tiny query, at most every 15 seconds per instance),
// so /api/health never reports "fine" just because nothing has been read yet.
let probeAt = 0, probeOk = null;
async function probe() {
  // Blob: no extra read (each one counts against the free quota); report what the last real read saw.
  if (BACKEND_KIND !== "supabase") return !health.degraded;
  if (Date.now() - probeAt < 15000 && probeOk != null) return probeOk;
  probeAt = Date.now();
  try {
    if (!hasToken()) throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY are not set");
    await require("./supabase").rpc("doc_version", { p_name: "admin" });
    probeOk = true;
    health.degraded = false;
  } catch (e) {
    probeOk = false;
    noteError("health check", e);
  }
  return probeOk;
}
const status = () => ({ backend: BACKEND_KIND, writes: BACKEND_KIND === "blob" ? mode() : BACKEND_KIND === "static" ? "off" : "on", canList: canList(), degraded: health.degraded });

module.exports = { load, update, stats, canWrite, canList, status, probe, stamp, StorePausedError, BACKEND_KIND, blobStore, oldBlobCopy };
