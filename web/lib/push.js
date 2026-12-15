// Web push notifications (phone/desktop notifications, even when the site is closed).
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (generated once, kept in Vercel env).
const { load, update } = require("./store");

const PUB = process.env.VAPID_PUBLIC_KEY || "";
const PRIV = process.env.VAPID_PRIVATE_KEY || "";
const SUBJECT = process.env.VAPID_SUBJECT || "mailto:info@minahgaza.org";
const DOC = "push";
const MAX_SUBS = 50000;
const init = () => ({ items: [] });
// The server POSTs to the subscription endpoint, so only accept real push services.
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com|push\.services\.mozilla\.com)$/i;
const LEVELS = ["Bachelor", "Master", "PhD"];

const enabled = () => Boolean(PUB && PRIV);
let wp = null;
const lib = () => {
  if (!wp) { wp = require("web-push"); wp.setVapidDetails(SUBJECT, PUB, PRIV); }
  return wp;
};

function cleanSub(s) {
  if (!s || typeof s !== "object") return null;
  const endpoint = typeof s.endpoint === "string" ? s.endpoint.trim() : "";
  const keys = s.keys || {};
  if (endpoint.length > 1000 || typeof keys.p256dh !== "string" || typeof keys.auth !== "string" || keys.p256dh.length > 200 || keys.auth.length > 100) return null;
  let u; try { u = new URL(endpoint); } catch { return null; }
  if (u.protocol !== "https:" || !HOSTS.test(u.hostname)) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}
const cleanLevels = (v) => {
  if (!Array.isArray(v)) return ["all"];
  const l = v.filter((x) => LEVELS.includes(x));
  return !l.length || l.length === LEVELS.length || v.includes("all") ? ["all"] : l;
};

async function subscribe(body, userId) {
  const sub = cleanSub(body && body.subscription);
  if (!sub) return false;
  const levels = cleanLevels(body.levels);
  // Already saved exactly like this (browsers re-send it): nothing to write.
  const cur = (await load(DOC, init)).items.find((x) => x.endpoint === sub.endpoint);
  if (cur && cur.keys && cur.keys.p256dh === sub.keys.p256dh && cur.keys.auth === sub.keys.auth
    && JSON.stringify(cur.levels) === JSON.stringify(levels) && (!userId || cur.userId === userId)) return true;
  await update(DOC, init, (d) => {
    const it = d.items.find((x) => x.endpoint === sub.endpoint);
    if (it) Object.assign(it, sub, { levels, userId: userId || it.userId || null });
    else {
      if (d.items.length >= MAX_SUBS) d.items.shift();
      d.items.push({ ...sub, levels, userId: userId || null, createdAt: new Date().toISOString() });
    }
  });
  return true;
}
async function unsubscribe(endpoint) {
  if (typeof endpoint !== "string") return;
  // Best effort: when saving is paused, a dead subscription is dropped later by broadcast().
  await update(DOC, init, (d) => { d.items = d.items.filter((x) => x.endpoint !== endpoint); }, { kind: "background" });
}
async function count() {
  const d = await load(DOC, init, { fresh: true });
  return d.items.length;
}

// Sends one notification to every matching subscriber; drops expired ones.
async function broadcast(payload, level, filter) {
  if (!enabled()) return { sent: 0, failed: 0, total: 0, error: "push not configured" };
  const d = await load(DOC, init, { fresh: true });
  const to = d.items.filter((s) => !level || !LEVELS.includes(level) || !s.levels || s.levels.includes("all") || s.levels.includes(level)).filter((s) => !filter || filter(s));
  const body = JSON.stringify(payload);
  const dead = [];
  let sent = 0, failed = 0, i = 0;
  const worker = async () => {
    while (i < to.length) {
      const s = to[i++];
      try { await lib().sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, { TTL: 3 * 86400, urgency: "high" }); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); else failed++; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(20, to.length) }, worker));
  if (dead.length) await update(DOC, init, (x) => { const set = new Set(dead); x.items = x.items.filter((s) => !set.has(s.endpoint)); }, { kind: "background" });
  return { sent, failed, total: to.length - dead.length };
}

const LEVEL_AR = { Bachelor: "بكالوريوس", Master: "ماجستير", PhD: "دكتوراه" };
const scholarshipPayload = (s) => ({
  title: "🎓 منحة جديدة: " + String(s.title).slice(0, 80),
  body: [s.country, LEVEL_AR[s.degreeLevel], s.coverageType === "Fully Funded" ? "ممولة بالكامل" : s.coverageType === "Partial" ? "تمويل جزئي" : null, s.deadline ? "آخر موعد " + s.deadline : null].filter(Boolean).join(" • "),
  url: "/scholarship/" + s.id + "?source=push",
  tag: "sch-" + s.id,
});

const newsPayload = (a) => ({
  title: (a.urgent ? "🔴 خبر عاجل: " : "📰 خبر جديد: ") + String(a.title).slice(0, 80),
  body: String(a.body || "").replace(/\s+/g, " ").trim().slice(0, 120),
  url: "/news/" + a.id + "?source=push",
  tag: "news-" + a.id,
});

module.exports = { enabled, publicKey: () => PUB, subscribe, unsubscribe, broadcast, count, scholarshipPayload, newsPayload };
