// Single API function for the whole site (all routes under /api/*).
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { invalidateByTag } = require("@vercel/functions");
const { load, update } = require("../lib/store");
const seed = require("../lib/seed");
const seo = require("../lib/seo");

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
const fail = (status, message) => Object.assign(new Error(message), { status });
const NO_STORE = { "Cache-Control": "no-store" };
// Public content is cached on Vercel's CDN and purged on every admin edit (see purgeContent).
const CDN_CACHE = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Vercel-CDN-Cache-Control": "public, max-age=86400",
  "Vercel-Cache-Tag": CONTENT_TAG,
};
// Text responses (HTML, XML) share the content CDN cache and its purge tag.
const sendText = (res, status, text, type) => {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  for (const [k, v] of Object.entries(status === 200 ? CDN_CACHE : { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, max-age=300" })) res.setHeader(k, v);
  res.end(text);
};
const purgeContent = () => invalidateByTag(CONTENT_TAG).catch((e) => console.error("purge failed", e));

async function readBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 200_000) throw fail(413, "Too large"); chunks.push(c); }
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
  };
}
function cleanAnnouncement(b) {
  const title = str(b.title, 300);
  if (!title) throw fail(400, "Title is required");
  return { title, body: str(b.body, 6000), urgent: !!b.urgent };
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
  return { username: ADMIN_USERNAME, hash: await bcrypt.hash(pwd, 10), pwv: 1 };
}
async function requireAdmin(req) {
  const p = bearer(req);
  if (!p || p.role === "user") return null;
  const admin = await load("admin", initAdmin, { fresh: true });
  return p.sub === admin.username && p.pwv === admin.pwv ? admin : null;
}
const adminToken = (a) => sign({ sub: a.username, role: "admin", pwv: a.pwv });

// ---------- users (students) ----------
const USERS = "users";
const initUsers = () => ({ nextId: 1, items: [] });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, favorites: u.favorites || [], createdAt: u.createdAt });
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
    const hash = await bcrypt.hash(b.password, 10);
    const u = await update(USERS, initUsers, (d) => {
      if (d.items.some((x) => x.email === email)) throw fail(409, "Email already registered");
      const u = { id: d.nextId++, name, email, hash, pwv: 1, favorites: [], createdAt: new Date().toISOString() };
      d.items.push(u);
      return u;
    });
    return send(res, 201, { token: userToken(u), user: publicUser(u) }, NO_STORE);
  }

  if (m === "POST" && action === "login") {
    const b = await readBody(req);
    const email = (str(b.email, 200) || "").toLowerCase();
    const d = await load(USERS, initUsers, { fresh: true });
    const u = d.items.find((x) => x.email === email);
    const ok = u && typeof b.password === "string" && (await bcrypt.compare(b.password, u.hash));
    if (!ok) throw fail(401, "Wrong email or password");
    return send(res, 200, { token: userToken(u), user: publicUser(u) }, NO_STORE);
  }

  if (action === "me") {
    const sub = parts[2];
    if (m === "GET" && !sub) {
      const who = userIdFrom(req);
      if (!who) throw fail(401, "Please log in");
      const d = await load(USERS, initUsers, { fresh: true });
      const u = d.items.find((x) => x.id === who.id);
      if (!u || u.pwv !== who.pwv) throw fail(401, "Please log in");
      return send(res, 200, publicUser(u), NO_STORE);
    }
    if (m === "PUT" && !sub) {
      const b = await readBody(req);
      const name = str(b.name, 80);
      if (!name) throw fail(400, "Name is required");
      const u = await withUser(req, (u) => { u.name = name; return u; });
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
        if (!(await bcrypt.compare(String(b.currentPassword || ""), u.hash))) throw fail(400, "Current password is wrong");
        u.hash = hash; u.pwv += 1; return u;
      });
      return send(res, 200, { token: userToken(u), user: publicUser(u) }, NO_STORE);
    }
    throw fail(405, "Method not allowed");
  }

  // Admin: list / delete users
  if (!(await requireAdmin(req))) throw fail(403, "Forbidden");
  if (m === "GET" && !action) {
    const d = await load(USERS, initUsers, { fresh: true });
    return send(res, 200, d.items.map(publicUser).sort((a, b) => b.id - a.id), NO_STORE);
  }
  if (m === "DELETE" && /^\d+$/.test(action || "")) {
    await update(USERS, initUsers, (d) => { d.items = d.items.filter((x) => x.id !== Number(action)); });
    return send(res, 204, undefined, NO_STORE);
  }
  throw fail(405, "Method not allowed");
}

// ---------- content (scholarships & news) ----------
const CONTENT = "content";

