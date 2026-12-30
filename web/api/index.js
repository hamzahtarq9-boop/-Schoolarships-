// Single API function for the whole site (all routes under /api/*).
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { invalidateByTag, waitUntil } = require("@vercel/functions");
const cardmeta = require("../lib/cardmeta");
const store = require("../lib/store");
const { load, update } = store;
const seed = require("../lib/seed");
const seo = require("../lib/seo");
const mail = require("../lib/mail");
const push = require("../lib/push");
const indexnow = require("../lib/indexnow");
const i18n = require("../lib/i18n");
const giveaway = require("../lib/giveaway");
const crypto = require("crypto");

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const JWT_SECRET = process.env.JWT_SECRET;
const CONTENT_TAG = "content";

// ---------- helpers ----------
const send = (res, status, body, headers = {}) => {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  if (body === undefined) return res.end();
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
};
const fail = (status, message, extra) => Object.assign(new Error(message), { status, extra });
const NO_STORE = { "Cache-Control": "no-store" };
// Public content is cached on Vercel's CDN and purged on every admin edit (see purgeContent).
const CDN_CACHE = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Vercel-CDN-Cache-Control": "public, max-age=86400",
  "Vercel-Cache-Tag": CONTENT_TAG,
};
// Text responses (HTML, XML) share the content CDN cache and its purge tag.
const SHORT_CACHE = { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=60" };
const sendText = (res, status, text, type) => {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  for (const [k, v] of Object.entries(status === 200 ? contentCache() : { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=300" })) res.setHeader(k, v);
  res.end(text);
};
// While storage is unreachable and a fallback copy is served, keep the CDN copy short so the site recovers by itself.
// Storage unreachable: the user and admin lists may be starter copies, so answer "try again" (503)
// instead of "please log in" (401/403), which would sign people out of the site for nothing.
const liveOr503 = () => { if (store.status().degraded) throw fail(503, "التخزين مش متاح حالياً، جرّب بعد شوي 🙏"); };
const contentCache = () => (store.status().degraded ? SHORT_CACHE : CDN_CACHE);
const purgeContent = () => invalidateByTag(CONTENT_TAG).catch((e) => console.error("purge failed", e));

async function readBody(req, max = 200_000) {
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw fail(413, "Too large"); chunks.push(c); }
  const s = Buffer.concat(chunks).toString("utf8");
  return s ? JSON.parse(s) : {};
}

const str = (v, max = 4000) => (v == null || v === "" ? null : String(v).trim().slice(0, max) || null);
const url = (v) => { const s = str(v, 1000); return s && /^https?:\/\//i.test(s) ? s : null; };
const date = (v) => { const s = str(v, 10); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanScholarship(b) {
  const title = str(b.title, 300);
  if (!title) throw fail(400, "Title is required");
  return {
    title,
    university: str(b.university, 300),
    country: str(b.country, 100),
    degreeLevel: str(b.degreeLevel, 50),
    coverageType: str(b.coverageType, 50),
    deadline: date(b.deadline),
    imageUrl: url(b.imageUrl),
    applyUrl: url(b.applyUrl),
    featured: !!b.featured,
    criteria: str(b.criteria),
    benefits: str(b.benefits),
    majors: str(b.majors),
    language: str(b.language),
    documents: str(b.documents),
    steps: str(b.steps),
    notes: str(b.notes),
    infoUrl: url(b.infoUrl),
    status: str(b.status, 60), // short highlight such as "قربت تفتح" (shown as a badge)
    seoTitle: str(b.seoTitle, 120), // optional search-engine title (falls back to the title)
    seoDesc: str(b.seoDesc, 300), // optional search-engine description
    contactEmail: (() => { const e = str(b.contactEmail, 200); return e && EMAIL_RE.test(e) ? e : null; })(),
    // Our own step-by-step application guide for this scholarship (viewer page + PDF under /guides/).
    guideUrl: (() => { const g = str(b.guideUrl, 300); return g && /^\/guides\/[\w.-]+\.html$/.test(g) ? g : null; })(),
    guidePdf: (() => { const g = str(b.guidePdf, 300); return g && /^\/guides\/[\w.-]+\.pdf$/.test(g) ? g : null; })(),
    // Link buttons: one "label | https://url" per line; a "# title" line starts a group.
    links: (() => {
      const out = String(b.links || "").split("\n").map((l) => l.trim()).filter((l) => /^#\s*\S/.test(l) || /\|\s*https?:\/\/\S+$/i.test(l)).slice(0, 80);
      return out.length ? out.join("\n").slice(0, 8000) : null;
    })(),
  };
}
function cleanAnnouncement(b) {
  const title = str(b.title, 300);
  if (!title) throw fail(400, "Title is required");
  const img = str(b.image, 500);
  return {
    title, body: str(b.body, 6000), urgent: !!b.urgent,
    image: img && (/^\/[\w./-]+$/.test(img) || /^https:\/\//i.test(img)) ? img : null, // share/preview image
    buttonUrl: url(b.buttonUrl), buttonLabel: str(b.buttonLabel, 80),
  };
}

// ---------- tokens ----------
const sign = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
function bearer(req) {
  const h = req.headers.authorization || "";
  if (!h.startsWith("Bearer ") || !JWT_SECRET) return null;
  try { return jwt.verify(h.slice(7), JWT_SECRET); } catch { return null; }
}

// ---------- admin ----------
async function initAdmin() {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd) throw new Error("ADMIN_PASSWORD is not configured");
  return { username: ADMIN_USERNAME, hash: await bcrypt.hash(pwd, 10), pwv: 1, envFp: envFp() };
}
// Fingerprint of ADMIN_PASSWORD (not the password). When the owner sets a new ADMIN_PASSWORD
// in Vercel, the fingerprint changes and the stored login is reset to it (old sessions end).
const envFp = () => crypto.createHmac("sha256", "admin-env").update(String(process.env.ADMIN_PASSWORD || "")).digest("hex").slice(0, 24);
async function loadAdmin() {
  const admin = await load("admin", initAdmin, { fresh: true });
  if (!process.env.ADMIN_PASSWORD || admin.envFp === envFp()) return admin;
  // An older record without a fingerprint is reset only if ADMIN_PASSWORD no longer matches it.
  const reset = !!admin.envFp || !(await bcrypt.compare(process.env.ADMIN_PASSWORD, admin.hash));
  const hash = reset ? await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) : null;
  return update("admin", initAdmin, (a) => {
    if (a.envFp === envFp()) return a;
    if (reset) { a.hash = hash; a.pwv = (a.pwv || 1) + 1; a.username = ADMIN_USERNAME; }
    a.envFp = envFp();
    return a;
  }, { kind: "background" });
}
// ---------- extra admins (added by the owner by email) ----------
// The owner (ADMIN_PASSWORD login) has every permission and manages the other admins.
// Each added admin gets only the sections the owner ticked. Every admin action is written
// to the activity log ("auditlog"), which only the owner can read.
const PERMS = {
  scholarships: "المنح", news: "الأخبار", notify: "إرسال الإشعارات والإيميلات", users: "المستخدمين",
  messages: "الرسائل والطلبات", ratings: "التقييمات", team: "طلبات التطوع", volcerts: "شهادات التطوع", giveaway: "السحب",
  bookings: "حجوزات خدمة التقديم",
};
const initAdmins = () => ({ nextId: 1, items: [] });
const cleanPerms = (v) => (Array.isArray(v) ? [...new Set(v.filter((k) => PERMS[k]))] : []);
const genPassword = () => `${rand32(4)}-${rand32(4)}-${rand32(4)}`;
const publicAdmin = (a) => ({ id: a.id, name: a.name, email: a.email, perms: a.perms || [], disabled: !!a.disabled, mustChange: !!a.mustChange,
  createdAt: a.createdAt, lastLoginAt: a.lastLoginAt || null, passwordChangedAt: a.passwordChangedAt || null });
const subToken = (a) => sign({ sub: "a:" + a.id, role: "subadmin", aid: a.id, pwv: a.pwv });
const adminToken = (a) => sign({ sub: a.username, role: "admin", pwv: a.pwv });
const ownerWho = (admin) => ({ owner: true, id: 0, name: "المدير العام", email: null, perms: Object.keys(PERMS), rec: admin });
const subWho = (a) => ({ owner: false, id: a.id, name: a.name, email: a.email, perms: a.perms || [], rec: a });

// Who is calling: the owner, an added admin, or null.
async function requireAdmin(req) {
  const p = bearer(req);
  if (!p || p.role === "user") return null;
  if (p.role === "subadmin") {
    const d = await load("admins", initAdmins, { fresh: true });
    const a = d.items.find((x) => x.id === p.aid);
    if (a && !a.disabled && a.pwv === p.pwv) return subWho(a);
    liveOr503();
    return null;
  }
  const admin = await loadAdmin();
  if (p.sub === admin.username && p.pwv === admin.pwv) return ownerWho(admin);
  liveOr503();
  return null;
}
// Like requireAdmin, but throws: 403 when not logged in, 403 + noPerm when the section isn't allowed.
async function needAdmin(req, perm) {
  const who = await requireAdmin(req);
  if (!who) throw fail(403, "Forbidden");
  if (perm === "owner" ? !who.owner : perm && !who.perms.includes(perm)) throw fail(403, "ما عندك صلاحية لهاد القسم", { noPerm: true });
  return who;
}

// ---------- activity log ----------
const initAudit = () => ({ nextId: 1, items: [] });
const shortVal = (v) => (v == null || v === "" ? null : (typeof v === "string" ? v : JSON.stringify(v)).slice(0, 400));
const diffOf = (a, b) => Object.keys(b).filter((k) => !["id", "updatedAt", "createdAt", "publishedAt"].includes(k) && JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null))
  .map((k) => ({ f: k, from: shortVal(a[k]), to: shortVal(b[k]) }));
async function audit(who, req, action, target, details) {
  try {
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || null;
    const ua = String(req.headers["user-agent"] || "").slice(0, 160) || null;
    await update("auditlog", initAudit, (d) => {
      d.items.push({ id: d.nextId++, at: new Date().toISOString(), by: who ? { id: who.id, name: who.name, email: who.email, owner: !!who.owner } : null,
        action, target: target || null, details: details || null, ip, ua });
      if (d.items.length > 5000) d.items = d.items.slice(-5000);
    }, { kind: "background" }); // activity log: kept in memory only while Blob writes are paused
  } catch (e) { console.error("audit failed", e); }
}

// ---------- application-service bookings (one scholarship application + CV + motivation letter + language pledge) ----------
const BOOKINGS = "bookings";
const initBookings = () => ({ nextId: 1, items: [], settings: { capacity: 7, price: 80, promoCount: 3, promoPrice: 50, deposit: 20, open: true } });
const bkTaken = (d) => d.items.filter((x) => x.status === "approved" || x.status === "done").length;
function bkPublic(d) {
  const s = d.settings, taken = bkTaken(d), remaining = Math.max(0, s.capacity - taken);
  return { capacity: s.capacity, taken, remaining, open: !!s.open && remaining > 0, price: s.price, promoCount: s.promoCount, promoPrice: s.promoPrice,
    promoLeft: Math.max(0, s.promoCount - taken), deposit: s.deposit, pay: { wallet: "بال باي PalPay", number: s.payNumber || "0567312105", name: s.payName || "حمزة النباهين" } };
}
const RECEIPT_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1, "application/pdf": 1 };
// Volunteers see contact details only after they "take" the booking; that is recorded and shown to the owner.
function bkView(x, who) {
  const mine = who.owner || (x.claimedBy && x.claimedBy.id === who.id);
  return { ...x, phone: mine ? x.phone : null, email: mine ? x.email : null, payer: mine ? x.payer : null, locked: !mine };
}
async function bookingsRoute(req, res, parts) {
  const id = parts[1] && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null;
  if (req.method === "GET" && !parts[1] && !req.headers.authorization) return send(res, 200, bkPublic(await load(BOOKINGS, initBookings)), NO_STORE);
  if (req.method === "POST" && !parts[1]) {
    const b = await readBody(req, 4_000_000);
    if (b.website) return send(res, 201, {});
    const name = str(b.name, 120), phone = (str(b.phone, 30) || "").replace(/[^\d+\s-]/g, "").trim(), email = (str(b.email, 200) || "").toLowerCase(), payer = str(b.payer, 120);
    if (!name || phone.replace(/\D/g, "").length < 8) throw fail(400, "عبّي الاسم ورقم واتساب فعّال");
    if (!email || !EMAIL_RE.test(email)) throw fail(400, "اكتب إيميل صحيح عشان يوصلك تأكيد الطلب");
    if (!payer) throw fail(400, "اكتب الاسم اللي انبعت منه التحويل");
    const rc = b.receipt || {}, rdata = typeof rc.data === "string" ? rc.data.replace(/^data:[^,]+,/, "") : "", rbytes = Math.floor(rdata.length * 3 / 4);
    if (!RECEIPT_TYPES[rc.type] || !/^[A-Za-z0-9+/=]+$/.test(rdata) || rbytes < 2_000 || rbytes > 2_900_000) throw fail(400, "ارفع صورة إشعار التحويل (صورة أو PDF لحد 3MB)");
    let out;
    await update(BOOKINGS, initBookings, (d) => {
      const p = bkPublic(d);
      if (!p.open) throw fail(409, "تم الاكتفاء بالعدد حالياً", { full: true });
      if (d.items.some((x) => x.phone === phone && ["pending", "approved"].includes(x.status))) throw fail(409, "عندك حجز مسجّل بهالرقم، تواصل معنا ع الواتساب");
      const it = { id: d.nextId++, name, phone, email, payer, receipt: true, level: str(b.level, 60), target: str(b.target, 300), notes: str(b.notes, 1500),
        status: "pending", deposit: false, createdAt: new Date().toISOString(), claimedBy: null, views: [] };
      d.items.push(it); out = { ref: it.id, ...p };
    });
    await update(`bkr${out.ref}`, () => ({}), (d) => { d.type = rc.type; d.data = rdata; d.at = new Date().toISOString(); });
    if (mail.enabled()) {
      try {
        await mail.sendOne(email, mail.receiptEmail({ name, kind: "service", ref: out.ref, service: "خدمة التقديم على المنح (حجز مقعد)",
          details: `المنحة: ${str(b.target, 300) || "—"}\nعربون الحجز: ${out.deposit} ₪ عبر محفظة بال باي (بيخصم من الرسوم)\nاسم المحوِّل: ${payer}\nواتساب: ${phone}\n\nطلبك قيد المراجعة، والإدارة رح تتأكد من التحويل وتتواصل معك ع الواتساب.` }));
        out.mailed = true;
      } catch (e) { console.error("booking mail failed", out.ref, e); }
    }
    return send(res, 201, out);
  }
  // ---- dashboard ----
  if (parts[1] === "settings" && req.method === "PATCH") {
    const who = await needAdmin(req, "owner"), b = await readBody(req);
    let s;
    await update(BOOKINGS, initBookings, (d) => {
      const n = (v, lo, hi, def) => (Number.isFinite(+v) && +v >= lo && +v <= hi ? Math.round(+v) : def);
      const o = d.settings;
      d.settings = { capacity: n(b.capacity, 0, 500, o.capacity), price: n(b.price, 0, 10000, o.price), promoCount: n(b.promoCount, 0, 500, o.promoCount),
        promoPrice: n(b.promoPrice, 0, 10000, o.promoPrice), deposit: n(b.deposit, 0, 10000, o.deposit), open: b.open == null ? o.open : !!b.open };
      s = d.settings;
    });
    await audit(who, req, "booking_settings", null, s);
    return send(res, 200, s);
  }
  const who = await needAdmin(req, "bookings");
  if (req.method === "GET" && !parts[1]) {
    const d = await load(BOOKINGS, initBookings, { fresh: true });
    return send(res, 200, { settings: d.settings, stats: bkPublic(d), items: d.items.slice().reverse().map((x) => bkView(x, who)) }, NO_STORE);
  }
  if (id == null) throw fail(404, "Not found");
  if (req.method === "GET" && parts[2] === "receipt") {
    const d = await load(BOOKINGS, initBookings, { fresh: true }), x = d.items.find((y) => y.id === id);
    if (!x) throw fail(404, "Not found");
    if (!who.owner && (!x.claimedBy || x.claimedBy.id !== who.id)) throw fail(403, "استلم الطلب أول", { noPerm: true });
    const r = await load(`bkr${id}`, () => ({}), { fresh: true });
    if (!r.data) throw fail(404, "ما في إشعار");
    return send(res, 200, { type: r.type, data: r.data }, NO_STORE);
  }
  if (req.method === "DELETE") {
    if (!who.owner) throw fail(403, "الحذف للمدير العام بس", { noPerm: true });
    let gone;
    await update(BOOKINGS, initBookings, (d) => { gone = d.items.find((x) => x.id === id); d.items = d.items.filter((x) => x.id !== id); });
    await audit(who, req, "booking_delete", gone ? `#${id} ${gone.name}` : `#${id}`);
    return send(res, 200, { ok: true });
  }
  let it, before;
  if (req.method === "POST" && parts[2] === "claim") {
    await update(BOOKINGS, initBookings, (d) => {
      it = d.items.find((x) => x.id === id); if (!it) throw fail(404, "Not found");
      if (it.claimedBy && it.claimedBy.id !== who.id && !who.owner) throw fail(409, `الطلب مستلم من ${it.claimedBy.name}`);
      if (!it.claimedBy) it.claimedBy = { id: who.id, name: who.name, owner: !!who.owner, at: new Date().toISOString() };
      it.views = [...(it.views || []), { id: who.id, name: who.name, at: new Date().toISOString() }].slice(-30);
    });
    await audit(who, req, "booking_claim", `#${id} ${it.name}`);
    return send(res, 200, bkView(it, who));
  }
  if (req.method === "PATCH") {
    const b = await readBody(req);
    await update(BOOKINGS, initBookings, (d) => {
      it = d.items.find((x) => x.id === id); if (!it) throw fail(404, "Not found");
      if (!who.owner && (!it.claimedBy || it.claimedBy.id !== who.id)) throw fail(403, "استلم الطلب أول", { noPerm: true });
      before = { status: it.status, deposit: it.deposit };
      if (b.deposit != null) it.deposit = !!b.deposit;
      if (b.status && ["pending", "approved", "done", "rejected"].includes(b.status) && b.status !== it.status) {
        const counted = (s) => s === "approved" || s === "done";
        if (counted(b.status) && !counted(it.status)) {
          if (!it.deposit) throw fail(409, "لازم يتأكد دفع العربون قبل الاعتماد");
          const taken = bkTaken(d);
          if (taken >= d.settings.capacity) throw fail(409, "تم الاكتفاء بالعدد، ما في أماكن");
          it.seq = taken + 1;
          it.price = it.seq <= d.settings.promoCount ? d.settings.promoPrice : d.settings.price;
          it.approvedAt = new Date().toISOString();
        }
        if (!counted(b.status)) { it.seq = null; it.price = null; }
        it.status = b.status;
      }
      if (b.note != null) it.staffNote = str(b.note, 1000);
      it.updatedAt = new Date().toISOString();
    });
    await audit(who, req, "booking_update", `#${id} ${it.name}`, diffOf(before, { status: it.status, deposit: it.deposit }));
    return send(res, 200, bkView(it, who));
  }
  throw fail(405, "Method not allowed");
}

// ---------- users (students) ----------
const USERS = "users";
const initUsers = () => ({ nextId: 1, items: [] });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, favorites: u.favorites || [], createdAt: u.createdAt, verified: u.verified !== false, notify: u.notify !== false,
  degrees: u.degrees || null, google: !!u.googleSub, hasPassword: !!u.hash });

// Which scholarship levels a student wants: ["all"] or some of Bachelor/Master/PhD.
const LEVELS = ["Bachelor", "Master", "PhD"];
function cleanDegrees(v) {
  if (!Array.isArray(v)) return null;
  const set = new Set(v.map(String));
  if (set.has("all")) return ["all"];
  const out = LEVELS.filter((x) => set.has(x));
  return out.length === LEVELS.length ? ["all"] : out.length ? out : null;
}
// Students with no choice yet, or "all", get every scholarship; so do scholarships open to any level.
const wantsLevel = (u, level) => !u.degrees || u.degrees.includes("all") || !LEVELS.includes(level) || u.degrees.includes(level);

// ---------- Google sign-in ----------
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
async function googleProfile(credential) {
  if (!GOOGLE_CLIENT_ID) throw fail(503, "Google sign-in is not configured");
  if (typeof credential !== "string" || credential.length > 4096) throw fail(400, "Invalid Google token");
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
  if (!r.ok) throw fail(401, "Invalid Google token");
  const t = await r.json();
  const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== GOOGLE_CLIENT_ID || !okIss || Number(t.exp) * 1000 < Date.now() || !t.sub || !EMAIL_RE.test(t.email || "") || String(t.email_verified) !== "true")
    throw fail(401, "Invalid Google token");
  return { sub: String(t.sub), email: t.email.toLowerCase(), name: str(t.name, 80) || t.email.split("@")[0] };
}

