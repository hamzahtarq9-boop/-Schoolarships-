(() => {
  const CFG = window.APP_CONFIG || {};
  const API = (CFG.API_BASE || "/api").replace(/\/$/, "");
  const TG = CFG.TELEGRAM_URL || "#";
  const SITE = CFG.SITE_NAME || "Tawjihi Channel";
  const app = document.getElementById("app");

  // ---------- Labels ----------
  const DEGREES = { Bachelor: "بكالوريوس", Master: "ماجستير", PhD: "دكتوراه", Diploma: "دبلوم", Training: "تدريب / دورات" };
  const COVERAGE = { "Fully Funded": "ممولة بالكامل", Partial: "ممولة جزئياً" };
  const FLAGS = { "تركيا": "🇹🇷", "ألمانيا": "🇩🇪", "بريطانيا": "🇬🇧", "المجر": "🇭🇺", "اليابان": "🇯🇵", "ماليزيا": "🇲🇾", "أمريكا": "🇺🇸", "كندا": "🇨🇦", "فرنسا": "🇫🇷", "الصين": "🇨🇳", "روسيا": "🇷🇺", "أستراليا": "🇦🇺", "كوريا الجنوبية": "🇰🇷", "إيطاليا": "🇮🇹", "هولندا": "🇳🇱", "السويد": "🇸🇪", "قطر": "🇶🇦", "السعودية": "🇸🇦", "الإمارات": "🇦🇪", "مصر": "🇪🇬", "الأردن": "🇯🇴", "فلسطين": "🇵🇸", "رومانيا": "🇷🇴", "بولندا": "🇵🇱", "بروناي": "🇧🇳", "إيرلندا": "🇮🇪", "بلجيكا": "🇧🇪", "النمسا": "🇦🇹", "إسبانيا": "🇪🇸", "الكويت": "🇰🇼", "عُمان": "🇴🇲", "المغرب": "🇲🇦", "تونس": "🇹🇳", "الجزائر": "🇩🇿", "أوروبا": "🇪🇺", "دولي": "🌍" };

  // ---------- Helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");
  const lines = (s) => String(s || "").split(/\n|•/).map((x) => x.trim().replace(/^[-–*]\s*/, "")).filter(Boolean);
  const daysLeft = (d) => (d ? Math.ceil((new Date(d + "T23:59:59") - new Date()) / 86400000) : null);
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }) : "—");
  const flagOf = (c) => FLAGS[c] || "🎓";
  const toast = (msg) => { const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2800); };
  const token = () => localStorage.getItem("adminToken");
  const loading = () => `<div class="loading"><div class="spinner"></div>جارٍ التحميل…</div>`;

  async function api(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    if (opts.auth && token()) headers.Authorization = "Bearer " + token();
    const res = await fetch(API + path, { ...opts, headers });
    if (res.status === 401 || res.status === 403) { if (opts.auth) localStorage.removeItem("adminToken"); throw new Error("unauthorized"); }
    if (!res.ok) { const e = new Error("HTTP " + res.status); e.status = res.status; throw e; }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // ---------- Data ----------
  const store = { scholarships: null, news: null };
  // When the admin is logged in, always read the latest data (bypasses caches).
  const fresh = () => (token() ? { q: "?fresh=1", o: { auth: true } } : { q: "", o: {} });
  async function loadScholarships(force) {
    if (!store.scholarships || force) { const f = fresh(); store.scholarships = await api("/scholarships" + f.q, f.o); }
    return store.scholarships;
  }
  async function loadNews(force) {
    if (!store.news || force) { const f = fresh(); store.news = await api("/announcements" + f.q, f.o); }
    return store.news.slice().sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  }
  const errorView = () => `<div class="container" style="padding:80px 0"><div class="empty"><div style="font-size:2.5rem">⚠️</div><h3>تعذّر تحميل البيانات</h3><p class="muted">تأكد من اتصالك بالإنترنت ثم أعد المحاولة.</p><button class="btn btn-primary" style="margin-top:12px" onclick="location.reload()">إعادة المحاولة</button></div></div>`;

  // ---------- Components ----------
  function deadlineTag(d) {
    const n = daysLeft(d);
    if (n === null) return `<span class="tag blue">راجع الموعد الرسمي</span>`;
    if (n < 0) return `<span class="tag red">انتهى التقديم</span>`;
    if (n === 0) return `<span class="tag red">آخر يوم اليوم!</span>`;
    if (n <= 14) return `<span class="tag amber">⏳ متبقي ${n} يوم</span>`;
    return `<span class="tag green">متبقي ${n} يوم</span>`;
  }
  function card(s) {
    return `
      <a class="card" href="#/scholarship/${encodeURIComponent(s.id)}">
        <div class="card-cover">
          ${s.imageUrl ? `<img class="cover" src="${esc(safeUrl(s.imageUrl))}" alt="" loading="lazy">` : `<span>${flagOf(s.country)}</span>`}
          ${s.featured ? `<span class="flag tag amber">⭐ مميزة</span>` : ""}
        </div>
        <div class="card-body">
          <div class="meta">
            ${s.country ? `<span class="tag">${flagOf(s.country)} ${esc(s.country)}</span>` : ""}
            ${s.degreeLevel ? `<span class="tag blue">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
            ${s.coverageType ? `<span class="tag ${s.coverageType === "Fully Funded" ? "green" : "amber"}">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          </div>
          <h3>${esc(s.title)}</h3>
          ${s.university ? `<div class="muted">🏛️ ${esc(s.university)}</div>` : ""}
          <div class="card-foot"><span class="muted">📅 ${s.deadline ? fmtDate(s.deadline) : "الموعد غير محدد"}</span>${deadlineTag(s.deadline)}</div>
        </div>
      </a>`;
  }
  const emptyGrid = (msg) => `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.5rem">📭</div><h3>${msg}</h3><p class="muted">تابع قناتنا على تيليجرام ليصلك كل جديد.</p></div>`;
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
  const isOpen = (s) => (daysLeft(s.deadline) ?? 1) >= 0;
  const tgCta = () => `
    <div class="cta">
      <div><h2>✈ انضم لقناتنا على تيليجرام</h2><p>كل منحة جديدة توصلك أول بأول، مع نصائح التقديم وتنبيهات المواعيد النهائية.</p></div>
      <a class="btn" href="${esc(TG)}" target="_blank" rel="noopener">انضم الآن — مجاناً</a>
    </div>`;

  // ---------- Pages ----------
  async function Home() {
    const [list, news] = await Promise.all([loadScholarships(), loadNews().catch(() => [])]);
    const open = list.filter(isOpen);
    const featured = (list.some((s) => s.featured) ? list.filter((s) => s.featured && isOpen(s)) : open).slice(0, 6);
    const latest = list.slice().sort((a, b) => b.id - a.id).slice(0, 6);
    const countries = uniq(list.map((s) => s.country));
    const closing = open.filter((s) => s.deadline).sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 3);
    const byDeg = (d) => list.filter((s) => s.degreeLevel === d && isOpen(s)).length;

    app.innerHTML = `
      <section class="hero">
        <div class="container hero-grid">
          <div>
            <span class="badge">🇵🇸 لطلاب فلسطين والوطن العربي</span>
            <h1>طريقك إلى <span class="hl">منحة دراسية</span> يبدأ من هنا</h1>
            <p class="lead">أحدث المنح الممولة بالكامل والجزئية للبكالوريوس والماجستير والدكتوراه، مع الشروط والمزايا ورابط التقديم الرسمي — كلها في مكان واحد.</p>
            <form class="search-box" id="heroSearch">
              <input name="q" placeholder="ابحث باسم المنحة أو الجامعة…">
              <select name="degree"><option value="">كل المراحل</option>${Object.entries(DEGREES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
              <button class="btn btn-gold">🔍 ابحث</button>
            </form>
            <div class="chips">${countries.slice(0, 8).map((c) => `<a class="chip" href="#/scholarships?country=${encodeURIComponent(c)}">${flagOf(c)} ${esc(c)}</a>`).join("")}</div>
          </div>
          <div class="hero-logo"><div class="glow"><img src="logo.png" alt="Tawjihi Channel"></div></div>
        </div>
        <svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none"><path d="M0,30 C360,70 1080,-10 1440,30 L1440,60 L0,60 Z" fill="#f5f8fc"/></svg>
      </section>

      <div class="container">
        <div class="stats">
          <div class="stat"><b>${list.length}</b>منحة منشورة</div>
          <div class="stat"><b>${open.length}</b>مفتوحة للتقديم</div>
          <div class="stat"><b>${countries.length}</b>دولة</div>
          <div class="stat"><b>${list.filter((s) => s.coverageType === "Fully Funded").length}</b>ممولة بالكامل</div>
        </div>
      </div>

      <section class="block"><div class="container">
        <div class="section-head"><h2>تصفّح حسب المرحلة</h2></div>
        <div class="cats">
          <a class="cat" href="#/scholarships?degree=Bachelor"><div class="ico">🎓</div><h3>منح البكالوريوس</h3><p class="muted">لطلاب التوجيهي والثانوية العامة</p><span class="count">${byDeg("Bachelor")} منحة مفتوحة ←</span></a>
          <a class="cat" href="#/scholarships?degree=Master"><div class="ico">📘</div><h3>منح الماجستير</h3><p class="muted">لخريجي البكالوريوس</p><span class="count">${byDeg("Master")} منحة مفتوحة ←</span></a>
          <a class="cat" href="#/scholarships?degree=PhD"><div class="ico">🔬</div><h3>منح الدكتوراه</h3><p class="muted">للباحثين وحملة الماجستير</p><span class="count">${byDeg("PhD")} منحة مفتوحة ←</span></a>
        </div>
      </div></section>

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>⭐ منح مميزة</h2><a class="btn btn-ghost btn-sm" href="#/scholarships">عرض كل المنح ←</a></div>
        <div class="grid">${featured.map(card).join("") || emptyGrid("سيتم نشر المنح قريباً")}</div>
      </div></section>

      ${closing.length ? `<section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>⏰ تنتهي قريباً — لا تفوّتها!</h2></div>
        <div class="grid">${closing.map(card).join("")}</div>
      </div></section>` : ""}

      <section class="block" style="padding-top:0"><div class="container">${tgCta()}</div></section>

      ${latest.length > 3 ? `<section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>🆕 أحدث المنح المضافة</h2></div>
        <div class="grid">${latest.map(card).join("")}</div>
      </div></section>` : ""}

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>كيف تقدّم على منحة؟</h2></div>
        <div class="steps">
          <div class="step"><h3>اختر المنحة</h3><p class="muted">ابحث وفلتر حسب الدولة والمرحلة ونوع التمويل.</p></div>
          <div class="step"><h3>اقرأ الشروط</h3><p class="muted">تأكد أنك تحقق شروط القبول والمعدل والعمر.</p></div>
          <div class="step"><h3>جهّز أوراقك</h3><p class="muted">الشهادات، جواز السفر، رسالة الدافع، وخطابات التوصية.</p></div>
          <div class="step"><h3>قدّم قبل الموعد</h3><p class="muted">ادخل على الرابط الرسمي وقدّم مبكراً قبل الزحمة.</p></div>
        </div>
      </div></section>

      ${news.length ? `<section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><h2>📰 آخر الأخبار</h2><a class="btn btn-ghost btn-sm" href="#/news">كل الأخبار ←</a></div>
        <div class="news-mini">${news.slice(0, 3).map(newsItem).join("")}</div>
      </div></section>` : ""}`;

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
      <div class="page-head"><div class="container"><div class="breadcrumb"><a href="#/">الرئيسية</a> / المنح</div><h1>${esc(title)}</h1><p>ابحث وفلتر لتجد المنحة المناسبة لك</p></div></div>
      <div class="container layout">
        <aside class="filters" id="filters">
          <h3>🎯 فلترة النتائج</h3>
          <div><label>بحث</label><input class="field" name="q" value="${esc(st.q)}" placeholder="اسم المنحة، الجامعة…"></div>
          <div><label>المرحلة الدراسية</label><select class="field" name="degree"><option value="">الكل</option>${Object.entries(DEGREES).map(([k, v]) => `<option value="${k}" ${st.degree === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
          <div><label>الدولة</label><select class="field" name="country"><option value="">الكل</option>${countries.map((c) => `<option ${st.country === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
          <div><label>نوع التمويل</label><select class="field" name="coverage"><option value="">الكل</option>${Object.entries(COVERAGE).map(([k, v]) => `<option value="${k}" ${st.coverage === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
          <label class="check"><input type="checkbox" name="open" ${st.openOnly ? "checked" : ""}> المنح المفتوحة فقط</label>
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
          <div class="grid" id="results" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr))"></div>
        </div>
      </div>`;

    const key = (s) => { const d = daysLeft(s.deadline); return d === null ? 1e6 : d < 0 ? 1e7 - d : d; };
    const render = () => {
      const q = st.q.trim().toLowerCase();
      const r = list.filter((s) =>
        (!st.degree || s.degreeLevel === st.degree) &&
        (!st.country || s.country === st.country) &&
        (!st.coverage || s.coverageType === st.coverage) &&
        (!st.openOnly || isOpen(s)) &&
        (!q || [s.title, s.university, s.country, s.criteria, s.benefits].join(" ").toLowerCase().includes(q)));
      if (st.sort === "deadline") r.sort((a, b) => key(a) - key(b));
      if (st.sort === "newest") r.sort((a, b) => b.id - a.id);
      if (st.sort === "title") r.sort((a, b) => a.title.localeCompare(b.title, "ar"));
      document.getElementById("count").textContent = `${r.length} منحة`;
      document.getElementById("results").innerHTML = r.map(card).join("") || `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.5rem">🔎</div><h3>لا توجد نتائج</h3><p class="muted">جرّب تغيير الفلاتر</p></div>`;
      const p = new URLSearchParams();
      if (st.q) p.set("q", st.q); if (st.degree) p.set("degree", st.degree); if (st.country) p.set("country", st.country);
      if (st.coverage) p.set("coverage", st.coverage); if (st.openOnly) p.set("open", "1"); if (st.sort !== "deadline") p.set("sort", st.sort);
      history.replaceState(null, "", "#/scholarships" + (p.toString() ? "?" + p : ""));
    };
    document.getElementById("filters").addEventListener("input", (e) => {
      const n = e.target.name; if (!n) return;
      if (n === "open") st.openOnly = e.target.checked; else st[n] = e.target.value;
      render();
    });
    document.getElementById("sort").onchange = (e) => { st.sort = e.target.value; render(); };
    document.getElementById("reset").onclick = () => { location.hash = "#/scholarships"; };
    render();
  }

  async function Detail(id) {
    const list = await loadScholarships();
    let s = list.find((x) => String(x.id) === String(id));
    if (!s) { try { s = await api("/scholarships/" + encodeURIComponent(id)); } catch {} }
    if (!s) { app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h2>المنحة غير موجودة</h2><a class="btn btn-primary" href="#/scholarships" style="margin-top:12px">كل المنح</a></div></div>`; return; }
    document.title = s.title + " — " + SITE;
    const n = daysLeft(s.deadline);
    const related = list.filter((x) => x.id !== s.id && (x.country === s.country || x.degreeLevel === s.degreeLevel)).slice(0, 3);
    const url = location.href;

    app.innerHTML = `
      <div class="page-head"><div class="container">
        <div class="breadcrumb"><a href="#/">الرئيسية</a> / <a href="#/scholarships">المنح</a> / ${esc(s.country || "")}</div>
        <h1>${esc(s.title)}</h1>
        <div class="meta" style="margin-top:12px">
          ${s.country ? `<span class="tag">${flagOf(s.country)} ${esc(s.country)}</span>` : ""}
          ${s.degreeLevel ? `<span class="tag">${esc(DEGREES[s.degreeLevel] || s.degreeLevel)}</span>` : ""}
          ${s.coverageType ? `<span class="tag ${s.coverageType === "Fully Funded" ? "green" : "amber"}">${esc(COVERAGE[s.coverageType] || s.coverageType)}</span>` : ""}
          ${deadlineTag(s.deadline)}
        </div>
      </div></div>
      <div class="container detail">
        <div>
          ${s.imageUrl ? `<img src="${esc(safeUrl(s.imageUrl))}" alt="" style="border-radius:18px;margin-bottom:18px;width:100%;max-height:380px;object-fit:cover">` : ""}
          <div class="panel"><h2>📋 شروط التقديم</h2>${lines(s.criteria).length ? `<ul class="list">${lines(s.criteria).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          <div class="panel"><h2>🎁 مزايا المنحة</h2>${lines(s.benefits).length ? `<ul class="list gold">${lines(s.benefits).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p class="muted">راجع الموقع الرسمي للمنحة.</p>`}</div>
          <div class="panel warn"><h2>💡 تنبيه مهم</h2><p>تأكد دائماً من المعلومات والمواعيد من الموقع الرسمي للمنحة قبل التقديم. التقديم على المنح الرسمية مجاني — احذر من أي شخص يطلب منك مالاً مقابل القبول.</p></div>
        </div>
        <aside class="sticky">
          <div class="panel">
            <div class="facts">
              <div><span>الجامعة / الجهة</span><b>${esc(s.university || "—")}</b></div>
              <div><span>الدولة</span><b>${esc(s.country || "—")}</b></div>
              <div><span>المرحلة</span><b>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "—")}</b></div>
              <div><span>التمويل</span><b>${esc(COVERAGE[s.coverageType] || s.coverageType || "—")}</b></div>
              <div><span>آخر موعد</span><b>${s.deadline ? fmtDate(s.deadline) : "راجع الموقع الرسمي"}</b></div>
            </div>
            <div class="countdown ${n !== null && n < 0 ? "closed" : ""}">${n === null ? "📅 راجع الموقع الرسمي لموعد التقديم" : n < 0 ? "انتهى موعد التقديم" : `<b>${n}</b>يوم متبقي على انتهاء التقديم`}</div>
            ${safeUrl(s.applyUrl) !== "#" ? `<a class="btn btn-primary" style="width:100%" href="${esc(safeUrl(s.applyUrl))}" target="_blank" rel="noopener">قدّم الآن عبر الموقع الرسمي ↗</a>` : ""}
            <div class="share">
              <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(s.title + "\n" + url)}">واتساب</a>
              <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(s.title)}">تيليجرام</a>
              <button class="btn btn-ghost btn-sm" id="copyLink">نسخ الرابط</button>
            </div>
          </div>
          <a class="btn btn-tg" style="width:100%;margin-top:14px" href="${esc(TG)}" target="_blank" rel="noopener">✈ تابع قناتنا ليصلك كل جديد</a>
        </aside>
      </div>
      ${related.length ? `<section class="block" style="padding-top:0"><div class="container"><div class="section-head"><h2>منح مشابهة</h2></div><div class="grid">${related.map(card).join("")}</div></div></section>` : ""}`;
    document.getElementById("copyLink").onclick = () => navigator.clipboard.writeText(url).then(() => toast("تم نسخ الرابط ✓"));
  }

  const newsItem = (a) => `
    <article class="news-item ${a.urgent ? "urgent" : ""}">
      <div class="meta">${a.urgent ? `<span class="tag red">🔴 عاجل</span>` : ""}<span class="tag">${fmtDate(a.publishedAt)}</span></div>
      <h3>${esc(a.title)}</h3>
      <p class="muted" style="white-space:pre-line">${esc(a.body)}</p>
    </article>`;

  async function News() {
    const list = await loadNews();
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>📰 الأخبار والإعلانات</h1><p>آخر التحديثات حول المنح ومواعيد التقديم</p></div></div>
      <div class="container" style="padding:30px 0 60px">
        <div class="news">${list.map(newsItem).join("") || `<div class="empty">لا توجد أخبار حالياً</div>`}</div>
        <div style="margin-top:30px">${tgCta()}</div>
      </div>`;
  }

  function About() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>من نحن</h1><p>${esc(SITE)} — منح دراسية</p></div></div>
      <div class="container" style="padding:30px 0 60px;max-width:900px">
        <div class="panel" style="text-align:center"><img src="logo.png" alt="" style="width:220px;margin:0 auto 10px"></div>
        <div class="panel"><h2>رسالتنا</h2><p>${esc(SITE)} منصة مجانية هدفها مساعدة طلاب التوجيهي والخريجين في فلسطين والوطن العربي في الوصول إلى فرص الدراسة في الخارج، عبر نشر المنح الدراسية الموثوقة بشكل منظم وواضح مع شروطها ومزاياها وروابط التقديم الرسمية.</p></div>
        <div class="panel"><h2>ماذا نقدّم؟</h2>
          <ul class="list"><li>منح للبكالوريوس والماجستير والدكتوراه</li><li>بحث وفلترة حسب الدولة والمرحلة ونوع التمويل</li><li>عدّاد للأيام المتبقية على كل منحة</li><li>أخبار ونصائح للتقديم عبر الموقع وقناة التيليجرام</li></ul>
        </div>
        <div style="margin-top:20px">${tgCta()}</div>
      </div>`;
  }

  function Contact() {
    app.innerHTML = `
      <div class="page-head"><div class="container"><h1>تواصل معنا</h1><p>عندك سؤال أو تعرف منحة نضيفها؟ راسلنا.</p></div></div>
      <div class="container" style="padding:30px 0 60px;max-width:760px">
        <form class="panel form" id="contactForm">
          <div class="form-row">
            <div><label>الاسم</label><input class="field" name="name" required></div>
            <div><label>البريد الإلكتروني</label><input class="field" type="email" name="email" required></div>
          </div>
          <div><label>رسالتك</label><textarea class="field" name="message" required></textarea></div>
          <input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
          <button class="btn btn-primary">إرسال الرسالة</button>
        </form>
        <a class="btn btn-tg" style="width:100%;margin-top:16px" href="${esc(TG)}" target="_blank" rel="noopener">✈ أو راسلنا عبر قناة التيليجرام</a>
      </div>`;
    document.getElementById("contactForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector("button"); btn.disabled = true;
      try { await api("/contact", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); toast("تم إرسال رسالتك بنجاح ✓"); e.target.reset(); }
      catch { toast("تعذّر الإرسال، حاول لاحقاً"); }
      btn.disabled = false;
    };
  }

  // ---------- Admin ----------
  function AdminLogin() {
    app.innerHTML = `
      <div class="container">
        <form class="panel login-card form" id="loginForm">
          <img src="logo.png" alt="">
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
        localStorage.setItem("adminToken", r.token); toast("أهلاً " + r.username + " 👋"); Admin();
      } catch (err) { toast(err.status === 401 || err.message === "unauthorized" ? "بيانات الدخول غير صحيحة" : "تعذّر الاتصال بالخادم"); }
    };
  }

  async function Admin(tab = "scholarships") {
    if (!token()) return AdminLogin();
    app.innerHTML = loading();
    let sch, news, msgs = [];
    try {
      [sch, news] = await Promise.all([loadScholarships(true), loadNews(true)]);
      if (tab === "messages") msgs = await api("/contact", { auth: true });
    } catch (err) { if (err.message === "unauthorized") return AdminLogin(); app.innerHTML = errorView(); return; }

    const tabs = [["scholarships", `🎓 المنح (${sch.length})`], ["news", `📰 الأخبار (${news.length})`], ["messages", "✉️ الرسائل"], ["password", "🔑 كلمة المرور"]];
    let body = "";
    if (tab === "scholarships") body = `
      <button class="btn btn-gold" id="addBtn" style="margin-bottom:14px">+ إضافة منحة جديدة</button>
      <div class="table-wrap"><table>
        <tr><th>العنوان</th><th>الدولة</th><th>المرحلة</th><th>آخر موعد</th><th>الحالة</th><th></th></tr>
        ${sch.slice().sort((a, b) => b.id - a.id).map((s) => `<tr><td><b>${esc(s.title)}</b>${s.featured ? " ⭐" : ""}</td><td>${flagOf(s.country)} ${esc(s.country || "")}</td><td>${esc(DEGREES[s.degreeLevel] || s.degreeLevel || "")}</td><td>${esc(s.deadline || "—")}</td><td>${deadlineTag(s.deadline)}</td>
          <td style="white-space:nowrap"><a class="btn btn-ghost btn-sm" href="#/scholarship/${s.id}" target="_blank">عرض</a> <button class="btn btn-ghost btn-sm" data-edit="${s.id}">تعديل</button> <button class="btn btn-danger btn-sm" data-del="${s.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="6" class="muted">لا توجد منح بعد — أضف أول منحة!</td></tr>`}
      </table></div>`;
    if (tab === "news") body = `
      <button class="btn btn-gold" id="addBtn" style="margin-bottom:14px">+ إضافة خبر</button>
      <div class="table-wrap"><table>
        <tr><th>العنوان</th><th>التاريخ</th><th>عاجل</th><th></th></tr>
        ${news.map((a) => `<tr><td><b>${esc(a.title)}</b></td><td>${fmtDate(a.publishedAt)}</td><td>${a.urgent ? "🔴" : ""}</td>
          <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-edit="${a.id}">تعديل</button> <button class="btn btn-danger btn-sm" data-del="${a.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="4" class="muted">لا توجد أخبار بعد</td></tr>`}
      </table></div>`;
    if (tab === "messages") body = `
      <div class="table-wrap"><table>
        <tr><th>الاسم</th><th>البريد</th><th>الرسالة</th><th>التاريخ</th><th></th></tr>
        ${msgs.map((m) => `<tr><td>${esc(m.name)}</td><td><a href="mailto:${esc(m.email)}" style="color:var(--blue)">${esc(m.email)}</a></td><td style="white-space:pre-line;max-width:420px">${esc(m.message)}</td><td>${fmtDate(m.submittedAt)}</td>
          <td><button class="btn btn-danger btn-sm" data-del="${m.id}">حذف</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">لا توجد رسائل</td></tr>`}
      </table></div>`;
    if (tab === "password") body = `
      <form class="panel form" id="pwForm" style="max-width:480px">
        <h2>تغيير كلمة المرور</h2>
        <div><label>كلمة المرور الحالية</label><input class="field" type="password" name="currentPassword" required autocomplete="current-password"></div>
        <div><label>كلمة المرور الجديدة (8 أحرف على الأقل)</label><input class="field" type="password" name="newPassword" minlength="8" required autocomplete="new-password"></div>
        <div><label>تأكيد كلمة المرور الجديدة</label><input class="field" type="password" name="confirm" minlength="8" required autocomplete="new-password"></div>
        <button class="btn btn-primary">حفظ</button>
      </form>`;

    app.innerHTML = `
      <div class="container admin-wrap fade-in">
        <div class="admin-top"><h1 style="font-size:1.8rem">لوحة التحكم</h1>
          <div style="display:flex;gap:8px"><a class="btn btn-ghost btn-sm" href="#/" target="_blank">عرض الموقع ↗</a><button class="btn btn-danger btn-sm" id="logout">تسجيل الخروج</button></div></div>
        <div class="tabs">${tabs.map(([k, l]) => `<button class="btn btn-sm ${tab === k ? "btn-primary" : "btn-ghost"}" data-tab="${k}">${l}</button>`).join("")}</div>
        ${body}
      </div>`;

    document.getElementById("logout").onclick = () => { localStorage.removeItem("adminToken"); AdminLogin(); };
    app.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => Admin(b.dataset.tab)));
    const path = { scholarships: "/scholarships", news: "/announcements", messages: "/contact" }[tab];
    const items = tab === "scholarships" ? sch : news;
    const add = document.getElementById("addBtn"); if (add) add.onclick = () => openEditor(tab, null);
    app.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openEditor(tab, items.find((x) => String(x.id) === b.dataset.edit))));
    app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("هل أنت متأكد من الحذف؟")) return;
      try { await api(`${path}/${b.dataset.del}`, { method: "DELETE", auth: true }); store.scholarships = store.news = null; toast("تم الحذف"); Admin(tab); }
      catch (err) { handleAdminErr(err); }
    }));
    const pw = document.getElementById("pwForm");
    if (pw) pw.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(pw));
      if (d.newPassword !== d.confirm) return toast("كلمتا المرور غير متطابقتين");
      try { const r = await api("/auth/change-password", { method: "POST", auth: true, body: JSON.stringify({ currentPassword: d.currentPassword, newPassword: d.newPassword }) }); if (r && r.token) localStorage.setItem("adminToken", r.token); toast("تم تغيير كلمة المرور ✓"); pw.reset(); }
      catch (err) { if (err.status === 400) toast("كلمة المرور الحالية غير صحيحة"); else handleAdminErr(err); }
    };
  }

  function handleAdminErr(err) {
    if (err.message === "unauthorized") { toast("انتهت الجلسة، سجّل الدخول مجدداً"); AdminLogin(); }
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
          <div><label>آخر موعد للتقديم</label><input class="field" type="date" name="deadline" value="${esc(v.deadline)}"></div>
          <div><label>رابط التقديم الرسمي</label><input class="field" type="url" name="applyUrl" value="${esc(v.applyUrl)}" placeholder="https://"></div>
        </div>
        <div><label>رابط صورة (اختياري)</label><input class="field" type="url" name="imageUrl" value="${esc(v.imageUrl)}" placeholder="https://"></div>
        <div><label>الشروط (كل شرط في سطر)</label><textarea class="field" name="criteria">${esc(v.criteria)}</textarea></div>
        <div><label>المزايا (كل ميزة في سطر)</label><textarea class="field" name="benefits">${esc(v.benefits)}</textarea></div>
        <label class="check"><input type="checkbox" name="featured" ${v.featured ? "checked" : ""}> ⭐ منحة مميزة (تظهر في الصفحة الرئيسية)</label>
      ` : `
        <div><label>النص</label><textarea class="field" name="body">${esc(v.body)}</textarea></div>
        <label class="check"><input type="checkbox" name="urgent" ${v.urgent ? "checked" : ""}> 🔴 خبر عاجل</label>
      `}
      <div style="display:flex;gap:10px"><button class="btn btn-primary">💾 حفظ</button><button type="button" class="btn btn-ghost" id="cancel">إلغاء</button></div>
    </form>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.querySelector("#cancel").onclick = close;
    bg.onclick = (e) => { if (e.target === bg) close(); };
    bg.querySelector("#editForm").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const data = Object.fromEntries(new FormData(f));
      for (const k in data) if (data[k] === "") data[k] = null;
      if (isS) data.featured = f.featured.checked; else data.urgent = f.urgent.checked;
      const path = isS ? "/scholarships" : "/announcements";
      try {
        await api(item ? `${path}/${item.id}` : path, { method: item ? "PUT" : "POST", auth: true, body: JSON.stringify(data) });
        close(); store.scholarships = store.news = null; toast("تم الحفظ ✓"); Admin(tab);
      } catch (err) { handleAdminErr(err); }
    };
  }

  // ---------- Router ----------
  async function route() {
    const [path, qs] = (location.hash.slice(1) || "/").split("?");
    const params = new URLSearchParams(qs || "");
    document.title = SITE + " — منح دراسية";
    document.querySelectorAll("#navLinks a[href]").forEach((a) => {
      const href = a.getAttribute("href").slice(1);
      a.classList.toggle("active", href === "/" ? path === "/" : path.startsWith(href));
    });
    document.getElementById("navLinks").classList.remove("open");
    app.innerHTML = loading();
    window.scrollTo(0, 0);
    const parts = path.split("/").filter(Boolean);
    try {
      if (!parts.length) await Home();
      else if (parts[0] === "scholarships") await Listing(params);
      else if (parts[0] === "scholarship" && parts[1]) await Detail(decodeURIComponent(parts[1]));
      else if (parts[0] === "news") await News();
      else if (parts[0] === "about") About();
      else if (parts[0] === "contact") Contact();
      else if (parts[0] === "admin") await Admin();
      else app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h2>الصفحة غير موجودة</h2><a class="btn btn-primary" href="#/" style="margin-top:12px">الرئيسية</a></div></div>`;
      app.firstElementChild && app.firstElementChild.classList.add("fade-in");
    } catch (e) {
      console.error(e);
      app.innerHTML = errorView();
    }
  }

  // ---------- Init ----------
  document.getElementById("menuBtn").onclick = () => document.getElementById("navLinks").classList.toggle("open");
  document.getElementById("year").textContent = new Date().getFullYear();
  document.querySelectorAll("[data-tg]").forEach((a) => (a.href = TG));
  window.addEventListener("hashchange", route);
  route();
})();
