// Local preview: node dev-server.js  (data is kept in ./.local-data)
process.env.LOCAL_STORE_DIR = process.env.LOCAL_STORE_DIR || __dirname + "/.local-data";
process.env.JWT_SECRET = process.env.JWT_SECRET || "local-dev-secret";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin12345";
const http = require("http"), fs = require("fs"), path = require("path");
const api = require("./api/index.js");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) return api(req, res);
  let f = path.join(__dirname, "public", decodeURIComponent(req.url.split("?")[0]));
  if (f.endsWith("/")) f += "index.html";
  if (!f.startsWith(path.join(__dirname, "public")) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("Content-Type", types[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log("http://localhost:" + (process.env.PORT || 3000)));