// ---------- email verification codes ----------
const CODE_TTL = 15 * 60 * 1000, RESEND_GAP = 60 * 1000, MAX_TRIES = 5;
const codeHash = (email, code) => crypto.createHmac("sha256", JWT_SECRET || "dev").update(email + ":" + code).digest("hex");
// Stores a fresh code on the user record (inside update) and returns it.
function newCode(u) {
  const code = String(crypto.randomInt(100000, 1000000));
  u.vcode = codeHash(u.email, code); u.vexp = Date.now() + CODE_TTL; u.vtries = 0; u.vsent = Date.now();
  return code;
}
async function mailCode(u, code) {
  try { await mail.sendOne(u.email, mail.codeEmail(u.name, code)); }
  catch (e) { console.error("code email failed", e); throw fail(502, "Could not send the code email"); }
}
// Issues and emails a new code unless one went out under a minute ago.
async function resendCode(email) {
  const r = await update(USERS, initUsers, (d) => {
    const u = d.items.find((x) => x.email === email);
    if (!u || u.verified !== false || Date.now() - (u.vsent || 0) < RESEND_GAP) return null;
    return { u: { ...u }, code: newCode(u) };
  });
  if (r) await mailCode(r.u, r.code);
  return !!r;
}

// Password-reset codes live in separate fields so they never mix with sign-up codes.
async function sendResetCode(email) {
  const r = await update(USERS, initUsers, (d) => {
    const u = d.items.find((x) => x.email === email);
    if (!u || Date.now() - (u.rsent || 0) < RESEND_GAP) return null;
    const code = String(crypto.randomInt(100000, 1000000));
    u.rcode = codeHash("reset:" + email, code); u.rexp = Date.now() + CODE_TTL; u.rtries = 0; u.rsent = Date.now();
    return { u: { ...u }, code };
  });
  if (r) {
    try { await mail.sendOne(r.u.email, mail.resetEmail(r.u.name, r.code)); }
    catch (e) { console.error("reset email failed", e); throw fail(502, "Could not send the code email"); }
  }
}

