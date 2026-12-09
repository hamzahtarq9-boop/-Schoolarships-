// Single API function for the whole site (routes under /api/*).
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { load, update } = require("../lib/store");
const seed = require("../lib/seed");

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const JWT_SECRET = process.env.JWT_SECRET;

// ---------- helpers ----------
const send = (res, status, body, headers = {}) => {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  if (body === undefined) return res.end();
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
};
const err = (res, status, message) => send(res, status, { status, message });
const NO_STORE = { "Cache-Control": "no-store" };
const PUBLIC_CACHE = { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=300" };

async function readBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const s = Buffer.concat(chunks).toString("utf8");
  return s ? JSON.parse(s) : {};
}

const str = (v, max = 4000) => (v == null || v === "" ? null : String(v).trim().slice(0, max) || null);
const url = (v) => { const s = str(v, 1000); return s && /^https?:\/\//i.test(s) ? s : null; };
const date = (v) => { const s = str(v, 10); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; };

function cleanScholarship(b) {
  const title = str(b.title, 300);
  if (!title) throw Object.assign(new Error("Title is required"), { status: 400 });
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
  if (!title) throw Object.assign(new Error("Title is required"), { status: 400 });
  return { title, body: str(b.body, 6000), urgent: !!b.urgent };
}

// ---------- admin account ----------
async function initAdmin() {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd) throw new Error("ADMIN_PASSWORD is not configured");
  return { username: ADMIN_USERNAME, hash: await bcrypt.hash(pwd, 10), pwv: 1 };
}

async function requireAdmin(req) {
  const h = req.headers.authorization || "";
  if (!h.startsWith("Bearer ") || !JWT_SECRET) return null;
  try {
    const p = jwt.verify(h.slice(7), JWT_SECRET);
    const admin = await load("admin", initAdmin, { fresh: true });
    return p.sub === admin.username && p.pwv === admin.pwv ? admin : null;
  } catch {
    return null;
  }
}

// ---------- collections ----------
const CONTENT = "content";
const content = (fresh) => load(CONTENT, seed, { fresh });

async function crud(req, res, key, id, clean, sortKey) {
  const method = req.method;
  if (method === "GET") {
    const fresh = req.query.fresh === "1" && (await requireAdmin(req));
    const data = await content(!!fresh);
    const list = data[key];
    if (id != null) {
      const item = list.find((x) => x.id === id);
      return item ? send(res, 200, item, fresh ? NO_STORE : PUBLIC_CACHE) : err(res, 404, "Not found");
    }
    return send(res, 200, list.slice().sort(sortKey), fresh ? NO_STORE : PUBLIC_CACHE);
  }

  if (!(await requireAdmin(req))) return err(res, 403, "Forbidden");

  if (method === "POST" && id == null) {
    const item = clean(await readBody(req));
    const saved = await update(CONTENT, seed, (d) => {
      const it = { id: d.nextId++, ...item, [key === "scholarships" ? "createdAt" : "publishedAt"]: new Date().toISOString() };
      d[key].push(it);
      return it;
    });
    return send(res, 201, saved, NO_STORE);
  }
  if (method === "PUT" && id != null) {
    const item = clean(await readBody(req));
    const saved = await update(CONTENT, seed, (d) => {
      const i = d[key].findIndex((x) => x.id === id);
      if (i < 0) return null;
      d[key][i] = { ...d[key][i], ...item, id };
      return d[key][i];
    });
    return saved ? send(res, 200, saved, NO_STORE) : err(res, 404, "Not found");
  }
  if (method === "DELETE" && id != null) {
    await update(CONTENT, seed, (d) => { d[key] = d[key].filter((x) => x.id !== id); return true; });
    return send(res, 204, undefined, NO_STORE);
  }
  return err(res, 405, "Method not allowed");
}

const newest = (a, b) => b.id - a.id;

