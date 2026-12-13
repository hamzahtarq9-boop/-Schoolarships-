// Server-rendered <head> tags for each page, so Google and link previews
// (WhatsApp, Telegram, Facebook…) see the right title, description and image.
const fs = require("fs");
const card = require("./cardmeta");
const path = require("path");

const SITE_URL = (process.env.SITE_URL || "https://minahgaza.org").replace(/\/$/, "");
const SITE_NAME = "منح بلس | MinahPlus";
// Image shown in link previews (WhatsApp, Telegram, Facebook…), 1200×630.
const DEFAULT_IMAGE = process.env.SHARE_IMAGE_URL || `${SITE_URL}/share.jpg?v=2`;

const DEGREES = { Bachelor: "البكالوريوس", Master: "الماجستير", PhD: "الدكتوراه", Diploma: "الدبلوم", Training: "التدريب" };
const COVERAGE = { "Fully Funded": "ممولة بالكامل", Partial: "ممولة جزئياً" };

// Static pages: title, description, and whether search engines should index them.
const PAGES = {
  scholarships: { path: "/scholarships", title: "جميع المنح الدراسية المتاحة الآن لطلاب غزة والتوجيهي", desc: "ابحث وفلتر المنح الدراسية حسب الدولة والمرحلة ونوع التمويل — بكالوريوس، ماجستير، دكتوراه — مع عدّاد مباشر لآخر موعد لكل منحة." },
  services: { path: "/services", title: "خدماتنا: سيرة ذاتية احترافية، رسالة دافع، تعهد لغة", desc: "جهّز ملف التقديم على المنح باحتراف: سيرة ذاتية أكاديمية و Europass، رسالة دافع مخصصة، وتعهد لغة بالصيغة الرسمية — مع تعديلات مجانية." },
  news: { path: "/news", title: "أخبار المنح الدراسية ومواعيد التقديم", desc: "آخر الإعلانات والتحديثات حول المنح الدراسية ومواعيد التقديم لطلاب فلسطين والتوجيهي." },
  certificate: { path: "/certificate", title: "شهادة التوجيهي وكشف الدرجات من وزارة التربية والتعليم مجاناً", desc: "اطلب نسخة إلكترونية مصدقة من كشف درجات الثانوية العامة (التوجيهي) وشهادة الكرتون بالاسم الإنجليزي مطابق لجواز سفرك — مجاناً لأعضاء منح بلس، والطلب يصل للوزارة باسمك." },
  giveaway: { path: "/giveaway", title: "سحب منح بلس الكبير 🎁 — CV احترافي ورسالة دافع وتعهد لغة", desc: "ادخل السحب مجاناً على موقع منح بلس: الفائز الأول سيرة ذاتية احترافية ورسالة دافع وتعهد لغة، والثاني سيرة ذاتية ورسالة دافع، والثالث سيرة ذاتية." },
  verify: { path: "/verify", title: "التحقق من شهادات التطوع — منح بلس ✅", desc: "تحقّق من صحة شهادة تطوع صادرة عن منح بلس | MinahPlus: أدخل رقم الشهادة أو امسح رمز QR لتظهر بيانات المتطوع وحالة الشهادة مباشرة من سجلاتنا الرسمية.", image: "/share-team.jpg" },
  join: { path: "/join", title: "فريق منح بلس 🤝 — التطوع متوقف مؤقتاً", desc: "تم الاكتفاء بعدد المتطوعين في فريق منح بلس حالياً. أي فرصة تطوع جديدة بننشرها على قنواتنا المعتمدة: الموقع وقناة الواتساب والتيليجرام والإنستغرام.", image: "/share-team.jpg" },
  team: { path: "/team", title: "فريق منح بلس 💚 — الإدارة والمتطوعين", desc: "تعرّف على فريق منح بلس: شباب وصبايا من غزة وفلسطين من تخصصات الطب والهندسة والصيدلة والتغذية والترجمة، اجتمعوا على هدف واحد: نوصّل كل طالب لمنحته.", image: "/share-team.jpg" },
  checklist: { path: "/checklist", title: "جهّز ملفك: قائمة التحقق لتجهيز أوراق المنح الدراسية", desc: "أداة تفاعلية مجانية: علّم الأوراق اللي جهزتها للمنحة (جواز، كشف علامات، CV، رسالة دافع، توصيات، شهادة لغة) وشوف نسبة جاهزية ملفك — للتوجيهي والماجستير." },
  faq: { path: "/faq", title: "الأسئلة الشائعة عن المنح الدراسية", desc: "إجابات مبسطة: شو يعني منحة ممولة بالكامل؟ الفرق بين Motivation Letter و Cover Letter، الأوراق المطلوبة، تعهد اللغة، وكيف تستعد للآيلتس والمقابلة." },
  about: { path: "/about", title: "من نحن", desc: "منح بلس منصة مجانية تساعد طلاب التوجيهي والخريجين في غزة وفلسطين والوطن العربي في الوصول إلى المنح الدراسية الموثوقة." },
  privacy: { path: "/privacy", title: "سياسة الخصوصية وشروط الاستخدام", desc: "كيف يتعامل موقع منح بلس مع بياناتك: ما نجمعه، كيف نستخدمه، وكيف تحذف حسابك. وشروط استخدام الموقع." },
  contact: { path: "/contact", title: "تواصل معنا", desc: "عندك سؤال أو تعرف منحة نضيفها؟ تواصل معنا عبر الموقع أو الواتساب أو التليجرام." },
  login: { path: "/login", title: "تسجيل الدخول", noindex: true },
  register: { path: "/register", title: "إنشاء حساب مجاني", noindex: true },
  account: { path: "/account", title: "حسابي", noindex: true },
  admin: { path: "/admin", title: "لوحة التحكم", noindex: true },
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const lines = (s) => String(s || "").split(/\n|•/).map((x) => x.trim().replace(/^[-–*]\s*/, "")).filter(Boolean);
const fmtDate = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

let template;
function getTemplate() {
  if (!template) template = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");
  return template;
}

function headTags({ title, desc, url, image, type = "website", noindex, extra }) {
  const full = title ? `${title} | منح بلس` : "منح بلس | MinahPlus — منح دراسية لطلاب غزة وفلسطين";
  return [
    `<title>${esc(full)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}">`,
    `<meta property="og:locale" content="ar_AR">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:title" content="${esc(title || "منح بلس | MinahPlus 🎓 طريقك لجامعات العالم")}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:image:secure_url" content="${esc(image)}">`,
    `<meta property="og:image:alt" content="${esc(title || SITE_NAME)}">`,
    image === DEFAULT_IMAGE || /\/share-[\w-]+\.jpg$/.test(image) || image.includes("/og/") ? `<meta property="og:image:type" content="image/jpeg">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">` : "",
    `<meta name="twitter:card" content="summary_large_image">`,
    extra,
  ].filter(Boolean).join("\n  ");
}

function scholarshipDesc(s) {
  const parts = [];
  const cov = COVERAGE[s.coverageType], deg = DEGREES[s.degreeLevel];
  parts.push(`منحة ${cov || "دراسية"}${deg ? ` لمرحلة ${deg}` : ""}${s.country ? ` في ${s.country}` : ""}.`);
  parts.push(s.deadline ? `⏳ آخر موعد للتقديم: ${fmtDate(s.deadline)}.` : "📅 الموعد يُعلن على الموقع الرسمي.");
  const b = lines(s.benefits).slice(0, 3);
  if (b.length) parts.push(`المزايا: ${b.join("، ")}.`);
  return clip(parts.join(" "), 230);
}

// Structured data so search engines understand the page: breadcrumbs + an article about the scholarship.
function scholarshipJsonLd(s, pageUrl, image) {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "منح بلس", item: SITE_URL + "/" },
        { "@type": "ListItem", position: 2, name: "المنح الدراسية", item: SITE_URL + "/scholarships" },
        { "@type": "ListItem", position: 3, name: s.title, item: pageUrl },
      ] },
      { "@type": "Article", "@id": pageUrl + "#article", headline: clip(s.seoTitle || card.autoSeoTitle(s), 110), description: s.seoDesc || card.autoSeoDesc(s, fmtDate),
        image: [image], inLanguage: "ar", mainEntityOfPage: pageUrl,
        datePublished: s.createdAt || undefined, dateModified: s.updatedAt || s.createdAt || undefined,
        author: { "@id": SITE_URL + "/#org" }, publisher: { "@type": "Organization", "@id": SITE_URL + "/#org", name: "منح بلس", url: SITE_URL + "/", logo: { "@type": "ImageObject", url: SITE_URL + "/icon-512.png" } },
        about: { "@type": "MonetaryGrant", name: s.title, ...(s.university ? { funder: { "@type": "Organization", name: s.university } } : {}), ...(s.applyUrl ? { url: s.applyUrl } : {}) },
        ...(s.deadline ? { expires: s.deadline } : {}) },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}

