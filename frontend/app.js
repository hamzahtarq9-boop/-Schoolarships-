(() => {
  const CFG = window.APP_CONFIG || {};
  const API = (CFG.API_BASE || "").replace(/\/$/, "");
  const app = document.getElementById("app");

  // ---------- Labels ----------
  const DEGREES = { Bachelor: "بكالوريوس", Master: "ماجستير", PhD: "دكتوراه", Diploma: "دبلوم", Training: "تدريب / دورات" };
  const COVERAGE = { "Fully Funded": "ممولة بالكامل", Partial: "ممولة جزئياً" };
  const FLAGS = { "تركيا": "🇹🇷", "ألمانيا": "🇩🇪", "بريطانيا": "🇬🇧", "المجر": "🇭🇺", "اليابان": "🇯🇵", "ماليزيا": "🇲🇾", "أمريكا": "🇺🇸", "كندا": "🇨🇦", "فرنسا": "🇫🇷", "الصين": "🇨🇳", "روسيا": "🇷🇺", "أستراليا": "🇦🇺", "كوريا الجنوبية": "🇰🇷", "إيطاليا": "🇮🇹", "هولندا": "🇳🇱", "السويد": "🇸🇪", "قطر": "🇶🇦", "السعودية": "🇸🇦", "الإمارات": "🇦🇪", "مصر": "🇪🇬", "الأردن": "🇯🇴", "فلسطين": "🇵🇸", "رومانيا": "🇷🇴", "بولندا": "🇵🇱" };

  // ---------- Helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");
  const lines = (s) => String(s || "").split(/\n|•|;/).map((x) => x.trim()).filter(Boolean);
  const daysLeft = (d) => (d ? Math.ceil((new Date(d + "T23:59:59") - new Date()) / 86400000) : null);
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }) : "مفتوح");
  const toast = (msg) => { const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2600); };
  const token = () => localStorage.getItem("adminToken");

  async function api(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    if (token()) headers.Authorization = "Bearer " + token();
    const res = await fetch(API + path, { ...opts, headers });
    if (res.status === 401 || res.status === 403) { if (token()) { localStorage.removeItem("adminToken"); } throw new Error("unauthorized"); }
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // ---------- Data store (API with sample fallback) ----------
  const store = { scholarships: null, news: null, offline: false };
  async function loadScholarships(force) {
    if (store.scholarships && !force) return store.scholarships;
    try { store.scholarships = await api("/scholarships"); store.offline = false; }
    catch { store.scholarships = window.SAMPLE_SCHOLARSHIPS || []; store.offline = true; }
    return store.scholarships;
  }
  async function loadNews(force) {
    if (store.news && !force) return store.news;
    try { store.news = await api("/announcements"); }
    catch { store.news = window.SAMPLE_ANNOUNCEMENTS || []; store.offline = true; }
    return store.news.slice().sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }

  // ---------- Components ----------
  function deadlineTag(d) {
    const n = daysLeft(d);
    if (n === null) return `<span class="tag teal">التقديم مفتوح</span>`;
    if (n < 0) return `<span class="tag red">انتهى التقديم</span>`;
    if (n <= 14) return `<span class="tag amber">متبقي ${n} يوم</span>`;
    return `<span class="tag teal">متبقي ${n} يوم</span>`;
  }
  function card(s) {
    const flag = FLAGS[s.country] || "🎓";
    return `
      <a class="card" href="#/scholarship/${encodeURIComponent(s.id)}">
        <div class="card-cover">
          ${s.imageUrl ? `<img src="${esc(safeUrl(s.imageUrl))}" alt="" loading="lazy">` : `<span>${flag}</span>`}
          ${s.featured ? `<span class="flag tag amber">⭐ مميزة</span>` : ""}
        </div>
        <div class="card-body">
          <div class="meta">
            ${s.country ? `<span class="tag">${flag} ${esc(s.country)}</span>` : ""}
            ${s.degreeLevel ? `<span class="tag">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
            ${s.coverageType ? `<span class="tag ${s.coverageType === "Fully Funded" ? "green" : ""}">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          </div>
          <h3>${esc(s.title)}</h3>
          ${s.university ? `<div class="muted">🏛️ ${esc(s.university)}</div>` : ""}
          <div class="card-foot"><span class="muted">📅 ${fmtDate(s.deadline)}</span>${deadlineTag(s.deadline)}</div>
        </div>
      </a>`;
  }
  const offlineBanner = () => (store.offline ? `<div class="banner">⚠️ يتم عرض بيانات تجريبية لأن الخادم غير متصل. عدّل <b>API_BASE</b> في ملف config.js.</div>` : "");
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));

  // ---------- Pages ----------
  async function Home() {
    const list = await loadScholarships();
    const open = list.filter((s) => (daysLeft(s.deadline) ?? 1) >= 0);
    const featured = (list.filter((s) => s.featured).length ? list.filter((s) => s.featured) : list).slice(0, 6);
    const latest = list.slice().sort((a, b) => (b.id > a.id ? 1 : -1)).slice(0, 6);
    const countries = uniq(list.map((s) => s.country));
    const closing = open.filter((s) => s.deadline).sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 3);

    app.innerHTML = `
      <section class="hero">
        <div class="container">
          <h1>ابحث عن <span>منحتك الدراسية</span> وابدأ رحلتك نحو المستقبل</h1>
          <p>أحدث المنح الممولة بالكامل والجزئية للبكالوريوس والماجستير والدكتوراه، مع الشروط والمزايا ورابط التقديم الرسمي.</p>
          <form class="search-box" id="heroSearch">
            <input name="q" placeholder="ابحث باسم المنحة أو الجامعة…">
            <select name="degree"><option value="">كل الدرجات</option>${Object.entries(DEGREES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
            <select name="country"><option value="">كل الدول</option>${countries.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
            <button class="btn btn-primary">🔍 بحث</button>
          </form>
          <div class="chips">${countries.slice(0, 8).map((c) => `<a class="chip" href="#/scholarships?country=${encodeURIComponent(c)}">${FLAGS[c] || "🌍"} ${esc(c)}</a>`).join("")}</div>
        </div>
      </section>

      <div class="container">
        <div class="stats">
          <div class="stat"><b>${list.length}</b>منحة منشورة</div>
          <div class="stat"><b>${open.length}</b>منحة مفتوحة الآن</div>
          <div class="stat"><b>${countries.length}</b>دولة</div>
          <div class="stat"><b>${list.filter((s) => s.coverageType === "Fully Funded").length}</b>ممولة بالكامل</div>
        </div>
        ${offlineBanner() ? `<div style="margin-top:20px">${offlineBanner()}</div>` : ""}
      </div>

      <section class="block"><div class="container">
        <div class="section-head"><h2>تصفّح حسب المرحلة</h2></div>
        <div class="cats">
          <a class="cat" href="#/scholarships?degree=Bachelor"><div class="ico">🎓</div><h3>منح البكالوريوس</h3><p class="muted">لطلاب التوجيهي والثانوية العامة</p></a>
          <a class="cat" href="#/scholarships?degree=Master"><div class="ico">📘</div><h3>منح الماجستير</h3><p class="muted">لخريجي البكالوريوس</p></a>
          <a class="cat" href="#/scholarships?degree=PhD"><div class="ico">🔬</div><h3>منح الدكتوراه</h3><p class="muted">للباحثين وحملة الماجستير</p></a>
        </div>
      </div></section>

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>⭐ منح مميزة</h2><a class="btn btn-ghost btn-sm" href="#/scholarships">عرض الكل ←</a></div>
        <div class="grid">${featured.map(card).join("") || `<div class="empty">لا توجد منح بعد</div>`}</div>
      </div></section>

      ${closing.length ? `<section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>⏰ تنتهي قريباً</h2></div>
        <div class="grid">${closing.map(card).join("")}</div>
      </div></section>` : ""}

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>🆕 أحدث المنح</h2></div>
        <div class="grid">${latest.map(card).join("")}</div>
      </div></section>

      <section class="block" style="padding-top:0"><div class="container">
        <div class="cta">
          <div><h2>لا تفوّت أي منحة!</h2><p>تابع قسم الأخبار ليصلك كل جديد عن مواعيد التقديم.</p></div>
          <a class="btn btn-accent" href="#/news">آخر الأخبار</a>
        </div>
      </div></section>`;

    document.getElementById("heroSearch").onsubmit = (e) => {
      e.preventDefault();
      const p = new URLSearchParams();
      for (const [k, v] of new FormData(e.target)) if (v) p.set(k, v);
      location.hash = "#/scholarships" + (p.toString() ? "?" + p : "");
    };
  }

  async function Listing(params) {
    const list = await loadScholarships();
    const countries = uniq(list.map((s) => s.country));
    const st = { q: params.get("q") || "", degree: params.get("degree") || "", country: params.get("country") || "", coverage: params.get("coverage") || "", openOnly: params.get("open") === "1", sort: params.get("sort") || "deadline" };
    const title = st.degree ? `منح ${DEGREES[st.degree] || st.degree}` : st.country ? `منح دراسية في ${st.country}` : "جميع المنح الدراسية";

    app.innerHTML = `
      <div class="page-head"><div class="container"><div class="breadcrumb"><a href="#/">الرئيسية</a> / المنح</div><h1>${esc(title)}</h1></div></div>
      <div class="container layout">
        <aside class="filters" id="filters">
          <div><label>بحث</label><input class="field" name="q" value="${esc(st.q)}" placeholder="اسم المنحة، الجامعة…"></div>
          <div><label>الدرجة العلمية</label><select class="field" name="degree"><option value="">الكل</option>${Object.entries(DEGREES).map(([k, v]) => `<option value="${k}" ${st.degree === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
          <div><label>الدولة</label><select class="field" name="country"><option value="">الكل</option>${countries.map((c) => `<option ${st.country === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
          <div><label>نوع التمويل</label><select class="field" name="coverage"><option value="">الكل</option>${Object.entries(COVERAGE).map(([k, v]) => `<option value="${k}" ${st.coverage === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
          <label class="check"><input type="checkbox" name="open" ${st.openOnly ? "checked" : ""}> المنح المفتوحة فقط</label>
          <button class="btn btn-ghost btn-sm" id="reset" type="button">مسح الفلاتر</button>
        </aside>
        <div>
          ${offlineBanner()}
          <div class="results-bar"><span id="count" class="muted"></span>
            <select class="field" name="sort" id="sort" style="width:auto">
              <option value="deadline" ${st.sort === "deadline" ? "selected" : ""}>الأقرب انتهاءً</option>
              <option value="newest" ${st.sort === "newest" ? "selected" : ""}>الأحدث</option>
              <option value="title" ${st.sort === "title" ? "selected" : ""}>أبجدياً</option>
            </select>
          </div>
          <div class="grid" id="results"></div>
        </div>
      </div>`;

    const filtersEl = document.getElementById("filters");
    const render = () => {
      const q = st.q.trim().toLowerCase();
      let r = list.filter((s) =>
        (!st.degree || s.degreeLevel === st.degree) &&
        (!st.country || s.country === st.country) &&
        (!st.coverage || s.coverageType === st.coverage) &&
        (!st.openOnly || (daysLeft(s.deadline) ?? 1) >= 0) &&
        (!q || [s.title, s.university, s.country, s.criteria, s.benefits].join(" ").toLowerCase().includes(q)));
      if (st.sort === "deadline") r.sort((a, b) => { const da = daysLeft(a.deadline), db = daysLeft(b.deadline); const ka = da === null ? 1e6 : da < 0 ? 1e7 - da : da; const kb = db === null ? 1e6 : db < 0 ? 1e7 - db : db; return ka - kb; });
      if (st.sort === "newest") r.sort((a, b) => (b.id > a.id ? 1 : -1));
      if (st.sort === "title") r.sort((a, b) => a.title.localeCompare(b.title, "ar"));
      document.getElementById("count").textContent = `${r.length} منحة`;
      document.getElementById("results").innerHTML = r.map(card).join("") || `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.5rem">🔎</div><h3>لا توجد نتائج</h3><p class="muted">جرّب تغيير الفلاتر</p></div>`;
      const p = new URLSearchParams();
      if (st.q) p.set("q", st.q); if (st.degree) p.set("degree", st.degree); if (st.country) p.set("country", st.country);
      if (st.coverage) p.set("coverage", st.coverage); if (st.openOnly) p.set("open", "1"); if (st.sort !== "deadline") p.set("sort", st.sort);
      history.replaceState(null, "", "#/scholarships" + (p.toString() ? "?" + p : ""));
    };
    filtersEl.addEventListener("input", (e) => {
      const n = e.target.name; if (!n) return;
      if (n === "open") st.openOnly = e.target.checked; else st[n] = e.target.value;
      render();
    });
    document.getElementById("sort").onchange = (e) => { st.sort = e.target.value; render(); };
    document.getElementById("reset").onclick = () => { location.hash = "#/scholarships"; };
    render();
  }

  async function Detail(id) {
    let s;
    const list = await loadScholarships();
    s = list.find((x) => String(x.id) === String(id));
    if (!s && !store.offline) { try { s = await api("/scholarships/" + encodeURIComponent(id)); } catch {} }
    if (!s) { app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h2>المنحة غير موجودة</h2><a class="btn btn-primary" href="#/scholarships" style="margin-top:12px">كل المنح</a></div></div>`; return; }
    document.title = s.title + " — " + (CFG.SITE_NAME || "منحتي");
    const n = daysLeft(s.deadline);
    const related = list.filter((x) => x.id !== s.id && (x.country === s.country || x.degreeLevel === s.degreeLevel)).slice(0, 3);
    const shareText = encodeURIComponent(s.title + " — " + location.href);

    app.innerHTML = `
      <div class="page-head"><div class="container">
        <div class="breadcrumb"><a href="#/">الرئيسية</a> / <a href="#/scholarships">المنح</a> / ${esc(s.country || "")}</div>
        <h1>${esc(s.title)}</h1>
        <div class="meta" style="margin-top:10px">
          ${s.country ? `<span class="tag">${FLAGS[s.country] || "🌍"} ${esc(s.country)}</span>` : ""}
          ${s.degreeLevel ? `<span class="tag">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
          ${s.coverageType ? `<span class="tag green">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          ${deadlineTag(s.deadline)}
        </div>
      </div></div>
      <div class="container detail">
        <div>
          ${s.imageUrl ? `<img src="${esc(safeUrl(s.imageUrl))}" alt="" style="border-radius:16px;margin-bottom:18px;width:100%;max-height:360px;object-fit:cover">` : ""}
          <div class="panel"><h2>📋 شروط التقديم</h2>${lines(s.criteria).length ? `<ul class="list">${lines(s.criteria).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          <div class="panel"><h2>🎁 مزايا المنحة</h2>${lines(s.benefits).length ? `<ul class="list">${lines(s.benefits).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          <div class="panel"><h2>💡 ملاحظة</h2><p class="muted">تأكد دائماً من المعلومات والمواعيد من الموقع الرسمي للمنحة قبل التقديم. التقديم على المنح الرسمية مجاني، فاحذر ممن يطلب منك المال مقابل القبول.</p></div>
        </div>
        <aside>
          <div class="panel">
            <div class="facts">
              <div><span>الجامعة</span><b>${esc(s.university || "—")}</b></div>
              <div><span>الدولة</span><b>${esc(s.country || "—")}</b></div>
              <div><span>الدرجة</span><b>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "—")}</b></div>
              <div><span>التمويل</span><b>${esc(COVERAGE[s.coverageType] || s.coverageType || "—")}</b></div>
              <div><span>آخر موعد</span><b>${fmtDate(s.deadline)}</b></div>
            </div>
            <div class="countdown ${n !== null && n < 0 ? "closed" : ""}">${n === null ? "التقديم مفتوح" : n < 0 ? "انتهى موعد التقديم" : `⏳ متبقي ${n} يوم على انتهاء التقديم`}</div>
            ${s.applyUrl && safeUrl(s.applyUrl) !== "#" ? `<a class="btn btn-primary" style="width:100%" href="${esc(safeUrl(s.applyUrl))}" target="_blank" rel="noopener">قدّم الآن ↗</a>` : ""}
            <div style="display:flex;gap:8px;margin-top:10px">
              <a class="btn btn-ghost btn-sm" style="flex:1" target="_blank" rel="noopener" href="https://wa.me/?text=${shareText}">واتساب</a>
              <a class="btn btn-ghost btn-sm" style="flex:1" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(s.title)}">تيليجرام</a>
              <button class="btn btn-ghost btn-sm" style="flex:1" id="copyLink">نسخ الرابط</button>
            </div>
          </div>
        </aside>
      </div>
      ${related.length ? `<section class="block" style="padding-top:0"><div class="container"><div class="section-head"><h2>منح مشابهة</h2></div><div class="grid">${related.map(card).join("")}</div></div></section>` : ""}`;
    document.getElementById("copyLink").onclick = () => navigator.clipboard.writeText(location.href).then(() => toast("تم نسخ الرابط ✓"));
  }

  async function News() {
    const list = await loadNews();
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>📰 الأخبار والإعلانات</h1><p class="muted">آخر التحديثات حول المنح ومواعيد التقديم</p></div></div>
      <div class="container" style="padding:24px 0 56px">${offlineBanner()}
        <div class="news">${list.map((a) => `
          <article class="news-item">
            <div class="meta" style="margin-bottom:6px">${a.urgent ? `<span class="tag red">🔴 عاجل</span>` : ""}<span class="tag">${fmtDate(a.publishedAt)}</span></div>
            <h3>${esc(a.title)}</h3>
            <p class="muted" style="white-space:pre-line">${esc(a.body)}</p>
          </article>`).join("") || `<div class="empty">لا توجد أخبار حالياً</div>`}
        </div>
      </div>`;
  }

  function About() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>من نحن</h1></div></div>
      <div class="container" style="padding:24px 0 56px;max-width:860px">
        <div class="panel">
          <h2>رسالتنا</h2>
          <p>${esc(CFG.SITE_NAME || "منحتي")} منصة مجانية تهدف إلى مساعدة الطلاب العرب في الوصول إلى فرص الدراسة في الخارج، عبر نشر المنح الدراسية الموثوقة بشكل منظم وواضح، مع شروطها ومزاياها وروابط التقديم الرسمية.</p>
        </div>
        <div class="panel">
          <h2>ماذا نقدّم؟</h2>
          <ul class="list"><li>منح للبكالوريوس والماجستير والدكتوراه</li><li>بحث وفلترة حسب الدولة والدرجة ونوع التمويل</li><li>تنبيه بالمواعيد النهائية</li><li>أخبار ونصائح للتقديم</li></ul>
        </div>
      </div>`;
  }

  function Contact() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>تواصل معنا</h1><p class="muted">عندك سؤال أو تعرف منحة نضيفها؟ راسلنا.</p></div></div>
      <div class="container" style="padding:24px 0 56px;max-width:720px">
        <form class="panel form" id="contactForm">
          <div class="form-row">
            <div><label>الاسم</label><input class="field" name="name" required></div>
            <div><label>البريد الإلكتروني</label><input class="field" type="email" name="email" required></div>
          </div>
          <div><label>رسالتك</label><textarea class="field" name="message" required></textarea></div>
          <button class="btn btn-primary">إرسال</button>
        </form>
      </div>`;
    document.getElementById("contactForm").onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target));
      try { await api("/contact", { method: "POST", body: JSON.stringify(body) }); toast("تم إرسال رسالتك بنجاح ✓"); e.target.reset(); }
      catch { toast("تعذّر الإرسال، حاول لاحقاً"); }
    };
  }

  // ---------- Admin ----------
  function AdminLogin() {
    app.innerHTML = `
      <div class="container" style="padding:64px 0;max-width:440px">
        <form class="panel form" id="loginForm">
          <h2>🔐 دخول لوحة التحكم</h2>
          <div><label>اسم المستخدم</label><input class="field" name="username" required autocomplete="username"></div>
          <div><label>كلمة المرور</label><input class="field" type="password" name="password" required autocomplete="current-password"></div>
          <button class="btn btn-primary">دخول</button>
        </form>
      </div>`;
    document.getElementById("loginForm").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api("/auth/login", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
        localStorage.setItem("adminToken", r.token); toast("مرحباً " + r.username); Admin();
      } catch (err) { toast(err.message === "unauthorized" ? "بيانات الدخول غير صحيحة" : "الخادم غير متصل"); }
    };
  }

  async function Admin(tab = "scholarships") {
    if (!token()) return AdminLogin();
    const sch = await loadScholarships(true);
    const news = await loadNews(true);
    app.innerHTML = `
      <div class="container" style="padding:32px 0 56px">
        <div class="section-head"><h2>لوحة التحكم</h2><button class="btn btn-ghost btn-sm" id="logout">تسجيل الخروج</button></div>
        ${offlineBanner()}
        <div class="tabs">
          <button class="btn btn-sm ${tab === "scholarships" ? "btn-primary" : "btn-ghost"}" data-tab="scholarships">المنح (${sch.length})</button>
          <button class="btn btn-sm ${tab === "news" ? "btn-primary" : "btn-ghost"}" data-tab="news">الأخبار (${news.length})</button>
        </div>
        ${tab === "scholarships" ? `
          <button class="btn btn-primary" id="addBtn" style="margin-bottom:14px">+ إضافة منحة</button>
          <div class="table-wrap"><table>
            <tr><th>العنوان</th><th>الدولة</th><th>الدرجة</th><th>آخر موعد</th><th>مميزة</th><th></th></tr>
            ${sch.map((s) => `<tr><td>${esc(s.title)}</td><td>${esc(s.country || "")}</td><td>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "")}</td><td>${esc(s.deadline || "")}</td><td>${s.featured ? "⭐" : ""}</td>
              <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-edit="${esc(s.id)}">تعديل</button> <button class="btn btn-danger btn-sm" data-del="${esc(s.id)}">حذف</button></td></tr>`).join("")}
          </table></div>` : `
          <button class="btn btn-primary" id="addBtn" style="margin-bottom:14px">+ إضافة خبر</button>
          <div class="table-wrap"><table>
            <tr><th>العنوان</th><th>التاريخ</th><th>عاجل</th><th></th></tr>
            ${news.map((a) => `<tr><td>${esc(a.title)}</td><td>${fmtDate(a.publishedAt)}</td><td>${a.urgent ? "🔴" : ""}</td>
              <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-edit="${esc(a.id)}">تعديل</button> <button class="btn btn-danger btn-sm" data-del="${esc(a.id)}">حذف</button></td></tr>`).join("")}
          </table></div>`}
      </div>`;

    const path = tab === "scholarships" ? "/scholarships" : "/announcements";
    const items = tab === "scholarships" ? sch : news;
    document.getElementById("logout").onclick = () => { localStorage.removeItem("adminToken"); AdminLogin(); };
    app.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => Admin(b.dataset.tab)));
    document.getElementById("addBtn").onclick = () => openEditor(tab, null);
    app.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openEditor(tab, items.find((x) => String(x.id) === b.dataset.edit))));
    app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("هل أنت متأكد من الحذف؟")) return;
      try { await api(`${path}/${b.dataset.del}`, { method: "DELETE" }); toast("تم الحذف"); Admin(tab); }
      catch (err) { handleAdminErr(err); }
    }));
  }

  function handleAdminErr(err) {
    if (err.message === "unauthorized") { toast("انتهت الجلسة، سجّل الدخول مجدداً"); AdminLogin(); }
    else toast("حدث خطأ: " + err.message);
  }

  function openEditor(tab, item) {
    const isS = tab === "scholarships";
    const v = item || {};
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal form" id="editForm">
      <h2>${item ? "تعديل" : "إضافة"} ${isS ? "منحة" : "خبر"}</h2>
      <div><label>العنوان *</label><input class="field" name="title" required value="${esc(v.title)}"></div>
      ${isS ? `
        <div class="form-row">
          <div><label>الجامعة / الجهة</label><input class="field" name="university" value="${esc(v.university)}"></div>
          <div><label>الدولة</label><input class="field" name="country" list="countryList" value="${esc(v.country)}"><datalist id="countryList">${Object.keys(FLAGS).map((c) => `<option>${c}</option>`).join("")}</datalist></div>
        </div>
        <div class="form-row">
          <div><label>الدرجة</label><select class="field" name="degreeLevel">${Object.entries(DEGREES).map(([k, l]) => `<option value="${k}" ${v.degreeLevel === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div><label>التمويل</label><select class="field" name="coverageType">${Object.entries(COVERAGE).map(([k, l]) => `<option value="${k}" ${v.coverageType === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        </div>
        <div class="form-row">
          <div><label>آخر موعد للتقديم</label><input class="field" type="date" name="deadline" value="${esc(v.deadline)}"></div>
          <div><label>رابط التقديم</label><input class="field" type="url" name="applyUrl" value="${esc(v.applyUrl)}" placeholder="https://"></div>
        </div>
        <div><label>رابط صورة (اختياري)</label><input class="field" type="url" name="imageUrl" value="${esc(v.imageUrl)}" placeholder="https://"></div>
        <div><label>الشروط (كل شرط في سطر)</label><textarea class="field" name="criteria">${esc(v.criteria)}</textarea></div>
        <div><label>المزايا (كل ميزة في سطر)</label><textarea class="field" name="benefits">${esc(v.benefits)}</textarea></div>
        <label class="check"><input type="checkbox" name="featured" ${v.featured ? "checked" : ""}> منحة مميزة</label>
      ` : `
        <div><label>النص</label><textarea class="field" name="body">${esc(v.body)}</textarea></div>
        <label class="check"><input type="checkbox" name="urgent" ${v.urgent ? "checked" : ""}> خبر عاجل</label>
      `}
      <div style="display:flex;gap:10px"><button class="btn btn-primary">حفظ</button><button type="button" class="btn btn-ghost" id="cancel">إلغاء</button></div>
    </form>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.querySelector("#cancel").onclick = close;
    bg.onclick = (e) => { if (e.target === bg) close(); };
    bg.querySelector("#editForm").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const data = Object.fromEntries(new FormData(f));
      if (isS) { data.featured = f.featured.checked; if (!data.deadline) data.deadline = null; }
      else data.urgent = f.urgent.checked;
      const path = isS ? "/scholarships" : "/announcements";
      try {
        await api(item ? `${path}/${item.id}` : path, { method: item ? "PUT" : "POST", body: JSON.stringify(data) });
        close(); toast("تم الحفظ ✓"); Admin(tab);
      } catch (err) { handleAdminErr(err); }
    };
  }

  // ---------- Router ----------
  async function route() {
    const [path, qs] = (location.hash.slice(1) || "/").split("?");
    const params = new URLSearchParams(qs || "");
    document.title = (CFG.SITE_NAME || "منحتي") + " — بوابتك إلى المنح الدراسية";
    document.querySelectorAll("#navLinks a").forEach((a) => {
      const href = a.getAttribute("href").slice(1);
      a.classList.toggle("active", href === "/" ? path === "/" : path.startsWith(href));
    });
    document.getElementById("navLinks").classList.remove("open");
    app.innerHTML = `<div class="container" style="padding:80px 0;text-align:center" class="muted">جارٍ التحميل…</div>`;
    window.scrollTo(0, 0);
    const parts = path.split("/").filter(Boolean);
    if (!parts.length) return Home();
    if (parts[0] === "scholarships") return Listing(params);
    if (parts[0] === "scholarship" && parts[1]) return Detail(decodeURIComponent(parts[1]));
    if (parts[0] === "news") return News();
    if (parts[0] === "about") return About();
    if (parts[0] === "contact") return Contact();
    if (parts[0] === "admin") return Admin();
    app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h2>الصفحة غير موجودة</h2><a class="btn btn-primary" href="#/" style="margin-top:12px">الرئيسية</a></div></div>`;
  }

  // ---------- Init ----------
  document.getElementById("menuBtn").onclick = () => document.getElementById("navLinks").classList.toggle("open");
  document.getElementById("year").textContent = new Date().getFullYear();
  document.querySelectorAll(".logo-text").forEach((el) => (el.textContent = CFG.SITE_NAME || "منحتي"));
  const soc = CFG.SOCIAL || {};
  document.getElementById("socials").innerHTML = [["telegram", "✈️"], ["instagram", "📷"], ["whatsapp", "💬"]]
    .map(([k, i]) => `<a href="${esc(soc[k] || "#")}" target="_blank" rel="noopener" title="${k}">${i}</a>`).join("");
  window.addEventListener("hashchange", route);
  route();
})();
