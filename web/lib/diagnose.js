// Connection check for the move to Supabase: what is set, whether the database answers,
// whether schema.sql was run, and how many rows each table has.
// It never returns a key, a token or any row data: only yes/no, the kind of key, counts and advice.
// Used by GET /api/dbcheck (owner only, button "🩺 فحص الربط") and scripts/check-supabase.js.

const sb = require("./supabase");
const store = require("./store");

const SCHEMA_VERSION = 1; // must match app_status() in supabase/schema.sql

function keyKind(k) {
  k = String(k || "").trim();
  if (!k) return "missing";
  if (k.startsWith("sb_secret_")) return "secret";
  if (k.startsWith("sb_publishable_")) return "publishable";
  if (k.startsWith("eyJ")) {
    try { return JSON.parse(Buffer.from(k.split(".")[1], "base64url").toString()).role === "service_role" ? "legacy_service_role" : "legacy_anon"; }
    catch { return "unknown"; }
  }
  return "unknown";
}

async function diagnose() {
  const env = process.env;
  const url = sb.url();
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";
  const kind = keyKind(key);
  const r = {
    env: {
      SUPABASE_URL: !!url,
      SUPABASE_URL_looks_right: /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url),
      SUPABASE_SECRET_KEY: !!env.SUPABASE_SECRET_KEY,
      SUPABASE_SERVICE_ROLE_KEY: !!env.SUPABASE_SERVICE_ROLE_KEY,
      key_kind: kind,
      STORE_BACKEND: env.STORE_BACKEND || "(not set)",
      BLOB_READ_WRITE_TOKEN: !!env.BLOB_READ_WRITE_TOKEN,
      BLOB_WRITES: env.BLOB_WRITES || "(not set = off)",
    },
    storage: store.status(),
    connection: { ok: false },
    schema: { expected: SCHEMA_VERSION, version: null, missing_tables: [], rls_off: [], open_to_browser: [] },
    tables: null,
    documents: null,
    giveaways: null,
    advice: [],
    ok: false,
  };
  const say = (m) => r.advice.push(m);

  if (!url) say("أضف SUPABASE_URL في Vercel (Project URL من Supabase > Project Settings > API).");
  else if (!r.env.SUPABASE_URL_looks_right) say("SUPABASE_URL شكله غلط: لازم يكون مثل https://xxxx.supabase.co بدون أي إضافة.");
  if (kind === "missing") say("أضف SUPABASE_SECRET_KEY في Vercel (المفتاح اللي بيبدأ بـ sb_secret_).");
  if (kind === "publishable" || kind === "legacy_anon") say("المفتاح الموجود هو المفتاح العام، مش السري. استعمل المفتاح اللي بيبدأ بـ sb_secret_.");
  if (kind === "unknown") say("المفتاح مش معروف الشكل. انسخ مفتاح sb_secret_ من جديد بدون مسافات.");

  if (sb.configured()) {
    const t0 = Date.now();
    try {
      const s = await sb.rpc("app_status", {});
      r.connection = { ok: true, ms: Date.now() - t0 };
      r.schema.version = s.schema_version;
      r.tables = s.tables;
      r.documents = s.documents;
      r.giveaways = s.giveaways;
      r.schema.missing_tables = Object.keys(s.tables || {}).filter((t) => s.tables[t] == null);
      r.schema.rls_off = Object.keys(s.rls || {}).filter((t) => s.rls[t] === false);
      r.schema.open_to_browser = s.open_to_browser || [];
      if (r.schema.version !== SCHEMA_VERSION || r.schema.missing_tables.length) say("ملف schema.sql ناقص أو قديم: شغّله كامل من جديد في SQL Editor (آمن تعيده).");
      if (r.schema.rls_off.length || r.schema.open_to_browser.length) say("في جداول مفتوحة للمتصفح: شغّل schema.sql كامل من جديد ليقفلها.");
    } catch (e) {
      const m = String(e.message || e);
      r.connection = { ok: false, error: m.slice(0, 200) };
      if (/permission denied/i.test(m)) say("Supabase عامل الطلب كزائر (permission denied): المفتاح بـ SUPABASE_SECRET_KEY مش مفتاح sb_secret_، أو schema.sql ما انشغّل كامل. حط مفتاح sb_secret_ وأعد النشر، وإذا ضلّت شغّل schema.sql كامل.");
      else if (/\(401\)|\(403\)|Invalid API key|No API key/i.test(m)) say("Supabase رفض المفتاح: تأكد إنه مفتاح sb_secret_ لنفس المشروع.");
      else if (/\(404\)|app_status|PGRST202|Could not find the function/i.test(m)) say("الربط شغّال بس schema.sql مش مشغّل (أو قديم). شغّله كامل في SQL Editor.");
      else say("ما قدرت أوصل لـ Supabase. تأكد من SUPABASE_URL وإن المشروع مش موقوف (Paused) في لوحة Supabase.");
    }
  }

  const dbReady = r.connection.ok && r.schema.version === SCHEMA_VERSION && !r.schema.missing_tables.length;
  if (dbReady && store.BACKEND_KIND !== "supabase") {
    if (!r.env.BLOB_READ_WRITE_TOKEN) say("القاعدة جاهزة. BLOB_READ_WRITE_TOKEN مش موجود، فما في بيانات قديمة أنقلها.");
    else say("القاعدة جاهزة. الخطوة الجاية: اضغط \"فحص بدون نقل\" ثم \"انقل البيانات\".");
  }
  if (dbReady && store.BACKEND_KIND === "supabase") say("الموقع شغّال على Supabase والحفظ شغّال.");
  // The old data is read from Blob until it is moved, so the Blob token must stay until the move is done.
  const moved = r.documents && ["content", "users"].every((d) => d in r.documents);
  if (dbReady && !moved && !r.env.BLOB_READ_WRITE_TOKEN) say("تنبيه: البيانات القديمة لسا مش بالقاعدة وما في BLOB_READ_WRITE_TOKEN. لا تحذف توكن Blob قبل ما يخلص النقل.");
  if (store.BACKEND_KIND === "supabase" && !dbReady) say("STORE_BACKEND=supabase بس القاعدة مش جاهزة، فالحفظ رح يفشل. صلّح اللي فوق أو احذف STORE_BACKEND مؤقتاً.");
  r.ok = dbReady && !r.schema.rls_off.length && !r.schema.open_to_browser.length;
  return r;
}

module.exports = { diagnose, keyKind, SCHEMA_VERSION };
