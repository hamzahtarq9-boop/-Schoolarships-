// Tiny JSON document store.
// Production: private Vercel Blob store (needs BLOB_READ_WRITE_TOKEN).
// Local development / tests: set LOCAL_STORE_DIR to keep JSON files on disk.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

class ConflictError extends Error {}

const blobStore = () => {
  const { get, put, BlobPreconditionFailedError } = require("@vercel/blob");
  return {
    async read(name, { fresh = false } = {}) {
      const r = await get(`db/${name}.json`, { access: "private", useCache: !fresh });
      if (!r || r.statusCode !== 200) return { data: null, etag: null };
      const text = await new Response(r.stream).text();
      return { data: JSON.parse(text), etag: r.blob.etag };
    },
    async write(name, data, etag) {
      const opts = { access: "private", contentType: "application/json", addRandomSuffix: false, cacheControlMaxAge: 60 };
      if (etag) opts.ifMatch = etag; else opts.allowOverwrite = false;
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
    async write(name, data, etag) {
      const exists = fs.existsSync(file(name));
      const cur = exists ? tag(fs.readFileSync(file(name), "utf8")) : null;
      if (cur !== etag) throw new ConflictError();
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
  for (let i = 0; i < 6; i++) {
    let { data, etag } = await backend.read(name, { fresh: true });
    if (data == null) data = await init();
    const out = await fn(data);
    try {
      await backend.write(name, data, etag);
      return out === undefined ? data : out;
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      await new Promise((r) => setTimeout(r, 80 * (i + 1)));
    }
  }
  throw new Error("Storage is busy, please retry");
}

module.exports = { load, update };
