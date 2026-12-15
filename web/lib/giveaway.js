// Giveaway (prize draw): settings, entries and the random draw.
// Each entry is its own small file, so many people can enter at the same moment
// without overwriting each other. The draw result lives in the document "giveaway-<id>".
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const store = require("./store");
const { load, update, canWrite, canList, StorePausedError } = store;

// ---------- settings (edit here for the next giveaway) ----------
const GIVEAWAY = {
  id: "2026-12",
  title: "سحب منح بلس الكبير 🎁",
  // Gaza time (UTC+2): Thursday 10 Dec 2026 3:00 PM -> Friday 11 Dec 2026 4:00 PM
  start: process.env.GW_START || "2026-12-10T13:00:00Z",
  end: process.env.GW_END || "2026-12-11T14:00:00Z",
  prizes: [
    { place: 1, medal: "🥇", title: "الفائز الأول", items: ["سيرة ذاتية احترافية (CV)", "رسالة الدافع (Motivation Letter)", "تعهد لغة (Language Pledge)"] },
    { place: 2, medal: "🥈", title: "الفائز الثاني", items: ["سيرة ذاتية احترافية (CV)", "رسالة الدافع (Motivation Letter)"] },
    { place: 3, medal: "🥉", title: "الفائز الثالث", items: ["سيرة ذاتية احترافية (CV)"] },
  ],
};
// Push reminders to people who have not entered yet (sent once each, at or after "at").
const REMINDERS = [
  { key: "start", at: "2026-12-10T15:00:00Z", title: "🎁 السحب الكبير بلّش!", body: "ادخل السحب على CV احترافي + رسالة دافع + تعهد لغة — مجاناً. خطوتين وبتكون مشارك 👈" },
  { key: "last", at: "2026-12-11T10:00:00Z", title: "⏰ تذكير: باقي 4 ساعات على إغلاق السحب!", body: "لسا ما دخلت السحب؟ آخر فرصة اليوم الساعة 4 العصر — ادخل هلأ واربح CV احترافي ورسالة دافع 🎁" },
];
const status = (now = Date.now()) => (now < Date.parse(GIVEAWAY.start) ? "soon" : now < Date.parse(GIVEAWAY.end) ? "open" : "closed");

// ---------- entry files ----------
const prefix = `giveaway/${GIVEAWAY.id}/`;
const fileOf = (userId) => `${prefix}u${userId}.json`;

