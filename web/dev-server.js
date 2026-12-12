// Local preview: node dev-server.js  (data is kept in ./.local-data)
// Mirrors the rewrites in vercel.json.
process.env.LOCAL_STORE_DIR = process.env.LOCAL_STORE_DIR || __dirname + "/.local-data";
process.env.JWT_SECRET = process.env.JWT_SECRET || "local-dev-secret";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin12345";
const http = require("http"), fs = require("fs"), path = require("path");
const api = require("./api/index.js");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".txt": "text/plain", ".xml": "application/xml" };
const PAGES = /^\/(scholarships|services|certificate|join|team|verify|checklist|giveaway|news|faq|about|contact|privacy|login|register|account|admin)$/;
http.createServer((req, res) => {
  const [p, qs] = req.url.split("?");
  const toApi = (q) => { req.url = "/api/index?" + q + (qs ? "&" + qs : ""); return api(req, res); };
  const pm = p.match(/^\/api\/volcert\/([^/]+)\/pdf$/);
  if (pm) { req.url = "/api/certpdf?serial=" + encodeURIComponent(pm[1]); return require("./api/certpdf.js")(req, res); }
  const om = p.match(/^\/og\/(scholarship|news)\/([^/]+)$/);
  if (om) { req.url = "/api/og?kind=" + om[1] + "&file=" + encodeURIComponent(om[2]) + (qs ? "&" + qs : ""); return require("./api/og.js")(req, res); }
  if (p.startsWith("/api/")) return api(req, res);
  if (p === "/sitemap.xml") return toApi("__p=sitemap");
  let m = p.match(/^\/scholarship\/([^/]+)$/);
  if (m) return toApi("__p=page&id=" + encodeURIComponent(m[1]));
  m = p.match(/^\/news\/([^/]+)$/);
  if (m) return toApi("__p=page&news=" + encodeURIComponent(m[1]));
  if (/^\/verify\/[^/]+$/.test(p)) return toApi("__p=page&page=verify");
  m = p.match(PAGES);
  if (m) return toApi("__p=page&page=" + m[1]);
  let f = path.join(__dirname, "public", decodeURIComponent(p));
  if (f.endsWith("/")) f += "index.html";
  if (!f.startsWith(path.join(__dirname, "public")) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("Content-Type", types[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log("http://localhost:" + (process.env.PORT || 3000)));