// Plain HTML that crawlers can read before the app script runs (the app replaces it).
function scholarshipBody(s) {
  const li = (arr) => arr.map((x) => `<li>${esc(x)}</li>`).join("");
  return `<article class="container" style="padding:40px 0">
      <h1>${esc(s.title)}</h1>
      <p>${esc(scholarshipDesc(s))}</p>
      ${s.university ? `<p>الجهة: ${esc(s.university)}</p>` : ""}
      ${lines(s.criteria).length ? `<h2>شروط التقديم</h2><ul>${li(lines(s.criteria))}</ul>` : ""}
      ${lines(s.benefits).length ? `<h2>مزايا المنحة</h2><ul>${li(lines(s.benefits))}</ul>` : ""}
      ${lines(s.majors).length ? `<h2>التخصصات المتاحة</h2><ul>${li(lines(s.majors))}</ul>` : ""}
      ${lines(s.language).length ? `<h2>شروط اللغة</h2><ul>${li(lines(s.language))}</ul>` : ""}
      ${lines(s.documents).length ? `<h2>الأوراق المطلوبة</h2><ul>${li(lines(s.documents))}</ul>` : ""}
      ${lines(s.steps).length ? `<h2>طريقة التقديم</h2><ol>${li(lines(s.steps))}</ol>` : ""}
      ${s.notes ? `<p>${esc(s.notes)}</p>` : ""}
    </article>`;
}