// ---------- scholarship notifications ----------
// level: whose subscribers get it; defaults to the scholarship's level ("all" = everyone).
async function notifyScholarship(s, level = s.degreeLevel) {
  const [email, ph] = await Promise.all([emailScholarship(s, level), push.broadcast(push.scholarshipPayload(s), level).catch((e) => ({ sent: 0, error: e.message }))]);
  if (email.sent || ph.sent) await update(CONTENT, seed, (c) => { const it = c.scholarships.find((x) => x.id === s.id); if (it) it.notifiedAt = new Date().toISOString(); }, { kind: "background" });
  return { ...email, push: ph };
}
async function emailScholarship(s, level = s.degreeLevel) {
  if (!mail.enabled()) return { sent: 0, failed: 0, total: 0, error: "email not configured" };
  const d = await load(USERS, initUsers, { fresh: true });
  const to = d.items.filter((u) => u.verified !== false && u.notify !== false && wantsLevel(u, level) && EMAIL_RE.test(u.email || ""));
  const r = await mail.sendMany(to.map((u) => ({ to: [u.email], ...mail.scholarshipEmail(s, u.name, mail.unsubUrl(u.id, JWT_SECRET)) })));
  return { ...r, total: to.length };
}
const userToken = (u) => sign({ sub: "u:" + u.id, role: "user", pwv: u.pwv });
function userIdFrom(req) {
  const p = bearer(req);
  return p && p.role === "user" && /^u:\d+$/.test(p.sub) ? { id: Number(p.sub.slice(2)), pwv: p.pwv } : null;
}
// Runs fn on the logged-in user's record inside a safe read-modify-write.
async function withUser(req, fn) {
  const who = userIdFrom(req);
  if (!who) throw fail(401, "Please log in");
  return update(USERS, initUsers, async (d) => {
    const u = d.items.find((x) => x.id === who.id);
    if (!u || u.pwv !== who.pwv) throw fail(401, "Please log in");
    return fn(u, d);
  });
}