async function crud(req, res, key, id, clean, sortFn) {
  const m = req.method;
  if (m === "GET") {
    const admin = req.query.fresh === "1" && (await requireAdmin(req));
    // Reads go straight to origin storage; the CDN in front keeps this rare.
    const data = await load(CONTENT, seed, { fresh: true });
    const headers = admin ? NO_STORE : CDN_CACHE;
    if (id != null) {
      const item = data[key].find((x) => x.id === id);
      if (!item) throw fail(404, "Not found");
      return send(res, 200, item, headers);
    }
    return send(res, 200, data[key].slice().sort(sortFn), headers);
  }

  if (!(await requireAdmin(req))) throw fail(403, "Forbidden");

  let result, status = 200;
  if (m === "POST" && id == null) {
    const item = clean(await readBody(req));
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
      d[key][i] = { ...d[key][i], ...item, id, updatedAt: new Date().toISOString() };
      return d[key][i];
    });
  } else if (m === "DELETE" && id != null) {
    await update(CONTENT, seed, (d) => { d[key] = d[key].filter((x) => x.id !== id); return true; });
    status = 204;
  } else {
    throw fail(405, "Method not allowed");
  }
  await purgeContent();
  return send(res, status, status === 204 ? undefined : result, NO_STORE);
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
        const id = req.query.id != null ? (/^\d+$/.test(req.query.id) ? Number(req.query.id) : -1) : null;
        const page = req.query.page;
        if (id == null && !seo.PAGES[page]) throw fail(404, "Not found");
        const scholarship = id != null ? (await load(CONTENT, seed, { fresh: true })).scholarships.find((x) => x.id === id) : null;
        const out = seo.renderPage({ page, id, scholarship });
        return sendText(res, out.status, out.html, "text/html; charset=utf-8");
      }

      case "sitemap": {
        const data = await load(CONTENT, seed, { fresh: true });
        return sendText(res, 200, seo.sitemap(data), "application/xml; charset=utf-8");
      }

      case "health":
        return send(res, 200, { status: "UP" }, NO_STORE);

      case "scholarships":
        return await crud(req, res, "scholarships", numId(), cleanScholarship, newest);

      case "announcements":
        return await crud(req, res, "announcements", numId(), cleanAnnouncement, (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

      case "users":
        return await usersRoute(req, res, parts);

      case "contact": {
        const id = numId();
        if (req.method === "POST" && id == null) {
          const b = await readBody(req);
          if (b.website) return send(res, 201, undefined); // honeypot: silently drop bots
          const name = str(b.name, 120), email = str(b.email, 200), message = str(b.message, 5000);
          const phone = (str(b.phone, 30) || "").replace(/[^\d+\s-]/g, "").trim() || null;
          const kind = b.kind === "service" ? "service" : "contact"; // service = order from the Services page
          // Need at least one way to reply: a valid email or a phone number.
          if (!name || !message || (email && !EMAIL_RE.test(email)) || (!email && !phone)) throw fail(400, "Invalid message");
          await update("messages", initMessages, (d) => {
            d.items.push({ id: d.nextId++, kind, name, email, phone, message, submittedAt: new Date().toISOString() });
            if (d.items.length > 1000) d.items = d.items.slice(-1000);
          });
          return send(res, 201, undefined, NO_STORE);
        }
        if (!(await requireAdmin(req))) throw fail(403, "Forbidden");
        if (req.method === "GET" && id == null) {
          const d = await load("messages", initMessages, { fresh: true });
          return send(res, 200, d.items.slice().sort(newest), NO_STORE);
        }
        if (req.method === "DELETE" && id != null) {
          await update("messages", initMessages, (d) => { d.items = d.items.filter((x) => x.id !== id); });
          return send(res, 204, undefined, NO_STORE);
        }
        throw fail(405, "Method not allowed");
      }

      case "auth": {
        if (req.method !== "POST") throw fail(405, "Method not allowed");
        if (!JWT_SECRET) throw fail(500, "JWT_SECRET is not configured");
        if (parts[1] === "login") {
          const b = await readBody(req);
          const admin = await load("admin", initAdmin, { fresh: true });
          const ok = b.username === admin.username && typeof b.password === "string" && (await bcrypt.compare(b.password, admin.hash));
          if (!ok) throw fail(401, "Invalid username or password");
          return send(res, 200, { token: adminToken(admin), username: admin.username }, NO_STORE);
        }
        if (parts[1] === "change-password") {
          const admin = await requireAdmin(req);
          if (!admin) throw fail(403, "Forbidden");
          const b = await readBody(req);
          if (typeof b.newPassword !== "string" || b.newPassword.length < 8) throw fail(400, "Password must be at least 8 characters");
          if (!(await bcrypt.compare(String(b.currentPassword || ""), admin.hash))) throw fail(400, "Current password is wrong");
          const hash = await bcrypt.hash(b.newPassword, 10);
          const updated = await update("admin", initAdmin, (d) => { d.hash = hash; d.pwv = (d.pwv || 1) + 1; return d; });
          return send(res, 200, { token: adminToken(updated), username: updated.username }, NO_STORE);
        }
        throw fail(404, "Not found");
      }

      default:
        throw fail(404, "Not found");
    }
  } catch (e) {
    if (e instanceof SyntaxError) return send(res, 400, { status: 400, message: "Invalid JSON" });
    if (e.status) return send(res, e.status, { status: e.status, message: e.message }, NO_STORE);
    console.error(e);
    return send(res, 500, { status: 500, message: "Server error" }, NO_STORE);
  }
};