// Returns { status, html } for a page request.
function renderPage({ page, scholarship, id, news }) {
  let meta, body = "", status = 200;
  if (news != null) {
    if (news) {
      meta = {
        title: `${news.urgent ? "🔴 " : "📰 "}${news.title}`,
        desc: clip(news.body, 230) || PAGES.news.desc,
        url: `${SITE_URL}/news/${news.id}`,
        // Our own 1200x630 news images are /share-<name>.jpg files.
        image: news.image ? (news.image.startsWith("/") ? SITE_URL + news.image : news.image) : card.cardUrl(SITE_URL, "news", news),
        type: "article",
      };
      body = `<article class="container" style="padding:40px 0"><h1>${esc(news.title)}</h1><p style="white-space:pre-line">${esc(news.body)}</p></article>`;
    } else {
      status = 404;
      meta = { title: "الخبر غير موجود", desc: "هذا الخبر غير موجود أو تم حذفه.", url: SITE_URL + "/news", image: DEFAULT_IMAGE, noindex: true };
    }
  } else if (id != null) {
    if (scholarship) {
      // Hand-written SEO text wins; otherwise it is built automatically from the scholarship.
      const t = scholarship.seoTitle || card.autoSeoTitle(scholarship);
      const pageUrl = `${SITE_URL}/scholarship/${scholarship.id}`;
      // Hand-designed /share-*.jpg wins; otherwise an automatic branded cover (/og/scholarship/ID.jpg).
      const image = card.isDesignedImage(scholarship.imageUrl) && /^https:\/\//i.test(scholarship.imageUrl) ? scholarship.imageUrl : card.cardUrl(SITE_URL, "scholarship", scholarship);
      meta = {
        title: `🎓 ${t}`,
        desc: scholarship.seoDesc || card.autoSeoDesc(scholarship, fmtDate),
        url: pageUrl,
        image,
        type: "article",
        extra: scholarshipJsonLd(scholarship, pageUrl, image),
      };
      body = scholarshipBody(scholarship);
    } else {
      status = 404;
      meta = { title: "المنحة غير موجودة", desc: "هذه المنحة غير موجودة أو تم حذفها.", url: SITE_URL + "/scholarships", image: DEFAULT_IMAGE, noindex: true };
    }
  } else {
    const p = PAGES[page];
    meta = { title: p.title, desc: p.desc || PAGES.scholarships.desc, url: SITE_URL + p.path, image: p.image ? SITE_URL + p.image : DEFAULT_IMAGE, noindex: p.noindex };
    if (page === "faq") { meta.extra = faqJsonLd(); body = faqBody(); }
    if (page === "privacy") body = `<article class="container" style="padding:40px 0"><h1>${esc(p.title)}</h1>${require("../public/legal.js").html}</article>`;
  }
  let html = getTemplate().replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, `<!--SEO-->\n  ${headTags(meta)}\n  <!--/SEO-->`);
  if (body) html = html.replace('<main id="app"></main>', `<main id="app">${body}</main>`);
  return { status, html };
}