const blobBackend = () => {
  const { put, get, list, head, BlobNotFoundError } = require("@vercel/blob");
  return {
    async create(name, data) {
      if (!canWrite("user")) throw new StorePausedError();
      try {
        await put(name, JSON.stringify(data), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: false });
        return true;
      } catch (e) {
        if (/already exists|precondition/i.test(String(e && e.message))) return false;
        throw e;
      }
    },
    async exists(name) {
      try { await head(name); return true; } catch (e) { if (e instanceof BlobNotFoundError) return false; throw e; }
    },
    async read(name) {
      const r = await get(name, { access: "private", useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return JSON.parse(await new Response(r.stream).text());
    },
    async names() {
      // list() is an Advanced Operation: only when Blob writes are fully on (BLOB_WRITES=on).
      if (!canList()) throw new StorePausedError("قائمة المشاركين متوقفة مؤقتاً لتوفير عمليات التخزين");
      const out = [];
      let cursor;
      do {
        const r = await list({ prefix, cursor, limit: 1000 });
        out.push(...r.blobs.map((b) => b.pathname));
        cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      return out;
    },
  };
};
const fileBackend = (root) => {
  const full = (n) => path.join(root, n);
  return {
    async create(name, data) {
      fs.mkdirSync(path.dirname(full(name)), { recursive: true });
      try { fs.writeFileSync(full(name), JSON.stringify(data), { flag: "wx" }); return true; }
      catch (e) { if (e.code === "EEXIST") return false; throw e; }
    },
    async exists(name) { return fs.existsSync(full(name)); },
    async read(name) { return fs.existsSync(full(name)) ? JSON.parse(fs.readFileSync(full(name), "utf8")) : null; },
    async names() {
      const dir = full(prefix);
      return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => prefix + f) : [];
    },
  };
};
// Supabase (STORE_BACKEND=supabase): table giveaway_entries. An entry not moved yet is looked up
// on Vercel Blob (read only); lib/migrate.js copies all old entries.
const userOf = (name) => Number((String(name).match(/u(\d+)\.json$/) || [])[1]);
const supabaseBackend = () => {
  const sb = require("./supabase").giveaway;
  let blob = null;
  const old = () => (process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN ? (blob = blob || blobBackend()) : null);
  return {
    async create(name, data) {
      const id = userOf(name);
      if (old() && await old().exists(name).catch(() => false)) return false; // already entered before the move
      const r = await sb.enter(GIVEAWAY.id, id, data);
      return !!(r && r.created);
    },
    async exists(name) {
      if (await sb.get(GIVEAWAY.id, userOf(name))) return true;
      return old() ? old().exists(name) : false;
    },
    async read(name) {
      const r = await sb.get(GIVEAWAY.id, userOf(name));
      return r || (old() ? old().read(name) : null);
    },
    async names() { return (await sb.entries(GIVEAWAY.id)).map((e) => fileOf(e.userId)); },
    count: () => sb.count(GIVEAWAY.id),
    all: () => sb.entries(GIVEAWAY.id),
  };
};
const backend = process.env.LOCAL_STORE_DIR ? fileBackend(process.env.LOCAL_STORE_DIR)
  : store.BACKEND_KIND === "supabase" ? supabaseBackend() : blobBackend();

// Participant count (shown publicly). Once the giveaway is closed the number cannot change:
// it is taken from the draw result (poolSize) and never listed again. While open it is cached briefly.
let countCache = { n: null, at: 0 };
async function count() {
  const closed = status() === "closed";
  if ((countCache.n != null && closed) || Date.now() - countCache.at < 60000) return countCache.n;
  if (closed) {
    const r = await result().catch(() => null);
    const pool = r && (r.winners || []).map((w) => w.poolSize).filter(Number.isFinite);
    if (pool && pool.length) { countCache = { n: Math.max(...pool), at: Date.now() }; return countCache.n; }
  }
  try { countCache = { n: backend.count ? await backend.count() : (await backend.names()).length, at: Date.now() }; }
  catch (e) { countCache.at = Date.now(); if (!(e instanceof StorePausedError)) console.error("giveaway count failed", e.message); }
  return countCache.n;
}

async function enter(user, { phone, level }) {
  const entry = { userId: user.id, name: user.name, email: user.email, phone, level, at: new Date().toISOString() };
  const created = await backend.create(fileOf(user.id), entry);
  if (created && countCache.n != null) countCache.n++;
  enteredMemo.set(user.id, true);
  return { created, entry: created ? entry : await backend.read(fileOf(user.id)) };
}
// head() is a Simple Operation; the answer is remembered per instance (it only changes by entering).
const enteredMemo = new Map();
async function hasEntered(userId) {
  if (enteredMemo.has(userId)) return enteredMemo.get(userId);
  let v;
  try { v = await backend.exists(fileOf(userId)); }
  catch (e) { console.error("giveaway hasEntered failed", e.message); return null; }
  if (v || status() === "closed") enteredMemo.set(userId, v);
  return v;
}
async function entries() {
  if (backend.all) return (await backend.all()).filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
  const names = await backend.names();
  const out = [];
  for (let i = 0; i < names.length; i += 25) out.push(...(await Promise.all(names.slice(i, i + 25).map((n) => backend.read(n).catch(() => null)))));
  return out.filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
}

// ---------- draw ----------
const DOC = `giveaway-${GIVEAWAY.id}`;
const initDoc = () => ({ winners: [], disqualified: [] });
const result = () => load(DOC, initDoc, { fresh: true });

// Picks winners at random (crypto-secure) for every empty place, or re-draws one place.
// Returns { winners, fresh: [new winners] }.
async function draw({ place } = {}) {
  const names = await backend.names();
  return update(DOC, initDoc, async (d) => {
    d.winners = d.winners || [];
    d.disqualified = d.disqualified || [];
    if (place != null) {
      const old = d.winners.find((w) => w.place === place);
      if (old) { d.disqualified.push({ ...old, removedAt: new Date().toISOString() }); d.winners = d.winners.filter((w) => w !== old); }
    }
    const taken = new Set([...d.winners, ...d.disqualified].map((w) => fileOf(w.userId)));
    const pool = names.filter((n) => !taken.has(n));
    const fresh = [];
    for (const p of GIVEAWAY.prizes) {
      if (d.winners.some((w) => w.place === p.place)) continue;
      if (place != null && p.place !== place) continue;
      if (!pool.length) break;
      const [pick] = pool.splice(crypto.randomInt(pool.length), 1);
      const e = await backend.read(pick);
      if (!e) continue;
      const w = { place: p.place, userId: e.userId, name: e.name, email: e.email, phone: e.phone, level: e.level, enteredAt: e.at, drawnAt: new Date().toISOString(), poolSize: names.length };
      d.winners.push(w);
      fresh.push(w);
    }
    d.winners.sort((a, b) => a.place - b.place);
    d.drawnAt = d.drawnAt || new Date().toISOString();
    return { winners: d.winners, fresh };
  });
}
async function markEmailed(userId, r) {
  await update(DOC, initDoc, (d) => { const w = (d.winners || []).find((x) => x.userId === userId); if (w) w.emailed = r; });
}

const enteredIds = async () => new Set((await backend.names()).map((n) => Number((n.match(/u(\d+)\.json$/) || [])[1])).filter(Boolean));
// Claims a reminder so it goes out only once, even if called many times.
async function claimReminder(key) {
  return update(DOC, initDoc, (d) => { d.reminded = d.reminded || {}; if (d.reminded[key]) return false; d.reminded[key] = { at: new Date().toISOString() }; return true; });
}
async function saveReminder(key, r) { await update(DOC, initDoc, (d) => { d.reminded = d.reminded || {}; d.reminded[key] = { ...d.reminded[key], ...r }; }); }

// "Mohammed Ahmad Ali" -> "Mohammed A."
const publicName = (n) => { const p = String(n || "").trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] || "—"; };

module.exports = { REMINDERS, enteredIds, claimReminder, saveReminder, GIVEAWAY, status, count, enter, hasEntered, entries, draw, result, markEmailed, publicName };
