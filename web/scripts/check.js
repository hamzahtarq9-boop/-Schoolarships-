// `npm run build`: checks the site without touching Vercel Blob or the network.
// 1. Every server and browser script parses.  2. The API loads and answers basic requests
// from a throwaway local store (LOCAL_STORE_DIR), with no BLOB_READ_WRITE_TOKEN needed.
const { execFileSync } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const root = path.join(__dirname, "..");
const files = [];
for (const dir of ["api", "lib", "scripts", "public"]) {
  for (const f of fs.readdirSync(path.join(root, dir))) if (f.endsWith(".js")) files.push(path.join(dir, f));
}
files.push("dev-server.js");
for (const f of files) execFileSync(process.execPath, ["--check", path.join(root, f)], { stdio: "inherit" });
console.log(`syntax ok: ${files.length} files`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "minah-check-"));
const run = `
  const api = require(${JSON.stringify(path.join(root, "api", "index.js"))});
  const call = (url) => new Promise((ok) => {
    const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { ok({ status: this.statusCode, body: String(b || "") }); } };
    api({ url, method: "GET", headers: {}, body: "" }, res);
  });
  (async () => {
    for (const u of ["/api/health", "/api/scholarships", "/api/announcements", "/api/index?__p=page&page=scholarships", "/api/index?__p=sitemap"]) {
      const r = await call(u);
      if (r.status !== 200) { console.error("FAIL", u, r.status, r.body.slice(0, 200)); process.exit(1); }
      console.log("ok", r.status, u);
    }
  })().catch((e) => { console.error(e); process.exit(1); });`;
execFileSync(process.execPath, ["-e", run], { stdio: "inherit", env: { ...process.env, VERCEL_ENV: "development", LOCAL_STORE_DIR: tmp, JWT_SECRET: "check", ADMIN_PASSWORD: "check-only", RESEND_API_KEY: "", VAPID_PRIVATE_KEY: "" } });
fs.rmSync(tmp, { recursive: true, force: true });
// Supabase layer: the ordering helper and the table list must match web/supabase/schema.sql.
const sb = require(path.join(root, "lib", "supabase.js"));
const assert = require("assert");
const snapOf = (pairs) => new Map(pairs.map(([k, p]) => [k, { pos: p }]));
assert.deepStrictEqual(sb._test.positions(["1", "3", "4"], snapOf([["1", 0], ["2", 1], ["3", 2]])), [0, 2, 3]);
assert.deepStrictEqual(sb._test.keysOf([{ id: 1 }, { id: 1 }, {}], (x) => x.id), ["1", "1#1", "#2"]);
const schema = fs.readFileSync(path.join(root, "supabase", "schema.sql"), "utf8");
for (const t of Object.values(sb.MAP).flatMap((m) => Object.values(m).map((x) => x.table))) {
  if (!schema.includes(`create table if not exists ${t} (`) || !schema.includes(`'${t}'`)) { console.error("FAIL schema.sql is missing table", t); process.exit(1); }
}
// Connection check: the schema version must match, and its answer must never contain the key.
const dg = require(path.join(root, "lib", "diagnose.js"));
const ver = (schema.match(/'schema_version',\s*(\d+)/) || [])[1];
if (Number(ver) !== dg.SCHEMA_VERSION) { console.error("FAIL schema.sql app_status() version", ver, "!= lib/diagnose.js", dg.SCHEMA_VERSION); process.exit(1); }
assert.strictEqual(dg.keyKind("sb_secret_abc"), "secret");
assert.strictEqual(dg.keyKind("sb_publishable_abc"), "publishable");
assert.strictEqual(dg.keyKind(""), "missing");
const mi = require(path.join(root, "lib", "migrate.js")).missingIn;
assert.deepStrictEqual(mi("users", { items: [{ id: 1 }, { id: 2 }] }, { items: [{ id: 2 }, { id: 3 }] }), { items: 1 });
assert.deepStrictEqual(mi("content", { scholarships: [{ id: 1 }], announcements: [] }, { scholarships: [{ id: 1 }, { id: 9 }] }), { scholarships: 0, announcements: 0 });
const leak = execFileSync(process.execPath, ["-e", `require(${JSON.stringify(path.join(root, "lib", "diagnose.js"))}).diagnose().then((r) => process.stdout.write(JSON.stringify(r)))`],
  { env: { ...process.env, SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_SECRET_KEY: "sb_secret_CHECKleak123", STORE_BACKEND: "", VERCEL_ENV: "development" } }).toString();
if (leak.includes("CHECKleak123") || !JSON.parse(leak).advice.length) { console.error("FAIL connection check leaked the key or gave no advice"); process.exit(1); }
console.log("supabase layer ok");
console.log("build check passed");
