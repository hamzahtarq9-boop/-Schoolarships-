(() => {
  const CFG = window.APP_CONFIG || {};
  const API = (CFG.API_BASE || "/api").replace(/\/$/, "");
  const SITE = CFG.SITE_NAME || "منح بلس";
  const app = document.getElementById("app");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Real URLs (/scholarship/1) instead of #/ so Google and link previews see each page.
  const go = (url, replace) => { history[replace ? "replaceState" : "pushState"](null, "", url); route(); };
  const here = () => location.pathname + location.search;

  // ---------- Labels ----------
  const DEGREES = { Bachelor: "بكالوريوس", Master: "ماجستير", PhD: "دكتوراه", Diploma: "دبلوم", Training: "تدريب / دورات" };
  const COVERAGE = { "Fully Funded": "ممولة بالكامل", Partial: "ممولة جزئياً" };
  const FLAGS = { "تركيا": "🇹🇷", "إستونيا": "🇪🇪", "سنغافورة": "🇸🇬", "ألمانيا": "🇩🇪", "بريطانيا": "🇬🇧", "المجر": "🇭🇺", "اليابان": "🇯🇵", "ماليزيا": "🇲🇾", "أمريكا": "🇺🇸", "كندا": "🇨🇦", "فرنسا": "🇫🇷", "الصين": "🇨🇳", "روسيا": "🇷🇺", "أستراليا": "🇦🇺", "كوريا الجنوبية": "🇰🇷", "إيطاليا": "🇮🇹", "هولندا": "🇳🇱", "السويد": "🇸🇪", "قطر": "🇶🇦", "السعودية": "🇸🇦", "الإمارات": "🇦🇪", "مصر": "🇪🇬", "الأردن": "🇯🇴", "فلسطين": "🇵🇸", "رومانيا": "🇷🇴", "بولندا": "🇵🇱", "بروناي": "🇧🇳", "إيرلندا": "🇮🇪", "بلجيكا": "🇧🇪", "النمسا": "🇦🇹", "إسبانيا": "🇪🇸", "الكويت": "🇰🇼", "عُمان": "🇴🇲", "المغرب": "🇲🇦", "تونس": "🇹🇳", "الجزائر": "🇩🇿", "أوروبا": "🇪🇺", "بنغلادش": "🇧🇩", "دولي": "🌍" };

  // ---------- Helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");
  const lines = (s) => String(s || "").split(/\n|•/).map((x) => x.trim().replace(/^[-–*]\s*/, "")).filter(Boolean);
  const endOf = (d) => new Date(d + "T23:59:59");
  const daysLeft = (d) => (d ? Math.ceil((endOf(d) - new Date()) / 86400000) : null);
  const I18N = window.I18N || { lang: "ar", locale: "ar-EG", t: (x) => x };
  const LOCALE = I18N.locale;
  const LQ = I18N.lang === "ar" ? "" : "lang=" + I18N.lang;
  const withLang = (list) => { (Array.isArray(list) ? list : [list]).forEach((s) => s && s.countryAr && FLAGS[s.countryAr] && (FLAGS[s.country] = FLAGS[s.countryAr])); return list; };
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(LOCALE, { year: "numeric", month: "long", day: "numeric" }) : "—");
  const flagOf = (c) => FLAGS[c] || "🎓";
  const toast = (msg, ms = 2800) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms); };
  const adminToken = () => localStorage.getItem("adminToken");
  const userToken = () => localStorage.getItem("userToken");
  const skeleton = (n = 6) => `<div class="container" style="padding:40px 0"><div class="grid">${Array.from({ length: n }, () => `<div class="skel"><div class="s" style="height:140px;border-radius:0"></div><div style="padding:18px;display:grid;gap:10px"><div class="s" style="height:14px;width:60%"></div><div class="s" style="height:20px"></div><div class="s" style="height:14px;width:40%"></div><div class="s" style="height:46px"></div></div></div>`).join("")}</div></div>`;

  async function api(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    const tok = opts.auth ? adminToken() : opts.user ? userToken() : null;
    if (tok) headers.Authorization = "Bearer " + tok;
    const res = await fetch(API + path, { ...opts, headers });
    if (!res.ok) {
      if (opts.auth && (res.status === 401 || res.status === 403)) {
        const data = await res.json().catch(() => ({}));
        if (data.noPerm) throw Object.assign(new Error("noperm"), { status: 403, data });
        localStorage.removeItem("adminToken"); throw Object.assign(new Error("unauthorized"), { status: res.status });
      }
      if (opts.user && res.status === 401) { setUser(null); throw Object.assign(new Error("unauthorized"), { status: 401 }); }
      const data = await res.json().catch(() => ({}));
      throw Object.assign(new Error("HTTP " + res.status), { status: res.status, data });
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // ---------- Data ----------
  const store = { scholarships: null, news: null };
  // When the admin is logged in, always read the latest data (bypasses caches).
  const fresh = () => (adminToken() ? { q: "?fresh=1", o: { auth: true } } : { q: LQ ? "?" + LQ : "", o: {} });
  async function loadScholarships(force) {
    if (!store.scholarships || force) {
      const f = fresh();
      store.scholarships = withLang(await api("/scholarships" + f.q, f.o).catch((e) => { if (f.o.auth) { localStorage.removeItem("adminToken"); return api("/scholarships"); } throw e; }));
    }
    return store.scholarships;
  }
  async function loadNews(force) {
    if (!store.news || force) {
      const f = fresh();
      store.news = await api("/announcements" + f.q, f.o).catch((e) => { if (f.o.auth) return api("/announcements"); throw e; });
    }
    return store.news.slice().sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }
  const errorView = () => `<div class="container" style="padding:80px 0"><div class="empty"><div style="font-size:2.5rem">⚠️</div><h3>تعذّر تحميل البيانات</h3><p class="muted">تأكد من اتصالك بالإنترنت ثم أعد المحاولة.</p><button class="btn btn-primary" style="margin-top:12px" onclick="location.reload()">إعادة المحاولة</button></div></div>`;

  // ---------- Theme ----------
  const themeBtn = $("#themeBtn");
  const syncThemeIcon = () => { const dark = document.documentElement.dataset.theme === "dark"; themeBtn.textContent = dark ? "☀️" : "🌙"; $('meta[name="theme-color"]').content = dark ? "#060d1b" : "#0b3f8a"; };
  themeBtn.onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    syncThemeIcon();
  };
  syncThemeIcon();

  // ---------- Student account ----------
  let user = null;
  try { user = JSON.parse(localStorage.getItem("user") || "null"); } catch {}
  if (!userToken()) user = null;
  function setUser(u, tok) {
    user = u;
    if (u) { localStorage.setItem("user", JSON.stringify(u)); if (tok) localStorage.setItem("userToken", tok); }
    else { localStorage.removeItem("user"); localStorage.removeItem("userToken"); }
    renderAccountSlot();
  }
  const initial = (n) => esc((n || "؟").trim().charAt(0));
  function renderAccountSlot() {
    // Admins who are signed in get a shortcut to the dashboard in the top bar.
    const adm = adminToken() ? `<a class="adm-nav" href="/admin" title="لوحة التحكم"><span>⚙️</span><b>لوحة التحكم</b></a>` : "";
    $("#accountSlot").innerHTML = adm + (user
      ? `<a class="user-chip" href="/account" title="حسابي"><span class="n">${esc(user.name.split(" ")[0])}</span><span class="avatar">${initial(user.name)}</span></a>`
      : `<a class="btn btn-primary btn-sm" href="/login">👤 دخول</a>`);
  }
  const favs = () => new Set(user ? user.favorites : []);
  let favTimer;
  function toggleFav(id, btn) {
    if (!user) { toast("سجّل دخولك لحفظ المنح في حسابك ❤️"); sessionStorage.setItem("afterLogin", here()); go("/login"); return; }
    const set = favs();
    const on = !set.has(id);
    on ? set.add(id) : set.delete(id);
    user.favorites = [...set];
    localStorage.setItem("user", JSON.stringify(user));
    $$(`[data-fav="${id}"]`).forEach((b) => { b.classList.toggle("on", on); b.textContent = on ? "❤️" : "🤍"; b.title = on ? "إزالة من المحفوظات" : "حفظ المنحة"; });
    toast(on ? "تم حفظ المنحة في حسابك ❤️" : "تمت إزالتها من المحفوظات");
    clearTimeout(favTimer);
    favTimer = setTimeout(() => {
      api("/users/me/favorites", { method: "PUT", user: true, body: JSON.stringify({ favorites: user.favorites }) })
        .then((u) => setUser(u))
        .catch((e) => toast(e.status === 401 ? "انتهت الجلسة، سجّل الدخول مجدداً" : "تعذّر حفظ التغيير"));
    }, 600);
    const c = btn && !on && location.pathname.startsWith("/account") && btn.closest(".card");
    if (c) { c.style.transition = "opacity .3s, transform .3s"; c.style.opacity = "0"; c.style.transform = "scale(.9)"; setTimeout(() => c.remove(), 300); }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    toggleFav(Number(b.dataset.fav), b);
  });
  const favBtn = (id) => { const on = favs().has(id); return `<button class="fav ${on ? "on" : ""}" data-fav="${id}" title="${on ? "إزالة من المحفوظات" : "حفظ المنحة"}" aria-label="حفظ">${on ? "❤️" : "🤍"}</button>`; };

  // ---------- Live countdown ----------
  const pad = (n) => String(n).padStart(2, "0");
  function cdInner(deadline, lg) {
    if (!deadline) return `<div class="cd-msg none">📅 الموعد يُعلن على الموقع الرسمي</div>`;
    const ms = endOf(deadline) - Date.now();
    if (ms <= 0) return `<div class="cd-msg over">⛔ انتهى موعد التقديم</div>`;
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `<div class="u"><b>${d}</b><small>يوم</small></div><div class="u"><b>${pad(h)}</b><small>ساعة</small></div><div class="u"><b>${pad(m)}</b><small>دقيقة</small></div><div class="u"><b>${pad(sec)}</b><small>ثانية</small></div>`;
  }
  function cdClass(deadline, lg) {
    const n = daysLeft(deadline);
    const lvl = n === null || n < 0 ? "" : n <= 3 ? "urgent" : n <= 14 ? "soon" : "ok";
    return `cd ${lg ? "lg" : ""} ${lvl}`;
  }
  const countdown = (deadline, lg) => `<div class="${cdClass(deadline, lg)}" ${deadline ? `data-deadline="${esc(deadline)}"` : ""} ${lg ? "data-lg" : ""}>${cdInner(deadline, lg)}</div>`;
  setInterval(() => {
    $$("[data-deadline]").forEach((el) => {
      const d = el.dataset.deadline, lg = el.hasAttribute("data-lg");
      el.className = cdClass(d, lg);
      el.innerHTML = cdInner(d, lg);
    });
  }, 1000);
  function deadlineTag(d) {
    const n = daysLeft(d);
    if (n === null) return `<span class="tag blue">📅 راجع الموعد الرسمي</span>`;
    if (n < 0) return `<span class="tag red">انتهى التقديم</span>`;
    const full = Math.floor((endOf(d) - Date.now()) / 86400000);
    if (full < 1) return `<span class="tag red">🔥 أقل من يوم!</span>`;
    if (n <= 14) return `<span class="tag amber">⏳ متبقي ${full} يوم</span>`;
    return `<span class="tag green">✅ مفتوحة</span>`;
  }

  // ---------- Components ----------
  function card(s, i = 0) {
    return `
      <a class="card reveal" style="--d:${(i % 3) * 0.08}s" href="/scholarship/${encodeURIComponent(s.id)}">
        <div class="card-cover">
          ${s.imageUrl ? `<img class="cover" src="${esc(safeUrl(s.imageUrl))}" alt="" loading="lazy">` : `<span class="flagemoji">${flagOf(s.country)}</span>`}
          ${s.featured ? `<span class="feat tag amber">⭐ مميزة</span>` : ""}
          ${favBtn(s.id)}
        </div>
        <div class="card-body">
          <div class="meta">
            ${s.country ? `<span class="tag">${flagOf(s.country)} ${esc(s.country)}</span>` : ""}
            ${s.degreeLevel ? `<span class="tag blue">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
            ${s.coverageType ? `<span class="tag ${s.coverageType === "Fully Funded" ? "green" : "amber"}">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          ${s.status ? `<span class="st-badge inline">${esc(s.status)}</span>` : ""}
          </div>
          <h3>${esc(s.title)}</h3>
          ${s.university ? `<div class="muted">🏛️ ${esc(s.university)}</div>` : ""}
          <div class="card-foot">
            <div class="cd-label"><span>⏳ الوقت المتبقي</span><span>${s.deadline ? fmtDate(s.deadline) : ""}</span></div>
            ${countdown(s.deadline)}
          </div>
        </div>
      </a>`;
  }
  const emptyGrid = (msg) => `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.5rem">📭</div><h3>${msg}</h3><p class="muted">تابع قناتنا على تيليجرام ليصلك كل جديد.</p></div>`;
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
  const isOpen = (s) => (daysLeft(s.deadline) ?? 1) >= 0;
  // Social channels (links live in config.js)
  const ICONS = {
    telegram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.6 13.1 1.9 11.6c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  };
  const SOCIALS = [
    { key: "telegram", url: CFG.TELEGRAM_URL, icon: "telegram", name: "قناة التليجرام", desc: "لأحدث الإعلانات والملفات", cta: "انضم للقناة" },
    { key: "wachannel", url: CFG.WHATSAPP_CHANNEL_URL, icon: "whatsapp", name: "قناة الواتساب الرسمية", desc: "كل منحة جديدة توصلك على الواتساب", cta: "تابع القناة" },
    { key: "wagroup", url: CFG.WHATSAPP_GROUP_URL, icon: "whatsapp", name: "مجموعة الواتساب", desc: "للاستفسارات والمناقشة", cta: "ادخل المجموعة" },
    { key: "instagram", url: CFG.INSTAGRAM_URL, icon: "instagram", name: "حساب الإنستغرام", desc: "فيديوهات قصيرة ونصائح سريعة", cta: "تابعنا" },
  ].filter((x) => x.url);
  const socialHub = (title = "انضم لمجتمعنا 🤝") => `
    <div class="social-hub reveal">
      <div class="section-head"><h2>${title}</h2><p class="muted">اختار المنصة اللي بتناسبك — كل الجديد بيوصلك أول بأول</p></div>
      <div class="socials">${SOCIALS.map((x) => `
        <a class="social ${x.key}" href="${esc(x.url)}" target="_blank" rel="noopener">
          <span class="s-ico">${ICONS[x.icon]}</span>
          <b>${x.name}</b><small>${x.desc}</small>
          <span class="s-cta">${x.cta} ←</span>
        </a>`).join("")}
      </div>
    </div>`;
  const socialButtons = () => `<div class="social-btns">${SOCIALS.map((x) => `<a class="sbtn ${x.key}" href="${esc(x.url)}" target="_blank" rel="noopener">${ICONS[x.icon]}<span>${x.name}</span></a>`).join("")}</div>`;
  const accountCta = () => user ? "" : `
    <div class="cta alt reveal" style="margin-top:22px">
      <div><h2>★ أنشئ حسابك المجاني</h2><p>احفظ المنح اللي بتهمك، وتابع العدّاد التنازلي لكل منحة من صفحة واحدة.</p></div>
      <a class="btn" href="/register">إنشاء حساب ←</a>
    </div>`;

  // ============================================================
  //  خدماتنا (Services) — content lives here, prices & WhatsApp number in config.js
  // ============================================================
  const PRICES = CFG.SERVICE_PRICES || {};
  // ✏️ لإيقاف أو تشغيل أي خدمة: غيّر available إلى false أو true.
  //    الخدمة المتوقفة تظهر كبطاقة "متوقفة مؤقتاً" ولا تظهر في نموذج الطلب.
  const SERVICES = [
    {
      key: "cv", icon: "📄", color: "#1677d2", available: true,
      title: "إنشاء سيرة ذاتية احترافية", en: "Academic & Europass CV",
      desc: "سيرة ذاتية أكاديمية بصياغة قوية وتصميم عصري، تبرز مهاراتك وأنشطتك التطوعية وإنجازاتك كما تحب لجان القبول أن تراها.",
      points: ["صياغة أكاديمية تبرز المهارات والإنجازات والتطوع", "تصميم عصري متوافق مع أنظمة الفرز ATS", "نموذج Europass أو أكاديمي حسب متطلبات المنحة", "ملف Word + PDF جاهز للرفع"],
    },
    {
      key: "letter", icon: "✍️", color: "#7c3aed", available: true,
      title: "رسالة الدافع / خطاب النية", en: "Motivation Letter / SOP",
      desc: "رسالة مكتوبة لك أنت — مقنعة وصادقة، تربط شغفك وأهدافك بتخصصك والجامعة المستهدفة، بعيداً عن القوالب الجاهزة المكررة.",
      points: ["صياغة مخصصة 100% لقصتك وأهدافك", "ربط واضح بين التخصص والجامعة والمنحة", "لغة مقنعة خالية من العبارات المستهلكة", "بالعربية أو الإنجليزية حسب الطلب"],
    },
    {
      key: "language", icon: "🌐", color: "#149954", available: true,
      title: "تعهد اللغة", en: "Language Proficiency Letter",
      desc: "صياغة تعهد / خطاب إثبات اللغة بالصيغة الرسمية الصحيحة اللي بتطلبها المنح والجامعات، جاهز للتوقيع والختم من مدرستك أو جامعتك.",
      points: ["صيغة رسمية مقبولة لدى المنح والجامعات", "باللغة الإنجليزية مع تنسيق احترافي", "مخصص لبياناتك ومدرستك أو جامعتك", "ملف Word + PDF جاهز للتوقيع والختم"],
    },
    {
      key: "application", icon: "🎯", color: "#64748b", available: false,
      title: "التقديم الكامل على المنح", en: "Full Application Assistance",
      desc: "متابعة ملف التقديم من البداية حتى الإرسال النهائي. الخدمة متوقفة حالياً — تابع قنواتنا ليصلك إعلان عودتها.",
      points: [],
    },
  ];
  const activeServices = () => SERVICES.filter((x) => x.available);
  const BUNDLE = {
    key: "bundle", icon: "💎",
    title: "الباقة الشاملة", en: "All-in-One Bundle",
    desc: "ملفك اللغوي والشخصي كامل في باقة واحدة: سيرة ذاتية + رسالة دافع + تعهد لغة، وبسعر أوفر من طلب كل خدمة لحالها.",
    points: ["سيرة ذاتية احترافية — أكاديمية أو Europass", "رسالة دافع مخصصة لمنحتك وتخصصك", "تعهد لغة بالصيغة الرسمية", "أولوية في التسليم وتعديلات مجانية"],
  };
  const WHY = [
    ["🎓", "خبرة في شروط القبول", "نعرف شو بتطلب لجان المنح والجامعات"],
    ["⚡", "تسليم سريع", "ملفك جاهز قبل الموعد النهائي"],
    ["🔁", "تعديلات مجانية", "حتى ترضى تماماً عن النتيجة"],
    ["✨", "صياغة مخصصة 100%", "لا قوالب جاهزة ولا نسخ ولصق"],
  ];
  const ORDER_STEPS = [
    ["اختر الخدمة", "اضغط «اطلب الخدمة الآن» على الخدمة المناسبة"],
    ["أرسل بياناتك", "اكتب اسمك والمنحة أو التخصص — والرسالة تجهز لحالها"],
    ["نبدأ العمل", "نتواصل معك على الواتساب ونجمع التفاصيل"],
    ["استلم ملفك", "تستلم الملف وتطلب التعديلات مجاناً حتى ترضى"],
  ];
  const allServices = () => [...activeServices(), BUNDLE];
  const priceHtml = (key) => {
    const p = PRICES[key];
    return p ? `<span class="price"><b>${esc(p)}</b></span>` : `<span class="price muted">السعر حسب الطلب</span>`;
  };

  function serviceCard(s, i) {
    return `
      <article class="svc reveal" style="--c:${s.color};--d:${(i % 2) * 0.08}s">
        <div class="svc-top">
          <span class="svc-ico">${s.icon}</span>
          <div><h3>${s.title}</h3><small class="svc-en" dir="ltr">${s.en}</small></div>
        </div>
        <p class="muted">${s.desc}</p>
        <ul class="svc-list">${s.points.map((p) => `<li>${p}</li>`).join("")}</ul>
        <div class="svc-foot">
          ${priceHtml(s.key)}
          <button class="btn btn-primary" data-order="${s.key}">اطلب الخدمة الآن ←</button>
        </div>
      </article>`;
  }

  const pausedCard = (s) => `
    <div class="svc-paused reveal">
      <span class="svc-ico" style="--c:${s.color}">${s.icon}</span>
      <div><b>${s.title} <small dir="ltr">${s.en}</small></b><p class="muted">${s.desc}</p></div>
      <span class="tag">⏸️ متوقفة مؤقتاً</span>
    </div>`;

  function bundleCard() {
    const old = PRICES.bundleOld;
    return `
      <article class="bundle reveal">
        <span class="bundle-badge">🔥 الأكثر طلباً</span>
        <div class="bundle-grid">
          <div>
            <span class="svc-ico big">${BUNDLE.icon}</span>
            <h2>${BUNDLE.title} <small dir="ltr">${BUNDLE.en}</small></h2>
            <p>${BUNDLE.desc}</p>
            <div class="bundle-chips"><span>📄 CV</span><b>+</b><span>✍️ Motivation Letter</span><b>+</b><span>🌐 تعهد اللغة</span></div>
          </div>
          <div class="bundle-box">
            <ul class="svc-list light">${BUNDLE.points.map((p) => `<li>${p}</li>`).join("")}</ul>
            <div class="bundle-price">
              ${old ? `<s>${esc(old)}</s>` : ""}
              ${PRICES.bundle ? `<b>${esc(PRICES.bundle)}</b>` : `<b class="sm">سعر مخفّض للباقة</b>`}
            </div>
            <button class="btn btn-gold" data-order="bundle" style="width:100%">اطلب الباقة الآن ←</button>
          </div>
        </div>
      </article>`;
  }

  // ---------- Application service booking (limited seats, deposit to confirm) ----------
  async function bookingBox() {
    const el = $("#bkBox"); if (!el) return;
    let p; try { p = await api("/booking"); } catch { el.remove(); return; }
    const num = String(CFG.SERVICES_WHATSAPP_NUMBER || "").replace(/\D/g, "");
    const pct = p.capacity ? Math.round((p.taken / p.capacity) * 100) : 100;
    el.innerHTML = `
      <div class="bk-head"><span class="bk-badge">${p.open ? "🔥 الحجز مفتوح · أماكن محدودة" : "⛔ تم الاكتفاء بالعدد حالياً"}</span>
        <h2>🎓 خدمة التقديم على المنح</h2>
        <p>منقدّم عنك على <b>منحة وحدة</b>، ومنجهّزلك الملف كامل: <b>سيرة ذاتية احترافية</b> + <b>رسالة دافع</b> + <b>تعهد لغة</b>.</p></div>
      <div class="bk-price">
        <div class="bk-p ${p.promoLeft ? "on" : "off"}"><small>عرض أول ${p.promoCount} طلاب</small><b>${p.promoPrice} ₪</b>${p.promoLeft ? `<em>باقي ${p.promoLeft}</em>` : "<em>خلص العرض</em>"}</div>
        <div class="bk-p"><small>السعر العادي</small><b>${p.price} ₪</b><em>للتقديم على منحة وحدة</em></div>
        <div class="bk-p"><small>عربون تثبيت الحجز</small><b>${p.deposit} ₪</b><em>من أصل الرسوم</em></div>
      </div>
      <div class="bk-seats"><div><span>المقاعد المحجوزة</span><b>${p.taken} / ${p.capacity}</b></div><i><em style="width:${pct}%"></em></i>${p.open ? `<small>باقي <b>${p.remaining}</b> ${p.remaining === 1 ? "مكان" : "أماكن"}</small>` : ""}</div>
      <ul class="bk-incl"><li>✅ تقديم على منحة وحدة تختارها معنا</li><li>✅ CV احترافي (أكاديمي / Europass)</li><li>✅ رسالة دافع مخصصة</li><li>✅ تعهد لغة بالصيغة الرسمية</li></ul>
      ${p.open ? `<button class="btn btn-gold bk-go" id="bkGo">📝 احجز مكانك الآن</button><p class="muted bk-note">الحجز بيتثبت بعربون ${p.deposit} ₪ عبر بال باي (بينخصم من الرسوم)، والأماكن بتنحسب حسب ترتيب تثبيت الحجز.</p>`
        : `<p class="bk-full">تم الاكتفاء بالعدد حالياً. تابع قنواتنا عشان تعرف أول ما نفتح دفعة جديدة 💚</p>`}`;
    const go = $("#bkGo"); if (!go) return;
    go.onclick = () => bookWizard(p);
  }

  // Booking wizard: 1) details  2) pay the deposit by PalPay  3) upload the transfer receipt.
  function shrinkImage(file) {
    return new Promise((ok, no) => {
      if (file.type === "application/pdf") { const r = new FileReader(); r.onload = () => ok({ type: file.type, data: r.result, url: null }); r.onerror = no; r.readAsDataURL(file); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok({ type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.82), url });
      };
      img.onerror = () => no(new Error("bad image")); img.src = url;
    });
  }
  function bookWizard(p) {
    const pay = p.pay || { wallet: "بال باي PalPay", number: "0567312105", name: "حمزة النباهين" };
    const d = { name: user ? user.name : "", phone: "", email: user ? user.email || "" : "", level: "بكالوريوس (توجيهي)", target: "", notes: "", payer: "", receipt: null, website: "" };
    let step = 1, rfile = null;
    const bg = document.createElement("div"); bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal bkw" role="dialog" aria-modal="true"><button type="button" class="modal-x" aria-label="إغلاق">✕</button><div id="bkwIn"></div></div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); }; bg.querySelector(".modal-x").onclick = close;
    const box = bg.querySelector("#bkwIn");
    const steps = ["بياناتك", "دفع العربون", "إشعار التحويل"];
    const bar = () => `<div class="bkw-steps">${steps.map((t, i) => `<div class="${i + 1 < step ? "done" : i + 1 === step ? "on" : ""}"><i>${i + 1 < step ? "✓" : i + 1}</i><span>${t}</span></div>`).join("")}</div>`;
    const save = (f) => Object.assign(d, Object.fromEntries(new FormData(f)));
    const render = () => {
      if (step === 1) box.innerHTML = `${bar()}<form id="bkw1" class="bkw-body">
        <h2>📝 احجز خدمة التقديم على المنح</h2><p class="muted">تقديم على منحة وحدة + CV + رسالة دافع + تعهد لغة.</p>
        <div class="form-row"><div><label>الاسم الكامل *</label><input class="field" name="name" required maxlength="80" value="${esc(d.name)}"></div>
        <div><label>رقم واتساب فعّال *</label><input class="field" name="phone" type="tel" dir="ltr" required maxlength="25" placeholder="+970 59..." value="${esc(d.phone)}"><small class="muted">الإدارة رح تتواصل معك عليه</small></div></div>
        <div class="form-row"><div><label>الإيميل *</label><input class="field" name="email" type="email" dir="ltr" required maxlength="200" value="${esc(d.email)}"><small class="muted">بيوصلك عليه تأكيد استلام الطلب</small></div>
        <div><label>المرحلة</label><select class="field" name="level">${["بكالوريوس (توجيهي)", "ماجستير", "دكتوراه"].map((o) => `<option ${o === d.level ? "selected" : ""}>${o}</option>`).join("")}</select></div></div>
        <div><label>المنحة اللي بدك تقدّم عليها</label><input class="field" name="target" maxlength="300" placeholder="مثال: منحة هنغاريا" value="${esc(d.target)}"></div>
        <div><label>ملاحظات (معدلك، تخصصك، شهادة لغة...)</label><textarea class="field" name="notes" maxlength="1500">${esc(d.notes)}</textarea></div>
        <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
        <button class="btn btn-gold bkw-next">التالي: دفع العربون ←</button></form>`;
      if (step === 2) box.innerHTML = `${bar()}<div class="bkw-body">
        <h2>💳 ثبّت مقعدك بعربون ${p.deposit} ₪</h2><p class="muted">العربون <b>بينخصم من الرسوم الأساسية</b>، يعني مش مبلغ زيادة.</p>
        <div class="bkw-pay"><div class="bkw-pay-top"><span class="bkw-wallet">📱 ${esc(pay.wallet)} فقط</span><b>${p.deposit} ₪</b></div>
          <div class="bkw-num"><span dir="ltr">${esc(pay.number)}</span><button type="button" class="btn btn-sm" id="bkwCopy">📋 نسخ الرقم</button></div>
          <div class="bkw-to">باسم: <b>${esc(pay.name)}</b></div></div>
        <ol class="bkw-how"><li>افتح تطبيق بال باي وحوّل <b>${p.deposit} ₪</b> على الرقم فوق.</li><li>خذ صورة (سكرين شوت) لإشعار التحويل.</li><li>ارفعها بالخطوة الجاية واكتب باسم مين انبعت التحويل.</li></ol>
        <p class="bkw-warn">⚠️ التحويل على محفظة بال باي فقط. الأماكن محدودة وبتنحسب حسب ترتيب تأكيد الحجز.</p>
        <div class="bkw-nav"><button type="button" class="btn btn-ghost" id="bkwBack">→ رجوع</button><button type="button" class="btn btn-gold" id="bkwNext">حوّلت ✅ التالي ←</button></div></div>`;
      if (step === 3) box.innerHTML = `${bar()}<form id="bkw3" class="bkw-body">
        <h2>🧾 ارفع إشعار التحويل</h2><p class="muted">صورة الإشعار من بال باي، أو ملف PDF.</p>
        <label class="bkw-drop ${d.receipt ? "has" : ""}" id="bkwDrop"><input type="file" id="bkwFile" accept="image/*,application/pdf" hidden>
          ${d.receipt ? (d.receipt.url ? `<img src="${d.receipt.url}" alt="">` : `<span class="bkw-pdf">📄 ${esc(rfile ? rfile.name : "PDF")}</span>`) + `<small>اضغط لتغيير الملف</small>` : `<span class="bkw-up">⬆️</span><b>اضغط لرفع صورة الإشعار</b><small>JPG · PNG · PDF</small>`}</label>
        <div><label>التحويل انبعت باسم مين؟ *</label><input class="field" name="payer" required maxlength="80" placeholder="الاسم زي ما بيطلع بالإشعار" value="${esc(d.payer)}"></div>
        <div class="bkw-sum"><div><span>الاسم</span><b>${esc(d.name)}</b></div><div><span>واتساب</span><b dir="ltr">${esc(d.phone)}</b></div><div><span>الإيميل</span><b dir="ltr">${esc(d.email)}</b></div><div><span>المنحة</span><b>${esc(d.target || "—")}</b></div></div>
        <div class="bkw-nav"><button type="button" class="btn btn-ghost" id="bkwBack">→ رجوع</button><button class="btn btn-gold" id="bkwSend">📨 إرسال الطلب</button></div></form>`;
      const f1 = box.querySelector("#bkw1");
      if (f1) f1.onsubmit = (e) => { e.preventDefault(); save(f1); if (String(d.phone).replace(/\D/g, "").length < 8) return toast("اكتب رقم واتساب صحيح"); step = 2; render(); };
      const back = box.querySelector("#bkwBack"); if (back) back.onclick = () => { const f = box.querySelector("form"); if (f) save(f); step--; render(); };
      const nx = box.querySelector("#bkwNext"); if (nx) nx.onclick = () => { step = 3; render(); };
      const cp = box.querySelector("#bkwCopy"); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(pay.number); toast("انسخ الرقم ✅"); } catch { toast(pay.number); } };
      const fi = box.querySelector("#bkwFile");
      if (fi) fi.onchange = async () => {
        const file = fi.files[0]; if (!file) return;
        if (!/^image\/|application\/pdf/.test(file.type)) return toast("لازم صورة أو PDF");
        if (file.type === "application/pdf" && file.size > 2_800_000) return toast("ملف الـ PDF كبير، ارفع صورة بدالو", 4000);
        const f = box.querySelector("form"); save(f);
        try { d.receipt = await shrinkImage(file); rfile = file; render(); } catch { toast("ما قدرنا نقرأ الصورة، جرّب وحدة تانية"); }
      };
      const f3 = box.querySelector("#bkw3");
      if (f3) f3.onsubmit = async (e) => {
        e.preventDefault(); save(f3);
        if (!d.receipt) return toast("ارفع صورة إشعار التحويل أول");
        const btn = box.querySelector("#bkwSend"); btn.disabled = true; btn.textContent = "⏳ عم نرسل...";
        try {
          const r = await api("/booking", { method: "POST", body: JSON.stringify({ ...d, receipt: { type: d.receipt.type, data: d.receipt.data } }) });
          box.innerHTML = `<div class="bkw-done"><div class="bkw-ok">✓</div><h2>تم استلام طلبك!</h2>
            <p>رقم الطلب: <b class="bkw-ref">#${r.ref}</b></p>
            <p>طلبك <b>قيد المراجعة</b>. الإدارة رح تتأكد من التحويل وتتواصل معك على الواتساب <b dir="ltr">${esc(d.phone)}</b>.</p>
            ${r.mailed ? `<p class="muted">📧 بعتنالك تأكيد على <b dir="ltr">${esc(d.email)}</b> (شيك على الـ Spam كمان).</p>` : ""}
            <button type="button" class="btn btn-gold" style="width:100%;margin-top:12px" id="bkClose">تمام 💚</button></div>`;
          box.querySelector("#bkClose").onclick = () => { close(); bookingBox(); };
        } catch (err) {
          btn.disabled = false; btn.textContent = "📨 إرسال الطلب";
          toast((err.data && err.data.message) || "صار خطأ، جرّب كمان مرة", 4500);
          if (err.data && err.data.full) { close(); bookingBox(); }
        }
      };
    };
    render();
  }

  function Services(params) {
    app.innerHTML = `
      <section class="svc-hero">
        <div class="container">
          <div class="breadcrumb"><a href="/">الرئيسية</a> / خدماتنا</div>
          <span class="badge"><span class="dot"></span> خدمات تجهيز ملفات التقديم الجامعي</span>
          <h1>ملفك القوي يفتح لك <span class="hl-gold">باب المنحة</span></h1>
          <p class="lead">سيرة ذاتية احترافية، رسالة دافع مقنعة، وتعهد لغة بالصيغة الرسمية — بصياغة مخصصة لك وتعديلات مجانية حتى ترضى.</p>
          <div class="svc-hero-cta">
            <button class="btn btn-gold" data-order="bundle">💎 اطلب الباقة الشاملة</button>
            <button class="btn btn-ghost-light" data-scroll="services-list">تصفّح الخدمات ↓</button>
            <a class="btn btn-ghost-light" href="/checklist">🗂️ قائمة تجهيز الأوراق</a>
          </div>
        </div>
      </section>

      <div class="container">
        <div class="why">
          ${WHY.map(([ic, t, d], i) => `<div class="why-item reveal" style="--d:${i * 0.07}s"><span>${ic}</span><div><b>${t}</b><small>${d}</small></div></div>`).join("")}
        </div>
      </div>

      <section class="block" id="apply-service" style="padding-bottom:0"><div class="container"><div id="bkBox" class="bk-box reveal"><div class="skeleton" style="height:160px"></div></div></div></section>

      <section class="block" id="services-list"><div class="container">
        <div class="section-head reveal"><h2>خدماتنا</h2><p class="muted">اختر الخدمة اللي بتحتاجها — وكل خدمة بتنعمل لك من الصفر</p></div>
        ${certCard()}
        <div class="svc-grid">${activeServices().map(serviceCard).join("")}</div>
        ${SERVICES.filter((x) => !x.available).map(pausedCard).join("")}
      </div></section>

      <section class="block" style="padding-top:0"><div class="container">${bundleCard()}</div></section>

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head reveal"><h2>كيف تطلب الخدمة؟</h2></div>
        <div class="steps">${ORDER_STEPS.map(([t, d], i) => `<div class="step reveal" style="--d:${i * 0.08}s"><h3>${t}</h3><p class="muted">${d}</p></div>`).join("")}</div>
      </div></section>

      <section class="block" style="padding-top:0"><div class="container">${socialHub("انضم لمجتمعنا الرسمي 🤝")}</div></section>`;
    // /services?book=1 → scroll to the booking box and open the form.
    bookingBox().then(() => { if (params && params.get("book")) { const g = $("#bkGo"), b = $("#bkBox"); if (b) b.scrollIntoView({ block: "center" }); if (g) g.click(); } });

    // Deep link: #/services?order=cv opens the form directly.
    const pre = params && params.get("order");
    if (pre && allServices().some((s) => s.key === pre)) setTimeout(() => openOrder(pre), 300);
  }

  // Order form → WhatsApp chat with a ready, formatted message.
  function openOrder(key) {
    const list = allServices();
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `
      <form class="modal form order-modal" id="orderForm">
        <button type="button" class="modal-x" aria-label="إغلاق">✕</button>
        <div class="order-head"><span class="svc-ico">🧾</span><div><h2>طلب خدمة</h2><p class="muted">عبّي البيانات ورح نحوّلك للواتساب برسالة جاهزة</p></div></div>
        <div><label>الخدمة المطلوبة</label>
          <select class="field" name="service">${list.map((s) => `<option value="${s.key}" ${s.key === key ? "selected" : ""}>${s.icon} ${s.title}</option>`).join("")}</select></div>
        <div class="form-row">
          <div><label>الاسم الكامل *</label><input class="field" name="name" required maxlength="80" value="${esc(user ? user.name : "")}" autocomplete="name"></div>
          <div><label>رقم الواتساب ${CFG.SERVICES_WHATSAPP_NUMBER ? "(اختياري)" : "*"}</label><input class="field" name="phone" type="tel" dir="ltr" maxlength="25" placeholder="+970 59 xxx xxxx" ${CFG.SERVICES_WHATSAPP_NUMBER ? "" : "required"} autocomplete="tel"></div>
        </div>
        <div><label>البريد الإلكتروني (اختياري)</label><input class="field" name="email" type="email" dir="ltr" maxlength="200" placeholder="name@example.com" value="${esc(user ? user.email : "")}" autocomplete="email"><small class="muted">📧 بيوصلك عليه تأكيد استلام الطلب</small></div>
        <div><label>اسم المنحة / التخصص المستهدف</label><input class="field" name="target" maxlength="200" placeholder="مثال: منحة الحكومة التركية — هندسة حاسوب"></div>
        <div><label>ملاحظات إضافية</label><textarea class="field" name="notes" maxlength="1500" placeholder="معدلك، موعد التقديم، أي تفاصيل بتساعدنا…"></textarea></div>
        <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
        <button class="btn btn-wa">${ICONS.whatsapp} ${CFG.SERVICES_WHATSAPP_NUMBER ? "إرسال الطلب عبر واتساب" : "إرسال الطلب"}</button>
        <p class="muted order-note">🔒 بياناتك تُستخدم فقط للتواصل معك بخصوص طلبك.</p>
      </form>`;
    document.body.appendChild(bg);
    document.body.style.overflow = "hidden";
    const close = () => { bg.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    bg.onclick = (e) => { if (e.target === bg) close(); };
    bg.querySelector(".modal-x").onclick = close;
    setTimeout(() => bg.querySelector(user ? '[name="target"]' : '[name="name"]').focus(), 50);

    bg.querySelector("#orderForm").onsubmit = (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      const svc = list.find((s) => s.key === d.service) || list[0];
      const lines = [
        "مرحباً 👋 أرغب بطلب خدمة من منح بلس:",
        "",
        `🔹 الخدمة: ${svc.title} (${svc.en})`,
        `👤 الاسم: ${d.name.trim()}`,
        d.phone && d.phone.trim() ? `📱 رقم التواصل: ${d.phone.trim()}` : null,
        d.target && d.target.trim() ? `🎓 المنحة / التخصص: ${d.target.trim()}` : null,
        d.notes && d.notes.trim() ? `📝 ملاحظات: ${d.notes.trim()}` : null,
      ].filter((x) => x !== null).join("\n");

      // 1) Open WhatsApp right away (must happen inside the click, or browsers block the new tab).
      const num = String(CFG.SERVICES_WHATSAPP_NUMBER || "").replace(/\D/g, ""); // see config.js
      if (num) {
        const url = `https://wa.me/${num}?text=${encodeURIComponent(lines)}`;
        const w = window.open(url, "_blank", "noopener");
        if (!w) location.href = url;
      }
      // 2) Keep a copy in the admin dashboard (Messages tab) so no order is lost.
      api("/contact", { method: "POST", body: JSON.stringify({ kind: "service", name: d.name, phone: d.phone, email: (d.email || "").trim() || null, message: lines, service: svc.title, details: lines.split("\n").slice(2).join("\n"), website: d.website }) })
        .then((r) => { const n = r && r.emailed && bg.querySelector("#mailNote"); if (n) n.hidden = false; })
        .catch(() => { if (!num) toast("تعذّر إرسال الطلب — راسلنا على مجموعة الواتساب"); });

      bg.querySelector(".modal").innerHTML = `
        <div style="text-align:center;padding:10px 0">
          <div style="font-size:3.2rem">✅</div>
          <h2>${num ? "تم تجهيز طلبك!" : "وصلنا طلبك!"}</h2>
          <p class="muted" id="mailNote" style="margin:6px 0 0" hidden>📧 بعتنالك تأكيد استلام الطلب على <b dir="ltr">${esc((d.email || "").trim())}</b></p>
          <p class="muted" style="margin:8px 0 16px">${num ? "فتحنا لك محادثة الواتساب والرسالة جاهزة — اضغط «إرسال» هناك. إذا ما انفتحت، اضغط الزر تحت." : "رح نتواصل معك على رقم الواتساب اللي كتبته بأقرب وقت."}</p>
          <div style="display:grid;gap:8px">
            ${num ? `<a class="btn btn-wa" href="https://wa.me/${num}?text=${encodeURIComponent(lines)}" target="_blank" rel="noopener">${ICONS.whatsapp} فتح الواتساب</a>` : ""}
            <button class="btn btn-ghost" id="doneBtn">تم</button>
          </div>
        </div>`;
      bg.querySelector("#doneBtn").onclick = close;
    };
  }
  document.addEventListener("click", (e) => {
    const cp = e.target.closest("[data-copy]");
    if (cp) { navigator.clipboard.writeText(cp.dataset.copy).then(() => toast("تم نسخ الرابط ✓")); return; }
    const sc = e.target.closest("[data-scroll]");
    if (sc) { const t = document.getElementById(sc.dataset.scroll); if (t) t.scrollIntoView({ behavior: "smooth" }); return; }
    const b = e.target.closest("[data-order]");
    if (!b) return;
    e.preventDefault();
    openOrder(b.dataset.order);
  });

  // Small teaser for the home page.
  const servicesTeaser = () => `
    <div class="svc-teaser reveal">
      <div>
        <span class="badge-soft">✨ جديد: خدماتنا</span>
        <h2>بدك ملف تقديم قوي؟ إحنا بنجهّزه معك</h2>
        <p class="muted">سيرة ذاتية احترافية، رسالة دافع مقنعة، وتعهد لغة بالصيغة الرسمية — جاهزين للتقديم على المنح.</p>
        <div class="svc-teaser-tags">${activeServices().map((s) => `<span>${s.icon} ${s.title}</span>`).join("")}</div>
      </div>
      <div class="svc-teaser-cta">
        <a class="btn btn-primary" href="/services">تعرّف على خدماتنا ←</a>
        <button class="btn btn-gold" data-order="bundle">💎 الباقة الشاملة</button>
      </div>
    </div>`;

  // ---------- Pages ----------
  async function Home() {
    const [list, news] = await Promise.all([loadScholarships(), loadNews().catch(() => [])]);
    const open = list.filter(isOpen);
    const featured = (list.some((s) => s.featured) ? list.filter((s) => s.featured && isOpen(s)) : open).slice(0, 6);
    const latest = list.slice().sort((a, b) => b.id - a.id).slice(0, 6);
    const countries = uniq(list.map((s) => s.country));
    const closing = open.filter((s) => s.deadline).sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 6);
    const byDeg = (d) => list.filter((s) => s.degreeLevel === d && isOpen(s)).length;
    const tabs = [
      closing.length && { k: "closing", label: "⏰ تنتهي قريباً", items: closing },
      { k: "featured", label: "⭐ مميزة", items: featured },
      { k: "latest", label: "🆕 الأحدث", items: latest },
    ].filter(Boolean);

    app.innerHTML = `
      <section class="hero">
        <div class="sparkles" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<span style="top:${(i * 37) % 90 + 5}%;left:${(i * 53) % 95}%;animation-delay:${(i * 0.7) % 4}s"></span>`).join("")}</div>
        <div class="container hero-grid">
          <div>
            <span class="badge"><span class="dot"></span> ${open.length} منحة مفتوحة الآن · 🇵🇸 لطلاب فلسطين والوطن العربي</span>
            <h1>طريقك إلى منحة <span class="rotator" id="rotator">ممولة بالكامل</span><br>يبدأ من هنا</h1>
            <p class="lead">أحدث المنح للبكالوريوس والماجستير والدكتوراه، مع الشروط والمزايا ورابط التقديم الرسمي وعدّاد تنازلي لكل منحة — كلها في مكان واحد.</p>
            <div class="hs" id="hs">
              <form class="hs-bar" id="heroSearch" role="search" autocomplete="off">
                <svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                <input name="q" id="heroQ" aria-label="ابحث عن منحة" role="combobox" aria-expanded="false" aria-controls="hsPanel" aria-autocomplete="list">
                <span class="hs-ph" id="hsPh" aria-hidden="true" data-notr></span>
                <button type="button" class="hs-clear" id="hsClear" aria-label="مسح" hidden>✕</button>
                <kbd class="hs-kbd" aria-hidden="true">/</kbd>
                <button class="hs-go" aria-label="ابحث"><span>ابحث</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
              </form>
              <div class="hs-panel" id="hsPanel" role="listbox" hidden></div>
              <div class="hs-pills" id="hsPills">${[["", "✨ الكل"], ["Bachelor", "🎓 بكالوريوس"], ["Master", "📘 ماجستير"], ["PhD", "🔬 دكتوراه"], ["full", "💰 ممولة بالكامل"]]
                .map(([k, t], i) => `<button type="button" class="hs-pill ${i ? "" : "on"}" data-f="${k}">${t}</button>`).join("")}</div>
            </div>
          </div>
          <div class="h-stats">
            <div><b data-count="${list.length}">0</b>منحة</div>
            <div><b data-count="${countries.length}">0</b>دولة</div>
            <div><b data-count="${list.filter((s) => s.coverageType === "Fully Funded").length}">0</b>ممولة بالكامل</div>
            <div><b data-count="${open.length}">0</b>مفتوحة الآن</div>
          </div>
          <div class="hero-logo"><div class="glow" id="tiltLogo"><img src="/logo-full.webp?v=2" alt="منح بلس | MinahPlus — minahgaza.org"></div></div>
        </div>
        <svg class="wave" viewBox="0 0 1440 70" preserveAspectRatio="none"><path d="M0,35 C360,80 1080,-10 1440,35 L1440,70 L0,70 Z"/></svg>
      </section>
      ${gwVisible() ? `<div class="container gw-banner-wrap">${gwBanner()}</div>` : ""}

      <section class="block h-sec"><div class="container">
        <div class="section-head reveal"><h2>🎓 المنح</h2><a class="h-more" href="/scholarships">عرض الكل ←</a></div>
        <div class="h-tabs" role="tablist">${tabs.map((t, i) => `<button type="button" role="tab" class="h-tab ${i ? "" : "on"}" data-t="${t.k}" aria-selected="${!i}">${t.label}</button>`).join("")}</div>
        <div class="h-rail-wrap">
          <button type="button" class="h-arrow prev" aria-label="السابق">‹</button>
          <div class="h-rail" id="hRail"></div>
          <button type="button" class="h-arrow next" aria-label="التالي">›</button>
        </div>
        <div class="h-dots" id="hDots"></div>
      </div></section>

      <section class="block h-sec"><div class="container">
        <div class="section-head reveal"><h2>تصفّح حسب المرحلة</h2></div>
        <div class="h-levels reveal">
          ${[["Bachelor", "🎓", "بكالوريوس"], ["Master", "📘", "ماجستير"], ["PhD", "🔬", "دكتوراه"]].map(([k, ic, t]) =>
            `<a href="/scholarships?degree=${k}"><span>${ic}</span><b>${t}</b><small>${byDeg(k)} منحة مفتوحة</small></a>`).join("")}
        </div>
      </div></section>

      <section class="block h-sec"><div class="container">
        <a class="h-svc reveal" href="/services">
          <span class="h-svc-ic">📄</span>
          <span class="h-svc-tx"><b>بدك ملف تقديم قوي؟</b><small>سيرة ذاتية، رسالة دافع، تعهد لغة — إحنا بنجهّزه معك</small></span>
          <span class="h-svc-go">اطلب الآن</span>
        </a>
      </div></section>

      <section class="block h-sec"><div class="container">
        <div class="section-head reveal"><h2>كيف تقدّم على منحة؟</h2></div>
        <div class="h-steps reveal">
          ${[["اختار المنحة", "ابحث وفلتر حسب الدولة والمرحلة"], ["احفظها بحسابك", "تابع عدّادها التنازلي"], ["جهّز أوراقك", "الشهادات، الجواز، رسالة الدافع"], ["قدّم قبل الموعد", "من الرابط الرسمي مبكراً"]]
            .map(([t, d], i) => `<div><span>${i + 1}</span><b>${t}</b><small>${d}</small></div>`).join("")}
        </div>
      </div></section>

      ${news.length ? `<section class="block h-sec"><div class="container">
        <div class="section-head reveal"><h2>📰 آخر الأخبار</h2><a class="h-more" href="/news">الكل ←</a></div>
        <div class="h-newsc">${news.slice(0, 3).map((a, i) => `
          <a class="h-nc reveal ${a.urgent ? "urgent" : ""}" style="--d:${i * 0.08}s" href="/news/${a.id}">
            <div class="h-nc-top"><span class="h-nc-ic">${a.urgent ? "🔴" : "📰"}</span>${a.urgent ? `<span class="h-nc-badge">عاجل</span>` : ""}<small>${fmtDate(a.publishedAt)}</small></div>
            <h3>${esc(a.title)}</h3>
            <p>${esc(String(a.body || "").replace(/\s+/g, " ").slice(0, 140))}${String(a.body || "").length > 140 ? "…" : ""}</p>
            <span class="h-nc-more">اقرأ الخبر ←</span>
          </a>`).join("")}</div>
      </div></section>` : ""}

      ${joinBand()}
      ${appSection()}

      ${SOCIALS.length ? `<section class="block h-sec h-last"><div class="container">
        <div class="section-head reveal"><h2>انضم لمجتمعنا 🤝</h2></div>
        <div class="h-soc reveal">${SOCIALS.map((x) => `<a class="${x.key}" href="${esc(x.url)}" target="_blank" rel="noopener"><span>${ICONS[x.icon]}</span>${{ telegram: "تيليجرام", wachannel: "القناة", wagroup: "المجموعة", instagram: "إنستغرام" }[x.key] || x.name}</a>`).join("")}</div>
      </div></section>` : ""}

      <section class="block h-sec h-last" id="hFaq" hidden><div class="container">
        <div class="section-head reveal"><h2>❓ الأسئلة الشائعة</h2><a class="h-more" href="/faq">كل الأسئلة ←</a></div>
        <div class="h-faq"></div>
        <a class="h-faq-more" href="/faq"><span>عندك سؤال ثاني؟</span><b>شوف المزيد من الأسئلة ←</b></a>
      </div></section>`;

    // Two FAQ questions at the bottom (loaded after the page shows)
    loadFaq().then((data) => {
      const box = $("#hFaq"); if (!box || !data) return;
      const picks = data.flatMap((c) => c.items).slice(0, 2);
      if (!picks.length) return;
      box.querySelector(".h-faq").innerHTML = picks.map((it) => `<details class="faq-item"><summary>${esc(it.q)}<i aria-hidden="true">+</i></summary><div class="faq-a">${it.a}</div></details>`).join("");
      box.hidden = false;
      const prev = box.previousElementSibling; if (prev) prev.classList.remove("h-last");
      const items = $$("#hFaq details");
      items.forEach((d) => d.addEventListener("toggle", () => { if (d.open) items.forEach((o) => o !== d && (o.open = false)); }));
      enhance(box);
    }).catch(() => {});

    // Scholarships rail: one section with tabs (closing soon / featured / latest)
    {
      const rail = $("#hRail"), dots = $("#hDots");
      const show = (k) => {
        const items = (tabs.find((t) => t.k === k) || tabs[0]).items;
        rail.innerHTML = items.length ? items.map((x) => card(x).replace('class="card reveal"', 'class="card"')).join("") : emptyGrid("سيتم نشر المنح قريباً");
        rail.scrollTo({ left: 0 });
        dots.innerHTML = items.length > 1 ? items.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("") : "";
        enhance(rail);
      };
      $$(".h-tab").forEach((b) => b.addEventListener("click", () => {
        $$(".h-tab").forEach((o) => { o.classList.toggle("on", o === b); o.setAttribute("aria-selected", o === b); });
        show(b.dataset.t);
      }));
      rail.addEventListener("scroll", () => {
        const cards = rail.children; if (!cards.length || !dots.children.length) return;
        const w = cards[0].getBoundingClientRect().width + 14;
        const i = Math.min(dots.children.length - 1, Math.round(Math.abs(rail.scrollLeft) / w));
        [...dots.children].forEach((d, j) => d.classList.toggle("on", j === i));
      }, { passive: true });
      const step = (dir) => { const c = rail.children[0]; if (c) rail.scrollBy({ left: dir * (c.getBoundingClientRect().width + 14), behavior: "smooth" }); };
      $(".h-arrow.prev").onclick = () => step(1);
      $(".h-arrow.next").onclick = () => step(-1);
      show(tabs[0].k);
    }

    // Rotating headline word
    const words = ["ممولة بالكامل", "في تركيا", "في ألمانيا", "للماجستير", "للبكالوريوس", "تغيّر حياتك"];
    let wi = 0;
    const rot = $("#rotator");
    const rotTimer = setInterval(() => {
      if (!document.body.contains(rot)) return clearInterval(rotTimer);
      rot.classList.add("out");
      setTimeout(() => { wi = (wi + 1) % words.length; rot.textContent = words[wi]; rot.classList.remove("out"); }, 350);
    }, 2600);

    // Logo tilt
    const logo = $("#tiltLogo");
    if (matchMedia("(pointer:fine)").matches) {
      $(".hero").addEventListener("mousemove", (e) => {
        const r = logo.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
        logo.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
      });
      $(".hero").addEventListener("mouseleave", () => (logo.style.transform = ""));
    }

    heroSearch(list, countries, closing);
  }

  // ---------- Home search: instant results, filters, keyboard navigation ----------
  function heroSearch(list, countries, closing) {
    const wrap = $("#hs"), form = $("#heroSearch"), q = $("#heroQ"), panel = $("#hsPanel"), ph = $("#hsPh"), clear = $("#hsClear");
    const norm = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u0652]/g, "");
    const mark = (text, words) => {
      let out = esc(text);
      words.forEach((w) => { if (w.length < 2) return; const i = norm(text).indexOf(w); if (i >= 0) out = esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + w.length)) + "</mark>" + esc(text.slice(i + w.length)); });
      return out;
    };
    let filter = "", active = -1, items = [];
    const recent = () => { try { return JSON.parse(localStorage.getItem("recentSearch") || "[]"); } catch { return []; } };
    const remember = (t) => { t = t.trim(); if (!t) return; localStorage.setItem("recentSearch", JSON.stringify([t, ...recent().filter((x) => x !== t)].slice(0, 5))); };
    const pass = (s) => !filter || (filter === "full" ? s.coverageType === "Fully Funded" : s.degreeLevel === filter);
    const url = (t) => { const p = new URLSearchParams(); if (t) p.set("q", t); if (filter === "full") p.set("coverage", "Fully Funded"); else if (filter) p.set("degree", filter); return "/scholarships" + (p.toString() ? "?" + p : ""); };

    // Typewriter placeholder with real examples
    const examples = ["منحة الحكومة التركية…", "ماجستير في ألمانيا…", "منح ممولة بالكامل…", "Erasmus Mundus…", "دكتوراه في ماليزيا…"].map(I18N.t);
    const lookFor = I18N.t("ابحث عن") + " ";
    let ei = 0, ci = 0, del = false;
    const type = () => {
      if (!document.body.contains(ph)) return;
      const w = examples[ei];
      ph.textContent = lookFor + w.slice(0, ci);
      if (!del && ci < w.length) ci++; else if (!del) { del = true; return setTimeout(type, 1500); }
      else if (ci > 0) ci--; else { del = false; ei = (ei + 1) % examples.length; }
      setTimeout(type, del ? 35 : 70);
    };
    type();
    const syncPh = () => { ph.hidden = !!q.value; clear.hidden = !q.value; };

    const row = (s, words) => `<a class="hs-item" role="option" href="/scholarship/${s.id}">
        <span class="hs-flag">${flagOf(s.country)}</span>
        <span class="hs-txt"><b>${mark(s.title, words)}</b><small>${esc([s.university, s.country].filter(Boolean).join(" · "))}${DEGREES[s.degreeLevel] ? " · " + DEGREES[s.degreeLevel] : ""}</small></span>
        ${deadlineTag(s.deadline)}</a>`;

    function render() {
      const t = q.value.trim(), words = norm(t).split(/\s+/).filter(Boolean);
      let html = "";
      if (!words.length) {
        const rec = recent();
        if (rec.length) html += `<div class="hs-sec">🕘 عمليات بحث سابقة</div><div class="hs-tags">${rec.map((r) => `<a class="hs-tag" href="${url(r)}" data-q="${esc(r)}">${esc(r)}</a>`).join("")}</div>`;
        html += `<div class="hs-sec">🌍 تصفّح حسب الدولة</div><div class="hs-tags">${countries.slice(0, 10).map((c) => `<a class="hs-tag" href="/scholarships?country=${encodeURIComponent(c)}">${flagOf(c)} ${esc(c)}</a>`).join("")}</div>`;
        const soon = closing.filter(pass);
        if (soon.length) html += `<div class="hs-sec">⏰ تنتهي قريباً</div>${soon.map((s) => row(s, [])).join("")}`;
      } else {
        const hay = (s) => norm([s.title, s.university, s.country, DEGREES[s.degreeLevel], COVERAGE[s.coverageType]].join(" "));
        const hits = list.filter((s) => pass(s) && words.every((w) => hay(s).includes(w)))
          .sort((x, y) => (isOpen(y) - isOpen(x)) || (norm(y.title).startsWith(words[0]) - norm(x.title).startsWith(words[0])));
        const cs = countries.filter((c) => words.some((w) => norm(c).includes(w))).slice(0, 4);
        if (cs.length) html += `<div class="hs-tags" style="padding-top:12px">${cs.map((c) => `<a class="hs-tag" href="/scholarships?country=${encodeURIComponent(c)}">${flagOf(c)} منح ${esc(c)}</a>`).join("")}</div>`;
        html += hits.length ? `<div class="hs-sec">🎓 ${hits.length} نتيجة</div>${hits.slice(0, 6).map((s) => row(s, words)).join("")}`
          : `<div class="hs-empty">🤔 ما لقينا منحة بهالكلمات${filter ? " بهالفلتر" : ""}.<br><small>جرّب كلمة ثانية، أو اسم الدولة.</small></div>`;
        html += `<a class="hs-all" role="option" href="${url(t)}">🔍 اعرض كل النتائج عن «${esc(t)}» ←</a>`;
      }
      panel.innerHTML = html;
      items = [...panel.querySelectorAll("a")]; active = -1;
    }
    const hero = wrap.closest(".hero");
    const open = () => { render(); panel.hidden = false; wrap.classList.add("open"); hero && hero.classList.add("search-open"); q.setAttribute("aria-expanded", "true"); };
    const close = () => { panel.hidden = true; wrap.classList.remove("open"); hero && hero.classList.remove("search-open"); q.setAttribute("aria-expanded", "false"); };
    const move = (d) => {
      if (!items.length) return;
      items[active] && items[active].classList.remove("hl");
      active = (active + d + items.length) % items.length;
      items[active].classList.add("hl"); items[active].scrollIntoView({ block: "nearest" });
    };

    q.addEventListener("focus", open);
    q.addEventListener("input", () => { syncPh(); open(); });
    q.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); if (panel.hidden) open(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Escape") { close(); q.blur(); }
      else if (e.key === "Enter" && active >= 0 && items[active]) { e.preventDefault(); remember(q.value); go(items[active].getAttribute("href")); }
    });
    panel.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus while clicking a result
    panel.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { remember(a.dataset.q || q.value); close(); } });
    document.addEventListener("click", function off(e) { if (!document.body.contains(wrap)) return document.removeEventListener("click", off); if (!wrap.contains(e.target)) close(); });
    clear.onclick = () => { q.value = ""; syncPh(); q.focus(); open(); };
    form.onsubmit = (e) => { e.preventDefault(); remember(q.value); close(); go(url(q.value.trim())); };
    $$("#hsPills .hs-pill").forEach((b) => (b.onclick = () => {
      filter = b.dataset.f; $$("#hsPills .hs-pill").forEach((x) => x.classList.toggle("on", x === b));
      if (document.activeElement === q || !panel.hidden) render(); else { q.focus(); }
    }));
    // Press "/" anywhere on the home page to jump into the search.
    const slash = (e) => {
      if (!document.body.contains(q)) return document.removeEventListener("keydown", slash);
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
    };
    document.addEventListener("keydown", slash);
    syncPh();
  }

  // Highlight strip for scholarships marked with a status (e.g. "قربت تفتح").
  const statusBanners = (list) => {
    const hot = list.filter((s) => s.status);
    return hot.length ? `<div class="container st-strip">${hot.map((s) => `
      <a class="st-banner reveal" href="/scholarship/${encodeURIComponent(s.id)}">
        <span class="st-flag">${flagOf(s.country)}</span>
        <span class="st-txt"><b>${esc(s.shortTitle || s.title)}</b><span class="st-badge inline">${esc(s.status)}</span></span>
        <span class="st-go">التفاصيل ←</span>
      </a>`).join("")}</div>` : "";
  };
  async function Listing(params) {
    const list = await loadScholarships();
    const countries = uniq(list.map((s) => s.country));
    const st = { q: params.get("q") || "", degree: params.get("degree") || "", country: params.get("country") || "", coverage: params.get("coverage") || "", openOnly: params.get("open") === "1", sort: params.get("sort") || "deadline", saved: params.get("saved") === "1" };
    const title = st.degree ? `منح ${DEGREES[st.degree] || st.degree}` : st.country ? `منح دراسية في ${st.country}` : "جميع المنح الدراسية";
    const degSeg = [["", "الكل"], ...Object.entries(DEGREES)];

    app.innerHTML = `
      <div class="page-head"><div class="container"><div class="breadcrumb"><a href="/">الرئيسية</a> / المنح</div><h1>${esc(title)}</h1><p>ابحث وفلتر لتجد المنحة المناسبة لك — مع عدّاد مباشر لكل منحة</p></div></div>
      ${statusBanners(list)}
      <div class="container layout">
        <aside class="filters" id="filters">
          <h3>🎯 فلترة النتائج</h3>
          <div><label>بحث</label><input class="field" name="q" value="${esc(st.q)}" placeholder="اسم المنحة، الجامعة…"></div>
          <div><label>المرحلة الدراسية</label><div class="seg" id="degSeg">${degSeg.map(([k, v]) => `<button type="button" data-deg="${k}" class="${st.degree === k ? "on" : ""}">${v}</button>`).join("")}</div></div>
          <div><label>الدولة</label><select class="field" name="country"><option value="">الكل</option>${countries.map((c) => `<option ${st.country === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
          <div><label>نوع التمويل</label><select class="field" name="coverage"><option value="">الكل</option>${Object.entries(COVERAGE).map(([k, v]) => `<option value="${k}" ${st.coverage === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
          <label class="check"><input type="checkbox" name="open" ${st.openOnly ? "checked" : ""}> المنح المفتوحة فقط</label>
          ${user ? `<label class="check"><input type="checkbox" name="saved" ${st.saved ? "checked" : ""}> ❤️ المحفوظة فقط</label>` : ""}
          <button class="btn btn-ghost btn-sm" id="reset" type="button">مسح الفلاتر</button>
        </aside>
        <div>
          <div class="results-bar"><span id="count"></span>
            <select class="field" id="sort" style="width:auto">
              <option value="deadline" ${st.sort === "deadline" ? "selected" : ""}>الأقرب انتهاءً</option>
              <option value="newest" ${st.sort === "newest" ? "selected" : ""}>الأحدث</option>
              <option value="title" ${st.sort === "title" ? "selected" : ""}>أبجدياً</option>
            </select>
          </div>
          <div class="grid auto" id="results"></div>
        </div>
      </div>`;

    const key = (s) => { const d = daysLeft(s.deadline); return d === null ? 1e6 : d < 0 ? 1e7 - d : d; };
    const render = () => {
      const q = st.q.trim().toLowerCase();
      const f = favs();
      const r = list.filter((s) =>
        (!st.degree || s.degreeLevel === st.degree) &&
        (!st.country || s.country === st.country) &&
        (!st.coverage || s.coverageType === st.coverage) &&
        (!st.openOnly || isOpen(s)) &&
        (!st.saved || f.has(s.id)) &&
        (!q || [s.title, s.university, s.country, s.criteria, s.benefits, s.majors].join(" ").toLowerCase().includes(q)));
      if (st.sort === "deadline") r.sort((a, b) => key(a) - key(b));
      if (st.sort === "newest") r.sort((a, b) => b.id - a.id);
      if (st.sort === "title") r.sort((a, b) => a.title.localeCompare(b.title, "ar"));
      $("#count").textContent = `${r.length} منحة`;
      $("#results").innerHTML = r.map(card).join("") || `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.5rem">🔎</div><h3>لا توجد نتائج</h3><p class="muted">جرّب تغيير الفلاتر</p></div>`;
      enhance($("#results"));
      const p = new URLSearchParams();
      if (st.q) p.set("q", st.q); if (st.degree) p.set("degree", st.degree); if (st.country) p.set("country", st.country);
      if (st.coverage) p.set("coverage", st.coverage); if (st.openOnly) p.set("open", "1"); if (st.saved) p.set("saved", "1"); if (st.sort !== "deadline") p.set("sort", st.sort);
      history.replaceState(null, "", "/scholarships" + (p.toString() ? "?" + p : ""));
    };
    $("#filters").addEventListener("input", (e) => {
      const n = e.target.name; if (!n) return;
      if (n === "open") st.openOnly = e.target.checked; else if (n === "saved") st.saved = e.target.checked; else st[n] = e.target.value;
      render();
    });
    $("#degSeg").onclick = (e) => {
      const b = e.target.closest("[data-deg]"); if (!b) return;
      st.degree = b.dataset.deg;
      $$("#degSeg button").forEach((x) => x.classList.toggle("on", x === b));
      render();
    };
    $("#sort").onchange = (e) => { st.sort = e.target.value; render(); };
    $("#reset").onclick = () => go("/scholarships");
    render();
  }

  async function Detail(id) {
    const list = await loadScholarships();
    let s = list.find((x) => String(x.id) === String(id));
    if (!s) { try { s = withLang(await api("/scholarships/" + encodeURIComponent(id) + (LQ ? "?" + LQ : ""))); } catch {} }
    if (!s) { app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h2>المنحة غير موجودة</h2><a class="btn btn-primary" href="/scholarships" style="margin-top:12px">كل المنح</a></div></div>`; return; }
    document.title = s.title + " — " + SITE;
    const related = list.filter((x) => x.id !== s.id && (x.country === s.country || x.degreeLevel === s.degreeLevel)).slice(0, 3);
    const url = location.href;
    let pct = null;
    if (s.deadline && s.createdAt) {
      const a = new Date(s.createdAt), b = endOf(s.deadline);
      if (b > a) pct = Math.min(100, Math.max(0, ((Date.now() - a) / (b - a)) * 100));
    }
    const on = favs().has(s.id);

    app.innerHTML = `
      <div class="page-head"><div class="container">
        <div class="breadcrumb"><a href="/">الرئيسية</a> / <a href="/scholarships">المنح</a> / ${esc(s.country || "")}</div>
        <h1>${flagOf(s.country)} ${esc(s.title)}</h1>
        <div class="meta" style="margin-top:12px">
          ${s.country ? `<span class="tag">${esc(s.country)}</span>` : ""}
          ${s.degreeLevel ? `<span class="tag">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
          ${s.coverageType ? `<span class="tag ${s.coverageType === "Fully Funded" ? "green" : "amber"}">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          ${s.status ? `<span class="st-badge inline">${esc(s.status)}</span>` : ""}
          ${deadlineTag(s.deadline)}
        </div>
      </div></div>
      <div class="container detail">
        <div>
          ${s.imageUrl ? `<img src="${esc(safeUrl(s.imageUrl))}" alt="" style="border-radius:18px;margin-bottom:18px;width:100%;max-height:380px;object-fit:cover">` : ""}
          ${s.guideUrl ? `<div class="panel reveal guide-box"><div class="gb-ic">📘</div><div class="gb-tx"><h2>دليل التقديم خطوة بخطوة</h2><p>جهّزنالك دليل مصوّر بالعربي بيشرح كيف تقدّم على هاي المنحة بالتفصيل: الشروط، الأوراق، وشو تكتب بالطلب. شوفه أونلاين أو نزّله PDF.</p>
            <div class="gb-btns"><a class="btn btn-gold" href="${esc(s.guideUrl)}">👁️ اعرض الدليل</a>${s.guidePdf ? `<a class="btn btn-primary" href="${esc(s.guidePdf)}" download>⬇️ تحميل PDF</a>` : ""}</div></div></div>` : ""}
          <div class="panel reveal"><h2>📋 شروط التقديم</h2>${lines(s.criteria).length ? `<ul class="list">${lines(s.criteria).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          <div class="panel reveal"><h2>🎁 مزايا المنحة</h2>${lines(s.benefits).length ? `<ul class="list gold">${lines(s.benefits).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          ${lines(s.majors).length ? `<div class="panel reveal"><h2>📚 التخصصات المتاحة</h2><div class="majors">${lines(s.majors).map((l) => `<span>${esc(l)}</span>`).join("")}</div></div>` : ""}
          ${lines(s.language).length ? `<div class="panel reveal"><h2>🗣️ شروط اللغة</h2><ul class="list">${lines(s.language).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
          ${lines(s.documents).length ? `<div class="panel reveal"><h2>📄 الأوراق المطلوبة</h2><ul class="list">${lines(s.documents).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
          ${lines(s.steps).length ? `<div class="panel reveal"><h2>📝 طريقة التقديم</h2><ol class="steps-list">${lines(s.steps).map((l, i) => `<li><span>${i + 1}</span>${linkify(l)}</li>`).join("")}</ol></div>` : ""}
          ${s.notes ? `<div class="panel reveal note-panel"><h2>📌 ملاحظات</h2><p style="white-space:pre-line">${linkify(s.notes)}</p></div>` : ""}
          ${linksPanel(s.links)}
          <div class="panel warn reveal"><h2>💡 تنبيه مهم</h2><p>تأكد دائماً من المعلومات والمواعيد من الموقع الرسمي للمنحة قبل التقديم. التقديم على المنح الرسمية مجاني — احذر من أي شخص يطلب منك مالاً مقابل القبول.</p></div>
        </div>
        <aside class="sticky">
          <div class="panel">
            <h2>⏳ الوقت المتبقي للتقديم</h2>
            ${countdown(s.deadline, true)}
            ${pct !== null ? `<div class="bar" title="نسبة الوقت المنقضي"><i style="width:${pct.toFixed(1)}%"></i></div>` : ""}
            <div class="facts" style="margin-top:18px">
              <div><span>الجامعة / الجهة</span><b>${esc(s.university || "—")}</b></div>
              <div><span>الدولة</span><b>${esc(s.country || "—")}</b></div>
              <div><span>المرحلة</span><b>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "—")}</b></div>
              <div><span>التمويل</span><b>${esc(COVERAGE[s.coverageType] || s.coverageType || "—")}</b></div>
              <div><span>آخر موعد</span><b>${s.deadline ? fmtDate(s.deadline) : "راجع الموقع الرسمي"}</b></div>
            </div>
            <div style="display:grid;gap:8px;margin-top:16px">
              ${safeUrl(s.applyUrl) !== "#" ? `<a class="btn btn-primary" href="${esc(safeUrl(s.applyUrl))}" target="_blank" rel="noopener">قدّم الآن عبر الموقع الرسمي ↗</a>` : ""}
              ${s.guideUrl ? `<a class="btn btn-gold" href="${esc(s.guideUrl)}">📘 دليل التقديم (عرض و PDF)</a>` : ""}
              ${s.infoUrl && safeUrl(s.infoUrl) !== "#" ? `<a class="btn btn-ghost" href="${esc(safeUrl(s.infoUrl))}" target="_blank" rel="noopener">🔗 صفحة المنحة الرسمية ↗</a>` : ""}
              ${s.contactEmail ? `<a class="btn btn-ghost" href="mailto:${esc(s.contactEmail)}" dir="ltr">📧 ${esc(s.contactEmail)}</a>` : ""}
              <button class="btn btn-ghost" id="saveBtn">${on ? "❤️ محفوظة في حسابك" : "🤍 احفظ المنحة في حسابي"}</button>
            </div>
            <div class="actions">
              <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(s.title + "\n" + url)}">واتساب</a>
              <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(s.title)}">تيليجرام</a>
              <button class="btn btn-ghost btn-sm" id="copyLink" style="grid-column:1/-1">🔗 نسخ الرابط</button>
            </div>
          </div>
          <div class="panel"><h2 style="font-size:1.05rem">📣 تابعنا ليصلك كل جديد</h2>${socialButtons()}</div>
        </aside>
      </div>
      ${related.length ? `<section class="block" style="padding-top:0"><div class="container"><div class="section-head"><h2>منح مشابهة</h2></div><div class="grid">${related.map(card).join("")}</div></div></section>` : ""}`;
    $("#copyLink").onclick = () => navigator.clipboard.writeText(url).then(() => toast("تم نسخ الرابط ✓"));
    $("#saveBtn").onclick = () => {
      toggleFav(s.id);
      if (user) $("#saveBtn").textContent = favs().has(s.id) ? "❤️ محفوظة في حسابك" : "🤍 احفظ المنحة في حسابي";
    };
  }

  // Share buttons for one post. WhatsApp/Telegram build the preview from the page's own link.
  const shareRow = (url, title) => `
    <div class="share-row">
      <span class="muted">شارك:</span>
      <a class="share-btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(title + "\n" + url)}">${ICONS.whatsapp}<span>واتساب</span></a>
      <a class="share-btn tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}">${ICONS.telegram}<span>تيليجرام</span></a>
      <button type="button" class="share-btn cp" data-copy="${esc(url)}">🔗<span>نسخ الرابط</span></button>
    </div>`;
  const newsUrl = (a) => location.origin + "/news/" + a.id;
  // "label | url" lines → groups of link buttons ("# title" starts a group).
  const linkGroups = (t) => { const gs = []; let g = null;
    for (const l of String(t || "").split("\n").map((x) => x.trim()).filter(Boolean)) {
      if (l.startsWith("#")) { g = { t: l.replace(/^#\s*/, ""), items: [] }; gs.push(g); continue; }
      const i = l.lastIndexOf("|"); if (i < 0) continue;
      const url = l.slice(i + 1).trim(); if (!/^https?:\/\//i.test(url)) continue;
      if (!g) { g = { t: "", items: [] }; gs.push(g); }
      g.items.push({ label: l.slice(0, i).trim() || url, url });
    }
    return gs.filter((x) => x.items.length); };
  const linksPanel = (t) => { const gs = linkGroups(t); if (!gs.length) return "";
    return `<div class="panel reveal links-panel"><h2>🔗 روابط مهمة</h2>${gs.map((g) => `${g.t ? `<h3>${esc(g.t)}</h3>` : ""}<div class="link-btns">${g.items.map((x) => `<a class="link-btn" href="${esc(x.url)}" target="_blank" rel="noopener"><span>${esc(x.label)}</span><i>↗</i></a>`).join("")}</div>`).join("")}</div>`; };
  // Escapes text, then turns http(s) links into clickable links.
  const linkify = (t) => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,:;!?)\]»"'،]/g, (u) => `<a href="${u}" target="_blank" rel="noopener" dir="ltr">${u.replace(/^https?:\/\//, "")}</a>`);
  const newsItem = (a, full) => `
    <article class="news-item reveal ${a.urgent ? "urgent" : ""}" id="news-${a.id}">
      <div class="meta">${a.urgent ? `<span class="tag red">🔴 عاجل</span>` : ""}<span class="tag">${fmtDate(a.publishedAt)}</span></div>
      ${full ? `<h1 class="news-title">${esc(a.title)}</h1>` : `<h3><a href="/news/${a.id}">${esc(a.title)}</a></h3>`}
      ${full && a.image ? `<img class="news-img" src="${esc(/^\/[\w./-]+$/.test(a.image) ? a.image : safeUrl(a.image))}" alt="${esc(a.title)}" loading="lazy">` : ""}
      <p class="muted news-body">${linkify(a.body)}</p>
      ${a.buttonUrl ? `<a class="btn btn-gold news-btn" href="${esc(safeUrl(a.buttonUrl))}" target="_blank" rel="noopener">${esc(a.buttonLabel || "افتح الرابط")} ↗</a>` : ""}
      ${shareRow(newsUrl(a), a.title)}
    </article>`;
  async function NewsPost(id) {
    const a = (await loadNews()).find((x) => String(x.id) === String(id));
    if (!a) { app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><div style="font-size:2.5rem">📰</div><h3>الخبر غير موجود</h3><a class="btn btn-primary" href="/news" style="margin-top:12px">كل الأخبار</a></div></div>`; return; }
    document.title = a.title + " | منح بلس";
    app.innerHTML = `
      <div class="container" style="padding:34px 0 60px;max-width:820px">
        <a href="/news" class="muted" style="display:inline-block;margin-bottom:14px">→ كل الأخبار</a>
        ${newsItem(a, true)}
        <div style="margin-top:30px">${socialHub("تابعنا ليصلك كل جديد 📣")}</div>
      </div>`;
  }

  async function News() {
    const list = await loadNews();
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>📰 الأخبار والإعلانات</h1><p>آخر التحديثات حول المنح ومواعيد التقديم</p></div></div>
      <div class="container" style="padding:30px 0 60px">
        <div class="news">${list.map((a) => newsItem(a)).join("") || `<div class="empty">لا توجد أخبار حالياً</div>`}</div>
        <div style="margin-top:30px">${socialHub("تابعنا ليصلك كل جديد 📣")}</div>
      </div>`;
  }

  // ---------- FAQ ----------
  // Questions live in /faq-data.js (also used by the server for Google's FAQ markup).
  const loadFaq = () => I18N.faq ? Promise.resolve(I18N.faq) : window.FAQ_DATA ? Promise.resolve(window.FAQ_DATA) : new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "/faq-data.js?v=11";
    s.onload = () => ok(window.FAQ_DATA); s.onerror = no; document.head.appendChild(s);
  });
  async function Faq() {
    const data = await loadFaq();
    const total = data.reduce((n, c) => n + c.items.length, 0);
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>❓ الأسئلة الشائعة</h1><p>إجابات مبسطة لأكثر الأسئلة اللي بتوصلنا عن المنح والتقديم</p>
        <div class="faq-search"><span>🔍</span><input id="faqQ" type="search" placeholder="ابحث في ${total} سؤال… مثلاً: آيلتس، رسالة الدافع، الإجلاء" autocomplete="off"></div>
      </div></div>
      <div class="container faq-wrap">
        <div class="faq-cats">${[["all", "✨", "الكل"], ...data.map((c) => [c.cat, c.icon, c.title])].map(([k, i, t], n) => `<button class="chip ${n ? "" : "on"}" data-cat="${k}">${i} ${esc(t)}</button>`).join("")}</div>
        ${data.map((c) => `<section class="faq-sec reveal" data-sec="${c.cat}"><h2><span>${c.icon}</span>${esc(c.title)}</h2>
          ${c.items.map((it) => `<details class="faq-item" data-k="${esc(it.k || "")}"><summary>${esc(it.q)}<i aria-hidden="true">+</i></summary><div class="faq-a">${it.a}</div></details>`).join("")}</section>`).join("")}
        <div class="empty faq-none" hidden><div style="font-size:2.4rem">🤔</div><h3>ما لقينا سؤال بهالكلمات</h3><p class="muted">جرّب كلمة ثانية، أو اسألنا مباشرة.</p></div>
        <div class="faq-cta reveal">
          <div class="faq-cta-top"><div><h3>ما لقيت جواب سؤالك؟ 💬</h3><p>انضم لمجتمعنا واسألنا مباشرة، أو اطلب مساعدتنا بتجهيز ملفك</p></div>
            <a class="btn btn-gold" href="/services">✍️ اطلب خدمة: CV / رسالة دافع / متابعة تقديم</a></div>
          <div class="faq-socials">${SOCIALS.map((x) => `<a class="sbtn ${x.key}" href="${esc(x.url)}" target="_blank" rel="noopener">${ICONS[x.icon]}<span>${{ telegram: "قناة التليجرام", wachannel: "قناة الواتساب", wagroup: "مجموعة الواتساب", instagram: "إنستغرام" }[x.key] || x.name}</span></a>`).join("")}</div>
        </div>
      </div>`;
    const q = $("#faqQ"), items = $$(".faq-item"), secs = $$(".faq-sec");
    let cat = "all";
    const norm = (t) => t.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
    const apply = () => {
      const words = norm(q.value.trim()).split(/\s+/).filter(Boolean);
      let shown = 0;
      secs.forEach((sec) => {
        let n = 0;
        sec.querySelectorAll(".faq-item").forEach((it) => {
          const ok = (cat === "all" || sec.dataset.sec === cat) && words.every((w) => norm(it.textContent + " " + it.dataset.k).includes(w));
          it.hidden = !ok; if (ok) n++;
          if (words.length && ok) it.open = true;
        });
        sec.hidden = !n; shown += n;
      });
      $(".faq-none").hidden = !!shown;
    };
    q.oninput = apply;
    $$("[data-cat]").forEach((b) => (b.onclick = () => { cat = b.dataset.cat; $$("[data-cat]").forEach((x) => x.classList.toggle("on", x === b)); apply(); }));
    // Open one answer at a time, unless the student is searching.
    items.forEach((d) => d.addEventListener("toggle", () => { if (d.open && !q.value.trim()) items.forEach((o) => o !== d && (o.open = false)); }));
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t && t.tagName === "DETAILS") t.open = true; }
  }

  // ---------- Privacy & terms (text lives in /legal.js) ----------
  async function Privacy() {
    if (I18N.legal) window.LEGAL_DATA = I18N.legal;
    if (!window.LEGAL_DATA) await new Promise((ok, no) => {
      const s = document.createElement("script"); s.src = "/legal.js?v=3";
      s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
    const L = window.LEGAL_DATA;
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>سياسة الخصوصية وشروط الاستخدام</h1><p>آخر تحديث: ${esc(L.updated)}</p></div></div>
      <div class="container" style="padding:30px 0 60px;max-width:900px"><div class="panel legal">${L.html}</div></div>`;
  }

  function About() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>من نحن</h1><p>${esc(SITE)} — منح دراسية</p></div></div>
      <div class="container" style="padding:30px 0 60px;max-width:900px">
        <div class="panel reveal brand-box"><img src="/logo-full.webp?v=2" alt="منح بلس | MinahPlus — minahgaza.org"></div>
        <div class="panel reveal"><h2>رسالتنا</h2><p>${esc(SITE)} منصة مجانية هدفها مساعدة طلاب التوجيهي والخريجين في فلسطين والوطن العربي في الوصول إلى فرص الدراسة في الخارج، عبر نشر المنح الدراسية الموثوقة بشكل منظم وواضح مع شروطها ومزاياها وروابط التقديم الرسمية.</p></div>
        <div class="panel reveal"><h2>ماذا نقدّم؟</h2>
          <ul class="list"><li>منح للبكالوريوس والماجستير والدكتوراه</li><li>بحث وفلترة حسب الدولة والمرحلة ونوع التمويل</li><li>عدّاد تنازلي مباشر (أيام، ساعات، دقائق، ثواني) لكل منحة</li><li>حساب مجاني لحفظ المنح ومتابعتها</li><li>وضع داكن مريح للعين</li><li>أخبار ونصائح للتقديم عبر الموقع وقناة التيليجرام</li></ul>
        </div>
        <div style="margin-top:20px">${socialHub("تابعنا على منصاتنا 📣")}</div>
      </div>`;
  }

  // /checklist — «جهّز ملفك»: the tool itself lives in /checklist.js and is loaded only on this page.
  let ckLoading;
  async function Checklist() {
    document.title = "جهّز ملفك: قائمة التحقق لأوراق المنح | منح بلس";
    if (!document.getElementById("ckCss")) await new Promise((ok) => { const l = document.createElement("link"); l.id = "ckCss"; l.rel = "stylesheet"; l.href = "/checklist.css?v=1"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.CHECKLIST) {
      ckLoading ||= new Promise((ok, fail) => { const s = document.createElement("script"); s.src = "/checklist.js?v=2"; s.onload = ok; s.onerror = () => { ckLoading = null; fail(new Error("load")); }; document.head.appendChild(s); });
      await ckLoading;
    }
    window.CHECKLIST.render(app, { esc, toast, waNumber: WA_NUM });
  }

  // ---------- Giveaway (/giveaway) — React page, loaded only when opened ----------
  const GW = { start: Date.parse("2026-12-10T13:00:00Z"), end: Date.parse("2026-12-11T14:00:00Z") };
  const gwVisible = () => Date.now() < GW.end + 3 * 86400000;
  let gwLoading = null;
  const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  async function Giveaway() {
    document.title = "سحب منح بلس الكبير 🎁 | منح بلس";
    const css = document.getElementById("gwCss") ? null : new Promise((ok) => { const l = document.createElement("link"); l.id = "gwCss"; l.rel = "stylesheet"; l.href = "/giveaway.css?v=1"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.GIVEAWAY) {
      gwLoading ||= (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/giveaway.js?v=2")).catch((e) => { gwLoading = null; throw e; });
      await gwLoading;
    }
    await css;
    window.GIVEAWAY.mount(app, {
      api, toast, socials: SOCIALS, icons: ICONS, locale: LOCALE,
      user: () => user, isAdmin: () => !!adminToken(),
      login: (to) => { sessionStorage.setItem("afterLogin", "/giveaway"); go(to); },
    });
  }
  // ---------- Tawjihi certificate request (/certificate) — React page, members only ----------
  let ceLoading = null;
  async function Certificate() {
    document.title = "شهادة التوجيهي وكشف الدرجات من الوزارة مجاناً | منح بلس";
    const css = document.getElementById("ceCss") ? null : new Promise((ok) => { const l = document.createElement("link"); l.id = "ceCss"; l.rel = "stylesheet"; l.href = "/certificate.css?v=1"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.CERT) {
      ceLoading ||= (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/certificate.js?v=1")).catch((e) => { ceLoading = null; throw e; });
      await ceLoading;
    }
    await css;
    window.CERT.mount(app, { api, toast, go, user: () => user });
  }
  // ---------- Volunteer certificate verification (/verify) — React page ----------
  let vfLoading = null;
  async function VerifyCert(serial) {
    document.title = "التحقق من شهادات التطوع ✅ | منح بلس";
    const css = document.getElementById("vfCss") ? null : new Promise((ok) => { const l = document.createElement("link"); l.id = "vfCss"; l.rel = "stylesheet"; l.href = "/verify.css?v=2"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.VERIFY) {
      vfLoading ||= (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => Promise.all([loadScript("/vendor/qrcode.js?v=1"), loadScript("/verify.js?v=2")])).catch((e) => { vfLoading = null; throw e; });
      await vfLoading;
    }
    await css;
    window.VERIFY.mount(app, { api, toast, go }, serial ? decodeURIComponent(serial) : "");
  }
  // ---------- Join our team (/join) — React page ----------
  let jnLoading = null;
  async function Join() {
    document.title = "انضم لفريق منح بلس 🤝 — تطوّع معنا | منح بلس";
    const css = document.getElementById("jnCss") ? null : new Promise((ok) => { const l = document.createElement("link"); l.id = "jnCss"; l.rel = "stylesheet"; l.href = "/join.css?v=2"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.JOIN) {
      jnLoading ||= (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/join.js?v=3")).catch((e) => { jnLoading = null; throw e; });
      await jnLoading;
    }
    await css;
    window.JOIN.mount(app, { api, toast, go, user: () => user, paused: !JOIN_OPEN });
  }
  // ---------- Our team (/team) — React page ----------
  let tmLoading = null;
  async function Team() {
    document.title = "فريق منح بلس 💚 — الإدارة والمتطوعين | منح بلس";
    const css = document.getElementById("tmCss") ? null : new Promise((ok) => { const l = document.createElement("link"); l.id = "tmCss"; l.rel = "stylesheet"; l.href = "/team.css?v=2"; l.onload = l.onerror = ok; document.head.appendChild(l); });
    if (!window.TEAMPAGE) {
      tmLoading ||= (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/team.js?v=3")).catch((e) => { tmLoading = null; throw e; });
      await tmLoading;
    }
    await css;
    window.TEAMPAGE.mount(app);
  }
  // Volunteer applications are paused for now: keep in step with TEAM_OPEN in api/index.js.
  const JOIN_OPEN = false;
  const joinBand = () => !JOIN_OPEN ? `
    <section class="block"><div class="container">
      <a class="jn-band reveal" href="/team">
        <span class="jn-band-ic">💚</span>
        <div><small>فريق منح بلس</small><h2>تعرّف على الفريق اللي بيصنع الفرق</h2><p>الإدارة والمتطوعين من تخصصات الطب والهندسة والصيدلة والترجمة، إيد وحدة عشان كل طالب يوصل لمنحته.</p></div>
        <span class="jn-band-go">شوف الفريق ←</span>
      </a>
    </div></section>` : `
    <section class="block"><div class="container">
      <a class="jn-band reveal" href="/join">
        <span class="jn-band-ic">🤝</span>
        <div><small>باب التطوع مفتوح</small><h2>انضم لفريق منح بلس</h2><p>ساعدنا ننشر المنح ونتحقق منها وندير الورشات — خلّينا نكون إيد وحدة.</p></div>
        <span class="jn-band-go">قدّم الآن ←</span>
      </a>
    </div></section>`;
  const certCard = () => `
    <a class="ce-svc reveal" href="/certificate">
      <span class="ce-svc-ic">📜</span>
      <div>
        <div class="ce-svc-tags"><span>🎁 مجانية</span><span>👑 حصرية للأعضاء</span></div>
        <h3>شهادة التوجيهي وكشف الدرجات من الوزارة</h3>
        <p>نسخة إلكترونية مصدقة من كشف الدرجات وشهادة الكرتون بالاسم الإنجليزي مطابق لجوازك. عبّي بياناتك وارفع الجواز، ونبعت الطلب لوزارة التربية والتعليم باسمك.</p>
      </div>
      <span class="ce-svc-go">اطلبها مجاناً ←</span>
    </a>`;
  const gwBanner = () => {
    if (!gwVisible()) return "";
    const now = Date.now(), st = now < GW.start ? "soon" : now < GW.end ? "open" : "closed";
    const t = { soon: ["🎁 سحب على جوائز قيّمة بيبدأ اليوم!", "CV احترافي + رسالة دافع + تعهد لغة — جهّز حسابك من هلأ"], open: ["🎁 السحب الكبير شغّال هلأ!", "ادخل السحب على CV احترافي + رسالة دافع + تعهد لغة — مجاناً"], closed: ["🏆 نتائج سحب منح بلس", "شوف مين فاز بالجوائز 🎉"] }[st];
    return `<a class="gw-banner reveal" href="/giveaway"><span class="gw-b-ico">🎁</span><span class="gw-b-txt"><b>${t[0]}</b><small>${t[1]}</small></span><span class="gw-b-go">${st === "closed" ? "النتائج" : "ادخل السحب"} ←</span></a>`;
  };

  const WA_NUM = String(CFG.SERVICES_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const waLink = (text) => `https://wa.me/${WA_NUM}${text ? "?text=" + encodeURIComponent(text) : ""}`;
  // Opens WhatsApp in a new tab; must run inside the click handler or the browser blocks it.
  const openWa = (text) => { const u = waLink(text); if (!window.open(u, "_blank", "noopener")) location.href = u; };

  function Contact() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>تواصل معنا</h1><p>عندك سؤال أو تعرف منحة نضيفها؟ راسلنا — ${WA_NUM ? "رسالتك بتوصلنا مباشرة على الواتساب." : "ورح نرد عليك بأقرب وقت."}</p></div></div>
      <div class="container" style="padding:30px 0 60px;max-width:760px">
        <form class="panel form" id="contactForm">
          <div class="form-row">
            <div><label>الاسم *</label><input class="field" name="name" required maxlength="120" value="${esc(user ? user.name : "")}" autocomplete="name"></div>
            <div><label>البريد الإلكتروني ${WA_NUM ? "(اختياري)" : "*"}</label><input class="field" type="email" name="email" ${WA_NUM ? "" : "required"} value="${esc(user ? user.email : "")}" autocomplete="email"></div>
          </div>
          <div><label>رسالتك *</label><textarea class="field" name="message" required maxlength="5000"></textarea></div>
          <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
          <button class="btn ${WA_NUM ? "btn-wa" : "btn-primary"}">${WA_NUM ? ICONS.whatsapp + " إرسال عبر الواتساب" : "إرسال الرسالة ✉️"}</button>
        </form>
        <div class="panel" style="margin-top:16px"><h2 style="font-size:1.1rem">أو تواصل معنا مباشرة 👇</h2>${socialButtons()}</div>
      </div>`;
    $("#contactForm").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target, btn = form.querySelector("button");
      const d = Object.fromEntries(new FormData(form));
      const text = [
        "مرحباً 👋 عندي استفسار من موقع منح بلس:",
        "",
        `👤 الاسم: ${d.name.trim()}`,
        d.email && d.email.trim() ? `📧 الإيميل: ${d.email.trim()}` : null,
        `💬 الرسالة: ${d.message.trim()}`,
      ].filter((x) => x !== null).join("\n");
      if (WA_NUM && !d.website) openWa(text);
      btn.disabled = true; btn.textContent = "جارٍ الإرسال…";
      try {
        // A copy is always kept in the admin dashboard (Messages tab).
        await api("/contact", { method: "POST", body: JSON.stringify({ ...d, email: d.email || null, details: d.message }) });
      } catch (err) {
        if (!WA_NUM) {
          toast(err.status === 400 ? "تأكد من الاسم والبريد الإلكتروني والرسالة" : "تعذّر الإرسال حالياً — جرّب مرة ثانية أو راسلنا على الواتساب");
          btn.disabled = false; btn.textContent = "إرسال الرسالة ✉️";
          return;
        }
      }
      form.outerHTML = `<div class="panel" style="text-align:center"><div style="font-size:3rem">✅</div>
        <h2>${WA_NUM ? "رسالتك جاهزة على الواتساب!" : "وصلتنا رسالتك، شكراً لك!"}</h2>
        <p class="muted">${WA_NUM ? "فتحنا لك محادثة الواتساب والرسالة مكتوبة — اضغط «إرسال» هناك لتوصلنا. إذا ما انفتحت، اضغط الزر تحت." : "رح نرد عليك على بريدك الإلكتروني بأقرب وقت."}</p>
        <div style="display:grid;gap:8px;max-width:360px;margin:14px auto 0">
          ${WA_NUM ? `<a class="btn btn-wa" href="${esc(waLink(text))}" target="_blank" rel="noopener">${ICONS.whatsapp} فتح الواتساب</a>` : ""}
          <button class="btn btn-ghost" onclick="location.reload()">إرسال رسالة أخرى</button>
        </div></div>`;
      toast(WA_NUM ? "اضغط «إرسال» في الواتساب لتوصلنا رسالتك" : "تم إرسال رسالتك بنجاح ✓");
    };
  }

  // ---------- Student auth pages ----------
  const pwField = (name, label, ac) => `<div><label>${label}</label><div class="pw"><input class="field" type="password" name="${name}" minlength="${name === "password" && ac === "current-password" ? 1 : 8}" required autocomplete="${ac}"><button type="button" data-eye aria-label="إظهار">👁️</button></div></div>`;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-eye]"); if (!b) return;
    const i = b.previousElementSibling; i.type = i.type === "password" ? "text" : "password";
  });
  const afterLogin = () => { const h = sessionStorage.getItem("afterLogin"); sessionStorage.removeItem("afterLogin"); go(h && !/login|register/.test(h) ? h : "/account"); };
  // Every successful sign-in ends here: new students first pick the levels they care about.
  function finishAuth(r, msg) {
    setUser(r.user, r.token);
    if (msg) toast(msg);
    const next = () => { afterLogin(); salawatGate(700); };
    if (!r.user.degrees) return DegreesPick(next);
    next();
  }

  // ---- Levels the student wants (used for email alerts) ----
  const LEVEL_OPTS = [["Bachelor", "🎓", "بكالوريوس"], ["Master", "📘", "ماجستير"], ["PhD", "🔬", "دكتوراه"], ["all", "✨", "الكل"]];
  const degreeChips = (sel) => `<div class="deg-grid">${LEVEL_OPTS.map(([k, i, t]) =>
    `<button type="button" class="deg-opt ${sel.includes(k) || (k !== "all" && sel.includes("all")) ? "on" : ""}" data-deg="${k}"><span>${i}</span>${t}</button>`).join("")}</div>`;
  function wireDegrees(root) {
    const opts = [...root.querySelectorAll("[data-deg]")];
    opts.forEach((b) => (b.onclick = () => {
      const k = b.dataset.deg, all = opts.find((x) => x.dataset.deg === "all");
      if (k === "all") { const on = !b.classList.contains("on"); opts.forEach((x) => x.classList.toggle("on", on)); return; }
      b.classList.toggle("on");
      all.classList.toggle("on", opts.filter((x) => x !== all).every((x) => x.classList.contains("on")));
    }));
    return () => { const on = opts.filter((x) => x.classList.contains("on")).map((x) => x.dataset.deg); return on.includes("all") ? ["all"] : on; };
  }
  function DegreesPick(done) {
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="degForm">
          <div class="head"><img src="/logo.png?v=2" alt=""><h2>شو المنح اللي بتهمك؟ 🎯</h2><p class="muted">اختار المرحلة (أو أكثر)، وبنبعتلك تنبيهات بالمنح المناسبة إلك بس</p></div>
          ${degreeChips(user && user.degrees ? user.degrees : [])}
          <button class="btn btn-primary">حفظ ومتابعة</button>
          <div class="switch"><button type="button" class="link-btn" id="degSkip">تخطي الآن</button> · بتقدر تغيّرها من صفحة حسابك</div>
        </form>
      </div>`;
    const read = wireDegrees($("#degForm"));
    $("#degSkip").onclick = done;
    $("#degForm").onsubmit = async (e) => {
      e.preventDefault();
      const degrees = read();
      if (!degrees.length) return toast("اختار مرحلة وحدة على الأقل");
      try { setUser(await api("/users/me", { method: "PUT", user: true, body: JSON.stringify({ degrees }) })); toast("تم الحفظ ✓"); done(); }
      catch { toast("تعذّر الحفظ، حاول مجدداً"); }
    };
  }

  // ---- Google sign-in (shown only when the site has a Google client ID) ----
  let authCfg;
  const loadAuthCfg = () => (authCfg ||= api("/users/config").catch(() => ({})));
  const googleSlot = () => `<div class="g-slot" hidden><div class="g-btn"></div><div class="or-line"><span>أو</span></div></div>`;
  async function mountGoogle(text, root) {
    const slot = (root || document).querySelector(".g-slot"); if (!slot) return;
    const cfg = await loadAuthCfg();
    if (!cfg.googleClientId) return;
    if (!window.google || !google.accounts) await new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); }).catch(() => null);
    if (!window.google || !google.accounts || !document.body.contains(slot)) return;
    google.accounts.id.initialize({
      client_id: cfg.googleClientId, ux_mode: "popup",
      callback: async ({ credential }) => {
        const wg = document.querySelector(".welcome-bg");
        if (wg) { localStorage.setItem("welcomeSeen", String(Date.now())); wg.remove(); document.body.style.overflow = ""; }
        try {
          const r = await api("/users/google", { method: "POST", body: JSON.stringify({ credential }) });
          if (r && r.needVerify) return Verify(r.email);
          finishAuth(r, "أهلاً " + r.user.name + " 👋");
        } catch (err) { toast(err.status === 502 ? "تعذّر إرسال رمز التحقق، حاول لاحقاً" : "تعذّر الدخول عبر Google، حاول مجدداً"); }
      },
    });
    const w = Math.max(200, Math.min(400, slot.clientWidth || 320));
    google.accounts.id.renderButton(slot.querySelector(".g-btn"), { theme: "outline", size: "large", shape: "pill", text: text, locale: "ar", width: w });
    slot.hidden = false;
  }

  // ---- Forgot password: code by email, then a new password ----
  function Forgot(prefill) {
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="forgotForm">
          <div class="head"><div style="font-size:2.6rem">🔑</div><h2>نسيت كلمة المرور؟</h2><p class="muted">اكتب بريدك وبنبعتلك رمز لإعادة تعيينها</p></div>
          <div><label>البريد الإلكتروني</label><input class="field" type="email" name="email" required autocomplete="email" value="${esc(prefill || "")}"></div>
          <button class="btn btn-primary">إرسال الرمز</button>
          <div class="switch"><a href="/login">رجوع لتسجيل الدخول</a></div>
        </form>
      </div>`;
    const f = $("#forgotForm"); f.email.focus();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector(".btn"); btn.disabled = true;
      const email = f.email.value.trim().toLowerCase();
      try { await api("/users/forgot", { method: "POST", body: JSON.stringify({ email }) }); Reset(email); }
      catch (err) { toast(err.status === 502 ? "تعذّر إرسال الإيميل، حاول لاحقاً" : err.status === 400 ? "تأكد من البريد الإلكتروني" : "تعذّر الاتصال بالخادم"); btn.disabled = false; }
    };
  }
  function Reset(email) {
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="resetForm">
          <div class="head"><div style="font-size:2.6rem">📧</div><h2>اكتب الرمز وكلمة المرور الجديدة</h2>
            <p class="muted">إذا البريد مسجّل عندنا، بيوصلك رمز من 6 أرقام على<br><b dir="ltr">${esc(email)}</b></p></div>
          <div><label>الرمز</label><input class="field code-input" name="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" placeholder="••••••" dir="ltr"></div>
          ${pwField("password", "كلمة المرور الجديدة (8 أحرف على الأقل)", "new-password")}
          ${pwField("confirm", "تأكيد كلمة المرور", "new-password")}
          <button class="btn btn-primary">حفظ كلمة المرور والدخول</button>
          <div class="switch">ما وصلك الرمز؟ افحص الـ Spam، أو <button type="button" class="link-btn" id="againBtn">اطلب رمز جديد</button></div>
        </form>
      </div>`;
    const f = $("#resetForm"); f.code.focus();
    f.code.oninput = () => { f.code.value = f.code.value.replace(/\D/g, "").slice(0, 6); if (f.code.value.length === 6) f.password.focus(); };
    $("#againBtn").onclick = () => Forgot(email);
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.password.value !== f.confirm.value) return toast("كلمتا المرور غير متطابقتين");
      const btn = f.querySelector(".btn"); btn.disabled = true;
      try {
        const r = await api("/users/reset", { method: "POST", body: JSON.stringify({ email, code: f.code.value, password: f.password.value }) });
        finishAuth(r, "تم تغيير كلمة المرور ✓");
      } catch (err) {
        const left = err.data && err.data.left;
        toast(err.status === 410 ? "انتهت صلاحية الرمز — اطلب رمز جديد" : err.status === 429 ? "محاولات كثيرة — اطلب رمز جديد"
          : err.status === 400 ? "الرمز غير صحيح" + (left ? ` (باقي ${left} محاولات)` : "") : "تعذّر الاتصال بالخادم");
        btn.disabled = false;
      }
    };
  }

  function Login() {
    if (user) { go("/account", true); return; }
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="loginForm">
          <div class="head"><img src="/logo.png?v=2" alt=""><h2>أهلاً بعودتك 👋</h2><p class="muted">سجّل دخولك لمتابعة منحك المحفوظة</p></div>
          ${googleSlot()}
          <div><label>البريد الإلكتروني</label><input class="field" type="email" name="email" required autocomplete="email"></div>
          ${pwField("password", "كلمة المرور", "current-password")}
          <div class="forgot"><button type="button" class="link-btn" id="forgotBtn">نسيت كلمة المرور؟</button></div>
          <button class="btn btn-primary">دخول</button>
          <div class="switch">ما عندك حساب؟ <a href="/register">أنشئ حساباً مجانياً</a></div>
          <div class="switch adm-login-link"><a href="/admin">🔐 دخول المشرفين (لوحة التحكم)</a></div>
        </form>
      </div>`;
    mountGoogle("signin_with");
    $("#forgotBtn").onclick = () => Forgot($("#loginForm").email.value.trim());
    $("#loginForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector(".btn.btn-primary"); btn.disabled = true;
      try {
        const r = await api("/users/login", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
        finishAuth(r, "أهلاً " + r.user.name + " 👋");
      } catch (err) {
        if (err.status === 403 && err.data && err.data.needVerify) return Verify(err.data.email, true);
        toast(err.status === 401 ? "البريد أو كلمة المرور غير صحيحة" : "تعذّر الاتصال بالخادم");
      }
      btn.disabled = false;
    };
  }

  function Register() {
    if (user) { go("/account", true); return; }
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="regForm">
          <div class="head"><img src="/logo.png?v=2" alt=""><h2>أنشئ حسابك المجاني ✨</h2></div>
          <div class="perks"><span>❤️ احفظ المنح اللي بتهمك</span><span>⏳ تابع العدّاد التنازلي لكل منحة</span><span>⚡ تعبئة تلقائية لنموذج التواصل</span></div>
          ${googleSlot()}
          <div><label>الاسم</label><input class="field" name="name" required maxlength="80" autocomplete="name"></div>
          <div><label>البريد الإلكتروني</label><input class="field" type="email" name="email" required autocomplete="email"></div>
          ${pwField("password", "كلمة المرور (8 أحرف على الأقل)", "new-password")}
          <label class="check"><input type="checkbox" name="notify" checked> 📧 أرسلوا لي إيميل لما تنزل منحة جديدة</label>
          <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="btn btn-primary">إنشاء الحساب</button>
          <div class="switch">عندك حساب؟ <a href="/login">سجّل دخولك</a></div>
        </form>
      </div>`;
    mountGoogle("signup_with");
    $("#regForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector(".btn.btn-primary"); btn.disabled = true;
      try {
        const d = Object.fromEntries(new FormData(e.target)); d.notify = e.target.notify.checked;
        const r = await api("/users/register", { method: "POST", body: JSON.stringify(d) });
        if (r && r.needVerify) return Verify(r.email);
        finishAuth(r, "تم إنشاء حسابك بنجاح 🎉");
      } catch (err) {
        toast(err.status === 409 ? "هذا البريد مسجّل مسبقاً — سجّل دخولك" : err.status === 400 ? "تأكد من البيانات (كلمة المرور 8 أحرف على الأقل)"
          : err.status === 429 ? "انتظر دقيقة قبل طلب رمز جديد" : err.status === 502 ? "تعذّر إرسال رمز التحقق، تأكد من البريد وحاول لاحقاً" : "تعذّر الاتصال بالخادم");
      }
      btn.disabled = false;
    };
  }

  // Email code step after sign-up (or when an unconfirmed account logs in).
  function Verify(email, fromLogin) {
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="verifyForm">
          <div class="head"><div style="font-size:2.6rem">📧</div><h2>تحقق من بريدك</h2>
            <p class="muted">${fromLogin ? "حسابك لسا مش مفعّل. " : ""}بعتنالك رمز من 6 أرقام على<br><b dir="ltr">${esc(email)}</b></p></div>
          <div><label>رمز التحقق</label><input class="field code-input" name="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" placeholder="••••••" dir="ltr"></div>
          <button class="btn btn-primary">تأكيد وتفعيل الحساب</button>
          <div class="switch">ما وصلك الرمز؟ افحص مجلد الرسائل غير المرغوبة (Spam)، أو <button type="button" class="link-btn" id="resendBtn">أعد الإرسال</button></div>
        </form>
      </div>`;
    const f = $("#verifyForm"), rb = $("#resendBtn");
    f.code.focus();
    f.code.oninput = () => { f.code.value = f.code.value.replace(/\D/g, "").slice(0, 6); if (f.code.value.length === 6) f.requestSubmit(); };
    let wait;
    const cooldown = (sec) => {
      clearInterval(wait); rb.disabled = true;
      const tick = () => { rb.textContent = sec > 0 ? `أعد الإرسال (${sec})` : "أعد الإرسال"; if (sec-- <= 0) { clearInterval(wait); rb.disabled = false; } };
      tick(); wait = setInterval(tick, 1000);
    };
    cooldown(60);
    rb.onclick = async () => {
      try { await api("/users/resend", { method: "POST", body: JSON.stringify({ email }) }); toast("بعتنالك رمز جديد 📧"); cooldown(60); }
      catch { toast("تعذّر الإرسال، حاول بعد قليل"); }
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector(".btn"); btn.disabled = true;
      try {
        const r = await api("/users/verify", { method: "POST", body: JSON.stringify({ email, code: f.code.value }) });
        clearInterval(wait); finishAuth(r, "تم تفعيل حسابك 🎉");
      } catch (err) {
        const left = err.data && err.data.left;
        toast(err.status === 410 ? "انتهت صلاحية الرمز — اضغط أعد الإرسال" : err.status === 429 ? "محاولات كثيرة — اطلب رمزاً جديداً"
          : err.status === 400 ? "الرمز غير صحيح" + (left ? ` (باقي ${left} محاولات)` : "") : "تعذّر الاتصال بالخادم");
        f.code.select();
      }
      btn.disabled = false;
    };
  }

  async function Account(params) {
    if (!userToken()) { sessionStorage.setItem("afterLogin", "/account"); go("/login", true); return; }
    let list;
    try {
      const [me, l] = await Promise.all([api("/users/me", { user: true }), loadScholarships()]);
      setUser(me); list = l;
    } catch (err) { if (err.status === 401) { toast("انتهت الجلسة، سجّل الدخول مجدداً"); go("/login"); return; } throw err; }
    if (!user.degrees && !sessionStorage.getItem("degAsked")) { sessionStorage.setItem("degAsked", "1"); return DegreesPick(() => route()); }
    const tab = params.get("tab") || "saved";
    const f = favs();
    const saved = list.filter((s) => f.has(s.id)).sort((a, b) => (daysLeft(a.deadline) ?? 1e6) - (daysLeft(b.deadline) ?? 1e6));
    const openSaved = saved.filter(isOpen);
    const next = openSaved.find((s) => s.deadline);
    const tabs = [["saved", `❤️ منحي المحفوظة (${saved.length})`], ["profile", "👤 الملف الشخصي"], ["password", "🔑 كلمة المرور"]];
    let body = "";
    if (tab === "saved") body = saved.length
      ? `<div class="grid">${saved.map(card).join("")}</div>`
      : `<div class="empty"><div style="font-size:3rem">🤍</div><h3>لا توجد منح محفوظة بعد</h3><p class="muted">اضغط على القلب في أي منحة لحفظها هنا ومتابعة عدّادها.</p><a class="btn btn-primary" href="/scholarships" style="margin-top:14px">تصفّح المنح</a></div>`;
    if (tab === "profile") body = `
      <form class="panel form" id="profileForm" style="max-width:520px">
        <h2>الملف الشخصي</h2>
        <div><label>الاسم</label><input class="field" name="name" required maxlength="80" value="${esc(user.name)}"></div>
        <div><label>البريد الإلكتروني</label><input class="field" value="${esc(user.email)}" disabled></div>
        <div><label>🎯 المنح اللي بتهمني</label>${degreeChips(user.degrees || ["all"])}</div>
        <label class="check"><input type="checkbox" name="notify" ${user.notify !== false ? "checked" : ""}> 📧 أرسلوا لي إيميل لما تنزل منحة جديدة</label>
        <button class="btn btn-primary">💾 حفظ</button>
      </form>
      <div class="panel push-panel" style="max-width:520px;margin-top:16px">
        <h2>🔔 إشعارات الجوال</h2>
        <p class="muted">بيوصلك إشعار على جوالك أول ما تنزل منحة جديدة، حتى لو الموقع مسكّر.</p>
        <button class="btn btn-ghost" data-push>🔔 فعّل إشعارات المنح</button>
      </div>`;
    if (tab === "password") body = `
      <form class="panel form" id="pwForm" style="max-width:520px">
        <h2>${user.hasPassword === false ? "تعيين كلمة مرور" : "تغيير كلمة المرور"}</h2>
        ${user.hasPassword === false ? `<p class="muted">دخلت عن طريق Google. إذا بدك، عيّن كلمة مرور عشان تقدر تدخل بالإيميل كمان.</p>` : pwField("currentPassword", "كلمة المرور الحالية", "current-password")}
        ${pwField("newPassword", "كلمة المرور الجديدة (8 أحرف على الأقل)", "new-password")}
        ${pwField("confirm", "تأكيد كلمة المرور الجديدة", "new-password")}
        <button class="btn btn-primary">حفظ</button>
      </form>`;

    app.innerHTML = `
      <div class="page-head"><div class="container">
        <div class="profile">
          <span class="avatar lg">${initial(user.name)}</span>
          <div style="flex:1"><h1>أهلاً، ${esc(user.name)} 👋</h1><p>${esc(user.email)} · عضو منذ ${fmtDate(user.createdAt)}</p></div>
          <button class="btn btn-ghost btn-sm" id="logoutBtn">تسجيل الخروج</button>
        </div>
      </div></div>
      <div class="container" style="padding:26px 0 60px">
        <div class="stats" style="margin:0 0 24px">
          <div class="stat" style="--c:var(--red)"><div class="ico">❤️</div><b data-count="${saved.length}">0</b>منحة محفوظة</div>
          <div class="stat" style="--c:var(--green)"><div class="ico">✅</div><b data-count="${openSaved.length}">0</b>مفتوحة للتقديم</div>
          <div class="stat" style="--c:var(--gold);grid-column:span 2;text-align:start"><div class="cd-label"><span>⏰ أقرب موعد نهائي</span><span>${next ? esc(next.title) : ""}</span></div>${next ? countdown(next.deadline) : `<div class="cd-msg none">لا توجد مواعيد قادمة في محفوظاتك</div>`}</div>
        </div>
        <div class="tabs">${tabs.map(([k, l]) => `<a class="btn btn-sm ${tab === k ? "btn-primary" : "btn-ghost"}" href="/account?tab=${k}">${l}</a>`).join("")}</div>
        ${body}
      </div>`;

    $("#logoutBtn").onclick = () => { setUser(null); toast("تم تسجيل الخروج"); go("/"); };
    const pf = $("#profileForm");
    const readDeg = pf ? wireDegrees(pf) : null;
    if (pf) pf.onsubmit = async (e) => {
      e.preventDefault();
      const degrees = readDeg();
      if (!degrees.length) return toast("اختار مرحلة وحدة على الأقل");
      try { setUser(await api("/users/me", { method: "PUT", user: true, body: JSON.stringify({ name: pf.name.value, notify: pf.notify.checked, degrees }) })); toast("تم الحفظ ✓"); route(); }
      catch { toast("تعذّر الحفظ"); }
    };
    const pf2 = $("#pushForm");
    if (pf2) pf2.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(pf2));
      if (!confirm(`إرسال الإشعار لكل الأجهزة المشتركة (${pushStats.subscribers})؟`)) return;
      const btn = pf2.querySelector("button"); btn.disabled = true;
      try { const r = await api("/push/test", { method: "POST", auth: true, body: JSON.stringify(d) }); toast(`🔔 انبعت لـ ${r.sent} جهاز` + (r.failed ? ` (${r.failed} فشل)` : "") + " ✓", 4000); pf2.reset(); }
      catch (err) { handleAdminErr(err); }
      btn.disabled = false;
    };
    const pw = $("#pwForm");
    if (pw) pw.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(pw));
      if (d.newPassword !== d.confirm) return toast("كلمتا المرور غير متطابقتين");
      try {
        const r = await fetch(API + "/users/me/password", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + userToken() }, body: JSON.stringify({ currentPassword: d.currentPassword, newPassword: d.newPassword }) });
        if (r.status === 400) return toast("كلمة المرور الحالية غير صحيحة");
        if (!r.ok) throw new Error();
        const j = await r.json(); setUser(j.user, j.token); toast("تم تغيير كلمة المرور ✓"); pw.reset();
      } catch { toast("تعذّر الحفظ، حاول مجدداً"); }
    };
  }

  // ---------- Admin ----------
  function AdminLogin() {
    app.innerHTML = `
      <div class="container auth-wrap">
        <form class="auth-card form" id="loginForm">
          <div class="head"><img src="/logo.png?v=2" alt=""><h2>🔐 دخول لوحة التحكم</h2></div>
          <div><label>اسم المستخدم أو الإيميل</label><input class="field" name="username" required autocomplete="username" dir="auto"></div>
          ${pwField("password", "كلمة المرور", "current-password")}
          <button class="btn btn-primary">دخول</button>
        </form>
      </div>`;
    $("#loginForm").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api("/auth/login", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
        localStorage.setItem("adminToken", r.token); adminMe = null;
        if (r.mustChange) { toast("أهلاً " + r.username + " 👋 — غيّر كلمة السر المؤقتة لكلمة خاصة فيك", 6000); Admin("password"); }
        else { toast("أهلاً " + r.username + " 👋"); Admin(); }
      } catch (err) { toast(err.status === 401 ? "بيانات الدخول غير صحيحة" : "تعذّر الاتصال بالخادم"); }
    };
  }

  const VC_ROLES = { publish: ["نشر المنح الدراسية", "Scholarship Publishing"], verify: ["التحقق من المنح ونشرها", "Scholarship Verification & Publishing"],
    workshops: ["تنظيم وإدارة الورشات التدريبية", "Workshop Coordination"], design: ["التصميم وصناعة المحتوى", "Design & Content Creation"],
    social: ["إدارة منصات التواصل الاجتماعي", "Social Media Management"], support: ["دعم الطلاب وإرشادهم", "Student Support & Guidance"] };
  let vcPrefill = null;
  let adminMe = null, logFilter = { who: "", act: "", q: "" };
  // Which permission each dashboard tab needs ("owner" = only the main admin).
  const TAB_PERM = { scholarships: "scholarships", news: "news", users: "users", messages: "messages", ratings: "ratings", team: "team", volcerts: "volcerts",
    bookings: "bookings", push: "notify", giveaway: "giveaway", admins: "owner", log: "owner", password: null };
  const canTab = (k) => { const p = TAB_PERM[k]; return !p || (p === "owner" ? adminMe.owner : adminMe.perms.includes(p)); };
  const canDo = (p) => !!adminMe && adminMe.perms.includes(p);
  // Owner only (activity log tab): move the old Vercel Blob data into the Supabase database.
  const dbPanel = () => `
    <div id="dbPanel" style="border:1px solid var(--border,#ddd);border-radius:12px;padding:14px;margin:0 0 16px">
      <h3 style="margin:0 0 6px">🗄️ قاعدة البيانات (Supabase)</h3>
      <p id="dbState" style="margin:0 0 10px;opacity:.8">…</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" id="dbConn">🩺 فحص الربط</button>
        <button class="btn btn-ghost btn-sm" id="dbCheck">🔍 فحص بدون نقل</button>
        <button class="btn btn-primary btn-sm" id="dbMove">📦 انقل البيانات من Blob</button>
      </div>
      <div id="dbOut" style="margin-top:10px;font-size:.9rem"></div>
    </div>`;
  const DB_ACTION = { "copied": "✅ اتنقل", "replaced": "✅ استُبدل", "already in database": "✔️ موجود بالقاعدة", "would copy": "⏳ جاهز للنقل",
    "would replace": "⏳ رح يُستبدل", "empty on Blob": "— فاضي", "error": "❌ خطأ" };
  function dbReport(r) {
    const n = (o) => (o ? Object.values(o).reduce((t, x) => t + x, 0) : "—");
    // "ناقص" = old Blob items not found in the database (0 means everything old is there, even if new items were added since).
    const miss = (d) => (d.missing ? n(d.missing) : "—");
    const rows = r.docs.map((d) => `<tr><td>${esc(d.name)}</td><td>${n(d.blob)}</td><td>${n(d.db)}</td><td>${miss(d)}</td><td>${DB_ACTION[d.action] || esc(d.action)}${d.match === false && !(d.missing && n(d.missing) === 0) ? " ⚠️ مختلف" : d.match === false ? " (فيه إضافات جديدة)" : ""}${d.error ? " " + esc(d.error) : ""}</td></tr>`)
      .concat(r.giveaway.map((g) => `<tr><td>السحب ${esc(g.id)}</td><td>${g.blob}</td><td>${g.db == null ? "—" : g.db}</td><td>${g.db == null ? "—" : Math.max(0, g.blob - g.db)}</td><td>${g.errors ? "❌ " + g.errors : g.db != null && g.db >= g.blob ? "✅" : "⏳"}</td></tr>`));
    const verdict = !r.ok ? "⚠️ في أخطاء، شوف الجدول." : r.complete ? "✅ كل البيانات القديمة موجودة بالقاعدة. بتقدر تحط STORE_BACKEND=supabase." : r.write ? "⏳ النقل مش كامل، شوف عمود ناقص." : "🔍 هاد فحص بس، ما انكتب إشي.";
    return `<p>${verdict}</p>
      <div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><tr><th>الملف</th><th>عناصر Blob</th><th>عناصر القاعدة</th><th>ناقص</th><th>الحالة</th></tr>${rows.join("")}</table></div>`;
  }
  const yn = (b) => (b ? "✅" : "❌");
  const KEY_KIND = { secret: "سري sb_secret_ ✅", legacy_service_role: "service_role القديم ✅", publishable: "عام ❌ (لازم السري)", legacy_anon: "anon العام ❌ (لازم السري)", missing: "مش موجود ❌", unknown: "شكله غلط ❌" };
  function connReport(c) {
    const t = c.tables ? Object.entries(c.tables).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v == null ? "❌ مش موجود" : v}</td></tr>`).join("") : "";
    return `<p><b>${c.ok ? "✅ الربط جاهز" : "⚠️ في إشي ناقص"}</b></p>
      <ul style="margin:6px 0;padding-inline-start:18px">
        <li>SUPABASE_URL: ${yn(c.env.SUPABASE_URL)}${c.env.SUPABASE_URL && !c.env.SUPABASE_URL_looks_right ? " (شكله غلط)" : ""}</li>
        <li>المفتاح: ${KEY_KIND[c.env.key_kind] || esc(c.env.key_kind)}</li>
        <li>STORE_BACKEND: ${esc(c.env.STORE_BACKEND)} · BLOB_WRITES: ${esc(c.env.BLOB_WRITES)} · BLOB_READ_WRITE_TOKEN: ${yn(c.env.BLOB_READ_WRITE_TOKEN)}</li>
        <li>الاتصال بالقاعدة: ${c.connection.ok ? "✅ " + c.connection.ms + "ms" : "❌" + (c.connection.error ? " " + esc(c.connection.error) : "")}</li>
        <li>ملف schema.sql: ${c.schema.version == null ? "—" : c.schema.version === c.schema.expected ? "✅ نسخة " + c.schema.version : "⚠️ نسخة " + c.schema.version + " والمطلوب " + c.schema.expected}</li>
        <li>مقفلة عن المتصفح: ${c.connection.ok ? yn(!c.schema.rls_off.length && !c.schema.open_to_browser.length) : "—"}</li>
      </ul>
      ${c.advice.length ? `<p>${c.advice.map(esc).join("<br>")}</p>` : ""}
      ${t ? `<details><summary>عدد الصفوف بكل جدول</summary><table style="width:100%;border-collapse:collapse">${t}</table></details>` : ""}`;
  }
  function bindDb() {
    const out = $("#dbOut"), state = $("#dbState");
    if (!out) return;
    fetch("/api/health").then((r) => r.json()).then((h) => {
      const s = h.storage || {};
      state.textContent = s.backend === "supabase" ? (s.reachable === false ? "الموقع مضبوط على قاعدة البيانات، بس القاعدة مش راضية ترد ⚠️ اضغط 🩺 فحص الربط." : "الموقع شغّال الآن على قاعدة البيانات ✅") : `الموقع شغّال الآن على Vercel Blob (الحفظ: ${s.writes || "?"}). انقل البيانات، وبعدها حط STORE_BACKEND=supabase في Vercel.`;
    }).catch(() => {});
    const run = async (write) => {
      if (write && !confirm("نقل نسخة من بيانات Blob للقاعدة؟ ما رح ينحذف إشي من Blob، والملفات الموجودة بالقاعدة بتضل زي ما هي.")) return;
      out.textContent = "⏳ لحظة…";
      try { out.innerHTML = dbReport(await api("/migrate", write ? { method: "POST", auth: true, body: JSON.stringify({ write: true }) } : { auth: true })); }
      catch (err) { out.textContent = "❌ " + ((err.data && (err.data.error || err.data.message)) || err.message || err); }
    };
    $("#dbConn").onclick = async () => {
      out.textContent = "⏳ لحظة…";
      try { out.innerHTML = connReport(await api("/dbcheck", { auth: true })); }
      catch (err) { out.textContent = "❌ " + ((err.data && (err.data.error || err.data.message)) || err.message || err); }
    };
    $("#dbCheck").onclick = () => run(false);
    $("#dbMove").onclick = () => run(true);
  }

  async function Admin(tab) {
    if (!adminToken()) return AdminLogin();
    app.innerHTML = skeleton(3);
    let sch, news, msgs = [], users = [], pushStats = null, rates = null, team = null, vcs = null, admins = null, logs = null, bks = null;
    try {
      adminMe = await api("/auth/me", { auth: true });
      if (!tab || !canTab(tab)) tab = Object.keys(TAB_PERM).find(canTab);
      [sch, news] = await Promise.all([loadScholarships(true), loadNews(true)]);
      if (tab === "admins") admins = await api("/admins", { auth: true });
      if (tab === "log") [logs, admins] = await Promise.all([api("/audit", { auth: true }), api("/admins", { auth: true })]);
      if (tab === "messages") msgs = await api("/contact", { auth: true });
      if (tab === "users") users = await api("/users", { auth: true });
      if (tab === "push") pushStats = await api("/push/stats", { auth: true });
      if (tab === "ratings") rates = await api("/ratings", { auth: true });
      if (tab === "team") team = await api("/team", { auth: true });
      if (tab === "bookings") bks = await api("/booking", { auth: true });
      if (tab === "volcerts") vcs = await api("/volcert", { auth: true });
      if (!adminToken()) return AdminLogin();
    } catch (err) { if (err.message === "unauthorized") return AdminLogin(); app.innerHTML = errorView(); return; }

    const tabs = [["scholarships", `🎓 المنح (${sch.length})`], ["news", `📰 الأخبار (${news.length})`], ["users", "👥 المستخدمين"], ["messages", "✉️ الرسائل والطلبات"], ["bookings", "📝 حجوزات التقديم"], ["ratings", "⭐ التقييمات"], ["team", "🤝 الفريق"], ["volcerts", "🏅 شهادات التطوع"], ["push", "🔔 إشعارات الجوال"], ["giveaway", "🎁 السحب"], ["admins", "👮 المشرفين"], ["log", "📜 سجل النشاط"], ["password", "🔑 كلمة المرور"]].filter(([k]) => canTab(k));
    let body = "";
    if (tab === "giveaway") { go("/giveaway"); return; }
    if (tab === "scholarships") body = `
      <button class="btn btn-gold" id="addBtn" style="margin-bottom:14px">+ إضافة منحة جديدة</button>
      <div class="table-wrap"><table>
        <tr><th>العنوان</th><th>الدولة</th><th>المرحلة</th><th>آخر موعد</th><th>العدّاد</th><th></th></tr>
        ${sch.slice().sort((a, b) => b.id - a.id).map((s) => `<tr><td><b>${esc(s.title)}</b>${s.featured ? " ⭐" : ""}</td><td>${flagOf(s.country)} ${esc(s.country || "")}</td><td>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "")}</td><td>${esc(s.deadline || "—")}</td><td>${deadlineTag(s.deadline)}</td>
          <td style="white-space:nowrap"><a class="btn btn-ghost btn-sm" href="/scholarship/${s.id}" target="_blank">عرض</a> <a class="btn btn-ghost btn-sm" href="/og/scholarship/${s.id}.jpg?t=${Date.now()}" target="_blank" title="صورة الغلاف اللي بتطلع لما تشارك الرابط (تلقائية)">🖼️ غلاف</a> <a class="btn btn-ghost btn-sm" href="/og/scholarship/${s.id}-post.jpg?t=${Date.now()}" target="_blank" title="بوستر طولي جاهز للنشر كصورة ع الوتساب والستوري">📱 بوستر</a> <button class="btn btn-ghost btn-sm" data-edit="${s.id}">تعديل</button> ${canDo("notify") ? `<button class="btn btn-ghost btn-sm" data-notify="${s.id}" title="${s.notifiedAt ? "آخر إشعار: " + fmtDate(s.notifiedAt) : "إرسال إيميل للمشتركين"}">📧${s.notifiedAt ? " ✓" : ""}</button>` : ""} <button class="btn btn-danger btn-sm" data-del="${s.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="6" class="muted">لا توجد منح بعد — أضف أول منحة!</td></tr>`}
      </table></div>`;
    if (tab === "news") body = `
      <button class="btn btn-gold" id="addBtn" style="margin-bottom:14px">+ إضافة خبر</button>
      <div class="table-wrap"><table>
        <tr><th>العنوان</th><th>التاريخ</th><th>عاجل</th><th></th></tr>
        ${news.map((a) => `<tr><td><b>${esc(a.title)}</b></td><td>${fmtDate(a.publishedAt)}</td><td>${a.urgent ? "🔴" : ""}</td>
          <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-edit="${a.id}">تعديل</button> <button class="btn btn-danger btn-sm" data-del="${a.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="4" class="muted">لا توجد أخبار بعد</td></tr>`}
      </table></div>`;
    if (tab === "users") body = `
      <p class="muted" style="margin-bottom:12px">عدد المستخدمين المسجّلين: <b>${users.length}</b> · مشتركين بتنبيهات المنح: <b>${users.filter((u) => u.verified && u.notify).length}</b></p>
      <div class="table-wrap"><table>
        <tr><th>الاسم</th><th>البريد</th><th>الحالة</th><th>التنبيهات</th><th>المنح المحفوظة</th><th>تاريخ التسجيل</th><th></th></tr>
        ${users.map((u) => `<tr><td><span style="display:inline-flex;gap:8px;align-items:center"><span class="avatar" style="width:28px;height:28px;font-size:.8rem">${initial(u.name)}</span>${esc(u.name)}</span></td><td><a href="mailto:${esc(u.email)}" style="color:var(--blue)">${esc(u.email)}</a></td><td>${u.verified ? `<span class="tag green">✓ مفعّل</span>` : `<span class="tag amber">بانتظار الرمز</span>`}</td><td>${u.notify ? "📧" : "—"}</td><td>${u.favorites.length}</td><td>${fmtDate(u.createdAt)}</td>
          <td><button class="btn btn-danger btn-sm" data-del="${u.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">لا يوجد مستخدمون بعد</td></tr>`}
      </table></div>`;
    if (tab === "messages") body = `
      <div class="table-wrap"><table>
        <tr><th>النوع</th><th>الاسم</th><th>التواصل</th><th>الرسالة</th><th>التاريخ</th><th></th></tr>
        ${msgs.map((m) => `<tr><td>${m.kind === "rating" ? `<span class="tag amber">⭐ تقييم</span>` : m.kind === "moe" ? `<span class="tag green">📜 شهادة الوزارة</span>` : m.kind === "team" ? `<span class="tag blue">🤝 انضمام للفريق</span>` : m.kind === "service" ? `<span class="tag amber">🧾 طلب خدمة</span>` : `<span class="tag blue">✉️ رسالة</span>`}</td><td>${esc(m.name)}</td><td style="white-space:nowrap">${m.phone ? `<a href="https://wa.me/${esc(String(m.phone).replace(/\D/g, ""))}" target="_blank" rel="noopener" style="color:#128c7e;display:block" dir="ltr">📱 ${esc(m.phone)}</a>` : ""}${m.email ? `<a href="mailto:${esc(m.email)}" style="color:var(--blue)">${esc(m.email)}</a>` : ""}</td><td style="white-space:pre-line;max-width:420px">${esc(m.message)}</td><td>${fmtDate(m.submittedAt)}</td>
          <td><button class="btn btn-danger btn-sm" data-del="${m.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="6" class="muted">لا توجد رسائل</td></tr>`}
      </table></div>`;
    if (tab === "ratings") {
      const max = Math.max(1, ...rates.dist);
      body = `
      <div class="rt-admin">
        <div class="rt-admin-avg"><b>${rates.avg || "—"}</b><span>${"★".repeat(Math.round(rates.avg))}<i>${"★".repeat(5 - Math.round(rates.avg))}</i></span><small>${rates.count} تقييم</small></div>
        <div class="rt-admin-dist">${[5, 4, 3, 2, 1].map((n) => `<div><span>${n} ★</span><i><em style="width:${(rates.dist[n - 1] / max) * 100}%"></em></i><b>${rates.dist[n - 1]}</b></div>`).join("")}</div>
      </div>
      <div class="table-wrap"><table>
        <tr><th>التقييم</th><th>الاسم</th><th>التعليق</th><th>التاريخ</th><th></th></tr>
        ${rates.items.map((r) => `<tr><td style="white-space:nowrap;color:#d99a06;font-size:1.1rem">${"★".repeat(r.stars)}<span style="color:var(--line)">${"★".repeat(5 - r.stars)}</span></td><td>${esc(r.name || "زائر")}${r.userId ? ` <span class="tag blue">عضو</span>` : ""}</td><td style="white-space:pre-line;max-width:460px">${r.comment ? esc(r.comment) : `<span class="muted">بدون تعليق</span>`}</td><td>${fmtDate(r.at)}</td>
          <td><button class="btn btn-danger btn-sm" data-del="${r.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">لا توجد تقييمات بعد</td></tr>`}
      </table></div>`;
    }
    if (tab === "bookings") {
      const S = bks.settings, st = bks.stats;
      const BST = { pending: ["⏳ بانتظار التثبيت", "amber"], approved: ["✅ معتمد", "green"], done: ["🏁 خلصنا", "blue"], rejected: ["❌ ملغي", "red"] };
      const wa = (x) => `https://wa.me/${String(x.phone || "").replace(/\D/g, "").replace(/^0/, "970")}?text=${encodeURIComponent(`أهلاً ${x.name} 👋 معك فريق منح بلس بخصوص حجزك #${x.id} لخدمة التقديم على المنح.`)}`;
      body = `
      <div class="bk-adm-stats"><div><b>${st.taken} / ${st.capacity}</b><span>مقاعد معتمدة</span></div><div><b>${st.remaining}</b><span>باقي</span></div>
        <div><b>${bks.items.filter((x) => x.status === "pending").length}</b><span>بانتظار التثبيت</span></div><div><b>${st.open ? "🟢 مفتوح" : "⛔ مكتمل/مسكّر"}</b><span>الحجز</span></div></div>
      ${adminMe.owner ? `<form id="bkSet" class="bk-set"><label>عدد المقاعد<input class="field" name="capacity" type="number" min="0" value="${S.capacity}"></label>
        <label>السعر ₪<input class="field" name="price" type="number" min="0" value="${S.price}"></label><label>عدد العرض<input class="field" name="promoCount" type="number" min="0" value="${S.promoCount}"></label>
        <label>سعر العرض ₪<input class="field" name="promoPrice" type="number" min="0" value="${S.promoPrice}"></label><label>العربون ₪<input class="field" name="deposit" type="number" min="0" value="${S.deposit}"></label>
        <label class="bk-chk"><input type="checkbox" name="open" ${S.open ? "checked" : ""}> الحجز مفتوح</label><button class="btn btn-gold btn-sm">حفظ</button></form>` : ""}
      <p class="muted" style="margin:10px 0">🔒 رقم الطالب بيظهر للمتطوع بس بعد ما يضغط «استلام». الاستلام وكل مرة بيشوف فيها الرقم بتنسجّل وبتبين هون${adminMe.owner ? " وبسجل النشاط" : ""}. الاعتماد بيصير بس بعد تأكيد العربون، وأول ${S.promoCount} معتمدين سعرهم ${S.promoPrice} ₪.</p>
      <div class="table-wrap"><table>
        <tr><th>#</th><th>الطالب</th><th>التواصل</th><th>الطلب</th><th>العربون</th><th>الحالة</th><th>مين استلمه</th><th></th></tr>
        ${bks.items.map((x) => `<tr>
          <td><b>#${x.id}</b>${x.seq ? `<br><span class="tag green">مقعد ${x.seq}</span><br><small>${x.price} ₪</small>` : ""}</td>
          <td><b>${esc(x.name)}</b><br><small class="muted">${fmtDate(x.createdAt)}</small></td>
          <td style="white-space:nowrap">${x.locked ? (x.claimedBy ? `<span class="muted">🔒 مع ${esc(x.claimedBy.name)}</span>` : `<button class="btn btn-gold btn-sm" data-claim="${x.id}">🔓 استلام والتواصل</button>`)
            : `<a href="${wa(x)}" target="_blank" rel="noopener" dir="ltr">📱 ${esc(x.phone)}</a>${x.email ? `<br><small dir="ltr">${esc(x.email)}</small>` : ""}${!x.claimedBy ? `<br><button class="btn btn-ghost btn-sm" data-claim="${x.id}">استلام</button>` : ""}`}</td>
          <td style="font-size:.9rem;max-width:300px">${x.level ? `🎓 ${esc(x.level)}<br>` : ""}${x.target ? `🎯 ${esc(x.target)}<br>` : ""}${x.notes ? `<span class="muted" style="white-space:pre-line">${esc(x.notes)}</span>` : ""}</td>
          <td>${x.locked ? (x.deposit ? "✅" : "—") : `<label class="bk-chk"><input type="checkbox" data-dep="${x.id}" ${x.deposit ? "checked" : ""}> مدفوع</label>${x.payer ? `<br><small>👤 ${esc(x.payer)}</small>` : ""}${x.receipt ? `<br><button class="btn btn-ghost btn-sm" data-rcpt="${x.id}">🧾 الإشعار</button>` : ""}`}</td>
          <td><span class="tag ${BST[x.status][1]}">${BST[x.status][0]}</span>${x.locked ? "" : `<br><select class="field" data-bst="${x.id}" style="margin-top:6px;padding:6px">${Object.entries(BST).map(([k, v]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${v[0]}</option>`).join("")}</select>`}</td>
          <td style="font-size:.85rem">${x.claimedBy ? `👤 <b>${esc(x.claimedBy.name)}</b><br><small class="muted">${fmtDate(x.claimedBy.at)}</small>` : `<span class="muted">لسا ما حدا</span>`}
            ${adminMe.owner && (x.views || []).length ? `<details><summary>👁️ شاف الرقم ${x.views.length} مرة</summary>${x.views.map((v) => `<div>${esc(v.name)} · ${new Date(v.at).toLocaleString("ar-EG")}</div>`).join("")}</details>` : ""}</td>
          <td>${adminMe.owner ? `<button class="btn btn-danger btn-sm" data-bkdel="${x.id}">حذف</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="muted">ما في حجوزات لسا</td></tr>`}
      </table></div>`;
    }
    if (tab === "team") {
      const ST = { new: ["🆕 جديد", "amber"], accepted: ["✅ مقبول", "green"], rejected: ["❌ مرفوض", "red"] };
      const n = (k) => team.items.filter((x) => x.status === k).length;
      body = `
      <p class="muted" style="margin-bottom:12px">طلبات الانضمام: <b>${team.items.length}</b> · جديد: <b>${n("new")}</b> · مقبول: <b>${n("accepted")}</b> · مرفوض: <b>${n("rejected")}</b> — <a href="/join" target="_blank" style="color:var(--blue)">صفحة الانضمام ↗</a></p>
      <div class="table-wrap"><table>
        <tr><th>الاسم</th><th>الواتساب</th><th>معلومات</th><th>المجالات والوقت</th><th>ليش بده ينضم</th><th>الحالة</th><th></th></tr>
        ${team.items.map((t) => `<tr>
          <td><b>${esc(t.name)}</b>${t.email ? `<br><a href="mailto:${esc(t.email)}" style="color:var(--blue);font-size:.85rem">${esc(t.email)}</a>` : ""}<br><small class="muted">${fmtDate(t.at)}</small></td>
          <td style="white-space:nowrap"><a href="https://wa.me/${esc(String(t.whatsapp).replace(/[^0-9]/g, ""))}?text=${encodeURIComponent(`أهلاً ${t.name} 👋 معك فريق منح بلس، بخصوص طلب انضمامك للفريق 🤝`)}" target="_blank" rel="noopener" style="color:#128c7e;font-weight:800" dir="ltr">🟢 ${esc(t.whatsapp)}</a></td>
          <td style="font-size:.9rem">📍 ${esc(t.country)}<br>🎂 ${esc(t.age)} سنة<br>🎓 ${esc(t.level)}${t.field ? `<br>📚 ${esc(t.field)}` : ""}</td>
          <td style="font-size:.9rem">${t.roles.map((r) => `<span class="tag blue" style="margin:2px">${esc(team.roles[r] || r)}</span>`).join("")}<br>⏱️ ${esc(t.hours)}${t.experience ? `<details style="margin-top:4px"><summary class="muted" style="cursor:pointer">الخبرات</summary><div style="white-space:pre-line">${esc(t.experience)}</div></details>` : ""}</td>
          <td style="white-space:pre-line;max-width:340px;font-size:.92rem">${esc(t.motivation)}</td>
          <td><span class="tag ${ST[t.status][1]}">${ST[t.status][0]}</span></td>
          <td style="white-space:nowrap">${t.status !== "accepted" ? `<button class="btn btn-ghost btn-sm" data-st="${t.id}:accepted">✅ قبول</button> ` : ""}${t.status !== "rejected" ? `<button class="btn btn-ghost btn-sm" data-st="${t.id}:rejected">❌ رفض</button> ` : ""}${t.status === "accepted" ? `<button class="btn btn-gold btn-sm" data-vc="${t.id}">🏅 شهادة</button> ` : ""}<button class="btn btn-danger btn-sm" data-del="${t.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">لا توجد طلبات بعد — شارك رابط <b>minahgaza.org/join</b> 🤝</td></tr>`}
      </table></div>`;
    }
    if (tab === "volcerts") {
      const f = vcPrefill || {}; vcPrefill = null;
      const today = new Date().toISOString().slice(0, 10);
      const v = (k, d = "") => esc(f[k] != null ? f[k] : d);
      body = `
      <div class="panel" style="max-width:860px;margin-bottom:18px">
        <h2>🏅 إصدار شهادة تطوع جديدة</h2>
        <p class="muted" style="font-size:.9rem">الشهادة بتاخد رقم تسلسلي فريد ورمز أمان مشفّر وQR، وأي حدا (لجان المنح) بيقدر يتحقق منها على <a href="/verify" target="_blank" style="color:var(--blue)">minahgaza.org/verify ↗</a> — ومن صفحة التحقق بتنزّلها PDF.</p>
        <form class="form" id="vcForm" style="margin-top:12px">
          <div class="vc-adm-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div><label>الاسم بالعربي</label><input class="field" name="nameAr" required maxlength="80" value="${v("nameAr")}" placeholder="سارة أحمد المصري"></div>
            <div><label>الاسم بالإنجليزي (زي الجواز)</label><input class="field" name="nameEn" required maxlength="80" dir="ltr" value="${v("nameEn")}" placeholder="Sara Ahmed Al-Masri"></div>
            <div><label>الجنس (لصياغة النص)</label><select class="field" name="gender"><option value="m">ذكر</option><option value="f" ${f.gender === "f" ? "selected" : ""}>أنثى</option></select></div>
            <div><label>اختيار سريع للمجال</label><select class="field" id="vcPreset"><option value="">— اختر —</option>${Object.entries(VC_ROLES).map(([k, r]) => `<option value="${k}">${r[0]}</option>`).join("")}</select></div>
            <div><label>مجال التطوع (عربي)</label><input class="field" name="roleAr" required maxlength="120" value="${v("roleAr")}"></div>
            <div><label>مجال التطوع (English)</label><input class="field" name="roleEn" required maxlength="120" dir="ltr" value="${v("roleEn")}"></div>
            <div><label>من تاريخ</label><input class="field" type="date" name="start" required value="${v("start")}"></div>
            <div><label>إلى تاريخ</label><input class="field" type="date" name="end" required value="${v("end", today)}"></div>
            <div><label>نوع الوثيقة</label><select class="field" name="idType"><option value="passport">جواز سفر</option><option value="id">هوية شخصية</option></select></div>
            <div><label>رقم الجواز / الهوية (اختياري — بيظهر على الشهادة)</label><input class="field" name="idNumber" maxlength="25" dir="ltr" placeholder="P1234567" pattern="[A-Za-z0-9\- ]{4,25}"></div>
            <div><label>عدد ساعات التطوع</label><input class="field" type="number" name="hours" required min="1" max="5000" value="${v("hours")}"></div>
            <div><label>اسم الموقّع (عربي / English)</label><div style="display:flex;gap:6px"><input class="field" name="signerAr" value="إدارة منح بلس"><input class="field" name="signerEn" dir="ltr" value="Minah Plus Management"></div></div>
          </div>
          <input type="hidden" name="teamId" value="${v("teamId")}">
          <button class="btn btn-gold" style="margin-top:12px">🏅 إصدار الشهادة</button>
        </form>
      </div>
      <p class="muted" style="margin-bottom:10px">الشهادات الصادرة: <b>${vcs.items.length}</b> · سارية: <b>${vcs.items.filter((c) => c.status === "valid").length}</b> — <a href="/verify/MPV-DEMO-2026" target="_blank" style="color:var(--blue)">شوف شهادة نموذجية ↗</a></p>
      <div class="table-wrap"><table>
        <tr><th>رقم الشهادة</th><th>المتطوع</th><th>المجال</th><th>الفترة</th><th>الساعات</th><th>الحالة</th><th></th></tr>
        ${vcs.items.map((c) => `<tr>
          <td dir="ltr" style="font-family:monospace;font-weight:800;white-space:nowrap">${esc(c.serial)}<br><small class="muted">${esc(c.code)}</small></td>
          <td><b>${esc(c.nameAr)}</b><br><small class="muted" dir="ltr">${esc(c.nameEn)}</small>${c.idNumber ? `<br><small dir="ltr">🪪 ${esc(c.idNumber)}</small>` : ""}</td>
          <td style="font-size:.9rem">${esc(c.roleAr)}</td>
          <td style="font-size:.85rem;white-space:nowrap">${esc(c.start)}<br>${esc(c.end)}</td>
          <td>${esc(c.hours)}</td>
          <td>${c.status === "valid" ? `<span class="tag green">✅ سارية</span>` : `<span class="tag red">⛔ ملغاة</span>`}</td>
          <td style="white-space:nowrap"><a class="btn btn-primary btn-sm" href="/verify/${esc(c.serial)}" target="_blank">📄 عرض / PDF</a>
            <button class="btn btn-ghost btn-sm" data-vcopy="${esc(c.serial)}" data-vname="${esc(c.nameAr)}">🔗 نسخ</button>
            <button class="btn btn-ghost btn-sm" data-vid="${esc(c.serial)}" data-vidv="${esc(c.idNumber || "")}" data-vidt="${esc(c.idType || "passport")}">🪪 ${c.idNumber ? "تعديل الجواز" : "إضافة جواز/هوية"}</button>
            <button class="btn btn-ghost btn-sm" data-vst="${esc(c.serial)}:${c.status === "valid" ? "revoked" : "valid"}">${c.status === "valid" ? "⛔ إلغاء" : "♻️ تفعيل"}</button>
            <button class="btn btn-danger btn-sm" data-del="${esc(c.serial)}">حذف</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">ما في شهادات صادرة لسا</td></tr>`}
      </table></div>`;
    }
    if (tab === "push") body = `
      <div class="panel" style="max-width:620px">
        <h2>🔔 إشعارات الجوال</h2>
        ${pushStats && pushStats.enabled ? `<p class="muted">عدد الأجهزة المشتركة: <b>${pushStats.subscribers}</b></p>
        <p class="muted" style="font-size:.88rem">لما تضغط 📧 جنب أي منحة، أو تضيف منحة جديدة وتفعّل الإرسال، بيوصل إيميل وإشعار جوال مع بعض. ومن هون بتقدر تبعت إشعار خاص لكل المشتركين.</p>
        <form class="form" id="pushForm" style="margin-top:14px">
          <div><label>العنوان</label><input class="field" name="title" required maxlength="100" placeholder="مثلاً: 🔥 باقي 3 أيام على منحة SOAS"></div>
          <div><label>النص</label><textarea class="field" name="body" maxlength="240" placeholder="سطر أو سطرين"></textarea></div>
          <div><label>الرابط لما يضغط على الإشعار</label><input class="field" name="url" value="/" dir="ltr" placeholder="/scholarship/8"></div>
          <button class="btn btn-primary">🚀 إرسال الإشعار</button>
        </form>` : `<p class="muted">الإشعارات لسا مش مفعّلة على السيرفر.</p>`}
      </div>`;
    if (tab === "password") body = `
      <form class="panel form" id="pwForm" style="max-width:480px">
        <h2>تغيير كلمة المرور</h2>
        ${adminMe.mustChange ? `<p class="adm-note">🔐 إنت داخل بكلمة سر مؤقتة. اكتبها بخانة «كلمة المرور الحالية» واختار كلمة سر جديدة خاصة فيك.</p>` : ""}
        ${pwField("currentPassword", "كلمة المرور الحالية", "current-password")}
        ${pwField("newPassword", "كلمة المرور الجديدة (8 أحرف على الأقل)", "new-password")}
        ${pwField("confirm", "تأكيد كلمة المرور الجديدة", "new-password")}
        <button class="btn btn-primary">حفظ</button>
      </form>`;

    if (tab === "admins") body = adminsView(admins);
    if (tab === "log") body = dbPanel() + logView(logs.items, admins.items);

    app.innerHTML = `
      <div class="container admin-wrap page-enter">
        <div class="admin-top"><h1 style="font-size:1.8rem">⚙️ لوحة التحكم <small class="adm-me">${adminMe.owner ? "👑 المدير العام" : "👤 " + esc(adminMe.name)}</small></h1>
          <div style="display:flex;gap:8px"><a class="btn btn-ghost btn-sm" href="/" target="_blank">عرض الموقع ↗</a><button class="btn btn-danger btn-sm" id="logout">تسجيل الخروج</button></div></div>
        <div class="tabs">${tabs.map(([k, l]) => `<button class="btn btn-sm ${tab === k ? "btn-primary" : "btn-ghost"}" data-tab="${k}">${l}</button>`).join("")}</div>
        ${body}
      </div>`;

    $("#logout").onclick = () => { localStorage.removeItem("adminToken"); adminMe = null; store.scholarships = store.news = null; AdminLogin(); };
    if (tab === "admins") bindAdmins(admins);
    if (tab === "bookings") {
      const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); Admin("bookings"); } catch (e) { toast((e.data && e.data.message) || (e.message === "noperm" ? "ما عندك صلاحية" : "صار خطأ"), 4000); Admin("bookings"); } };
      const f = $("#bkSet"); if (f) f.onsubmit = (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); d.open = f.open.checked; act(() => api("/booking/settings", { method: "PATCH", auth: true, body: JSON.stringify(d) }), "انحفظت الإعدادات"); };
      $$("[data-claim]").forEach((b) => (b.onclick = () => confirm("رح ينسجّل إنك استلمت هالطلب وشفت رقم الطالب، وبيبين للمدير. متأكد؟") && act(() => api(`/booking/${b.dataset.claim}/claim`, { method: "POST", auth: true }), "استلمت الطلب ✅")));
      $$("[data-dep]").forEach((b) => (b.onchange = () => act(() => api(`/booking/${b.dataset.dep}`, { method: "PATCH", auth: true, body: JSON.stringify({ deposit: b.checked }) }))));
      $$("[data-bst]").forEach((b) => (b.onchange = () => act(() => api(`/booking/${b.dataset.bst}`, { method: "PATCH", auth: true, body: JSON.stringify({ status: b.value }) }), "تم التحديث")));
      $$("[data-rcpt]").forEach((b) => (b.onclick = async () => {
        try { const r = await api(`/booking/${b.dataset.rcpt}/receipt`, { auth: true }); const u = `data:${r.type};base64,${r.data}`;
          const bg = document.createElement("div"); bg.className = "modal-bg";
          bg.innerHTML = `<div class="modal" style="max-width:620px"><button type="button" class="modal-x">✕</button><h2>🧾 إشعار التحويل · #${b.dataset.rcpt}</h2>${r.type === "application/pdf" ? `<iframe src="${u}" style="width:100%;height:70vh;border:0"></iframe>` : `<img src="${u}" style="width:100%;border-radius:12px">`}</div>`;
          document.body.appendChild(bg); bg.onclick = (e) => { if (e.target === bg || e.target.classList.contains("modal-x")) bg.remove(); };
        } catch (e) { toast((e.data && e.data.message) || "ما قدرنا نفتح الإشعار", 4000); }
      }));
      $$("[data-bkdel]").forEach((b) => (b.onclick = () => confirm("حذف الحجز نهائياً؟") && act(() => api(`/booking/${b.dataset.bkdel}`, { method: "DELETE", auth: true }), "انحذف")));
    }
    if (tab === "log") { bindLog(logs.items, admins.items); bindDb(); }
    $$("[data-tab]").forEach((b) => (b.onclick = () => Admin(b.dataset.tab)));
    const path = { scholarships: "/scholarships", news: "/announcements", messages: "/contact", users: "/users", ratings: "/ratings", team: "/team", volcerts: "/volcert" }[tab];
    const items = tab === "scholarships" ? sch : news;
    const add = $("#addBtn"); if (add) add.onclick = () => openEditor(tab, null);
    $$("[data-edit]").forEach((b) => (b.onclick = () => openEditor(tab, items.find((x) => String(x.id) === b.dataset.edit))));
    $$("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm(tab === "users" ? "حذف هذا المستخدم نهائياً؟" : "هل أنت متأكد من الحذف؟")) return;
      try { await api(`${path}/${b.dataset.del}`, { method: "DELETE", auth: true }); store.scholarships = store.news = null; toast("تم الحذف"); Admin(tab); }
      catch (err) { handleAdminErr(err); }
    }));
    $$("[data-st]").forEach((b) => (b.onclick = async () => {
      const [id, status] = b.dataset.st.split(":");
      b.disabled = true;
      try { await api(`/team/${id}`, { method: "PATCH", auth: true, body: JSON.stringify({ status }) }); toast(status === "accepted" ? "تم القبول ✅ — تواصل معه على الواتساب" : "تم الرفض"); Admin(tab); }
      catch (err) { b.disabled = false; handleAdminErr(err); }
    }));
    $$("[data-vc]").forEach((b) => (b.onclick = () => {
      const t = team.items.find((x) => String(x.id) === b.dataset.vc);
      const rs = t.roles.filter((r) => VC_ROLES[r]);
      vcPrefill = { nameAr: t.name, roleAr: rs.map((r) => VC_ROLES[r][0]).join(" و"), roleEn: rs.map((r) => VC_ROLES[r][1]).join(" & "), start: String(t.at).slice(0, 10), teamId: t.id };
      Admin("volcerts");
    }));
    const vcf = $("#vcForm");
    if (vcf) {
      $("#vcPreset").onchange = (e) => { const r = VC_ROLES[e.target.value]; if (r) { vcf.roleAr.value = r[0]; vcf.roleEn.value = r[1]; } };
      vcf.onsubmit = async (e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(vcf));
        d.hours = Number(d.hours); d.teamId = d.teamId ? Number(d.teamId) : null;
        const btn = vcf.querySelector("button"); btn.disabled = true;
        try {
          const c = await api("/volcert", { method: "POST", auth: true, body: JSON.stringify(d) });
          toast(`🏅 انصدرت الشهادة ${c.serial}`, 5000);
          window.open("/verify/" + c.serial, "_blank");
          Admin("volcerts");
        } catch (err) { btn.disabled = false; if (err.status === 400 && err.data && err.data.message) toast(err.data.message); else handleAdminErr(err); }
      };
    }
    $$("[data-vcopy]").forEach((b) => (b.onclick = () => {
      const u = "https://minahgaza.org/verify/" + b.dataset.vcopy;
      const txt = `🏅 مبروك ${b.dataset.vname}!\nهاي شهادة التطوع تبعتك من منح بلس — بتقدر تنزّلها PDF وأي لجنة منح بتقدر تتحقق منها من هون:\n${u}`;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("تم نسخ الرسالة مع رابط الشهادة ✅"), () => prompt("انسخ:", txt));
    }));
    $$("[data-vid]").forEach((b) => (b.onclick = async () => {
      const v = prompt("رقم جواز السفر أو الهوية (اتركه فاضي للحذف):", b.dataset.vidv);
      if (v === null) return;
      const isId = v.trim() && confirm("هل هذا رقم هوية شخصية؟\n(موافق = هوية، إلغاء = جواز سفر)");
      try { await api(`/volcert/${b.dataset.vid}`, { method: "PATCH", auth: true, body: JSON.stringify({ idNumber: v.trim(), idType: isId ? "id" : "passport" }) }); toast("تم التحديث ✅ — رمز الأمان تغيّر، نزّل الشهادة من جديد", 5000); Admin(tab); }
      catch (err) { if (err.status === 400 && err.data && err.data.message) toast(err.data.message); else handleAdminErr(err); }
    }));
    $$("[data-vst]").forEach((b) => (b.onclick = async () => {
      const [serial, status] = b.dataset.vst.split(":");
      if (status === "revoked" && !confirm("إلغاء الشهادة؟ صفحة التحقق رح تبين إنها ملغاة.")) return;
      b.disabled = true;
      try { await api(`/volcert/${serial}`, { method: "PATCH", auth: true, body: JSON.stringify({ status }) }); toast(status === "revoked" ? "تم إلغاء الشهادة" : "تم تفعيل الشهادة ✅"); Admin(tab); }
      catch (err) { b.disabled = false; handleAdminErr(err); }
    }));
    $$("[data-notify]").forEach((b) => (b.onclick = async () => {
      const s = sch.find((x) => String(x.id) === b.dataset.notify);
      if (!confirm(`إرسال إيميل وإشعار جوال عن «${s.title}» لكل المشتركين؟` + (s.notifiedAt ? "\n\n⚠️ تم إرسال إشعار عنها من قبل." : ""))) return;
      b.disabled = true;
      try { notifyToast(await api(`/scholarships/${s.id}/notify`, { method: "POST", auth: true })); store.scholarships = null; Admin(tab); }
      catch (err) { b.disabled = false; handleAdminErr(err); }
    }));
    const pw = $("#pwForm");
    if (pw) pw.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(pw));
      if (d.newPassword !== d.confirm) return toast("كلمتا المرور غير متطابقتين");
      try { const r = await api("/auth/change-password", { method: "POST", auth: true, body: JSON.stringify({ currentPassword: d.currentPassword, newPassword: d.newPassword }) }); if (r && r.token) localStorage.setItem("adminToken", r.token); toast("تم تغيير كلمة المرور ✓"); pw.reset(); if (adminMe.mustChange) Admin(); }
      catch (err) { if (err.status === 400) toast("كلمة المرور الحالية غير صحيحة"); else handleAdminErr(err); }
    };
  }

  function notifyToast(n) {
    if (!n) return;
    if (n.total === 0 && n.push && !n.error) return toast(n.push.sent ? `🔔 انبعت إشعار الجوال لـ ${n.push.sent} جهاز ✓` : n.push.error ? "⚠️ ما انبعت الإشعار: " + n.push.error : "ما في أجهزة مفعّل عليها الإشعارات لسا", 5000);
    const p = n.push && n.push.sent ? ` · 🔔 ${n.push.sent} جهاز` : "";
    if (n.error === "email not configured") return toast(p ? `🔔 انبعت إشعار الجوال لـ ${n.push.sent} جهاز (الإيميل مش مفعّل)` : "⚠️ الإيميل لسا مش مفعّل على الموقع — ما انبعت إشعار", 5000);
    if (!n.total && !p) return toast("ما في مشتركين بالتنبيهات لسا");
    toast((n.failed ? `📧 انبعت لـ ${n.sent} من ${n.total} — الباقي ما انبعت (غالباً وصلنا الحد اليومي)` : `📧 انبعت الإيميل لـ ${n.sent} مشترك ✓`) + p, 5000);
  }

  // ---------- Admins (owner only): add by email, permissions, temporary passwords ----------
  const permTags = (perms, all) => perms.map((k) => `<span class="tag blue">${esc(all[k] || k)}</span>`).join(" ");
  const permBoxes = (all, sel) => `<div class="adm-perms">${Object.entries(all).map(([k, l]) => `<label class="check"><input type="checkbox" name="perm" value="${k}" ${sel.includes(k) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>`;
  function adminsView(d) {
    return `
      <div class="panel" style="max-width:760px;margin-bottom:18px">
        <h2>➕ إضافة مشرف جديد</h2>
        <p class="muted" style="font-size:.9rem">بتضيفه بإيميله، والموقع بيعمل كلمة سر مؤقتة بتبعتها إله. أول ما يدخل بيطلب منه يغيّرها. وكل شي بيعمله بيظهرلك بـ «📜 سجل النشاط».</p>
        <form class="form" id="admForm">
          <div class="grid-2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">
            <div><label>الاسم</label><input class="field" name="name" required maxlength="80" placeholder="مثلاً: ندى"></div>
            <div><label>الإيميل</label><input class="field" name="email" type="email" required dir="ltr" placeholder="name@gmail.com"></div>
          </div>
          <label style="margin-top:6px">الصلاحيات (شو بيقدر يشوف ويعدّل)</label>
          ${permBoxes(d.perms, ["scholarships", "news"])}
          <button class="btn btn-gold">🔐 إضافة وإنشاء كلمة سر</button>
        </form>
      </div>
      <div class="table-wrap"><table>
        <tr><th>المشرف</th><th>الصلاحيات</th><th>الحالة</th><th>آخر دخول</th><th></th></tr>
        ${d.items.map((a) => `<tr>
          <td><b>${esc(a.name)}</b><br><small class="muted" dir="ltr">${esc(a.email)}</small><br><small class="muted">أضيف ${fmtDate(a.createdAt)}</small></td>
          <td style="max-width:320px">${permTags(a.perms, d.perms)}</td>
          <td>${a.disabled ? `<span class="tag red">⏸️ موقوف</span>` : `<span class="tag green">✅ فعّال</span>`}${a.mustChange ? `<br><small class="muted">لسا ما غيّر كلمة السر المؤقتة</small>` : ""}</td>
          <td style="font-size:.85rem">${a.lastLoginAt ? fmtDate(a.lastLoginAt) + "<br><small class='muted'>" + new Date(a.lastLoginAt).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }) + "</small>" : "—"}</td>
          <td style="white-space:nowrap">
            <button class="btn btn-ghost btn-sm" data-aedit="${a.id}">✏️ الصلاحيات</button>
            <button class="btn btn-ghost btn-sm" data-alog="${a.id}">📜 نشاطه</button>
            <button class="btn btn-ghost btn-sm" data-areset="${a.id}">🔑 كلمة سر جديدة</button>
            <button class="btn btn-ghost btn-sm" data-atog="${a.id}">${a.disabled ? "▶️ تفعيل" : "⏸️ إيقاف"}</button>
            <button class="btn btn-danger btn-sm" data-adel="${a.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">ما في مشرفين مضافين لسا — ضيف أول واحد من فوق</td></tr>`}
      </table></div>`;
  }
  function showCreds(a, password, fresh) {
    const msg = `السلام عليكم ${a.name} 👋\n${fresh ? "تمت إضافتك كمشرف/ة على منصة منح بلس 💚" : "هاي كلمة سر جديدة لحسابك بلوحة تحكم منح بلس 🔐"}\n\n🔗 رابط الدخول: https://minahgaza.org/admin\n📧 الإيميل: ${a.email}\n🔑 كلمة السر المؤقتة: ${password}\n\n⚠️ أول ما تدخل غيّر كلمة السر من تبويب «🔑 كلمة المرور»، وما تشاركها مع حدا.`;
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal form" style="max-width:520px">
      <h2>${fresh ? "✅ انضاف المشرف" : "🔑 كلمة سر جديدة"}</h2>
      <p class="muted">انسخ البيانات وابعتها للمشرف على الخاص. <b>كلمة السر بتظهر هون مرة وحدة بس</b>، ولما يدخل بيطلب منه يغيّرها.</p>
      <div class="adm-cred"><span>الإيميل</span><b dir="ltr">${esc(a.email)}</b><span>كلمة السر</span><b dir="ltr" class="adm-pw">${esc(password)}</b></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn btn-gold" id="credCopy" type="button">📋 نسخ رسالة الدخول</button>
        <button class="btn btn-ghost" id="credClose" type="button">تم</button>
      </div></div>`;
    document.body.appendChild(bg);
    $("#credCopy").onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(msg) : Promise.reject()).then(() => toast("تم نسخ الرسالة ✅ — ابعتها ع الواتساب"), () => prompt("انسخ:", msg));
    $("#credClose").onclick = () => { bg.remove(); Admin("admins"); };
  }
  function editPerms(a, all) {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal form" style="max-width:560px">
      <h2>✏️ صلاحيات ${esc(a.name)}</h2>
      <div><label>الاسم</label><input class="field" name="name" required maxlength="80" value="${esc(a.name)}"></div>
      ${permBoxes(all, a.perms)}
      <div style="display:flex;gap:8px"><button class="btn btn-primary">حفظ</button><button class="btn btn-ghost" type="button" data-x>إلغاء</button></div></form>`;
    document.body.appendChild(bg);
    const f = bg.querySelector("form");
    bg.querySelector("[data-x]").onclick = () => bg.remove();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const perms = [...f.querySelectorAll("[name=perm]:checked")].map((x) => x.value);
      if (!perms.length) return toast("اختار صلاحية وحدة على الأقل");
      try { await api(`/admins/${a.id}`, { method: "PATCH", auth: true, body: JSON.stringify({ name: f.name.value, perms }) }); bg.remove(); toast("تم الحفظ ✓"); Admin("admins"); }
      catch (err) { if (err.data && err.data.message) toast(err.data.message); else handleAdminErr(err); }
    };
  }
  function bindAdmins(d) {
    const f = $("#admForm");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const perms = [...f.querySelectorAll("[name=perm]:checked")].map((x) => x.value);
      if (!perms.length) return toast("اختار صلاحية وحدة على الأقل");
      const btn = f.querySelector("button"); btn.disabled = true;
      try { const r = await api("/admins", { method: "POST", auth: true, body: JSON.stringify({ name: f.name.value, email: f.email.value, perms }) }); showCreds(r.admin, r.password, true); }
      catch (err) { btn.disabled = false; if (err.data && err.data.message) toast(err.data.message); else handleAdminErr(err); }
    };
    const find = (id) => d.items.find((x) => String(x.id) === id);
    $$("[data-aedit]").forEach((b) => (b.onclick = () => editPerms(find(b.dataset.aedit), d.perms)));
    $$("[data-alog]").forEach((b) => (b.onclick = () => { logFilter = { who: b.dataset.alog, act: "", q: "" }; Admin("log"); }));
    $$("[data-areset]").forEach((b) => (b.onclick = async () => {
      const a = find(b.dataset.areset);
      if (!confirm(`عمل كلمة سر جديدة لـ ${a.name}؟ القديمة رح توقف وبيطلع من حسابه.`)) return;
      try { const r = await api(`/admins/${a.id}/reset`, { method: "POST", auth: true }); showCreds(r.admin, r.password, false); }
      catch (err) { handleAdminErr(err); }
    }));
    $$("[data-atog]").forEach((b) => (b.onclick = async () => {
      const a = find(b.dataset.atog);
      if (!a.disabled && !confirm(`إيقاف ${a.name}؟ ما رح يقدر يدخل للوحة التحكم لحد ما ترجع تفعّله.`)) return;
      try { await api(`/admins/${a.id}`, { method: "PATCH", auth: true, body: JSON.stringify({ disabled: !a.disabled }) }); toast(a.disabled ? "تم التفعيل ✅" : "تم الإيقاف ⏸️"); Admin("admins"); }
      catch (err) { handleAdminErr(err); }
    }));
    $$("[data-adel]").forEach((b) => (b.onclick = async () => {
      const a = find(b.dataset.adel);
      if (!confirm(`حذف المشرف ${a.name} نهائياً؟ (سجل نشاطه بضل محفوظ)`)) return;
      try { await api(`/admins/${a.id}`, { method: "DELETE", auth: true }); toast("تم الحذف"); Admin("admins"); }
      catch (err) { handleAdminErr(err); }
    }));
  }

  // ---------- Activity log (owner only) ----------
  const ACTS = {
    login: ["🔓", "دخل للوحة التحكم", "auth"], login_failed: ["⚠️", "محاولة دخول فاشلة", "auth"], password_change: ["🔑", "غيّر كلمة السر", "auth"],
    scholarship_create: ["🎓", "أضاف منحة", "content"], scholarship_update: ["✏️", "عدّل منحة", "content"], scholarship_delete: ["🗑️", "حذف منحة", "content"],
    news_create: ["📰", "نشر خبر", "content"], news_update: ["✏️", "عدّل خبر", "content"], news_delete: ["🗑️", "حذف خبر", "content"],
    scholarship_notify: ["📧", "بعت إيميل وإشعار عن منحة", "notify"], push_send: ["🔔", "بعت إشعار جوال", "notify"],
    user_delete: ["👤", "حذف مستخدم", "other"], message_delete: ["✉️", "حذف رسالة", "other"], rating_delete: ["⭐", "حذف تقييم", "other"],
    team_status: ["🤝", "غيّر حالة طلب تطوع", "other"], team_delete: ["🤝", "حذف طلب تطوع", "other"],
    volcert_create: ["🏅", "أصدر شهادة تطوع", "other"], volcert_id: ["🪪", "عدّل جواز/هوية بشهادة", "other"], volcert_status: ["🏅", "غيّر حالة شهادة", "other"], volcert_delete: ["🗑️", "حذف شهادة تطوع", "other"],
    giveaway_draw: ["🎁", "عمل سحب على الجوائز", "other"],
    booking_claim: ["🔓", "استلم حجز تقديم وشاف رقم الطالب", "other"], booking_update: ["📝", "عدّل حجز تقديم", "other"], booking_delete: ["🗑️", "حذف حجز تقديم", "other"], booking_settings: ["⚙️", "عدّل إعدادات حجز التقديم", "other"],
    admin_create: ["👮", "أضاف مشرف", "admins"], admin_update: ["👮", "عدّل صلاحيات مشرف", "admins"], admin_reset: ["🔑", "عمل كلمة سر جديدة لمشرف", "admins"],
    admin_disable: ["⏸️", "أوقف مشرف", "admins"], admin_enable: ["▶️", "فعّل مشرف", "admins"], admin_delete: ["🗑️", "حذف مشرف", "admins"],
  };
  const ACT_GROUPS = { "": "كل الأنواع", content: "المنح والأخبار", notify: "الإشعارات", other: "باقي الأقسام", admins: "إدارة المشرفين", auth: "الدخول وكلمات السر" };
  const FIELD_AR = { title: "العنوان", university: "الجامعة", country: "الدولة", degreeLevel: "المرحلة", coverageType: "نوع التمويل", deadline: "آخر موعد", imageUrl: "الصورة",
    applyUrl: "رابط التقديم", featured: "مميزة", criteria: "الشروط", benefits: "المزايا", majors: "التخصصات", language: "اللغة", documents: "الأوراق المطلوبة", steps: "خطوات التقديم",
    notes: "ملاحظات", infoUrl: "رابط المعلومات", guideUrl: "رابط الدليل", guidePdf: "ملف الدليل PDF", links: "أزرار الروابط", status: "الحالة", seoTitle: "عنوان SEO", seoDesc: "وصف SEO", contactEmail: "إيميل التواصل", description: "الوصف",
    body: "النص", urgent: "عاجل", image: "الصورة", buttonUrl: "رابط الزر", buttonLabel: "نص الزر", name: "الاسم", perms: "الصلاحيات", disabled: "موقوف" };
  const STATUS_AR = { new: "جديد", accepted: "مقبول", rejected: "مرفوض", valid: "سارية", revoked: "ملغاة" };
  const whoKey = (by) => (by ? (by.owner ? "owner" : String(by.id)) : "");
  const fmtFull = (iso) => new Date(iso).toLocaleString("ar", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
  function logDetails(x) {
    const d = x.details || {};
    const out = [];
    if (d.changes) out.push(d.changes.length ? `<table class="adm-diff"><tr><th>الحقل</th><th>قبل</th><th>بعد</th></tr>${d.changes.map((c) => `<tr><td>${esc(FIELD_AR[c.f] || c.f)}</td><td class="old">${esc(c.from ?? "—")}</td><td class="new">${esc(c.to ?? "—")}</td></tr>`).join("")}</table>` : `<small class="muted">حفظ بدون تغيير</small>`);
    if (d.from || d.to) out.push(`${d.from ? esc(STATUS_AR[d.from] || d.from) + " ← " : ""}<b>${esc(STATUS_AR[d.to] || d.to || "")}</b>`);
    if (d.perms) out.push("الصلاحيات: " + d.perms.map((k) => esc((adminMe.allPerms || {})[k] || k)).join("، "));
    if (d.notify) out.push("🔔 مع إشعار للمشتركين");
    if (d.result) { const r = d.result; out.push(`النتيجة: ${r.push && r.push.sent != null ? "🔔 " + r.push.sent + " جهاز " : ""}${r.sent != null ? "· 📧 " + r.sent + " " : ""}${r.error ? "⚠️ " + esc(r.error) : ""}`); }
    if (d.body) out.push("النص: " + esc(d.body));
    if (d.url) out.push(`الرابط: <span dir="ltr">${esc(d.url)}</span>`);
    if (d.message) out.push(`<span style="white-space:pre-line">${esc(d.message)}</span>`);
    if (d.comment) out.push("التعليق: " + esc(d.comment));
    if (d.roleAr) out.push(`${esc(d.roleAr)} · ${esc(d.start)} → ${esc(d.end)} · ${esc(d.hours)} ساعة`);
    if (d.idNumber !== undefined) out.push("الجواز/الهوية: " + (d.idNumber ? `<span dir="ltr">${esc(d.idNumber)}</span>` : "انحذف"));
    if (d.winners) out.push("الفائزين: " + (d.winners.map((w) => `${w.place}. ${esc(w.name)}`).join("، ") || "—"));
    if (d.reason) out.push(d.reason === "disabled" ? "الحساب موقوف" : "كلمة سر غلط");
    return out.map((h) => `<div>${h}</div>`).join("");
  }
  function logView(items, admins) {
    return `
      <div class="panel adm-log-head">
        <p class="muted" style="margin:0 0 10px">هون بيظهر كل شي بيصير بلوحة التحكم: مين عمل، شو عمل، وإيمتى — بالتفصيل (حتى شو تغيّر بالضبط بأي تعديل).</p>
        <div class="adm-filters">
          <select class="field" id="lgWho"><option value="">كل المشرفين</option><option value="owner">👑 المدير العام</option>${admins.map((a) => `<option value="${a.id}">👤 ${esc(a.name)}</option>`).join("")}</select>
          <select class="field" id="lgAct">${Object.entries(ACT_GROUPS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
          <input class="field" id="lgQ" placeholder="🔍 بحث (اسم منحة، خبر...)">
        </div>
      </div>
      <div id="lgList" class="adm-log"></div>`;
  }
  function bindLog(items) {
    const w = $("#lgWho"), a = $("#lgAct"), q = $("#lgQ");
    w.value = logFilter.who; a.value = logFilter.act; q.value = logFilter.q;
    const draw = () => {
      logFilter = { who: w.value, act: a.value, q: q.value.trim() };
      const list = items.filter((x) => (!logFilter.who || whoKey(x.by) === logFilter.who) && (!logFilter.act || (ACTS[x.action] || [])[2] === logFilter.act)
        && (!logFilter.q || JSON.stringify([x.target, x.details, x.by]).includes(logFilter.q)));
      let day = "";
      $("#lgList").innerHTML = list.slice(0, 400).map((x) => {
        const [ic, label] = ACTS[x.action] || ["•", x.action];
        const dd = new Date(x.at).toLocaleDateString("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        const head = dd !== day ? `<h3 class="adm-day">${(day = dd)}</h3>` : "";
        const t = x.target || {};
        return `${head}<div class="adm-ev ${x.action === "login_failed" ? "warn" : ""}">
          <span class="adm-ev-ic">${ic}</span>
          <div class="adm-ev-b">
            <div><b>${x.by ? (x.by.owner ? "👑 المدير العام" : esc(x.by.name)) : "—"}</b> ${label}${t.title ? ` <q>${esc(t.title)}</q>` : t.id ? ` <span dir="ltr">#${esc(t.id)}</span>` : ""}</div>
            <div class="adm-ev-d">${logDetails(x)}</div>
            <small class="muted" title="${esc(x.ua || "")}">🕒 ${fmtFull(x.at)}${x.by && x.by.email ? ` · <span dir="ltr">${esc(x.by.email)}</span>` : ""}${x.ip ? ` · IP <span dir="ltr">${esc(x.ip)}</span>` : ""}</small>
          </div></div>`;
      }).join("") || `<p class="muted" style="padding:20px">ما في نشاط مسجّل${logFilter.who || logFilter.act || logFilter.q ? " بهاد الفلتر" : " لسا"}</p>`;
    };
    w.onchange = a.onchange = draw; q.oninput = draw;
    draw();
  }

  function handleAdminErr(err) {
    if (err.message === "noperm") toast("⛔ ما عندك صلاحية لهاد الإجراء");
    else if (err.message === "unauthorized") { toast("انتهت الجلسة، سجّل الدخول مجدداً"); AdminLogin(); }
    else toast("حدث خطأ، تأكد من البيانات وحاول مجدداً");
  }

  function openEditor(tab, item) {
    const isS = tab === "scholarships";
    const v = item || {};
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal form" id="editForm">
      <h2>${item ? "✏️ تعديل" : "➕ إضافة"} ${isS ? "منحة" : "خبر"}</h2>
      <div><label>العنوان *</label><input class="field" name="title" required value="${esc(v.title)}"></div>
      ${isS ? `
        <div class="form-row">
          <div><label>الجامعة / الجهة المانحة</label><input class="field" name="university" value="${esc(v.university)}"></div>
          <div><label>الدولة</label><input class="field" name="country" list="countryList" value="${esc(v.country)}" placeholder="اكتب أو اختر"><datalist id="countryList">${Object.keys(FLAGS).map((c) => `<option>${c}</option>`).join("")}</datalist></div>
        </div>
        <div class="form-row">
          <div><label>المرحلة</label><select class="field" name="degreeLevel">${Object.entries(DEGREES).map(([k, l]) => `<option value="${k}" ${v.degreeLevel === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div><label>التمويل</label><select class="field" name="coverageType">${Object.entries(COVERAGE).map(([k, l]) => `<option value="${k}" ${v.coverageType === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        </div>
        <div class="form-row">
          <div><label>آخر موعد للتقديم (يظهر عليه العدّاد)</label><input class="field" type="date" name="deadline" value="${esc(v.deadline)}"></div>
          <div><label>رابط التقديم الرسمي</label><input class="field" type="url" name="applyUrl" value="${esc(v.applyUrl)}" placeholder="https://"></div>
        </div>
        <div><label>رابط صورة (اختياري)</label><input class="field" type="url" name="imageUrl" value="${esc(v.imageUrl)}" placeholder="https://"></div>
        <div><label>الشروط (كل شرط في سطر)</label><textarea class="field" name="criteria">${esc(v.criteria)}</textarea></div>
        <div><label>المزايا (كل ميزة في سطر)</label><textarea class="field" name="benefits">${esc(v.benefits)}</textarea></div>
        <details class="more-fields" ${v.majors || v.language || v.documents || v.steps || v.notes || v.infoUrl || v.contactEmail ? "open" : ""}><summary>➕ تفاصيل إضافية (اختياري)</summary>
          <div><label>التخصصات المتاحة (كل تخصص في سطر)</label><textarea class="field" name="majors">${esc(v.majors)}</textarea></div>
          <div><label>شروط اللغة (كل شرط في سطر)</label><textarea class="field" name="language">${esc(v.language)}</textarea></div>
          <div><label>الأوراق المطلوبة (كل ورقة في سطر)</label><textarea class="field" name="documents">${esc(v.documents)}</textarea></div>
          <div><label>طريقة التقديم (كل خطوة في سطر)</label><textarea class="field" name="steps">${esc(v.steps)}</textarea></div>
          <div><label>ملاحظات</label><textarea class="field" name="notes">${esc(v.notes)}</textarea></div>
          <div><label>🔗 أزرار الروابط (كل رابط بسطر: الاسم | الرابط — وسطر يبدأ بـ # عنوان مجموعة)</label><textarea class="field" name="links" dir="auto" placeholder="# التقديم&#10;نموذج التقديم | https://...">${esc(v.links)}</textarea></div>
          <div class="form-row">
            <div><label>رابط صفحة المنحة (إذا غير رابط التقديم)</label><input class="field" type="url" name="infoUrl" value="${esc(v.infoUrl)}" placeholder="https://"></div>
            <div><label>📘 رابط دليل التقديم (اختياري)</label><input class="field" name="guideUrl" dir="ltr" value="${esc(v.guideUrl)}" placeholder="/guides/....html"></div>
            <div><label>📘 ملف الدليل PDF (اختياري)</label><input class="field" name="guidePdf" dir="ltr" value="${esc(v.guidePdf)}" placeholder="/guides/....pdf"></div>
            <div><label>إيميل الاستفسار</label><input class="field" type="email" name="contactEmail" value="${esc(v.contactEmail)}" dir="ltr"></div>
          </div>
        </details>
        <div><label>شارة تنبيه (اختياري) — مثال: 🔥 قربت تفتح، يلا ابدأ</label><input class="field" name="status" maxlength="60" value="${esc(v.status)}" placeholder="تظهر على المنحة وبأعلى صفحة المنح"></div>
        <label class="check"><input type="checkbox" name="featured" ${v.featured ? "checked" : ""}> ⭐ منحة مميزة (تظهر في الصفحة الرئيسية)</label>
        ${item || !canDo("notify") ? "" : `<label class="check"><input type="checkbox" name="notify"> 🔔 أرسل إشعار جوال + إيميل للمشتركين عن هاي المنحة</label>`}
      ` : `
        <div><label>النص</label><textarea class="field" name="body">${esc(v.body)}</textarea></div>
        <div class="form-row">
          <div><label>نص الزر (اختياري)</label><input class="field" name="buttonLabel" maxlength="80" value="${esc(v.buttonLabel)}" placeholder="مثال: قدّم الآن"></div>
          <div><label>رابط الزر</label><input class="field" type="url" name="buttonUrl" value="${esc(v.buttonUrl)}" placeholder="https://" dir="ltr"></div>
        </div>
        <div><label>صورة المشاركة (اختياري)</label><input class="field" name="image" value="${esc(v.image)}" placeholder="/news/image.jpg أو https://" dir="ltr"></div>
        <label class="check"><input type="checkbox" name="urgent" ${v.urgent ? "checked" : ""}> 🔴 خبر عاجل</label>
        ${item || !canDo("notify") ? "" : `<label class="check"><input type="checkbox" name="notify"> 🔔 أرسل إشعار جوال للمشتركين عن هاد الخبر (للأخبار المهمة)</label>`}
      `}
      <div style="display:flex;gap:10px"><button class="btn btn-primary">💾 حفظ</button><button type="button" class="btn btn-ghost" id="cancel">إلغاء</button></div>
    </form>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.querySelector("#cancel").onclick = close;
    bg.onclick = (e) => { if (e.target === bg) close(); };
    const ef = bg.querySelector("#editForm");
    if (!isS && ef.urgent && ef.notify) ef.urgent.onchange = () => { if (ef.urgent.checked) ef.notify.checked = true; };
    bg.querySelector("#editForm").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const data = Object.fromEntries(new FormData(f));
      for (const k in data) if (data[k] === "") data[k] = null;
      if (isS) { data.featured = f.featured.checked; data.notify = !!(f.notify && f.notify.checked); } else { data.urgent = f.urgent.checked; data.notify = !!(f.notify && f.notify.checked); }
      const path = isS ? "/scholarships" : "/announcements";
      try {
        const btn = f.querySelector(".btn-primary"); btn.disabled = true; if (data.notify) btn.textContent = "⏳ جاري الحفظ والإرسال…";
        const saved = await api(item ? `${path}/${item.id}` : path, { method: item ? "PUT" : "POST", auth: true, body: JSON.stringify(data) }).finally(() => { btn.disabled = false; });
        close(); store.scholarships = store.news = null; toast("تم الحفظ ✓"); Admin(tab);
        if (saved && saved.notified) setTimeout(() => notifyToast(saved.notified), 1200);
      } catch (err) { handleAdminErr(err); }
    };
  }

  // ---------- Interactive effects ----------
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      io.unobserve(en.target);
      if (en.target.querySelector) en.target.querySelectorAll("[data-count]").forEach(countUp);
    });
  }, { threshold: 0.12 }) : null;
  function countUp(el) {
    if (el._done) return; el._done = true;
    const to = Number(el.dataset.count) || 0;
    if (reduce || !to) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1100;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function enhance(root = app) {
    $$(".reveal:not(.in)", root).forEach((el) => (io ? io.observe(el) : el.classList.add("in")));
    $$("[data-count]", root).forEach((el) => { if (!el.closest(".reveal")) countUp(el); });
  }
  // Card tilt + spotlight
  if (matchMedia("(pointer:fine)").matches && !reduce) {
    document.addEventListener("mousemove", (e) => {
      const c = e.target.closest && e.target.closest(".card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty("--mx", x + "px"); c.style.setProperty("--my", y + "px");
      c.style.transform = `perspective(900px) rotateY(${((x / r.width) - 0.5) * 6}deg) rotateX(${(0.5 - y / r.height) * 6}deg) translateY(-6px)`;
    });
    document.addEventListener("mouseout", (e) => {
      const c = e.target.closest && e.target.closest(".card");
      if (c && !c.contains(e.relatedTarget)) c.style.transform = "";
    });
  }
  // Button ripple
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn"); if (!b || reduce) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
    const sp = document.createElement("span");
    sp.className = "ripple"; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(sp); setTimeout(() => sp.remove(), 600);
  });
  // Scroll progress, sticky nav shadow, back-to-top
  const prog = $("#progress"), nav = $("#nav"), toTop = $("#toTop");
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    nav.classList.toggle("scrolled", scrollY > 10);
    toTop.classList.toggle("show", scrollY > 600);
  };
  addEventListener("scroll", onScroll, { passive: true });
  toTop.onclick = () => scrollTo({ top: 0, behavior: "smooth" });

  // ---------- Router ----------
  // ---------- "Download the app" section (button adapts to the device) ----------
  function deviceKind() {
    const ua = navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
    if (/android/i.test(ua)) return "android";
    return "desktop";
  }
  function appSection() {
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const kind = deviceKind();
    const ic = {
      android: `<svg viewBox="0 0 24 24"><path d="M17.6 9.48l1.84-3.18a.4.4 0 0 0-.69-.4l-1.86 3.22A11.4 11.4 0 0 0 12 8.08c-1.75 0-3.4.38-4.89 1.04L5.25 5.9a.4.4 0 1 0-.69.4L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"/></svg>`,
      ios: `<svg viewBox="0 0 24 24"><path d="M16.37 12.6c-.02-2.3 1.88-3.41 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.39-.92-2.39-3.66zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.67-1.09 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.28z"/></svg>`,
      desktop: `<svg viewBox="0 0 24 24"><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5l1 3h2v1.5H7V20h2l1-3H5a2 2 0 0 1-2-2V5zm2 0v10h14V5H5z"/></svg>`,
    };
    const label = { android: "حمّل لأندرويد", ios: "حمّل للآيفون", desktop: "ثبّت على الكمبيوتر" }[kind];
    const sub = { android: "Android · مجاني", ios: "iPhone · مجاني", desktop: "Windows / Mac · مجاني" }[kind];
    const others = { android: "آيفون وكمبيوتر", ios: "أندرويد وكمبيوتر", desktop: "أندرويد وآيفون" }[kind];
    return `<section class="block h-sec"><div class="container">
      <div class="h-app reveal">
        <div class="h-app-tx">
          <span class="h-app-kicker">📲 تطبيق منح بلس</span>
          <h2>${standalone ? "التطبيق مثبّت عندك ✓" : "كل المنح بجيبتك"}</h2>
          <p>${standalone ? "فعّل الإشعارات عشان يوصلك خبر كل منحة جديدة أول بأول." : "حمّل التطبيق مجاناً وخلّيك أول واحد بيعرف بالمنح الجديدة."}</p>
          <ul class="h-app-perks">
            <li><i>🔔</i>إشعار فوري بكل منحة جديدة</li>
            <li><i>⚡</i>خفيف وسريع، بيفتح من شاشتك</li>
            <li><i>📶</i>المنح اللي فتحتها بتفتح بدون نت</li>
          </ul>
          <div class="h-app-cta">
            ${standalone ? `<button class="h-app-btn" data-push><span class="h-app-ic">🔔</span><span><b>فعّل الإشعارات</b><small>مجاناً</small></span></button>`
              : `<button class="h-app-btn" data-install data-kind="${kind}"><span class="h-app-ic">${ic[kind]}</span><span><small>${sub}</small><b>${label}</b></span></button>`}
          </div>
          ${standalone ? "" : `<p class="h-app-note">✓ متوفر كمان لـ ${others} — افتح الموقع من الجهاز واضغط نفس الزر</p>`}
        </div>
        <div class="h-app-phone" aria-hidden="true">
          <div class="h-app-scr">
            <img src="/icon-192.png" alt="" width="64" height="64">
            <b>منح بلس</b><small>MinahPlus</small>
            <div class="h-app-notif"><img src="/icon-192.png" alt="" width="22" height="22"><div><b>🎓 منحة جديدة</b><small>ممولة بالكامل • آخر موعد قريب</small></div></div>
          </div>
        </div>
      </div>
    </div></section>`;
  }

  async function route() {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const params = new URLSearchParams(location.search);
    document.title = "منح بلس | MinahPlus";
    $$("#navLinks a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      a.classList.toggle("active", href === "/" ? path === "/" : path.startsWith(href));
    });
    $("#navLinks").classList.remove("open");
    renderAccountSlot();
    $$(".modal-bg").forEach((m) => m.remove());
    document.body.style.overflow = "";
    const parts = path.split("/").filter(Boolean);
    if (window.GIVEAWAY) window.GIVEAWAY.unmount();
    if (window.CERT) window.CERT.unmount();
    if (window.JOIN) window.JOIN.unmount();
    if (window.TEAMPAGE) window.TEAMPAGE.unmount();
    if (window.VERIFY) window.VERIFY.unmount();
    if (parts[0] === "join" && window.VOLUNTEER) window.VOLUNTEER.close();
    app.innerHTML = ["login", "register", "about", "contact", "checklist", "giveaway", "certificate", "join", "team", "verify"].includes(parts[0]) ? "" : skeleton(parts[0] === "scholarship" ? 3 : 6);
    window.scrollTo(0, 0);
    try {
      if (!parts.length) await Home();
      else if (parts[0] === "scholarships") await Listing(params);
      else if (parts[0] === "scholarship" && parts[1]) await Detail(decodeURIComponent(parts[1]));
      else if (parts[0] === "news" && parts[1]) await NewsPost(decodeURIComponent(parts[1]));
      else if (parts[0] === "news") await News();
      else if (parts[0] === "faq") await Faq();
      else if (parts[0] === "about") About();
      else if (parts[0] === "privacy") await Privacy();
      else if (parts[0] === "contact") Contact();
      else if (parts[0] === "services") Services(params);
      else if (parts[0] === "checklist") await Checklist();
      else if (parts[0] === "giveaway") await Giveaway();
      else if (parts[0] === "certificate") await Certificate();
      else if (parts[0] === "join") await Join();
      else if (parts[0] === "team") await Team();
      else if (parts[0] === "verify") await VerifyCert(parts[1]);
      else if (parts[0] === "login") Login();
      else if (parts[0] === "register") Register();
      else if (parts[0] === "account") await Account(params);
      else if (parts[0] === "admin") await Admin();
      else app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><div style="font-size:3rem">🧭</div><h2>الصفحة غير موجودة</h2><a class="btn btn-primary" href="/" style="margin-top:12px">الرئيسية</a></div></div>`;
      app.firstElementChild && app.firstElementChild.classList.add("page-enter");
      enhance();
      onScroll();
      if (window.syncPushButtons) window.syncPushButtons();
    } catch (e) {
      console.error(e);
      app.innerHTML = errorView();
    }
  }

  // ---------- Init ----------
  $("#menuBtn").onclick = () => $("#navLinks").classList.toggle("open");
  $("#year").textContent = Math.max(new Date().getFullYear(), 2027);
  // ---- Winter snow (canvas, behind clicks). Off for reduced motion; the ❄️ button turns it off/on. ----
  (function snow() {
    if (/bot|crawl|spider/i.test(navigator.userAgent) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const btn = document.createElement("button"); btn.className = "snow-btn"; btn.type = "button";
    document.body.appendChild(btn);
    let cv = null, raf = 0;
    const start = () => {
      cv = document.createElement("canvas"); cv.className = "snow-cv"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
      const ctx = cv.getContext("2d"); let W, H, dpr;
      const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
      size(); addEventListener("resize", size);
      const N = innerWidth < 600 ? 45 : 90;
      const mk = (top) => ({ x: Math.random() * W, y: top ? -10 : Math.random() * H, r: 1 + Math.random() * 3, v: 0.4 + Math.random() * 1.1, a: Math.random() * 6.28, s: 0.01 + Math.random() * 0.02, o: 0.5 + Math.random() * 0.5 });
      const f = Array.from({ length: N }, () => mk(false));
      const tick = () => {
        ctx.clearRect(0, 0, W, H);
        for (const p of f) {
          p.y += p.v; p.a += p.s; p.x += Math.sin(p.a) * 0.6;
          if (p.y > H + 10) Object.assign(p, mk(true));
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28);
          ctx.fillStyle = `rgba(255,255,255,${p.o})`; ctx.shadowColor = "rgba(80,120,190,.55)"; ctx.shadowBlur = 4; ctx.fill();
        }
        raf = document.hidden ? 0 : requestAnimationFrame(tick);
      };
      document.addEventListener("visibilitychange", () => { if (!document.hidden && cv && !raf) raf = requestAnimationFrame(tick); });
      raf = requestAnimationFrame(tick);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; if (cv) cv.remove(); cv = null; };
    const set = (on) => { btn.textContent = on ? "❄️" : "☀️"; btn.title = on ? "إيقاف الثلج" : "تشغيل الثلج"; btn.setAttribute("aria-label", btn.title); on ? (cv || start()) : stop(); };
    let on = localStorage.getItem("snowOff") !== "1"; set(on);
    btn.onclick = () => { on = !on; localStorage.setItem("snowOff", on ? "0" : "1"); set(on); };
  })();
  $("#footSocial").innerHTML = SOCIALS.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener" class="f-soc"><span>${ICONS[x.icon]}</span>${x.name}</a>`).join("");
  // First visit: invite the student to sign in, create an account, or continue as a guest.
  // Not shown to signed-in students, search engines, or on the sign-in pages themselves.
  // ---- Rating popup (rate.js): on a return visit, after some time on the site ----
  // Visits are counted once per browser session. Not shown again after rating; after
  // "later" it waits 5 days, and stops after 3 dismissals.
  // Volunteer invitation: once per visit, never over another popup, never after applying.
  // After a few "not now"s it only shows as a small pill so it never nags.
  function volunteerGate() {
    if (!JOIN_OPEN) return;
    const K = { visits: "vlVisits", later: "vlLater" };
    let visits = 0;
    try {
      if (localStorage.getItem("joinDone")) return;
      visits = Number(localStorage.getItem(K.visits) || 0);
      if (!sessionStorage.getItem("vlCounted")) { sessionStorage.setItem("vlCounted", "1"); localStorage.setItem(K.visits, String(++visits)); }
      if (sessionStorage.getItem("vlShown")) return;
    } catch { return; }
    let tries = 0;
    const show = async () => {
      if (sessionStorage.getItem("vlShown") || localStorage.getItem("joinDone")) return;
      const busy = /^\/(admin|login|register|certificate|join|verify)/.test(location.pathname) || document.querySelector(".welcome-bg, .slw-bg, .modal-bg, .rt-bg, #splash:not(.done)") || document.hidden;
      if (busy) { if (++tries < 30) setTimeout(show, 10000); return; }
      sessionStorage.setItem("vlShown", "1");
      try {
        if (!document.getElementById("vlCss")) await new Promise((ok) => { const l = document.createElement("link"); l.id = "vlCss"; l.rel = "stylesheet"; l.href = "/volunteer.css?v=1"; l.onload = l.onerror = ok; document.head.appendChild(l); });
        if (!window.VOLUNTEER) await (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/volunteer.js?v=1"));
      } catch { return; }
      const later = Number(localStorage.getItem(K.later) || 0);
      window.VOLUNTEER.open({
        variant: visits, compact: later >= 3, go,
        onClose(how) { if (how !== "join") localStorage.setItem(K.later, String(later + 1)); },
      });
    };
    setTimeout(show, 12000);
  }
  function rateGate() {
    const K = { visits: "rtVisits", done: "rtDone", next: "rtNextAt", skips: "rtSkips" };
    try {
      if (!sessionStorage.getItem("rtCounted")) {
        sessionStorage.setItem("rtCounted", "1");
        // Visitors from before this feature (welcome already seen) count as returning.
        let v = Number(localStorage.getItem(K.visits) || (localStorage.getItem("welcomeSeen") ? 1 : 0));
        localStorage.setItem(K.visits, String(v + 1));
      }
      if (localStorage.getItem(K.done) || Number(localStorage.getItem(K.skips) || 0) >= 3) return;
      if (Number(localStorage.getItem(K.visits)) < 2 || Date.now() < Number(localStorage.getItem(K.next) || 0)) return;
    } catch { return; }
    const device = () => { let d = localStorage.getItem("rtDevice"); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("rtDevice", d); } return d; };
    let tries = 0;
    const show = async () => {
      if (sessionStorage.getItem("rtShown")) return;
      const busy = /^\/(admin|login|register|certificate|join|verify)/.test(location.pathname) || document.querySelector(".welcome-bg, .slw-bg, .modal-bg, .rt-bg, .vl-root, #splash:not(.done)") || document.hidden;
      if (busy) { if (++tries < 20) setTimeout(show, 15000); return; }
      sessionStorage.setItem("rtShown", "1");
      try {
        if (!window.RATE) await (window.React ? Promise.resolve() : loadScript("/vendor/react18-htm.js?v=1")).then(() => loadScript("/rate.js?v=1"));
      } catch { return; }
      window.RATE.open({
        api, toast, icons: ICONS, user: () => user, device,
        onClose(rated) {
          if (rated) localStorage.setItem(K.done, String(Date.now()));
          else { localStorage.setItem(K.next, String(Date.now() + 5 * 86400000)); localStorage.setItem(K.skips, String(Number(localStorage.getItem(K.skips) || 0) + 1)); }
        },
      });
    };
    setTimeout(show, 40000);
  }

  // ---- Salawat reminder: shown once per visit to signed-in users ----
  function salawatGate(delay) {
    if (!user || sessionStorage.getItem("salawatShown") || document.querySelector(".slw-bg")) return;
    sessionStorage.setItem("salawatShown", "1");
    setTimeout(() => {
      if (!user || document.querySelector(".welcome-bg")) return;
      let count = Number(localStorage.getItem("salawatCount") || 0), tapped = 0;
      const bg = document.createElement("div");
      bg.className = "slw-bg";
      bg.innerHTML = `
        <div class="slw" role="dialog" aria-modal="true" aria-labelledby="slwTitle">
          <button class="slw-x" aria-label="إغلاق">✕</button>
          <div class="slw-star" aria-hidden="true"><svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="2.2"><rect x="22" y="22" width="56" height="56" rx="3"/><rect x="22" y="22" width="56" height="56" rx="3" transform="rotate(45 50 50)"/><circle cx="50" cy="50" r="21"/></g></svg><span>محمد</span></div>
          <p class="slw-hi">أهلاً ${esc((user.name || "").split(" ")[0])} 🤍</p>
          <h2 id="slwTitle">لا تنسَ الصلاة على النبي ﷺ</h2>
          <p class="slw-hadith">«مَن صلّى عليَّ صلاةً واحدة، صلّى اللهُ عليه بها عشرًا»<small>رواه مسلم</small></p>
          <button class="slw-btn" type="button"><span>اللهم صلِّ وسلّم على نبينا محمد ﷺ</span></button>
          <div class="slw-count" aria-live="polite"><b>${count}</b> صلاة مع موقعنا</div>
          <button class="slw-close" type="button">إغلاق</button>
        </div>`;
      const close = () => { bg.classList.add("out"); document.body.style.overflow = ""; setTimeout(() => bg.remove(), 350); document.removeEventListener("keydown", onKey); };
      const onKey = (e) => { if (e.key === "Escape") close(); };
      const btn = bg.querySelector(".slw-btn"), num = bg.querySelector(".slw-count b"), done = bg.querySelector(".slw-close");
      btn.addEventListener("click", (e) => {
        count++; tapped++; localStorage.setItem("salawatCount", String(count));
        num.textContent = count; num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
        btn.classList.remove("hit"); void btn.offsetWidth; btn.classList.add("hit");
        if (navigator.vibrate) navigator.vibrate(12);
        const r = btn.getBoundingClientRect(), card = bg.querySelector(".slw").getBoundingClientRect();
        const x = (e.clientX || r.left + r.width / 2) - card.left, y = r.top - card.top + r.height / 2;
        for (let i = 0; i < 9; i++) {
          const p = document.createElement("span");
          p.className = "slw-p"; p.textContent = i % 3 ? "✦" : "✧";
          p.style.left = x + "px"; p.style.top = y + "px";
          p.style.setProperty("--dx", (Math.random() * 180 - 90).toFixed(0) + "px");
          p.style.setProperty("--dy", (-80 - Math.random() * 120).toFixed(0) + "px");
          p.style.setProperty("--r", (Math.random() * 60 - 30).toFixed(0) + "deg");
          p.style.animationDelay = (i * 25) + "ms";
          bg.querySelector(".slw").appendChild(p); setTimeout(() => p.remove(), 1400);
        }
        if (tapped === 1) { done.textContent = "جزاك الله خيراً 🤍"; done.classList.add("gold"); }
      });
      bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest(".slw-x") || e.target.closest(".slw-close")) close(); });
      document.addEventListener("keydown", onKey);
      document.body.appendChild(bg); document.body.style.overflow = "hidden";
    }, delay);
  }

  function welcomeGate() {
    const seen = Number(localStorage.getItem("welcomeSeen") || 0);
    if (user || Date.now() - seen < 3 * 86400000 || /bot|crawl|spider|lighthouse|preview|facebookexternalhit|whatsapp|telegram/i.test(navigator.userAgent)) return;
    if (/^\/(login|register|account|admin|privacy|verify)/.test(location.pathname)) return;
    const bg = document.createElement("div");
    bg.className = "welcome-bg";
    bg.innerHTML = `
      <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="wTitle">
        <button class="welcome-x" aria-label="إغلاق">✕</button>
        <div class="welcome-top"><img src="/logo-full.webp?v=2" alt="منح بلس | MinahPlus"></div>
        <h2 id="wTitle">أهلاً فيك 👋</h2>
        <p class="muted">سجّل دخولك عشان تستفيد من كل ميزات الموقع مجاناً:</p>
        <ul class="welcome-perks">
          <li><span>🔔</span>إشعار على إيميلك بكل منحة جديدة بتناسب مرحلتك</li>
          <li><span>❤️</span>احفظ المنح وتابع عدّاد آخر موعد لكل وحدة</li>
          <li><span>⚡</span>اطلب خدماتنا بسرعة بدون ما تعيد كتابة بياناتك</li>
        </ul>
        ${googleSlot()}
        <div class="welcome-btns">
          <a class="btn btn-gold" href="/register" data-w="register">✨ إنشاء حساب مجاني</a>
          <a class="btn btn-primary" href="/login" data-w="login">تسجيل الدخول</a>
        </div>
        <button class="welcome-guest" data-w="guest">المتابعة كضيف ←</button>
      </div>`;
    const close = () => { localStorage.setItem("welcomeSeen", String(Date.now())); bg.classList.add("out"); document.body.style.overflow = ""; setTimeout(() => bg.remove(), 250); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    bg.addEventListener("click", (e) => {
      const w = e.target.closest("[data-w]");
      if (e.target === bg || e.target.closest(".welcome-x") || (w && w.dataset.w === "guest")) return close();
      if (w) { e.preventDefault(); sessionStorage.setItem("afterLogin", here()); close(); go(w.getAttribute("href")); }
    });
    setTimeout(() => {
      if (user || /^\/(login|register|account|admin|privacy)/.test(location.pathname)) return;
      document.body.appendChild(bg); document.body.style.overflow = "hidden";
      document.addEventListener("keydown", onKey);
      bg.querySelector(".btn-gold").focus({ preventScroll: true });
      sessionStorage.setItem("afterLogin", here());
      mountGoogle("continue_with", bg);
    }, sessionStorage.getItem("splashSeen") ? 900 : 2100);
  }
  // ---------- Install as an app (PWA) ----------
  {
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    let deferred = window.__bip || null;
    if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
    if (standalone) document.documentElement.classList.add("is-app");
    $$("[data-install]").forEach((a) => (a.hidden = standalone));

    const android = /android/i.test(navigator.userAgent);
    const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);
    const samsung = /SamsungBrowser/i.test(navigator.userAgent);
    const help = () => {
      let title, steps, extra = "";
      if (ios) {
        title = "ثبّت التطبيق على الآيفون 📲";
        steps = [
          `اضغط زر المشاركة <b class="ins-ico"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></b> تحت بالمتصفح Safari`,
          `انزل واختار <b>«إضافة إلى الشاشة الرئيسية»</b>`,
          `اضغط <b>«إضافة»</b>، وبيطلع التطبيق على شاشتك ✨`,
        ];
      } else if (samsung) {
        title = "ثبّت التطبيق على جوالك 📲";
        steps = [`اضغط القائمة <b>☰</b> تحت يمين`, `اختار <b>«إضافة صفحة إلى»</b> ثم <b>«الشاشة الرئيسية»</b>`, `اضغط <b>«إضافة»</b> ✨`];
      } else {
        title = "ثبّت التطبيق على جوالك 📲";
        if (!android) {
          title = "ثبّت التطبيق على الكمبيوتر 💻";
          steps = [`افتح الموقع بمتصفح <b>Chrome</b> أو <b>Edge</b>`, `اضغط أيقونة التثبيت <b>⊕</b> بآخر شريط العنوان فوق، أو القائمة <b>⋮</b> ← «تثبيت منح بلس»`, `اضغط <b>«تثبيت»</b> وبيطلعلك على سطح المكتب ✨`];
        } else steps = [
          `إذا فاتح الموقع من جوّا تطبيق (واتساب، فيسبوك...) افتحه بمتصفح <b>Chrome</b> أول — اضغط الزر تحت 👇`,
          `بـ Chrome اضغط القائمة <b>⋮</b> فوق`,
          `اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b> ✨`,
        ];
        if (android) extra = `<a class="slw-close gold ins-chrome" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.href)};end">افتح الموقع في Chrome ↗</a>`;
      }
      const bg = document.createElement("div");
      bg.className = "slw-bg ins-bg";
      bg.innerHTML = `
        <div class="ins" role="dialog" aria-modal="true">
          <button class="slw-x" aria-label="إغلاق">✕</button>
          <img src="/icon-192.png" alt="" width="72" height="72">
          <h2>${title}</h2>
          <ol>${steps.map((t, i) => `<li><span>${i + 1}</span><div>${t}</div></li>`).join("")}</ol>
          ${extra}
          <button class="slw-close ${extra ? "" : "gold"}">تمام، فهمت</button>
        </div>`;
      const close = () => { bg.classList.add("out"); document.body.style.overflow = ""; setTimeout(() => bg.remove(), 350); };
      bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest(".slw-x, .slw-close:not(a)")) close(); });
      document.body.appendChild(bg); document.body.style.overflow = "hidden";
    };
    const install = async () => {
      if (standalone) return toast("التطبيق مثبّت عندك ✓");
      if (deferred) {
        deferred.prompt();
        const r = await deferred.userChoice.catch(() => null);
        deferred = null;
        if (r && r.outcome === "accepted") { toast("جاري التثبيت… بيطلع التطبيق باسم «منح بلس» بقائمة التطبيقات خلال لحظات 🎉", 7000); hideBar(); }
        return;
      }
      help();
    };
    document.addEventListener("click", (e) => { const a = e.target.closest("[data-install]"); if (!a) return; e.preventDefault(); install(); });

    // Bar at the bottom: "download now" or "remind me later"
    let bar = null;
    const REMIND = "installRemindAt";
    const hideBar = () => { if (!bar) return; const b = bar; bar = null; b.classList.add("out"); setTimeout(() => b.remove(), 450); };
    const later = (ms, label) => {
      localStorage.setItem(REMIND, String(Date.now() + ms));
      if (!bar) return;
      bar.classList.add("done");
      bar.querySelector(".ib-done span").textContent = label;
      setTimeout(hideBar, 1900);
    };
    const showBar = () => {
      if (standalone || bar || localStorage.getItem("installDone")) return;
      const at = Number(localStorage.getItem(REMIND) || 0);
      if (Date.now() < at) return;
      if (/^\/(admin|login|register)/.test(location.pathname) || document.querySelector(".welcome-bg, .slw-bg, .modal-bg, .push-bar")) return setTimeout(showBar, 6000);
      const reminded = at > 0;
      bar = document.createElement("div");
      bar.className = "ins-bar";
      bar.setAttribute("role", "dialog");
      bar.innerHTML = `
        <div class="ib-main">
          <span class="ib-ico"><img src="/icon-192.png" alt="" width="46" height="46"></span>
          <div class="ib-txt"><b>${reminded ? "⏰ تذكير: حمّل التطبيق الآن" : "حمّل التطبيق الآن 📲"}</b><small>مجاني، والمنح الجديدة بتوصلك أول بأول</small></div>
          <button class="ins-go" data-install>تحميل</button>
        </div>
        <button class="ib-later-btn">ذكّرني لاحقاً</button>
        <div class="ib-later">
          <span class="ib-q">إمتى بدك نذكّرك؟</span>
          <div class="ib-chips">
            <button data-ms="3600000" data-l="بعد ساعة">⏱️ بعد ساعة</button>
            <button data-ms="86400000" data-l="بكرة">🌙 بكرة</button>
            <button data-ms="604800000" data-l="بعد أسبوع">📅 بعد أسبوع</button>
          </div>
          <button class="ib-never">لا شكراً</button>
        </div>
        <div class="ib-done"><i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><div><b>تمام، رح نذكّرك <span></span></b><small>بتلاقي التطبيق كمان بأسفل الموقع 👇</small></div></div>`;
      bar.querySelector(".ib-later-btn").onclick = () => bar.classList.add("ask");
      bar.querySelectorAll(".ib-chips button").forEach((c) => (c.onclick = () => later(Number(c.dataset.ms), c.dataset.l)));
      bar.querySelector(".ib-never").onclick = () => { localStorage.setItem(REMIND, String(Date.now() + 30 * 86400000)); hideBar(); };
      bar.querySelector(".ins-go").addEventListener("click", () => localStorage.setItem(REMIND, String(Date.now() + 3 * 86400000)));
      document.body.appendChild(bar);
    };
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; setTimeout(showBar, 6000); });
    window.addEventListener("appinstalled", () => { localStorage.setItem("installDone", "1"); hideBar(); $$("[data-install]").forEach((a) => (a.hidden = true)); });
    if (deferred || ((ios || android) && !standalone && matchMedia("(max-width: 900px)").matches)) setTimeout(showBar, 6000);
  }

  // ---------- Phone notifications (web push) ----------
  const PUSH = (() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const b64 = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
    const reg = () => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
    let keyP = null;
    const key = () => (keyP = keyP || api("/push/key").then((r) => r && r.key).catch(() => null));
    const current = async () => { if (!ok) return null; const r = await reg(); return r.pushManager.getSubscription(); };
    const state = async () => {
      if (!ok) return isIOS && !standalone ? "ios-install" : "unsupported";
      if (Notification.permission === "denied") return "denied";
      return (await current()) && Notification.permission === "granted" ? "on" : "off";
    };
    const levels = () => (user && user.degrees) || ["all"];
    const save = (sub) => api("/push/subscribe", { method: "POST", user: !!user, body: JSON.stringify({ subscription: sub.toJSON(), levels: levels() }) });
    async function enable() {
      if (!ok) {
        if (isIOS && !standalone) { toast("على الآيفون لازم تثبّت التطبيق أول، وبعدين فعّل الإشعارات من جوّاه 📲", 6000); $("[data-install]") && $("[data-install]").click(); }
        else toast("متصفحك ما بيدعم الإشعارات، جرّب Chrome 🙏", 5000);
        return false;
      }
      const k = await key();
      if (!k) { toast("الإشعارات لسا مش مفعّلة على الموقع"); return false; }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        toast(perm === "denied" ? "رفضت الإشعارات 🙁 فعّلها من إعدادات الموقع بالمتصفح (🔒 جنب الرابط)" : "ما تم التفعيل", 6000);
        return false;
      }
      const r = await reg();
      let sub = await r.pushManager.getSubscription();
      if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(k) });
      await save(sub);
      localStorage.setItem("pushOn", "1");
      r.showNotification("تم تفعيل الإشعارات ✓", { body: "رح يوصلك إشعار أول ما تنزل منحة جديدة 🎓", icon: "/icon-192.png", badge: "/badge-96.png", dir: "rtl", lang: "ar", tag: "welcome-push" }).catch(() => {});
      return true;
    }
    async function disable() {
      const sub = await current();
      if (sub) { await api("/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
      localStorage.removeItem("pushOn");
    }
    // Keep the server copy fresh (levels can change, browsers rotate subscriptions), but at most once a
    // week per browser, or when the subscription or levels changed. (Saving on every page load used up
    // the storage write quota.)
    if (ok && Notification.permission === "granted") current().then((s) => {
      if (!s) return;
      const sig = s.endpoint + "|" + levels().join(",") + "|" + (user ? user.id : "");
      let last = {}; try { last = JSON.parse(localStorage.getItem("pushSync") || "{}"); } catch {}
      if (last.sig === sig && Date.now() - (last.at || 0) < 7 * 864e5) return;
      save(s).then(() => localStorage.setItem("pushSync", JSON.stringify({ sig, at: Date.now() }))).catch(() => {});
    }).catch(() => {});
    return { ok, isIOS, standalone, state, enable, disable, key };
  })();

  // Buttons anywhere: [data-push] toggles notifications and keeps its label in sync.
  const pushLabel = (st) => ({ on: "🔕 إيقاف إشعارات المنح", denied: "🔔 الإشعارات محظورة من المتصفح" }[st] || "🔔 فعّل إشعارات المنح");
  const syncPushButtons = async () => {
    const st = await PUSH.state();
    $$("[data-push]").forEach((b) => { if (!b.classList.contains("ins-go") && !b.classList.contains("h-app-btn")) b.textContent = pushLabel(st); b.dataset.state = st; if (st === "unsupported") b.hidden = true; });
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-push]"); if (!b) return;
    e.preventDefault();
    b.disabled = true;
    try {
      if (b.dataset.state === "on") { await PUSH.disable(); toast("تم إيقاف الإشعارات"); }
      else if (await PUSH.enable()) toast("🔔 تم تفعيل الإشعارات، رح نبلّغك بكل منحة جديدة", 4500);
    } catch (err) {
      console.warn("push", err);
      toast("ما زبط التفعيل 🙁 تأكد إنك فاتح الموقع من Chrome (مش وضع التصفح الخفي) وجرّب كمان مرة", 6000);
    }
    b.disabled = false;
    syncPushButtons(); hidePushBar();
  });
  window.syncPushButtons = syncPushButtons;

  // Gentle prompt at the bottom (never together with the install bar).
  let pushBar = null;
  const PREM = "pushRemindAt";
  const hidePushBar = () => { if (!pushBar) return; const b = pushBar; pushBar = null; b.classList.add("out"); setTimeout(() => b.remove(), 450); };
  const showPushBar = async () => {
    if (pushBar || !PUSH.ok || Notification.permission !== "default") return;
    if (Date.now() < Number(localStorage.getItem(PREM) || 0)) return;
    if (!(await PUSH.key())) return;
    if (/^\/(admin|login|register)/.test(location.pathname) || document.querySelector(".welcome-bg, .slw-bg, .modal-bg, .ins-bar")) return setTimeout(showPushBar, 8000);
    pushBar = document.createElement("div");
    pushBar.className = "ins-bar push-bar";
    pushBar.setAttribute("role", "dialog");
    pushBar.innerHTML = `
      <div class="ib-main">
        <span class="ib-bell" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/></svg><i></i></span>
        <div class="ib-txt"><b>خلّيك أول واحد بيعرف 🔔</b><small>إشعار على جوالك أول ما تنزل منحة جديدة</small></div>
        <button class="ins-go" data-push>تفعيل</button>
      </div>
      <button class="ib-later-btn">ذكّرني لاحقاً</button>
      <div class="ib-later">
        <span class="ib-q">إمتى بدك نذكّرك؟</span>
        <div class="ib-chips">
          <button data-ms="3600000" data-l="بعد ساعة">⏱️ بعد ساعة</button>
          <button data-ms="86400000" data-l="بكرة">🌙 بكرة</button>
          <button data-ms="604800000" data-l="بعد أسبوع">📅 بعد أسبوع</button>
        </div>
        <button class="ib-never">لا شكراً</button>
      </div>
      <div class="ib-done"><i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><div><b>تمام، رح نذكّرك <span></span></b><small>وبتقدر تفعّلها كمان من أسفل الموقع 👇</small></div></div>`;
    pushBar.querySelector(".ins-go").textContent = "تفعيل";
    pushBar.querySelector(".ins-go").dataset.state = "off";
    pushBar.querySelector(".ib-later-btn").onclick = () => pushBar.classList.add("ask");
    pushBar.querySelectorAll(".ib-chips button").forEach((c) => (c.onclick = () => {
      localStorage.setItem(PREM, String(Date.now() + Number(c.dataset.ms)));
      pushBar.classList.add("done"); pushBar.querySelector(".ib-done span").textContent = c.dataset.l; setTimeout(hidePushBar, 1900);
    }));
    pushBar.querySelector(".ib-never").onclick = () => { localStorage.setItem(PREM, String(Date.now() + 30 * 86400000)); hidePushBar(); };
    document.body.appendChild(pushBar);
  };
  syncPushButtons();
  if (PUSH.ok) setTimeout(showPushBar, PUSH.standalone ? 5000 : 30000);

  renderAccountSlot();
  // Floating WhatsApp button
  {
    const wrap = $("#waFloat"), menu = $("#waMenu"), btn = $("#waBtn");
    const group = CFG.WHATSAPP_GROUP_URL, channel = CFG.WHATSAPP_CHANNEL_URL;
    if (!group && !channel && !WA_NUM) wrap.remove();
    else {
      if (WA_NUM) $("#waDirect").href = waLink("مرحباً 👋 عندي استفسار من موقع منح بلس"); else $("#waDirect").remove();
      if (group) $("#waGroup").href = group; else $("#waGroup").remove();
      if (channel) $("#waChannel").href = channel; else $("#waChannel").remove();
      const setOpen = (o) => { menu.hidden = !o; wrap.classList.toggle("open", o); btn.setAttribute("aria-expanded", o); };
      btn.onclick = (e) => { e.stopPropagation(); setOpen(menu.hidden); };
      menu.onclick = (e) => { if (e.target.closest("a")) setOpen(false); };
      document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) setOpen(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    }
  }
  // Old #/ links (shared before the switch) keep working.
  if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1));
  // Internal links navigate without a full page load.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const href = a.getAttribute("href");
    if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/")) return;
    e.preventDefault();
    if (href !== here()) go(href); else window.scrollTo({ top: 0, behavior: "smooth" });
  });
  if (gwVisible()) { const nl = $("#navLinks"), g = document.createElement("a"); g.href = "/giveaway"; g.className = "nav-gw"; g.textContent = "🎁 السحب"; nl.insertBefore(g, nl.children[1]); }
  window.addEventListener("popstate", route);
  Promise.race([I18N.ready, new Promise((ok) => setTimeout(ok, 6000))]).then(route).finally(() => window.hideSplash && window.hideSplash());
  welcomeGate();
  rateGate();
  volunteerGate();
  if (!/^\/(login|register|admin)/.test(location.pathname)) salawatGate(sessionStorage.getItem("splashSeen") ? 800 : 2000);
})();
