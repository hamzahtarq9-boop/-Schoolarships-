// Tiny JSON document store.
// Production: private Vercel Blob store (needs BLOB_READ_WRITE_TOKEN).
// Local development / tests: set LOCAL_STORE_DIR to keep JSON files on disk.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

class ConflictError extends Error {}
const stats = { conflicts: 0 };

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

const backend = process.env.LOCAL_STORE_DIR ? fileStore(process.env.LOCAL_STORE_DIR) : blobStore();

// Read a document, creating it from `init()` the first time.
async function load(name, init, { fresh = false } = {}) {
  let { data } = await backend.read(name, { fresh });
  if (data == null) data = await update(name, init, (d) => d);
  return data;
}

// Read-modify-write with optimistic concurrency (retries on conflict).
async function update(name, init, fn) {
  const TRIES = 5;
  for (let i = 0; i < TRIES; i++) {
    let { data, etag } = await backend.read(name, { fresh: true, withEtag: true });
    if (data == null) data = await init();
    const out = await fn(data);
    // Last attempt: save unconditionally rather than lose the user's change.
    const force = i === TRIES - 1;
    try {
      await backend.write(name, data, etag, { force });
      return out === undefined ? data : out;
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      stats.conflicts++;
      console.warn(`store: write conflict on ${name} (attempt ${i + 1})`);
      await new Promise((r) => setTimeout(r, 60 * (i + 1) + Math.random() * 60));
    }
  }
  throw new Error("Storage is busy, please retry");
}

module.exports = { load, update, stats };