// ---------- FAQ (content lives in public/faq-data.js, shared with the browser) ----------
let faqData;
const getFaq = () => (faqData ||= require("../public/faq-data.js"));
const plain = (html) => String(html).replace(/<li>/g, "• ").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
function faqJsonLd() {
  const ld = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: getFaq().flatMap((c) => c.items).map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: plain(it.a) } })),
  };
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}
function faqBody() {
  return `<article class="container" style="padding:40px 0"><h1>الأسئلة الشائعة</h1>${getFaq().map((c) =>
    `<h2>${esc(c.title)}</h2>${c.items.map((it) => `<h3>${esc(it.q)}</h3><div>${it.a}</div>`).join("")}`).join("")}</article>`;
}

function sitemap(content) {
  const today = new Date().toISOString().slice(0, 10);
  const day = (d) => (d ? String(d).slice(0, 10) : today);
  const urls = [
    { loc: "/", lastmod: today, priority: "1.0", changefreq: "daily" },
    { loc: "/scholarships", lastmod: today, priority: "0.9", changefreq: "daily" },
    { loc: "/services", lastmod: today, priority: "0.8", changefreq: "weekly" },
    { loc: "/news", lastmod: today, priority: "0.6", changefreq: "daily" },
    { loc: "/checklist", lastmod: today, priority: "0.7", changefreq: "monthly" },
    { loc: "/faq", lastmod: today, priority: "0.6", changefreq: "monthly" },
    { loc: "/team", lastmod: today, priority: "0.5", changefreq: "monthly" },
    { loc: "/about", lastmod: today, priority: "0.3", changefreq: "monthly" },
    { loc: "/contact", lastmod: today, priority: "0.3", changefreq: "monthly" },
    { loc: "/privacy", lastmod: today, priority: "0.2", changefreq: "yearly" },
    ...content.scholarships.map((s) => ({ loc: `/scholarship/${s.id}`, lastmod: day(s.updatedAt || s.createdAt), priority: "0.8", changefreq: "weekly" })),
    ...content.scholarships.filter((s) => s.guideUrl).map((s) => ({ loc: s.guideUrl, lastmod: day(s.updatedAt || s.createdAt), priority: "0.7", changefreq: "monthly" })),
    ...(content.announcements || []).map((a) => ({ loc: `/news/${a.id}`, lastmod: day(a.publishedAt), priority: "0.5", changefreq: "monthly" })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE_URL}${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}
</urlset>
`;
}

module.exports = { PAGES, renderPage, sitemap, SITE_URL };