async function usersRoute(req, res, parts) {
  const action = parts[1];
  const m = req.method;

  if (m === "POST" && action === "register") {
    const b = await readBody(req);
    const name = str(b.name, 80), email = (str(b.email, 200) || "").toLowerCase();
    if (!name) throw fail(400, "Name is required");
    if (!EMAIL_RE.test(email)) throw fail(400, "Invalid email");
    if (typeof b.password !== "string" || b.password.length < 8) throw fail(400, "Password must be at least 8 characters");
    if (b.website) return send(res, 201, {}, NO_STORE); // honeypot
    const hash = await bcrypt.hash(b.password, 10);
    const verify = mail.enabled();
    const notify = b.notify !== false;
    const r = await update(USERS, initUsers, (d) => {
      const old = d.items.find((x) => x.email === email);
      // An address that never confirmed its code can sign up again (e.g. a typo in the password).
      if (old && !(verify && old.verified === false)) throw fail(409, "Email already registered");
      if (old && Date.now() - (old.vsent || 0) < RESEND_GAP) throw fail(429, "Please wait a minute before asking for another code");
      const u = old || { id: d.nextId++, favorites: [], createdAt: new Date().toISOString(), pwv: 1 };
      Object.assign(u, { name, email, hash, notify });
      if (old) u.pwv += 1;
      if (!old) d.items.push(u);
      if (!verify) return { u: { ...u } };
      u.verified = false;
      return { u: { ...u }, code: newCode(u) };
    });
    if (r.code) { await mailCode(r.u, r.code); return send(res, 202, { needVerify: true, email }, NO_STORE); }
    return send(res, 201, { token: userToken(r.u), user: publicUser(r.u) }, NO_STORE);
  }

  if (m === "POST" && action === "verify") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase(), code = String(b.code || "").replace(/\D/g, "");
    const r = await update(USERS, initUsers, (d) => {
      const u = d.items.find((x) => x.email === email);
      if (!u || u.verified !== false || !u.vcode) throw fail(400, "Invalid code");
      if ((u.vtries || 0) >= MAX_TRIES) return { err: [429, "Too many attempts, request a new code"] };
      if (Date.now() > u.vexp) return { err: [410, "Code expired, request a new code"] };
      const ok = code.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash(email, code)), Buffer.from(u.vcode));
      if (!ok) { u.vtries = (u.vtries || 0) + 1; return { err: [400, "Invalid code"], left: MAX_TRIES - u.vtries }; }
      u.verified = true; delete u.vcode; delete u.vexp; delete u.vtries; delete u.vsent;
      return { u: { ...u } };
    });
    if (r.err) throw fail(r.err[0], r.err[1], r.left != null ? { left: r.left } : undefined);
    return send(res, 200, { token: userToken(r.u), user: publicUser(r.u) }, NO_STORE);
  }

  if (m === "POST" && action === "resend") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase();
    // Same answer whether or not the address exists.
    const sent = mail.enabled() ? await resendCode(email) : false;
    return send(res, 200, { sent }, NO_STORE);
  }

  if (action === "unsubscribe" && (m === "GET" || m === "POST")) {
    const id = Number(req.query.u), t = String(req.query.t || "");
    const good = Number.isInteger(id) && JWT_SECRET && t.length === 32 && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(mail.unsubSig(id, JWT_SECRET)));
    if (good) await update(USERS, initUsers, (d) => { const u = d.items.find((x) => x.id === id); if (u) u.notify = false; });
    res.statusCode = good ? 200 : 400;
    res.setHeader("Content-Type", "text/html; charset=utf-8"); res.setHeader("Cache-Control", "no-store");
    return res.end(mail.layout(good
      ? `<h2 style="color:#0b3f8a">تم إلغاء الاشتراك ✓</h2><p>لن تصلك رسائل عن المنح الجديدة بعد الآن. تقدر ترجع تفعّلها من صفحة حسابك على الموقع.</p>`
      : `<h2>الرابط غير صالح</h2><p>تقدر توقف التنبيهات من صفحة حسابك على الموقع.</p>`));
  }

  // Which sign-in options the site offers (the Google client ID is public by design).
  if (m === "GET" && action === "config") {
    return send(res, 200, { googleClientId: GOOGLE_CLIENT_ID || null, email: mail.enabled() }, NO_STORE);
  }

  // Sign in / sign up with Google. A new account (or one never confirmed) still gets the email code.
  if (m === "POST" && action === "google") {
    const b = await readBody(req);
    const g = await googleProfile(b.credential);
    const verify = mail.enabled();
    const r = await update(USERS, initUsers, (d) => {
      let u = d.items.find((x) => x.googleSub === g.sub) || d.items.find((x) => x.email === g.email);
      if (!u) {
        u = { id: d.nextId++, name: g.name, email: g.email, hash: null, favorites: [], createdAt: new Date().toISOString(), pwv: 1, notify: true };
        if (verify) u.verified = false;
        d.items.push(u);
      }
      u.googleSub = g.sub;
      if (u.verified !== false || !verify) return { u: { ...u } };
      if (Date.now() - (u.vsent || 0) < RESEND_GAP) return { u: { ...u }, pending: true };
      return { u: { ...u }, code: newCode(u) };
    });
    if (r.code) await mailCode(r.u, r.code);
    if (r.code || r.pending) return send(res, 202, { needVerify: true, email: r.u.email }, NO_STORE);
    return send(res, 200, { token: userToken(r.u), user: publicUser(r.u) }, NO_STORE);
  }

  // Forgot password: email a 6-digit code. Same answer whether or not the address exists.
  if (m === "POST" && action === "forgot") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase();
    if (!EMAIL_RE.test(email)) throw fail(400, "Invalid email");
    if (!mail.enabled()) throw fail(503, "Email is not configured");
    await sendResetCode(email);
    return send(res, 200, { sent: true }, NO_STORE);
  }
  if (m === "POST" && action === "reset") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase(), code = String(b.code || "").replace(/\D/g, "");
    if (typeof b.password !== "string" || b.password.length < 8) throw fail(400, "Password must be at least 8 characters");
    const hash = await bcrypt.hash(b.password, 10);
    const r = await update(USERS, initUsers, (d) => {
      const u = d.items.find((x) => x.email === email);
      if (!u || !u.rcode) return { err: [400, "Invalid code"] };
      if ((u.rtries || 0) >= MAX_TRIES) return { err: [429, "Too many attempts, request a new code"] };
      if (Date.now() > u.rexp) return { err: [410, "Code expired, request a new code"] };
      const ok = code.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash("reset:" + email, code)), Buffer.from(u.rcode));
      if (!ok) { u.rtries = (u.rtries || 0) + 1; return { err: [400, "Invalid code"], left: MAX_TRIES - u.rtries }; }
      // The code proves the student owns the address, so this also confirms it.
      u.hash = hash; u.pwv += 1; u.verified = true;
      for (const k of ["rcode", "rexp", "rtries", "rsent", "vcode", "vexp", "vtries", "vsent"]) delete u[k];
      return { u: { ...u } };
    });
    if (r.err) throw fail(r.err[0], r.err[1], r.left != null ? { left: r.left } : undefined);
    return send(res, 200, { token: userToken(r.u), user: publicUser(r.u) }, NO_STORE);
  }

  if (m === "POST" && action === "login") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase();
    const d = await load(USERS, initUsers, { fresh: true });
    // Storage unreachable: the user list may be a starter copy, so don't answer "wrong password".
    if (store.status().degraded) throw fail(503, "التخزين مش متاح حالياً، جرّب بعد شوي 🙏");
    const u = d.items.find((x) => x.email === email);
    const ok = u && u.hash && typeof b.password === "string" && (await bcrypt.compare(b.password, u.hash));
    if (!ok) throw fail(401, "Wrong email or password");
    if (u.verified === false && mail.enabled()) {
      await resendCode(email);
      throw fail(403, "Email not verified", { needVerify: true, email });
    }
    return send(res, 200, { token: userToken(u), user: publicUser(u) }, NO_STORE);
  }

  if (action === "me") {
    const sub = parts[2];
    if (m === "GET" && !sub) {
      const who = userIdFrom(req);
      if (!who) throw fail(401, "Please log in");
      const d = await load(USERS, initUsers, { fresh: true });
      const u = d.items.find((x) => x.id === who.id);
      if (!u || u.pwv !== who.pwv) { liveOr503(); throw fail(401, "Please log in"); }
      return send(res, 200, publicUser(u), NO_STORE);
    }
    if (m === "PUT" && !sub) {
      const b = await readBody(req);
      const name = b.name !== undefined ? str(b.name, 80) : undefined;
      if (name === null) throw fail(400, "Name is required");
      const degrees = b.degrees !== undefined ? cleanDegrees(b.degrees) : undefined;
      if (degrees === null) throw fail(400, "Choose at least one level");
      const u = await withUser(req, (u) => { if (name) u.name = name; if (typeof b.notify === "boolean") u.notify = b.notify; if (degrees) u.degrees = degrees; return u; });
      return send(res, 200, publicUser(u), NO_STORE);
    }
    if (m === "PUT" && sub === "favorites") {
      const b = await readBody(req);
      const favs = Array.isArray(b.favorites) ? [...new Set(b.favorites.map(Number).filter(Number.isInteger))].slice(0, 500) : null;
      if (!favs) throw fail(400, "favorites must be a list");
      const u = await withUser(req, (u) => { u.favorites = favs; return u; });
      return send(res, 200, publicUser(u), NO_STORE);
    }
    if (m === "POST" && sub === "password") {
      const b = await readBody(req);
      if (typeof b.newPassword !== "string" || b.newPassword.length < 8) throw fail(400, "Password must be at least 8 characters");
      const hash = await bcrypt.hash(b.newPassword, 10);
      const u = await withUser(req, async (u) => {
        // Accounts made with Google have no password yet: they can set one directly.
        if (u.hash && !(await bcrypt.compare(String(b.currentPassword || ""), u.hash))) throw fail(400, "Current password is wrong");
        u.hash = hash; u.pwv += 1; return u;
      });
      return send(res, 200, { token: userToken(u), user: publicUser(u) }, NO_STORE);
    }
    throw fail(405, "Method not allowed");
  }

  // Admin: list / delete users
  const who = await needAdmin(req, "users");
  if (m === "GET" && !action) {
    const d = await load(USERS, initUsers, { fresh: true });
    return send(res, 200, d.items.map(publicUser).sort((a, b) => b.id - a.id), NO_STORE);
  }
  if (m === "DELETE" && /^\d+$/.test(action || "")) {
    let gone = null;
    await update(USERS, initUsers, (d) => { gone = d.items.find((x) => x.id === Number(action)) || null; d.items = d.items.filter((x) => x.id !== Number(action)); });
    await audit(who, req, "user_delete", gone ? { id: gone.id, title: `${gone.name} <${gone.email}>` } : { id: Number(action) });
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

// ---------- content (scholarships & news) ----------
const CONTENT = "content";
// Draw the automatic share cover right away, so the first WhatsApp preview is instant.
function warmCards(paths, data) {
  if (process.env.VERCEL_ENV !== "production") return;
  const urls = [];
  for (const p of paths) {
    const m = p.match(/^\/(scholarship|news)\/(\d+)$/);
    if (!m) continue;
    const list = m[1] === "news" ? data.announcements : data.scholarships;
    const it = list && list.find((x) => x.id === Number(m[2]));
    if (it && !(m[1] === "news" && it.image) && !(m[1] === "scholarship" && cardmeta.isDesignedImage(it.imageUrl))) urls.push(cardmeta.cardUrl(seo.SITE_URL, m[1], it));
  }
  if (urls.length) waitUntil(Promise.all(urls.map((u) => fetch(u).then((r) => console.log("og warm", r.status, u)).catch(() => {}))));
}

const IMPORTS = require("../lib/imports");
const NEWS_IMPORTS = IMPORTS.NEWS || [];
const NOTIFY_NEWS = NEWS_IMPORTS.filter((x) => x.notify);

// Reads content and adds any scholarship from lib/imports.js that was never added before.
// Imports carrying `notify` ("all" or a degree level) are announced to subscribers once:
// the key is claimed in `notifiedKeys` with a conditional write, so only one request sends.
const NOTIFY_IMPORTS = IMPORTS.filter((x) => x.notify);
const needsImports = (d) => {
  const done = new Set(d.imported || []), doneNews = new Set(d.importedNews || []);
  return !IMPORTS.every((x) => done.has(x.key)) || !NEWS_IMPORTS.every((x) => doneNews.has(x.key));
};
// Adds the scholarships and news from lib/imports.js that are not in `d` yet. Returns their page paths.
// Ids come from d.nextId in a fixed order, so the same item gets the same id on every server
// instance, whether it is saved to storage or only added in memory (while Blob writes are paused).
function applyImports(d) {
  const fresh = [];
  d.imported = d.imported || [];
  d.importIds = d.importIds || {};
  for (const { key, notify, cta, replaces, patch, ...raw } of IMPORTS) {
    if (d.imported.includes(key)) continue;
    // `replaces: <id>` refreshes an existing scholarship in place (same id and link).
    const old = replaces != null ? d.scholarships.find((it) => it.id === replaces) : null;
    // `patch: true` with `replaces` changes only the fields given and keeps the rest.
    if (old && patch) {
      const c = cleanScholarship({ title: old.title, ...raw });
      for (const k of Object.keys(raw)) if (k in c) old[k] = c[k];
      old.updatedAt = new Date().toISOString(); d.importIds[key] = old.id;
    } else if (patch) { d.imported.push(key); continue; } // nothing to patch
    else if (old) { Object.assign(old, cleanScholarship(raw), { updatedAt: new Date().toISOString() }); d.importIds[key] = old.id; }
    else { const id = d.nextId++; d.scholarships.push({ id, ...cleanScholarship(raw), createdAt: new Date().toISOString() }); d.importIds[key] = id; }
    d.imported.push(key);
    fresh.push("/scholarship/" + d.importIds[key]);
  }
  d.importedNews = d.importedNews || [];
  d.newsIds = d.newsIds || {};
  for (const { key, notify, cta, replacesKey, ...raw } of NEWS_IMPORTS) {
    if (d.importedNews.includes(key)) continue;
    // `replacesKey: <older news key>` updates that news item in place (same id and link).
    const old = replacesKey ? d.announcements.find((it) => it.id === d.newsIds[replacesKey]) : null;
    let id;
    if (old) { Object.assign(old, cleanAnnouncement(raw), { updatedAt: new Date().toISOString() }); id = old.id; }
    else { id = d.nextId++; d.announcements.push({ id, ...cleanAnnouncement(raw), publishedAt: new Date().toISOString() }); }
    d.importedNews.push(key);
    d.newsIds[key] = id;
    fresh.push("/news/" + id);
  }
  return fresh;
}
// While Blob writes are paused, imports are added in memory only (same ids every time), cached per content version.
let importsMemo = { stamp: -1, data: null };
async function loadContent() {
  let data = await load(CONTENT, seed, { fresh: true });
  if (needsImports(data)) {
    const inMemory = () => {
      const st = store.stamp(CONTENT);
      if (importsMemo.stamp !== st || !importsMemo.data) { applyImports(data); importsMemo = { stamp: st, data }; }
      return structuredClone(importsMemo.data);
    };
    if (!store.canWrite("user")) return inMemory();
    let fresh = [];
    try { data = await update(CONTENT, seed, (d) => { fresh = applyImports(d); return d; }); }
    catch (e) { if (e instanceof store.StorePausedError) return inMemory(); throw e; }
    await purgeContent().catch(() => {});
    // Tell search engines (IndexNow) about the new pages right away.
    if (fresh.length) await indexnow.ping([...new Set(fresh), "/scholarships", "/news", "/"]).catch(() => {});
    if (fresh.length) warmCards(fresh, data);
  }
  // Notifications for imports are claimed with a saved flag so each goes out once only.
  // While saving is paused they wait (nothing is sent); they go out once saving is on again.
  if (!store.canWrite("user") || store.status().degraded) return data;
  const sent = new Set(data.notifiedKeys || []);
  if (NOTIFY_IMPORTS.some((x) => !sent.has(x.key))) {
    const jobs = await update(CONTENT, seed, (d) => {
      d.notifiedKeys = d.notifiedKeys || [];
      const todo = [];
      for (const x of NOTIFY_IMPORTS) {
        if (d.notifiedKeys.includes(x.key)) continue;
        d.notifiedKeys.push(x.key);
        const id = (d.importIds || {})[x.key];
        const s = d.scholarships.find((it) => (id != null ? it.id === id : it.title === x.title));
        if (s && !s.notifiedAt) todo.push({ s, level: x.notify });
      }
      return todo;
    });
    for (const { s, level } of jobs) {
      try { console.log("import notify", s.id, JSON.stringify(await notifyScholarship(s, level))); }
      catch (e) { console.error("import notify failed", s.id, e); }
    }
    if (jobs.length) data = await load(CONTENT, seed, { fresh: true });
  }
  const sentNews = new Set(data.notifiedNewsKeys || []);
  if (NOTIFY_NEWS.some((x) => !sentNews.has(x.key))) {
    const jobs = await update(CONTENT, seed, (d) => {
      d.notifiedNewsKeys = d.notifiedNewsKeys || [];
      const todo = [];
      for (const x of NOTIFY_NEWS) {
        if (d.notifiedNewsKeys.includes(x.key)) continue;
        d.notifiedNewsKeys.push(x.key);
        const a = d.announcements.find((it) => it.id === (d.newsIds || {})[x.key]);
        if (a) todo.push({ a, cta: x.cta, mode: x.notify });
      }
      return todo;
    });
    for (const { a, cta, mode } of jobs) {
      try {
        const payload = { ...push.newsPayload(a), ...(cta ? { url: cta.url + (cta.url.includes("?") ? "&" : "?") + "source=push" } : {}) };
        const [email, ph] = await Promise.all([mode === "push" ? { skipped: "push only" } : emailNews(a, cta), push.broadcast(payload).catch((e) => ({ sent: 0, error: e.message }))]);
        console.log("news notify", a.id, JSON.stringify({ email, push: ph }));
      } catch (e) { console.error("news notify failed", a.id, e); }
    }
  }
  return data;
}
async function emailNews(a, cta) {
  if (!mail.enabled()) return { sent: 0, failed: 0, total: 0, error: "email not configured" };
  const d = await load(USERS, initUsers, { fresh: true });
  const to = d.items.filter((u) => u.verified !== false && u.notify !== false && EMAIL_RE.test(u.email || ""));
  const r = await mail.sendMany(to.map((u) => ({ to: [u.email], ...mail.newsEmail(a, u.name, mail.unsubUrl(u.id, JWT_SECRET), cta) })));
  return { ...r, total: to.length };
}

async function crud(req, res, key, id, clean, sortFn) {
  const m = req.method;
  if (m === "GET") {
    const admin = req.query.fresh === "1" && (await requireAdmin(req));
    // Reads go straight to origin storage; the CDN in front keeps this rare.
    const data = await loadContent();
    let headers = admin ? NO_STORE : contentCache();
    let items = id != null ? data[key].filter((x) => x.id === id) : data[key].slice().sort(sortFn);
    if (id != null && !items.length) throw fail(404, "Not found");
    const lang = req.query.lang;
    if (!admin && i18n.LANGS.includes(lang)) {
      const t = await i18n.content(items, key, lang);
      items = t.items;
      if (!t.complete) headers = SHORT_CACHE;
    }
    return send(res, 200, id != null ? items[0] : items, headers);
  }

  const who = await needAdmin(req, key === "scholarships" ? "scholarships" : "news");
  const kind = key === "scholarships" ? "scholarship" : "news";

  let result, status = 200;
  let notify = false;
  let before = null;
  if (m === "POST" && id == null) {
    const raw = await readBody(req);
    notify = raw.notify === true;
    if (notify && !who.perms.includes("notify")) throw fail(403, "ما عندك صلاحية إرسال الإشعارات", { noPerm: true });
    const item = clean(raw);
    result = await update(CONTENT, seed, (d) => {
      const it = { id: d.nextId++, ...item, [key === "scholarships" ? "createdAt" : "publishedAt"]: new Date().toISOString() };
      d[key].push(it);
      return it;
    });
    status = 201;
  } else if (m === "PUT" && id != null) {
    const item = clean(await readBody(req));
    result = await update(CONTENT, seed, (d) => {
      const i = d[key].findIndex((x) => x.id === id);
      if (i < 0) throw fail(404, "Not found");
      before = d[key][i];
      d[key][i] = { ...d[key][i], ...item, id, updatedAt: new Date().toISOString() };
      return d[key][i];
    });
  } else if (m === "DELETE" && id != null) {
    await update(CONTENT, seed, (d) => { before = d[key].find((x) => x.id === id) || null; d[key] = d[key].filter((x) => x.id !== id); return true; });
    status = 204;
  } else {
    throw fail(405, "Method not allowed");
  }
  await purgeContent();
  if (status !== 204 && result && result.id != null) {
    const page = key === "scholarships" ? `/scholarship/${result.id}` : `/news/${result.id}`;
    await indexnow.ping([page, key === "scholarships" ? "/scholarships" : "/news", "/"]);
    warmCards([page], { [key === "scholarships" ? "scholarships" : "announcements"]: [result] });
  }
  if (notify && key === "scholarships") result = { ...result, notified: await notifyScholarship(result).catch((e) => ({ sent: 0, error: e.message })) };
  if (notify && key === "announcements") result = { ...result, notified: { total: 0, push: await push.broadcast(push.newsPayload(result)).catch((e) => ({ sent: 0, error: e.message })) } };
  if (status === 201) await audit(who, req, kind + "_create", { id: result.id, title: result.title }, notify ? { notify: true, notified: result.notified || null } : null);
  else if (status === 204) await audit(who, req, kind + "_delete", { id, title: before ? before.title : null });
  else await audit(who, req, kind + "_update", { id, title: result.title }, { changes: before ? diffOf(before, result) : [] });
  return send(res, status, status === 204 ? undefined : result, NO_STORE);
}

// ---------- giveaway (prize draw) ----------
const PHONE_RE = /^\+?[0-9][0-9 \-]{6,18}[0-9]$/;
async function giveawayRoute(req, res, parts) {
  const G = giveaway.GIVEAWAY, m = req.method, action = parts[1];
  const prizeOf = (place) => G.prizes.find((p) => p.place === place);

  // Public status: dates, prizes, number of participants, winners (short names only).
  if (m === "GET" && !action) {
    const r = await giveaway.result();
    return send(res, 200, {
      id: G.id, title: G.title, start: G.start, end: G.end, prizes: G.prizes, status: giveaway.status(), now: new Date().toISOString(),
      count: await giveaway.count(),
      winners: (r.winners || []).map((w) => ({ place: w.place, name: giveaway.publicName(w.name) })),
    }, { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=15" });
  }

  // The logged-in user: entered or not.
  if (m === "GET" && action === "me") {
    const who = userIdFrom(req);
    if (!who) throw fail(401, "Please log in");
    const entered = await giveaway.hasEntered(who.id);
    if (entered == null) throw fail(503, "تعذّر التحقق حالياً، جرّب بعد شوي 🙏");
    return send(res, 200, { entered }, NO_STORE);
  }

  if (m === "POST" && action === "enter") {
    const who = userIdFrom(req);
    if (!who) throw fail(401, "Please log in");
    const st = giveaway.status();
    if (st !== "open") throw fail(409, st === "soon" ? "Not started" : "Closed");
    const b = await readBody(req);
    const phone = (str(b.phone, 30) || "").replace(/[^\d+ \-]/g, "");
    if (!PHONE_RE.test(phone)) throw fail(400, "Invalid phone");
    if (b.follows !== true) throw fail(400, "Follow our pages first");
    const level = ["Bachelor", "Master", "PhD", "Other"].includes(b.level) ? b.level : "Other";
    const d = await load(USERS, initUsers, { fresh: true });
    const u = d.items.find((x) => x.id === who.id);
    if (!u || u.pwv !== who.pwv) { liveOr503(); throw fail(401, "Please log in"); }
    if (u.verified === false) throw fail(403, "Email not verified", { needVerify: true, email: u.email });
    const r = await giveaway.enter(u, { phone, level });
    return send(res, r.created ? 201 : 200, { entered: true, already: !r.created }, NO_STORE);
  }

  // Scheduled reminders (Vercel Cron + manual). Safe to call by anyone: each one is
  // sent once only, and never before its time.
  if (action === "remind") {
    const rem = giveaway.REMINDERS.find((x) => x.key === req.query.slot);
    if (!rem) throw fail(404, "Not found");
    if (Date.now() < Date.parse(rem.at)) return send(res, 200, { sent: false, reason: "too early", at: rem.at }, NO_STORE);
    if (giveaway.status() === "closed") return send(res, 200, { sent: false, reason: "closed" }, NO_STORE);
    if (!(await giveaway.claimReminder(rem.key))) return send(res, 200, { sent: false, reason: "already sent" }, NO_STORE);
    const ids = await giveaway.enteredIds();
    const r = await push.broadcast({ title: rem.title, body: rem.body, url: "/giveaway?source=push", tag: "giveaway-" + rem.key }, null, (s) => !s.userId || !ids.has(s.userId))
      .catch((e) => ({ sent: 0, error: e.message }));
    await giveaway.saveReminder(rem.key, { result: r, skippedEntered: ids.size }).catch(() => {});
    console.log("giveaway reminder", rem.key, JSON.stringify(r));
    return send(res, 200, { sent: true, result: r, entered: ids.size }, NO_STORE);
  }

  // ----- admin -----
  const who = await needAdmin(req, "giveaway");
  if (m === "GET" && action === "admin") {
    const [list, r] = await Promise.all([giveaway.entries(), giveaway.result()]);
    return send(res, 200, { entries: list, winners: r.winners || [], disqualified: r.disqualified || [], status: giveaway.status() }, NO_STORE);
  }
  if (m === "POST" && action === "draw") {
    const b = await readBody(req);
    if (giveaway.status() !== "closed" && b.force !== true) throw fail(409, "Giveaway still running");
    const place = b.place == null ? null : Number(b.place);
    if (place != null && !prizeOf(place)) throw fail(400, "Invalid place");
    const out = await giveaway.draw({ place });
    // Congratulate each new winner by email.
    for (const w of out.fresh) {
      let r = { sent: false };
      if (mail.enabled() && EMAIL_RE.test(w.email || "")) {
        try { await mail.sendOne(w.email, mail.giveawayWinEmail({ name: w.name, prize: prizeOf(w.place), giveawayTitle: G.title.replace(/\s*🎁/, "") })); r = { sent: true }; }
        catch (e) { r = { sent: false, error: e.message }; console.error("giveaway email failed", w.userId, e); }
      }
      w.emailed = r;
      await giveaway.markEmailed(w.userId, r).catch(() => {});
    }
    await invalidateByTag(CONTENT_TAG).catch(() => {});
    const r = await giveaway.result();
    await audit(who, req, "giveaway_draw", null, { place, force: b.force === true, winners: out.fresh.map((w) => ({ place: w.place, name: w.name })) });
    return send(res, 200, { winners: r.winners, fresh: out.fresh, disqualified: r.disqualified }, NO_STORE);
  }
  throw fail(404, "Not found");
}

// ---------- Ministry of Education certificate request (/certificate) ----------
// A signed-in student fills the official template and uploads their passport;
// we email it to the ministry with the student in CC and as Reply-To.
const MOE_EMAIL = process.env.MOE_EMAIL || "complaints@moe.edu.ps";
const MOE_BRANCHES = ["العلمي", "الأدبي", "الشرعي", "التجاري / الريادة والأعمال", "الصناعي", "الزراعي", "التكنولوجي", "الفندقي", "الاقتصاد المنزلي"];
const PASSPORT_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
async function moeRoute(req, res, parts) {
  if (parts[1] === "info" && req.method === "GET") {
    const who = userIdFrom(req);
    let last = null;
    if (who) { const d = await load("moe", () => ({ items: [] }), { fresh: true }); last = (d.items.filter((x) => x.userId === who.id).pop() || {}).at || null; }
    return send(res, 200, { email: MOE_EMAIL, branches: MOE_BRANCHES, last }, NO_STORE);
  }
  if (parts[1] !== "request" || req.method !== "POST") throw fail(404, "Not found");
  const who = userIdFrom(req);
  if (!who) throw fail(401, "Please log in");
  const users = await load(USERS, initUsers, { fresh: true });
  const u = users.items.find((x) => x.id === who.id);
  if (!u || u.pwv !== who.pwv) { liveOr503(); throw fail(401, "Please log in"); }
  if (u.verified === false) throw fail(403, "Verify your email first");
  if (!mail.enabled()) throw fail(503, "Email is not configured");

  const b = await readBody(req, 4_300_000);
  const t = (k, max, re) => { const v = str(b[k], max); if (!v || (re && !re.test(v))) throw fail(400, "Invalid field: " + k, { field: k }); return v.replace(/[\r\n<>]+/g, " "); };
  const f = {
    nameAr: t("nameAr", 120, /^[\u0600-\u06FF\s]{6,}$/),
    nameEn: t("nameEn", 120, /^[A-Za-z][A-Za-z\s.'-]{5,}$/),
    passportNo: t("passportNo", 20, /^[A-Za-z0-9]{5,20}$/),
    idNo: t("idNo", 12, /^\d{9}$/),
    seatNo: t("seatNo", 15, /^\d{3,15}$/),
    gradYear: t("gradYear", 4, /^(19[89]\d|20\d\d)$/),
    branch: t("branch", 60),
    school: t("school", 150),
    directorate: t("directorate", 100),
    phone: t("phone", 25, /^\+?[\d\s-]{7,20}$/),
  };
  if (!MOE_BRANCHES.includes(f.branch)) throw fail(400, "Invalid field: branch", { field: "branch" });
  const pp = b.passport || {};
  const ext = PASSPORT_TYPES[pp.type];
  const data = typeof pp.data === "string" ? pp.data.replace(/^data:[^,]+,/, "") : "";
  const bytes = Math.floor(data.length * 3 / 4);
  if (!ext || !/^[A-Za-z0-9+/=]+$/.test(data) || bytes < 5_000 || bytes > 3_000_000) throw fail(400, "Invalid passport file", { field: "passport" });

  // One request per student every 24 hours, and at most 150 a day in total.
  const day = 86400000, now = Date.now();
  await update("moe", () => ({ items: [] }), (d) => {
    d.items = d.items.filter((x) => now - Date.parse(x.at) < 30 * day);
    const mine = d.items.filter((x) => x.userId === u.id).pop();
    if (mine && now - Date.parse(mine.at) < day) throw fail(429, "Already sent today", { next: new Date(Date.parse(mine.at) + day).toISOString() });
    if (d.items.filter((x) => now - Date.parse(x.at) < day).length >= 150) throw fail(429, "Daily limit reached");
    d.items.push({ userId: u.id, at: new Date(now).toISOString(), seatNo: f.seatNo });
  });

  const m = mail.moeRequestEmail(f);
  const fromName = f.nameAr.replace(/["\\]/g, "");
  try {
    await mail.sendOne(MOE_EMAIL, {
      ...m,
      from: `${fromName} عبر منح بلس <noreply@minahgaza.org>`,
      cc: [u.email], reply_to: [u.email],
      attachments: [{ filename: `passport-${f.nameEn.replace(/[^A-Za-z]+/g, "-").toLowerCase()}.${ext}`, content: data }],
    });
  } catch (e) {
    console.error("moe email failed", e);
    await update("moe", () => ({ items: [] }), (d) => { d.items = d.items.filter((x) => !(x.userId === u.id && x.at === new Date(now).toISOString())); }).catch(() => {});
    throw fail(502, "Email failed");
  }
  await update("messages", initMessages, (d) => {
    d.items.push({ id: d.nextId++, kind: "moe", name: f.nameAr, email: u.email, phone: f.phone, message: `📜 طلب شهادة الثانوية من الوزارة (أُرسل إلى ${MOE_EMAIL})\nرقم الجلوس: ${f.seatNo} · سنة التخرج: ${f.gradYear} · الفرع: ${f.branch}\nالمدرسة: ${f.school} (${f.directorate})`, submittedAt: new Date().toISOString() });
    if (d.items.length > 1000) d.items = d.items.slice(-1000);
  }).catch((e) => console.error("moe log failed", e));
  console.log("moe request sent", u.id);
  return send(res, 201, { ok: true, to: MOE_EMAIL, cc: u.email }, NO_STORE);
}

// ---------- Site ratings (5 stars + comment), from the rating popup ----------
const initRatings = () => ({ nextId: 1, items: [] });
const ratingSummary = (items) => ({ count: items.length, avg: items.length ? Math.round((items.reduce((t, x) => t + x.stars, 0) / items.length) * 10) / 10 : 0, dist: [1, 2, 3, 4, 5].map((n) => items.filter((x) => x.stars === n).length) });
async function ratingsRoute(req, res, parts) {
  if (req.method === "GET" && parts[1] === "summary") {
    const d = await load("ratings", initRatings);
    return send(res, 200, ratingSummary(d.items), { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=300" });
  }
  if (req.method === "POST" && !parts[1]) {
    const b = await readBody(req);
    if (b.website) return send(res, 201, { ok: true }, NO_STORE); // honeypot
    const stars = Number(b.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw fail(400, "Invalid rating");
    const comment = str(b.comment, 1000);
    const device = (str(b.device, 40) || "").replace(/[^\w-]/g, "") || null;
    const who = userIdFrom(req);
    let name = str(b.name, 60);
    if (who) { const u = (await load(USERS, initUsers)).items.find((x) => x.id === who.id); if (u) name = u.name; }
    const now = new Date().toISOString();
    let isNew = true;
    await update("ratings", initRatings, (d) => {
      if (d.items.filter((x) => Date.now() - Date.parse(x.at) < 86400000).length >= 500) throw fail(429, "Too many ratings today");
      // One rating per account or device: a second one replaces the first.
      const old = d.items.find((x) => (who && x.userId === who.id) || (device && x.device === device));
      if (old) { isNew = false; Object.assign(old, { stars, comment, name, userId: who ? who.id : old.userId, at: now }); }
      else d.items.push({ id: d.nextId++, stars, comment, name, userId: who ? who.id : null, device, at: now });
    });
    if (comment || stars <= 3) {
      await update("messages", initMessages, (d) => {
        d.items.push({ id: d.nextId++, kind: "rating", name: name || "زائر", email: null, phone: null, message: `${"⭐".repeat(stars)} (${stars}/5)${isNew ? "" : " — تعديل تقييم سابق"}${comment ? "\n" + comment : ""}`, submittedAt: now });
        if (d.items.length > 1000) d.items = d.items.slice(-1000);
      }).catch((e) => console.error("rating log failed", e));
    }
    return send(res, 201, { ok: true }, NO_STORE);
  }
  const who = await needAdmin(req, "ratings");
  const d = await load("ratings", initRatings, { fresh: true });
  if (req.method === "GET" && !parts[1]) return send(res, 200, { ...ratingSummary(d.items), items: d.items.slice().sort(newest) }, NO_STORE);
  if (req.method === "DELETE" && /^\d+$/.test(parts[1] || "")) {
    const gone = d.items.find((r) => r.id === Number(parts[1]));
    await update("ratings", initRatings, (x) => { x.items = x.items.filter((r) => r.id !== Number(parts[1])); });
    await audit(who, req, "rating_delete", { id: Number(parts[1]), title: gone ? `${gone.name || "زائر"} — ${gone.stars}★` : null }, gone && gone.comment ? { comment: shortVal(gone.comment) } : null);
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

// ---------- Join our team (/join): volunteer applications ----------
const TEAM_ROLES = { publish: "نشر المنح", verify: "التحقق من المنح", workshops: "إدارة الورشات", design: "التصميم والمحتوى", social: "إدارة السوشال ميديا", support: "الرد على استفسارات الطلاب" };
const TEAM_HOURS = ["أقل من 5 ساعات", "5 — 10 ساعات", "10 — 20 ساعة", "أكتر من 20 ساعة"];
const TEAM_LEVELS = ["طالب ثانوية (توجيهي)", "طالب جامعي", "خريج بكالوريوس", "ماجستير أو أعلى", "غير ذلك"];
const initTeam = () => ({ nextId: 1, items: [] });
// Volunteer applications are paused (enough volunteers for now). Set to true to reopen.
const TEAM_OPEN = false;
async function teamRoute(req, res, parts) {
  if (req.method === "POST" && !parts[1]) {
    const b = await readBody(req, 20_000);
    if (b.website) return send(res, 201, { ok: true }, NO_STORE); // honeypot
    if (!TEAM_OPEN) throw fail(403, "التطوع متوقف مؤقتاً: تم الاكتفاء بعدد المتطوعين حالياً");
    const name = str(b.name, 80);
    const whatsapp = (str(b.whatsapp, 25) || "").replace(/[^\d+]/g, "");
    const emailRaw = str(b.email, 200);
    const country = str(b.country, 80);
    const age = Number(b.age);
    const level = str(b.level, 60);
    const field = str(b.field, 120);
    const roles = (Array.isArray(b.roles) ? b.roles : []).filter((r) => TEAM_ROLES[r]).slice(0, 6);
    const hours = str(b.hours, 40);
    const experience = str(b.experience, 1500);
    const motivation = str(b.motivation, 2000);
    const agree = b.agree || {};
    if (!name || name.length < 3) throw fail(400, "اكتب اسمك الكامل");
    if (!/^\+?\d{8,16}$/.test(whatsapp)) throw fail(400, "رقم الواتساب غير صحيح");
    if (emailRaw && !EMAIL_RE.test(emailRaw)) throw fail(400, "الإيميل غير صحيح");
    if (!country) throw fail(400, "اكتب مكان سكنك");
    if (!Number.isInteger(age) || age < 15 || age > 70) throw fail(400, "العمر غير صحيح");
    if (!TEAM_LEVELS.includes(level)) throw fail(400, "اختار مستواك الدراسي");
    if (!roles.length) throw fail(400, "اختار مجال واحد على الأقل بدك تساعد فيه");
    if (!TEAM_HOURS.includes(hours)) throw fail(400, "اختار وقتك المتاح");
    if (!motivation || motivation.length < 20) throw fail(400, "احكيلنا ليش بدك تنضم (20 حرف على الأقل)");
    if (!["internet", "verify", "team", "respect"].every((k) => agree[k] === true)) throw fail(400, "لازم توافق على كل شروط الانضمام");
    const who = userIdFrom(req);
    const now = new Date().toISOString();
    const app = { name, whatsapp, email: emailRaw || null, country, age, level, field, roles, hours, experience, motivation, userId: who ? who.id : null, status: "new", at: now };
    let isNew = true;
    await update("team", initTeam, (d) => {
      if (d.items.filter((x) => Date.now() - Date.parse(x.at) < 86400000).length >= 300) throw fail(429, "استقبلنا طلبات كتير اليوم، جرّب بكرة");
      const old = d.items.find((x) => x.whatsapp === whatsapp);
      if (old) { isNew = false; Object.assign(old, app, { id: old.id, status: old.status }); }
      else d.items.push({ id: d.nextId++, ...app });
    });
    await update("messages", initMessages, (d) => {
      d.items.push({ id: d.nextId++, kind: "team", name, email: app.email, phone: whatsapp,
        message: `🤝 طلب انضمام للفريق${isNew ? "" : " (تحديث طلب سابق)"}\n📍 ${country} · ${age} سنة · ${level}${field ? " — " + field : ""}\n🧩 ${roles.map((r) => TEAM_ROLES[r]).join("، ")}\n⏱️ ${hours} أسبوعياً\n💬 ${motivation}`, submittedAt: now });
      if (d.items.length > 1000) d.items = d.items.slice(-1000);
    }).catch((e) => console.error("team log failed", e));
    console.log("team application", isNew ? "new" : "updated");
    return send(res, 201, { ok: true, updated: !isNew }, NO_STORE);
  }
  if (req.method === "GET" && parts[1] === "count") {
    const d = await load("team", initTeam);
    return send(res, 200, { open: TEAM_OPEN, count: d.items.length, accepted: d.items.filter((x) => x.status === "accepted").length }, { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=300" });
  }
  const who = await needAdmin(req, "team");
  if (req.method === "GET" && !parts[1]) {
    const d = await load("team", initTeam, { fresh: true });
    return send(res, 200, { roles: TEAM_ROLES, items: d.items.slice().sort(newest) }, NO_STORE);
  }
  const id = /^\d+$/.test(parts[1] || "") ? Number(parts[1]) : null;
  if (id && req.method === "PATCH") {
    const b = await readBody(req, 2000);
    if (!["new", "accepted", "rejected"].includes(b.status)) throw fail(400, "Invalid status");
    let name = null, from = null;
    await update("team", initTeam, (d) => { const x = d.items.find((r) => r.id === id); if (!x) throw fail(404, "Not found"); name = x.name; from = x.status || "new"; x.status = b.status; });
    await audit(who, req, "team_status", { id, title: name }, { from, to: b.status });
    return send(res, 200, { ok: true }, NO_STORE);
  }
  if (id && req.method === "DELETE") {
    let name = null;
    await update("team", initTeam, (d) => { name = (d.items.find((r) => r.id === id) || {}).name || null; d.items = d.items.filter((r) => r.id !== id); });
    await audit(who, req, "team_delete", { id, title: name });
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

// ---------- Volunteer certificates (/verify) ----------
const B32 = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
const rand32 = (n) => Array.from(crypto.randomBytes(n), (b) => B32[b % B32.length]).join("");
const certCode = (c) => crypto.createHmac("sha256", (JWT_SECRET || "dev") + ":volcert")
  .update([c.serial, c.nameAr, c.nameEn, c.start, c.end, c.hours].concat(c.idNumber ? [c.idType, c.idNumber] : []).join("|")).digest("hex").slice(0, 10).toUpperCase().replace(/(.{5})/, "$1-");
const initVolcerts = () => ({ items: [] });
const DEMO_CERT = { serial: "MPV-DEMO-2026", demo: true, nameAr: "سارة أحمد المصري", nameEn: "Sara Ahmed Al-Masri", gender: "f",
  roleAr: "التحقق من المنح ونشرها", roleEn: "Scholarship Verification & Publishing", start: "2026-11-01", end: "2026-12-01", hours: 48,
  signerAr: "إدارة منح بلس", signerEn: "Minah Plus Management", issuedAt: "2026-12-11T10:00:00.000Z", status: "valid", idType: "passport", idNumber: "P1234567" };
const ID_TYPES = ["passport", "id"];
const maskId = (v) => (v ? "•".repeat(Math.max(0, v.length - 4)) + v.slice(-4) : null);
const certPublic = (c, full) => ({ serial: c.serial, idType: c.idNumber ? c.idType : null, idNumber: c.idNumber ? (full ? c.idNumber : maskId(c.idNumber)) : null, idMasked: !!c.idNumber && !full, demo: !!c.demo, nameAr: c.nameAr, nameEn: c.nameEn, gender: c.gender, roleAr: c.roleAr, roleEn: c.roleEn,
  start: c.start, end: c.end, hours: c.hours, signerAr: c.signerAr, signerEn: c.signerEn, issuedAt: c.issuedAt, status: c.status,
  revokedAt: c.revokedAt || null, code: certCode(c) });
const SERIAL_RE = /^MPV-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

async function volcertRoute(req, res, parts) {
  const key = String(parts[1] || "").toUpperCase().replace(/\s+/g, "");
  if (req.method === "GET" && key && key !== "ALL") {
    if (!SERIAL_RE.test(key) && key !== DEMO_CERT.serial) throw fail(404, "رقم الشهادة غير موجود");
    const full = req.query.k === require("../lib/volcert-key")(key);
    if (key === DEMO_CERT.serial) return send(res, 200, certPublic(DEMO_CERT, full), NO_STORE);
    const d = await load("volcerts", initVolcerts, { fresh: true });
    const c = d.items.find((x) => x.serial === key);
    if (!c) { console.log("volcert lookup miss"); throw fail(404, "رقم الشهادة غير موجود"); }
    return send(res, 200, certPublic(c, full), NO_STORE);
  }
  const who = await needAdmin(req, "volcerts");
  if (req.method === "GET") {
    const d = await load("volcerts", initVolcerts, { fresh: true });
    return send(res, 200, { items: d.items.slice().sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)).map((c) => certPublic(c, true)) }, NO_STORE);
  }
  if (req.method === "POST" && !key) {
    const b = await readBody(req, 10_000);
    const c = {
      nameAr: str(b.nameAr, 80), nameEn: str(b.nameEn, 80), gender: b.gender === "f" ? "f" : "m",
      roleAr: str(b.roleAr, 120), roleEn: str(b.roleEn, 120), start: date(b.start), end: date(b.end),
      hours: Number(b.hours), signerAr: str(b.signerAr, 80) || "إدارة منح بلس", signerEn: str(b.signerEn, 80) || "Minah Plus Management",
      teamId: Number.isInteger(b.teamId) ? b.teamId : null,
      idType: ID_TYPES.includes(b.idType) ? b.idType : "passport", idNumber: (str(b.idNumber, 30) || "").toUpperCase().replace(/\s+/g, "") || null,
    };
    if (c.idNumber && !/^[A-Z0-9-]{4,25}$/.test(c.idNumber)) throw fail(400, "رقم الجواز/الهوية غير صحيح (أحرف إنجليزية وأرقام فقط)");
    if (!c.nameAr || !c.nameEn) throw fail(400, "اكتب الاسم بالعربي والإنجليزي");
    if (!c.roleAr || !c.roleEn) throw fail(400, "اكتب مجال التطوع بالعربي والإنجليزي");
    if (!c.start || !c.end || c.end < c.start) throw fail(400, "تواريخ فترة التطوع غير صحيحة");
    if (!Number.isInteger(c.hours) || c.hours < 1 || c.hours > 5000) throw fail(400, "عدد الساعات غير صحيح");
    await update("volcerts", initVolcerts, (d) => {
      do c.serial = "MPV-" + rand32(4) + "-" + rand32(4); while (d.items.some((x) => x.serial === c.serial));
      c.issuedAt = new Date().toISOString(); c.status = "valid";
      d.items.push(c);
    });
    console.log("volcert issued");
    await audit(who, req, "volcert_create", { id: c.serial, title: c.nameAr }, { roleAr: c.roleAr, start: c.start, end: c.end, hours: c.hours });
    return send(res, 201, certPublic(c, true), NO_STORE);
  }
  if (req.method === "PATCH" && SERIAL_RE.test(key)) {
    const b = await readBody(req, 2000);
    if (b.idNumber !== undefined) {
      const idNumber = (str(b.idNumber, 30) || "").toUpperCase().replace(/\s+/g, "") || null;
      if (idNumber && !/^[A-Z0-9-]{4,25}$/.test(idNumber)) throw fail(400, "رقم الجواز/الهوية غير صحيح (أحرف إنجليزية وأرقام فقط)");
      await update("volcerts", initVolcerts, (d) => { const c = d.items.find((x) => x.serial === key); if (!c) throw fail(404, "Not found");
        c.idNumber = idNumber; c.idType = ID_TYPES.includes(b.idType) ? b.idType : "passport"; });
      await audit(who, req, "volcert_id", { id: key }, { idNumber: idNumber ? maskId(idNumber) : null });
      return send(res, 200, { ok: true }, NO_STORE);
    }
    if (!["valid", "revoked"].includes(b.status)) throw fail(400, "Invalid status");
    await update("volcerts", initVolcerts, (d) => { const c = d.items.find((x) => x.serial === key); if (!c) throw fail(404, "Not found");
      c.status = b.status; c.revokedAt = b.status === "revoked" ? new Date().toISOString() : null; });
    await audit(who, req, "volcert_status", { id: key }, { to: b.status });
    return send(res, 200, { ok: true }, NO_STORE);
  }
  if (req.method === "DELETE" && SERIAL_RE.test(key)) {
    let name = null;
    await update("volcerts", initVolcerts, (d) => { name = (d.items.find((x) => x.serial === key) || {}).nameAr || null; d.items = d.items.filter((x) => x.serial !== key); });
    await audit(who, req, "volcert_delete", { id: key, title: name });
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

// ---------- managing the added admins (owner only) ----------
async function adminsRoute(req, res, parts) {
  const who = await needAdmin(req, "owner");
  const id = /^\d+$/.test(parts[1] || "") ? Number(parts[1]) : null;
  const m = req.method;
  if (m === "GET" && id == null) {
    const d = await load("admins", initAdmins, { fresh: true });
    return send(res, 200, { perms: PERMS, items: d.items.map(publicAdmin).sort(newest) }, NO_STORE);
  }
  if (m === "POST" && id == null) {
    const b = await readBody(req, 5000);
    const name = str(b.name, 80), email = (str(b.email, 200) || "").toLowerCase(), perms = cleanPerms(b.perms);
    if (!name) throw fail(400, "اكتب اسم المشرف");
    if (!EMAIL_RE.test(email)) throw fail(400, "الإيميل مش صحيح");
    if (!perms.length) throw fail(400, "اختار صلاحية وحدة على الأقل");
    const password = genPassword(), hash = await bcrypt.hash(password, 10);
    const a = await update("admins", initAdmins, (d) => {
      if (d.items.some((x) => x.email === email)) throw fail(409, "في مشرف بنفس الإيميل");
      const r = { id: d.nextId++, name, email, perms, hash, pwv: 1, mustChange: true, disabled: false, createdAt: new Date().toISOString() };
      d.items.push(r); return r;
    });
    await audit(who, req, "admin_create", { id: a.id, title: `${a.name} <${a.email}>` }, { perms });
    return send(res, 201, { admin: publicAdmin(a), password }, NO_STORE);
  }
  if (id == null) throw fail(404, "Not found");
  if (m === "PATCH") {
    const b = await readBody(req, 5000);
    let before = null;
    const a = await update("admins", initAdmins, (d) => {
      const r = d.items.find((x) => x.id === id); if (!r) throw fail(404, "Not found");
      before = { name: r.name, perms: r.perms, disabled: !!r.disabled };
      if (b.name !== undefined) { const n = str(b.name, 80); if (!n) throw fail(400, "اكتب اسم المشرف"); r.name = n; }
      if (b.perms !== undefined) { const p = cleanPerms(b.perms); if (!p.length) throw fail(400, "اختار صلاحية وحدة على الأقل"); r.perms = p; }
      if (b.disabled !== undefined) { r.disabled = !!b.disabled; if (r.disabled) r.pwv = (r.pwv || 1) + 1; } // disabling ends their sessions
      return r;
    });
    const action = b.disabled !== undefined && b.perms === undefined && b.name === undefined ? (a.disabled ? "admin_disable" : "admin_enable") : "admin_update";
    await audit(who, req, action, { id: a.id, title: `${a.name} <${a.email}>` }, action === "admin_update" ? { changes: diffOf(before, { name: a.name, perms: a.perms, disabled: !!a.disabled }) } : null);
    return send(res, 200, publicAdmin(a), NO_STORE);
  }
  if (m === "POST" && parts[2] === "reset") {
    const password = genPassword(), hash = await bcrypt.hash(password, 10);
    const a = await update("admins", initAdmins, (d) => {
      const r = d.items.find((x) => x.id === id); if (!r) throw fail(404, "Not found");
      r.hash = hash; r.pwv = (r.pwv || 1) + 1; r.mustChange = true; return r;
    });
    await audit(who, req, "admin_reset", { id: a.id, title: `${a.name} <${a.email}>` });
    return send(res, 200, { admin: publicAdmin(a), password }, NO_STORE);
  }
  if (m === "DELETE") {
    let gone = null;
    await update("admins", initAdmins, (d) => { gone = d.items.find((x) => x.id === id) || null; d.items = d.items.filter((x) => x.id !== id); });
    if (!gone) throw fail(404, "Not found");
    await audit(who, req, "admin_delete", { id, title: `${gone.name} <${gone.email}>` });
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

const newest = (a, b) => b.id - a.id;
const initMessages = () => ({ nextId: 1, items: [] });

// ---------- router ----------
module.exports = async (req, res) => {
  try {
    const u = new URL(req.url, "http://x");
    req.query = Object.fromEntries(u.searchParams);
    const p = (req.query.__p != null ? "/" + req.query.__p : u.pathname.replace(/^\/api/, "")).replace(/\/+$/, "") || "/";
    const parts = p.split("/").filter(Boolean);
    const numId = () => {
      if (parts[1] == null) return null;
      if (!/^\d+$/.test(parts[1])) throw fail(404, "Not found");
      return Number(parts[1]);
    };

    switch (parts[0]) {
      // HTML pages with per-page <head> tags (see vercel.json rewrites).
      case "page": {
        if (req.method !== "GET" && req.method !== "HEAD") throw fail(405, "Method not allowed");
        const asId = (v) => (v == null ? null : /^\d+$/.test(v) ? Number(v) : -1);
        const id = asId(req.query.id), newsId = asId(req.query.news);
        const page = req.query.page;
        if (id == null && newsId == null && !seo.PAGES[page]) throw fail(404, "Not found");
        const data = id != null || newsId != null || page === "scholarships" || page === "news" ? await loadContent() : null;
        const scholarship = id != null ? data.scholarships.find((x) => x.id === id) : null;
        const news = newsId != null ? data.announcements.find((x) => x.id === newsId) || false : null;
        const out = seo.renderPage({ page, id, scholarship, news, content: data });
        return sendText(res, out.status, out.html, "text/html; charset=utf-8");
      }

      case "sitemap": {
        const data = await loadContent();
        return sendText(res, 200, seo.sitemap(data), "application/xml; charset=utf-8");
      }

      // Translations for the language switcher (English / Russian).
      case "i18n": {
        const lang = req.query.lang;
        if (!i18n.LANGS.includes(lang)) throw fail(404, "Not found");
        if (req.method === "POST") {
          const b = await readBody(req);
          return send(res, 200, await i18n.extra(Array.isArray(b.q) ? b.q : [], lang), NO_STORE);
        }
        const d = await i18n.dictionary(lang);
        return send(res, 200, d, d.complete
          ? { "Cache-Control": "public, max-age=3600", "Vercel-CDN-Cache-Control": "public, max-age=31536000" }
          : SHORT_CACHE);
      }

      case "ratings":
        return await ratingsRoute(req, res, parts);

      case "moe":
        return await moeRoute(req, res, parts);

      case "team":
        return await teamRoute(req, res, parts);

      case "volcert":
        return await volcertRoute(req, res, parts);

      case "giveaway":
        return await giveawayRoute(req, res, parts);

      case "health":
      {
        const reachable = await store.probe();
        return send(res, reachable ? 200 : 503, { status: reachable ? "UP" : "DEGRADED", email: mail.enabled(), storage: { ...store.status(), reachable } }, NO_STORE);
      }

      case "scholarships":
        if (parts[2] === "notify" && req.method === "POST") {
          const who = await needAdmin(req, "notify");
          const s = (await loadContent()).scholarships.find((x) => x.id === numId());
          if (!s) throw fail(404, "Not found");
          const r = await notifyScholarship(s);
          await audit(who, req, "scholarship_notify", { id: s.id, title: s.title }, { result: r });
          return send(res, 200, r, NO_STORE);
        }
        return await crud(req, res, "scholarships", numId(), cleanScholarship, newest);

      case "announcements":
        return await crud(req, res, "announcements", numId(), cleanAnnouncement, (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

      case "users":
        return await usersRoute(req, res, parts);

      case "push": {
        const m = req.method;
        if (m === "GET" && parts[1] === "key") return send(res, 200, { key: push.publicKey() || null }, NO_STORE);
        if (m === "POST" && parts[1] === "subscribe") {
          if (!push.enabled()) throw fail(503, "Push is not configured");
          const who = userIdFrom(req);
          if (!(await push.subscribe(await readBody(req), who && who.id))) throw fail(400, "Invalid subscription");
          return send(res, 200, { ok: true }, NO_STORE);
        }
        if (m === "POST" && parts[1] === "unsubscribe") {
          const b = await readBody(req);
          await push.unsubscribe(b.endpoint);
          return send(res, 200, { ok: true }, NO_STORE);
        }
        if (m === "GET" && parts[1] === "stats") {
          await needAdmin(req, "notify");
          return send(res, 200, { enabled: push.enabled(), subscribers: await push.count() }, NO_STORE);
        }
        if (m === "POST" && parts[1] === "test") {
          const who = await needAdmin(req, "notify");
          const b = await readBody(req);
          const title = String(b.title || "").trim().slice(0, 100), body = String(b.body || "").trim().slice(0, 240);
          const u = String(b.url || "/").trim();
          if (!title) throw fail(400, "Title is required");
          const url = /^\/[^/]/.test(u) || u === "/" ? u : "/";
          const r = await push.broadcast({ title, body, url, tag: "msg-" + Date.now() });
          await audit(who, req, "push_send", { title }, { body, url, result: r });
          return send(res, 200, r, NO_STORE);
        }
        throw fail(404, "Not found");
      }

      case "booking": return await bookingsRoute(req, res, parts);
      case "contact": {
        const id = numId();
        if (req.method === "POST" && id == null) {
          const b = await readBody(req);
          if (b.website) return send(res, 201, undefined); // honeypot: silently drop bots
          const name = str(b.name, 120), email = str(b.email, 200), message = str(b.message, 5000);
          const phone = (str(b.phone, 30) || "").replace(/[^\d+\s-]/g, "").trim() || null;
          const kind = b.kind === "service" ? "service" : "contact"; // service = order from the Services page
          // Email is optional now that messages also go to WhatsApp; if given it must be valid.
          if (!name || !message || (email && !EMAIL_RE.test(email))) throw fail(400, "Invalid message");
          let ref, recent = false;
          await update("messages", initMessages, (d) => {
            // At most one confirmation email per address every 2 minutes (stops abuse of the form).
            recent = !!email && d.items.some((x) => x.email === email && Date.now() - new Date(x.submittedAt) < 120000);
            ref = d.nextId++;
            d.items.push({ id: ref, kind, name, email, phone, message, submittedAt: new Date().toISOString() });
            if (d.items.length > 1000) d.items = d.items.slice(-1000);
          });
          // Confirmation email to the sender ("we got your order"). Never fails the request.
          let emailed = false;
          if (email && !recent && mail.enabled()) {
            try {
              await mail.sendOne(email, mail.receiptEmail({ name, kind, ref, service: str(b.service, 120), details: str(b.details, 2000) }));
              emailed = true;
            } catch (e) { console.error("receipt email failed", e); }
          }
          return send(res, 201, { id: ref, emailed }, NO_STORE);
        }
        const who = await needAdmin(req, "messages");
        if (req.method === "GET" && id == null) {
          const d = await load("messages", initMessages, { fresh: true });
          return send(res, 200, d.items.slice().sort(newest), NO_STORE);
        }
        if (req.method === "DELETE" && id != null) {
          let gone = null;
          await update("messages", initMessages, (d) => { gone = d.items.find((x) => x.id === id) || null; d.items = d.items.filter((x) => x.id !== id); });
          await audit(who, req, "message_delete", { id, title: gone ? gone.name : null }, gone ? { kind: gone.kind, message: shortVal(gone.message) } : null);
          return send(res, 204, undefined, NO_STORE);
        }
        throw fail(405, "Method not allowed");
      }

      case "admins":
        return await adminsRoute(req, res, parts);

      // Owner only: move the old Vercel Blob data into Supabase (GET = check only, POST {write:true} = copy).
      case "dbcheck": {
        // Owner only: is Supabase set up and reachable? Yes/no answers and counts only, never a key.
        await needAdmin(req, "owner");
        return send(res, 200, await require("../lib/diagnose").diagnose(), NO_STORE);
      }

      case "migrate": {
        const who = await needAdmin(req, "owner");
        const b = req.method === "POST" ? await readBody(req) : {};
        const write = req.method === "POST" && b.write === true, overwrite = write && b.overwrite === true;
        let r;
        try { r = await require("../lib/migrate").migrate({ write, overwrite }); }
        catch (e) { throw e.status ? e : fail(502, "تعذّر النقل: " + String(e.message || e).slice(0, 200)); }
        if (write) await audit(who, req, "data_migrate", { to: "supabase" }, { ok: r.ok, overwrite, docs: r.docs.map((d) => `${d.name}:${d.action}`).join(", ") });
        return send(res, 200, { ...r, storage: store.status() }, NO_STORE);
      }

      case "audit": {
        await needAdmin(req, "owner");
        const d = await load("auditlog", initAudit, { fresh: true });
        const limit = Math.min(5000, Math.max(1, Number(req.query.limit) || 1500));
        return send(res, 200, { items: d.items.slice(-limit).reverse() }, NO_STORE);
      }

      case "auth": {
        if (req.method === "GET" && parts[1] === "me") {
          const who = await needAdmin(req);
          return send(res, 200, { owner: who.owner, id: who.id, name: who.name, email: who.email, perms: who.perms, mustChange: !!(who.rec && who.rec.mustChange), allPerms: PERMS }, NO_STORE);
        }
        if (req.method !== "POST") throw fail(405, "Method not allowed");
        if (!JWT_SECRET) throw fail(500, "JWT_SECRET is not configured");
        if (parts[1] === "login") {
          const b = await readBody(req);
          const ident = String(b.username || "").trim();
          // Added admins sign in with their email; the owner with the admin username.
          if (ident.includes("@")) {
            const email = ident.toLowerCase();
            const d = await load("admins", initAdmins, { fresh: true });
            const a = d.items.find((x) => x.email === email);
            const ok = !!a && !a.disabled && typeof b.password === "string" && (await bcrypt.compare(b.password, a.hash));
            if (!a) liveOr503();
            if (!ok) {
              if (a) await audit(subWho(a), req, "login_failed", null, { reason: a.disabled ? "disabled" : "password" });
              throw fail(401, "Invalid username or password");
            }
            await update("admins", initAdmins, (x) => { const r = x.items.find((i) => i.id === a.id); if (r) r.lastLoginAt = new Date().toISOString(); }, { kind: "background" });
            await audit(subWho(a), req, "login");
            return send(res, 200, { token: subToken(a), username: a.name, mustChange: !!a.mustChange }, NO_STORE);
          }
          const admin = await loadAdmin();
          // While storage is unreachable the owner record is rebuilt from ADMIN_PASSWORD; don't sign in with that copy.
          liveOr503();
          const ok = ident === admin.username && typeof b.password === "string" && (await bcrypt.compare(b.password, admin.hash));
          if (!ok) {
            if (ident === admin.username) await audit(ownerWho(admin), req, "login_failed", null, { reason: "password" });
            throw fail(401, "Invalid username or password");
          }
          await audit(ownerWho(admin), req, "login");
          return send(res, 200, { token: adminToken(admin), username: admin.username }, NO_STORE);
        }
        if (parts[1] === "change-password") {
          const who = await needAdmin(req);
          const b = await readBody(req);
          if (typeof b.newPassword !== "string" || b.newPassword.length < 8) throw fail(400, "Password must be at least 8 characters");
          if (!(await bcrypt.compare(String(b.currentPassword || ""), who.rec.hash))) throw fail(400, "Current password is wrong");
          const hash = await bcrypt.hash(b.newPassword, 10);
          if (!who.owner) {
            const a = await update("admins", initAdmins, (d) => { const r = d.items.find((x) => x.id === who.id); if (!r) throw fail(403, "Forbidden");
              r.hash = hash; r.pwv = (r.pwv || 1) + 1; r.mustChange = false; r.passwordChangedAt = new Date().toISOString(); return r; });
            await audit(who, req, "password_change");
            return send(res, 200, { token: subToken(a), username: a.name }, NO_STORE);
          }
          const updated = await update("admin", initAdmin, (d) => { d.hash = hash; d.pwv = (d.pwv || 1) + 1; return d; });
          await audit(who, req, "password_change");
          return send(res, 200, { token: adminToken(updated), username: updated.username }, NO_STORE);
        }
        throw fail(404, "Not found");
      }

      default:
        throw fail(404, "Not found");
    }
  } catch (e) {
    if (e instanceof SyntaxError) return send(res, 400, { status: 400, message: "Invalid JSON" });
    if (e.status) return send(res, e.status, { status: e.status, message: e.message, ...(e.extra || {}) }, NO_STORE);
    console.error(e);
    return send(res, 500, { status: 500, message: "Server error" }, NO_STORE);
  }
};