// ---------- router ----------
module.exports = async (req, res) => {
  try {
    const u = new URL(req.url, "http://x");
    req.query = Object.fromEntries(u.searchParams);
    const p = (req.query.__p != null ? "/" + req.query.__p : u.pathname.replace(/^\/api/, "")).replace(/\/+$/, "") || "/";
    const parts = p.split("/").filter(Boolean);
    const id = parts[1] != null && parts[0] !== "auth" ? Number(parts[1]) : null;
    if (id !== null && !Number.isInteger(id)) return err(res, 404, "Not found");

    switch (parts[0]) {
      case "health":
        return send(res, 200, { status: "UP" }, NO_STORE);

      case "scholarships":
        return await crud(req, res, "scholarships", id, cleanScholarship, newest);

      case "announcements":
        return await crud(req, res, "announcements", id, cleanAnnouncement, (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

      case "contact": {
        if (req.method === "POST" && id == null) {
          const b = await readBody(req);
          if (b.website) return send(res, 201, undefined); // honeypot: silently drop bots
          const name = str(b.name, 120), email = str(b.email, 200), message = str(b.message, 5000);
          if (!name || !message || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, "Invalid message");
          await update("messages", () => ({ nextId: 1, items: [] }), (d) => {
            d.items.push({ id: d.nextId++, name, email, message, submittedAt: new Date().toISOString() });
            if (d.items.length > 1000) d.items = d.items.slice(-1000);
          });
          return send(res, 201, undefined, NO_STORE);
        }
        if (!(await requireAdmin(req))) return err(res, 403, "Forbidden");
        if (req.method === "GET" && id == null) {
          const d = await load("messages", () => ({ nextId: 1, items: [] }), { fresh: true });
          return send(res, 200, d.items.slice().sort(newest), NO_STORE);
        }
        if (req.method === "DELETE" && id != null) {
          await update("messages", () => ({ nextId: 1, items: [] }), (d) => { d.items = d.items.filter((x) => x.id !== id); });
          return send(res, 204, undefined, NO_STORE);
        }
        return err(res, 405, "Method not allowed");
      }

      case "auth": {
        if (req.method !== "POST") return err(res, 405, "Method not allowed");
        if (!JWT_SECRET) return err(res, 500, "JWT_SECRET is not configured");
        if (parts[1] === "login") {
          const b = await readBody(req);
          const admin = await load("admin", initAdmin, { fresh: true });
          const ok = b.username === admin.username && typeof b.password === "string" && (await bcrypt.compare(b.password, admin.hash));
          if (!ok) return err(res, 401, "Invalid username or password");
          const token = jwt.sign({ sub: admin.username, pwv: admin.pwv }, JWT_SECRET, { expiresIn: "7d" });
          return send(res, 200, { token, username: admin.username }, NO_STORE);
        }
        if (parts[1] === "change-password") {
          const admin = await requireAdmin(req);
          if (!admin) return err(res, 403, "Forbidden");
          const b = await readBody(req);
          if (typeof b.newPassword !== "string" || b.newPassword.length < 8) return err(res, 400, "Password must be at least 8 characters");
          if (!(await bcrypt.compare(String(b.currentPassword || ""), admin.hash))) return err(res, 400, "Current password is wrong");
          const hash = await bcrypt.hash(b.newPassword, 10);
          const updated = await update("admin", initAdmin, (d) => { d.hash = hash; d.pwv = (d.pwv || 1) + 1; return d; });
          // Old tokens stop working; hand back a fresh one so the admin stays logged in.
          const token = jwt.sign({ sub: updated.username, pwv: updated.pwv }, JWT_SECRET, { expiresIn: "7d" });
          return send(res, 200, { token, username: updated.username }, NO_STORE);
        }
        return err(res, 404, "Not found");
      }

      default:
        return err(res, 404, "Not found");
    }
  } catch (e) {
    if (e instanceof SyntaxError) return err(res, 400, "Invalid JSON");
    if (e.status) return err(res, e.status, e.message);
    console.error(e);
    return err(res, 500, "Server error");
  }
};
