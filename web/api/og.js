// Automatic share images for every scholarship and news item, drawn with headless Chromium.
//   /og/scholarship/80.jpg       → 1200×630 link-preview cover (WhatsApp, Facebook, Telegram…)
//   /og/scholarship/80-post.jpg  → 1080×1350 poster to post as a picture
//   /og/news/12.jpg              → news cover
// The URL carries ?v=<hash of the drawn fields>, so the CDN keeps each version for a year
// and an edited scholarship gets a new image automatically.
let mods = null;
const loadMods = async () => (mods ||= Promise.all([import("@sparticuz/chromium"), import("puppeteer-core")]).then(([c, p]) => ({ chromium: c.default || c, puppeteer: p.default || p })));
const { countryInfo, isDesignedImage, cardVersion, stripEmoji, lines, clip, DEGREES, COVERAGE } = require("../lib/cardmeta");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DEG_EN = { Bachelor: "BACHELOR", Master: "MASTER'S", PhD: "PHD", Diploma: "DIPLOMA", Training: "TRAINING" };
const COV_EN = { "Fully Funded": "FULLY FUNDED", Partial: "PARTIAL FUNDING" };
const dateAr = (d, weekday) => new Date(d + (d.length <= 10 ? "T12:00:00Z" : "")).toLocaleDateString("ar-EG-u-nu-latn", { ...(weekday ? { weekday: "long" } : {}), day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const fail = (res, status, message) => { res.statusCode = status; res.setHeader("Content-Type", "text/plain; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); res.end(message); };

function scholarshipCard(s, origin) {
  const ci = countryInfo(s.country);
  const today = new Date().toISOString().slice(0, 10);
  const closed = s.deadline && s.deadline < today;
  const status = stripEmoji(s.status);
  const pill = closed ? { text: "انتهى التقديم", tone: "red" } : { text: status || (s.deadline ? "التقديم مفتوح" : "فرصة جديدة"), tone: /انته|مغلق|أغلق/.test(status) ? "red" : /آخر|قريب|تبقى|ينتهي/.test(status) ? "amber" : "green" };
  const photo = /^https:\/\//i.test(s.imageUrl || "") && !isDesignedImage(s.imageUrl) ? s.imageUrl : null;
  const chips = [];
  if (s.coverageType && COVERAGE[s.coverageType]) chips.push({ t: COVERAGE[s.coverageType], g: true });
  if (DEGREES[s.degreeLevel]) chips.push({ t: DEGREES[s.degreeLevel] });
  if (s.country) chips.push({ t: clip(stripEmoji(s.country), 22) });
  lines(s.majors).slice(0, 2).forEach((m) => chips.push({ t: clip(stripEmoji(m), 26) }));
  const en = [DEG_EN[s.degreeLevel], COV_EN[s.coverageType], "SCHOLARSHIP"].filter(Boolean).join(" · ");
  const list = [...lines(s.benefits).slice(0, 3), ...lines(s.criteria).slice(0, 2)].map((x) => clip(stripEmoji(x), 58)).filter(Boolean).slice(0, 5);
  return {
    pill, title: stripEmoji(s.title), en, chips,
    sub: s.university ? clip(stripEmoji(s.university), 80) : "",
    emblem: { photo, flag: ci && ci.iso !== "eu" ? `https://flagcdn.com/w640/${ci.iso}.png` : ci ? "https://flagcdn.com/w640/eu.png" : null, cap: ci ? ci.en.toUpperCase() : "SCHOLARSHIP" },
    deadline: s.deadline ? `آخر موعد: ${dateAr(s.deadline, true)}` : "الموعد حسب الموقع الرسمي",
    list, link: `minahgaza.org/scholarship/${s.id}`, logo: origin + "/logo-mark.png",
  };
}

function newsCard(n, origin) {
  return {
    pill: n.urgent ? { text: "خبر عاجل", tone: "red" } : { text: "خبر جديد", tone: "green" },
    title: stripEmoji(n.title), en: n.urgent ? "BREAKING NEWS" : "SCHOLARSHIP NEWS", chips: [],
    sub: clip(stripEmoji(n.body), 150),
    emblem: { photo: null, flag: null, cap: "MINAH PLUS NEWS" },
    deadline: n.publishedAt ? dateAr(n.publishedAt.slice(0, 10)) : "",
    list: [], link: `minahgaza.org/news/${n.id}`, logo: origin + "/logo-mark.png",
  };
}

function html(c, post) {
  const W = post ? 1080 : 1200, H = post ? 1350 : 630;
  const emb = c.emblem.photo || c.emblem.flag;
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@700;800;900&family=Tajawal:wght@500;700;800&family=Cinzel:wght@700;900&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${W}px;height:${H}px;overflow:hidden}
.c{position:relative;width:${W}px;height:${H}px;overflow:hidden;color:#fff;font-family:Cairo,Tajawal,sans-serif;
background:radial-gradient(60% 80% at 100% 0%,rgba(212,175,55,.28),transparent 60%),radial-gradient(60% 80% at 0% 100%,rgba(0,122,61,.42),transparent 65%),radial-gradient(70% 90% at 60% 20%,#173a78 0%,#0A1F44 50%,#040c1d 100%)}
.c::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(212,175,55,.16) 1.5px,transparent 1.5px);background-size:38px 38px;-webkit-mask-image:radial-gradient(ellipse at 60% 30%,#000 10%,transparent 72%)}
.frame{position:absolute;inset:22px;border:2px solid rgba(212,175,55,.5);border-radius:32px;z-index:1}
.z{position:relative;z-index:2}
.stripe{position:absolute;left:0;right:0;bottom:0;height:10px;z-index:3;display:flex}.stripe i{flex:1}
.brand{display:flex;align-items:center;gap:14px}
.brand img{width:60px;height:60px;border-radius:50%;box-shadow:0 0 0 3px rgba(212,175,55,.6),0 8px 24px rgba(0,0,0,.4)}
.brand b{display:block;font:900 24px Cinzel,serif;letter-spacing:3px;color:#E9C766;direction:ltr;line-height:1.1}
.brand small{font:800 16px Cairo;color:#e9edf5;opacity:.85}
.pill{display:inline-flex;align-items:center;gap:10px;padding:7px 20px;border-radius:99px;font:800 21px Cairo}
.pill i{width:12px;height:12px;border-radius:50%}
.pill.green{color:#d9ffe9;background:rgba(46,232,138,.14);border:1.5px solid rgba(46,232,138,.55)}.pill.green i{background:#2ee88a;box-shadow:0 0 0 6px rgba(46,232,138,.25)}
.pill.amber{color:#fff1c9;background:rgba(255,190,60,.16);border:1.5px solid rgba(255,190,60,.6)}.pill.amber i{background:#ffbe3c;box-shadow:0 0 0 6px rgba(255,190,60,.25)}
.pill.red{color:#ffe3e6;background:rgba(230,57,70,.2);border:1.5px solid rgba(255,120,130,.6)}.pill.red i{background:#ff4d5e;box-shadow:0 0 0 6px rgba(255,77,94,.25)}
h1{font:900 60px/1.25 Cairo;letter-spacing:-.3px;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.35)}
.en{font:800 22px Cinzel,serif;letter-spacing:2.5px;color:#F3E3B0;direction:ltr;text-align:right}
.sub{font:700 22px/1.5 Tajawal;color:#dfe6f3;opacity:.92}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chips span{padding:7px 16px;border-radius:14px;font:800 19px Cairo;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2)}
.chips span.g{color:#2b1d00;background:linear-gradient(135deg,#f8e49a,#D4AF37 55%,#b8901f);border:0}
.dl{white-space:nowrap;display:inline-flex;align-items:center;gap:12px;padding:10px 22px;border-radius:16px;font:800 22px Cairo;background:rgba(206,41,57,.22);border:1.5px solid rgba(255,120,130,.6);color:#ffe3e6}
.dl svg{width:24px;height:24px}
.url{font:800 21px Tajawal;color:#F3E3B0;direction:ltr;letter-spacing:.5px}
.emb{position:absolute;border-radius:50%;padding:11px;background:conic-gradient(from 0deg,#D4AF37,#fff3c4,#b8901f,#f8e49a,#D4AF37);box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 80px rgba(212,175,55,.25)}
.emb .in{width:100%;height:100%;border-radius:50%;overflow:hidden;position:relative;background:#0A1F44;display:grid;place-items:center}
.emb .in img.ph{width:100%;height:100%;object-fit:cover}
.emb .in img.lg{width:62%;height:62%;border-radius:50%}
.emb .in::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 35% 25%,rgba(255,255,255,.35),transparent 45%),radial-gradient(circle at 60% 85%,rgba(0,0,0,.3),transparent 55%)}
.emb .cap{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;padding:7px 20px;border-radius:99px;background:#0A1F44;border:2px solid #D4AF37;font:900 19px Cinzel,serif;letter-spacing:2.5px;color:#F3E3B0;max-width:330px;overflow:hidden;text-overflow:ellipsis}
#og .emb{width:290px;height:290px;left:84px;top:150px}#og .emb .cap{bottom:-20px}
#og .main{position:absolute;right:72px;top:54px;width:735px;display:flex;flex-direction:column;gap:14px;align-items:flex-start}
#og .foot{position:absolute;right:72px;left:72px;bottom:44px;display:flex;justify-content:space-between;align-items:center}
#post .main{position:absolute;right:76px;left:76px;top:76px;display:flex;flex-direction:column;gap:20px;align-items:flex-start}
#post h1{font-size:72px}#post .en{font-size:28px}
#post .emb{width:300px;height:300px;left:76px}
#post .emb .cap{bottom:-22px}
#post .list{position:absolute;right:76px;display:flex;flex-direction:column;gap:12px}
#post .list div{display:flex;gap:14px;align-items:center;padding:12px 16px;border-radius:18px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);font:800 22px/1.4 Cairo}
#post .list b{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#f8e49a,#D4AF37);color:#2b1d00;font:900 21px Cairo}
#post .foot{position:absolute;right:76px;left:76px;bottom:62px;display:flex;justify-content:space-between;align-items:center;gap:16px}
#post .cta{white-space:nowrap;padding:14px 24px;border-radius:18px;font:900 24px Cairo;color:#2b1d00;background:linear-gradient(135deg,#f8e49a,#D4AF37 55%,#b8901f);box-shadow:0 14px 40px rgba(212,175,55,.35)}
</style></head><body>
<div class="c" id="${post ? "post" : "og"}">
  <div class="frame"></div>
  <div class="stripe"><i style="background:#000"></i><i style="background:#fff"></i><i style="background:#007A3D"></i><i style="background:#CE1126"></i></div>
  <div class="main z">
    <div class="brand"><img src="${esc(c.logo)}"><div><b>MINAH PLUS</b><small>منح بلس · minahgaza.org</small></div></div>
    <span class="pill ${c.pill.tone}"><i></i>${esc(c.pill.text)}</span>
    <h1 id="t">${esc(c.title)}</h1>
    <div class="en">${esc(c.en)}</div>
    ${c.sub ? `<div class="sub" id="sub">${esc(c.sub)}</div>` : ""}
    ${c.chips.length ? `<div class="chips" id="chips">${c.chips.map((x) => `<span${x.g ? ' class="g"' : ""}>${esc(x.t)}</span>`).join("")}</div>` : ""}
  </div>
  <div class="emb z" id="emb"><div class="in">${emb ? `<img class="ph" src="${esc(emb)}" onerror="this.className='lg';this.src='${esc(c.logo)}'">` : `<img class="lg" src="${esc(c.logo)}">`}</div><div class="cap">${esc(c.emblem.cap)}</div></div>
  ${post && c.list.length ? `<div class="list z" id="list">${c.list.map((x, i) => `<div><b>${i + 1}</b>${esc(x)}</div>`).join("")}</div>` : ""}
  <div class="foot z">
    ${post ? `<span class="cta">التفاصيل والتقديم ← minahgaza.org</span>` : `<span class="url">${esc(c.link)}</span>`}
    ${c.deadline ? `<span class="dl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>${esc(c.deadline)}</span>` : ""}
  </div>
</div>
<script>
// Shrink the title until everything fits above the footer.
window.fit = function () {
  var post = ${post ? "true" : "false"}, main = document.querySelector(".main"), t = document.getElementById("t");
  var foot = document.querySelector(".foot").getBoundingClientRect().top;
  var limit = function () { return post ? ${H} - 560 : foot - 20; };
  var size = post ? 72 : 60, min = post ? 40 : 34;
  var bottom = function () { return main.getBoundingClientRect().bottom; };
  var sub = document.getElementById("sub"), chips = document.getElementById("chips");
  if (!post) { var emb = document.getElementById("emb"); main.style.width = "735px"; }
  while (bottom() > limit() && size > min) { size -= 2; t.style.fontSize = size + "px"; }
  if (bottom() > limit() && sub) { sub.remove(); }
  while (bottom() > limit() && size > 28) { size -= 2; t.style.fontSize = size + "px"; }
  if (bottom() > limit() && chips) chips.remove();
  if (post) {
    var top = bottom() + 40, list = document.getElementById("list"), emb2 = document.getElementById("emb");
    emb2.style.top = (top + 10) + "px";
    if (list) { list.style.top = top + "px"; list.style.left = "420px";
      var max = document.querySelector(".foot").getBoundingClientRect().top - 30;
      while (list.getBoundingClientRect().bottom > max && list.children.length > 1) list.lastElementChild.remove(); }
  }
};
</script>
</body></html>`;
}

module.exports = async (req, res) => {
  const u = new URL(req.url, "http://x");
  const kind = u.searchParams.get("kind") === "news" ? "news" : "scholarship";
  const m = String(u.searchParams.get("file") || "").match(/^(\d+)(-post)?(?:\.jpg)?$/);
  if (!m) return fail(res, 404, "Not found");
  const id = m[1], post = !!m[2];
  const origin = process.env.PDF_ORIGIN || "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  let browser;
  try {
    const r = await fetch(`${origin}/api/${kind === "news" ? "announcements" : "scholarships"}/${id}`);
    if (!r.ok) return fail(res, 404, "Not found");
    const item = await r.json();
    if (!item || item.id == null) return fail(res, 404, "Not found");
    const card = kind === "news" ? newsCard(item, origin) : scholarshipCard(item, origin);

    const { chromium, puppeteer } = await loadMods();
    const W = post ? 1080 : 1200, H = post ? 1350 : 630;
    browser = await puppeteer.launch({
      args: chromium.args, executablePath: process.env.CHROME_PATH || (await chromium.executablePath()),
      headless: true, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
    });
    const page = await browser.newPage();
    await page.setContent(html(card, post), { waitUntil: "networkidle0", timeout: 20000 }).catch(() => {});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.complete || new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 4000); })));
      window.fit();
    });
    const jpg = await page.screenshot({ type: "jpeg", quality: 88 });
    const current = u.searchParams.get("v") === cardVersion(kind, item);
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/jpeg");
    // Versioned URL → keep for a year at the CDN; unversioned/old → refresh often.
    res.setHeader("Cache-Control", current ? "public, max-age=86400, s-maxage=31536000, immutable" : "public, max-age=300, s-maxage=600");
    console.log("og ok", kind, id, post ? "post" : "og", Buffer.byteLength(jpg));
    res.end(Buffer.from(jpg));
  } catch (e) {
    console.error("og failed", kind, id, e && e.message);
    if (!res.headersSent) { res.statusCode = 302; res.setHeader("Location", "/share.jpg?v=2"); res.setHeader("Cache-Control", "no-store"); res.end(); }
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
};
