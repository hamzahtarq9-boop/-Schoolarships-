/* ============================================================
 *  جهّز ملفك — قائمة التحقق التفاعلية لأوراق المنح  (/checklist)
 *  تنحمّل هاي الصفحة لحالها فقط لما الزائر يفتحها.
 * ============================================================ */
(function () {
  "use strict";

  // ============================================================
  //  ✏️ إعدادات سريعة — عدّل هون
  // ============================================================
  const SETTINGS = {
    // رقم الواتساب اللي بتوصله طلبات الخدمات من هاي الصفحة.
    // اتركه "" ليستخدم نفس رقم الموقع (SERVICES_WHATSAPP_NUMBER في config.js).
    // الصيغة: دولية بدون + أو 00 وبدون مسافات، مثال: "970591234567"
    WHATSAPP_NUMBER: "",

    // روابط المجتمع في البطاقة الختامية
    TELEGRAM: "https://t.me/minhatawj",
    WA_CHANNEL: "https://whatsapp.com/channel/0029Vb0UGaxDuMRoJfUmzx3A",
    WA_GROUP: "https://chat.whatsapp.com/C9GaQO7msZH87csIEVAyRR",
    INSTAGRAM: "https://www.instagram.com/minhatawjhe",
  };

  // مفاتيح الحفظ في المتصفح (localStorage)
  const STORE_LEVEL = "checklist:level";
  const storeKey = (level) => "checklist:v1:" + level;

  // ============================================================
  //  الخدمات: رسالة الواتساب الجاهزة لكل بند
  // ============================================================
  const SERVICES = {
    cv: { label: "اطلب خدمة السيرة الذاتية", msg: "مرحباً 👋 جاي من صفحة «جهّز ملفك» على موقع منح فلسطين.\nبدي مساعدة بكتابة *سيرة ذاتية أكاديمية (Academic CV)* احترافية للتقديم على منحة.\nمرحلتي: {level}" },
    letter: { label: "اطلب خدمة رسالة الدافع", msg: "مرحباً 👋 جاي من صفحة «جهّز ملفك» على موقع منح فلسطين.\nبدي مساعدة بكتابة *رسالة دافع / خطاب نية (Motivation Letter / SOP)* مخصصة للمنحة والتخصص.\nمرحلتي: {level}" },
    recommend: { label: "اطلب مساعدة في الصياغة", msg: "مرحباً 👋 جاي من صفحة «جهّز ملفك» على موقع منح فلسطين.\nبدي مساعدة بصياغة *رسائل التوصية (Recommendation Letters)* عشان أعطيها لأساتذتي.\nمرحلتي: {level}" },
    proposal: { label: "اطلب مساعدة في المقترح", msg: "مرحباً 👋 جاي من صفحة «جهّز ملفك» على موقع منح فلسطين.\nبدي مساعدة بكتابة *المقترح البحثي (Research Proposal)*.\nمرحلتي: {level}" },
    review: { label: "اطلب مراجعة الملف الكامل", msg: "مرحباً 👋 جاي من صفحة «جهّز ملفك» على موقع منح فلسطين.\nخلّصت تجهيز أوراقي وبدي *مراجعة كاملة للملف* قبل ما أقدّم على المنحة.\nمرحلتي: {level}" },
  };

  // ============================================================
  //  المراحل الدراسية
  // ============================================================
  const LEVELS = {
    ba: { tab: "🎓 طلاب التوجيهي", sub: "بكالوريوس", full: "طالب ثانوية عامة (توجيهي) — بكالوريوس" },
    ma: { tab: "📚 طلاب الجامعات والخريجون", sub: "ماجستير / دراسات عليا", full: "طالب جامعي / خريج — ماجستير ودراسات عليا" },
  };

  // ============================================================
  //  البنود — level: "all" للكل، أو "ba" / "ma" لمرحلة وحدة
  //  type: core = أساسي · extra = إضافي يعزز القبول · cond = حسب شروط المنحة · final = خطوة نهائية
  // ============================================================
  const TYPES = {
    core: { label: "أساسي", cls: "core" },
    extra: { label: "إضافي يعزز القبول", cls: "extra" },
    cond: { label: "حسب شروط المنحة", cls: "cond" },
    final: { label: "خطوة نهائية", cls: "final" },
  };

  const GROUPS = [
    {
      id: "g1", icon: "🪪", title: "الوثائق الشخصية والأكاديمية", sub: "الأساس اللي بيبني عليه ملفك",
      items: [
        { id: "passport", level: "all", type: "core", icon: "🛂", title: "جواز سفر ساري المفعول",
          desc: "أو الهوية الشخصية مبدئياً لحين استخراج الجواز.",
          tip: "تأكد إنه الجواز صالح 6 أشهر على الأقل بعد تاريخ السفر المتوقع، وصوّر صفحة البيانات كاملة بدون انعكاس ضوء." },
        { id: "photo", level: "all", type: "core", icon: "📸", title: "صورة شخصية رسمية حديثة",
          desc: "بخلفية بيضاء، بدون فلاتر ولا تعديل.",
          tip: "خلّي عندك نسخة رقمية عالية الجودة (JPG) بمقاس جواز السفر — كثير منصات بتطلبها بمقاس محدد." },
        { id: "school-cert", level: "ba", type: "core", icon: "📜", title: "شهادة الثانوية العامة (التوجيهي)",
          desc: "أو إفادة قيد مدرسية + كشف علامات الفصل الأول إذا لسا على مقاعد الدراسة.",
          tip: "اطلب الإفادة من المدرسة مختومة وموقّعة، وفيها معدلك وفرعك الدراسي بوضوح." },
        { id: "uni-cert", level: "ma", type: "core", icon: "🎓", title: "الشهادة الجامعية (البكالوريوس)",
          desc: "أو إفادة تخرج / إفادة قيد إذا لسا ما تخرجت.",
          tip: "إذا الشهادة الأصلية مش جاهزة، اطلب «إفادة تخرج مؤقتة» من الجامعة — أغلب المنح بتقبلها." },
        { id: "school-transcript", level: "ba", type: "core", icon: "📊", title: "كشف علامات التوجيهي التفصيلي",
          desc: "كشف المواد والعلامات كاملاً، مش بس المعدل.",
          tip: "امسح المستند ضوئياً بجودة عالية بصيغة PDF — مش تصوير عشوائي بالجوال." },
        { id: "uni-transcript", level: "ma", type: "core", icon: "📊", title: "كشف العلامات الجامعي (Transcript)",
          desc: "كشف تفصيلي لكل الفصول، فيه المعدل التراكمي (GPA).",
          tip: "اطلبه مختوم من دائرة القبول والتسجيل، ويفضّل نسخة إنجليزية رسمية من الجامعة نفسها." },
        { id: "translation", level: "all", type: "core", icon: "🌐", title: "ترجمة الوثائق الأكاديمية",
          desc: "ترجمة معتمدة للغة الإنجليزية لكل الشهادات والكشوفات.",
          tip: "استخدم مكتب ترجمة معتمد، واطلب ختم المكتب على كل صفحة. بعض المنح بتطلب تصديق إضافي — اقرأ الشروط." },
      ],
    },
    {
      id: "g2", icon: "⭐", title: "وثائق التميز والقبول", sub: "الأهم بالمنافسة — هون بتفرق عن غيرك",
      items: [
        { id: "cv", level: "all", type: "core", icon: "📄", title: "السيرة الذاتية الأكاديمية (Academic CV)",
          desc: "منسقة باحترافية، صفحة لصفحتين.",
          tip: "ركّز على الإنجازات والأرقام (معدل، مشاريع، تطوع) بدل الكلام العام، واستخدم قالب أكاديمي مش قالب وظيفة.",
          service: "cv" },
        { id: "letter", level: "all", type: "core", icon: "✍️", title: "رسالة الدافع / خطاب النية (Motivation Letter / SOP)",
          desc: "مخصصة للمنحة والتخصص — مش رسالة وحدة لكل المنح.",
          tip: "احكي قصتك: ليش هالتخصص؟ ليش هالبلد؟ وشو رح تعمل بعد ما تخلص؟ وخلّيها ضمن عدد الكلمات المطلوب.",
          service: "letter" },
        { id: "recommend", level: "all", type: "core", icon: "🤝", title: "رسالتا توصية (Recommendation Letters)",
          desc: "", descBa: "من معلمين بيعرفوك منيح (مدير المدرسة أو معلم مادة).", descMa: "من أساتذة جامعيين أو مشرف مشروع التخرج.",
          tip: "اطلبها بدري (قبل أسبوعين على الأقل)، وأعطِ الأستاذ سيرتك الذاتية عشان يكتب عنك تفاصيل حقيقية.",
          service: "recommend" },
        { id: "proposal", level: "ma", type: "cond", icon: "🔬", title: "المقترح البحثي (Research Proposal)",
          desc: "للماجستير البحثي والدكتوراه — 2 إلى 5 صفحات.",
          tip: "حدد مشكلة بحثية واضحة، أهدافك، والمنهجية — وتواصل مع مشرف محتمل بالجامعة قبل التقديم إذا أمكن.",
          service: "proposal" },
      ],
    },
    {
      id: "g3", icon: "📦", title: "الوثائق الداعمة والتجهيز النهائي", sub: "اللمسات الأخيرة قبل الضغط على «تقديم»",
      items: [
        { id: "language", level: "all", type: "cond", icon: "🗣️", title: "شهادة إثبات اللغة الإنجليزية",
          desc: "IELTS / TOEFL / Duolingo — أو شهادة دراسة بالإنجليزية (MOI) إن وجدت.",
          tip: "شوف الحد الأدنى المطلوب بكل منحة. بعض المنح بتقبل التقديم قبل الشهادة بشرط تسليمها لاحقاً." },
        { id: "extras", level: "all", type: "extra", icon: "🏅", title: "شهادات التطوع والدورات والجوائز",
          desc: "العمل التطوعي، الدورات التدريبية، المسابقات والأنشطة.",
          tip: "اختار الأقوى والأقرب لتخصصك بدل ما ترفع كل إشي — الجودة أهم من الكمية." },
        { id: "experience", level: "ma", type: "extra", icon: "💼", title: "شهادات خبرة عمل",
          desc: "رسائل من جهات عملت معها، فيها المسمى والمدة.",
          tip: "منح زي Chevening بتطلب خبرة عمل سنتين — جهّزها مختومة وعلى ورق رسمي." },
        { id: "final-pdf", level: "all", type: "final", icon: "🗂️", title: "تجهيز الملفات PDF وتسميتها بالإنجليزي",
          desc: "كل ملف PDF واضح، باسم منظم مثل: FirstName_LastName_CV.pdf",
          tip: "خلّي حجم كل ملف أقل من 2MB، وراجع إنه كل الصفحات مقروءة وبالترتيب الصحيح قبل الرفع.",
          service: "review" },
      ],
    },
  ];

  // ============================================================
  //  منطق الحفظ والحساب
  // ============================================================
  const itemsFor = (level) => GROUPS.flatMap((g) => g.items.filter((it) => it.level === "all" || it.level === level));
  const loadDone = (level) => {
    try { return new Set(JSON.parse(localStorage.getItem(storeKey(level)) || "[]")); } catch { return new Set(); }
  };
  const saveDone = (level, set) => { try { localStorage.setItem(storeKey(level), JSON.stringify([...set])); } catch {} };

  // الرسالة واللون حسب النسبة
  function mood(pct) {
    if (pct === 100) return { cls: "done", icon: "🎉", text: "ملفك جاهز للتقديم الآن! بالتوفيق 🤍" };
    if (pct >= 80) return { cls: "high", icon: "🔥", text: "خطوات قليلة وبتكون جاهز — كمّل!" };
    if (pct >= 40) return { cls: "mid", icon: "💪", text: "اقتربت من الجاهزية الكاملة، واصل!" };
    if (pct > 0) return { cls: "low", icon: "🌱", text: "بداية موفقة، واصل التجهيز" };
    return { cls: "zero", icon: "👋", text: "ابدأ بتعليم الأوراق اللي جهزتها" };
  }

  // ============================================================
  //  العرض
  // ============================================================
  function render(app, h) {
    const { esc, toast } = h;
    const WA = String(SETTINGS.WHATSAPP_NUMBER || h.waNumber || "").replace(/\D/g, "");
    let level = localStorage.getItem(STORE_LEVEL) === "ma" ? "ma" : "ba";
    let done = loadDone(level);

    const waHref = (key) => {
      const s = SERVICES[key];
      const text = s.msg.replace("{level}", LEVELS[level].full);
      return WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : `/services`;
    };
    const descOf = (it) => (level === "ba" ? it.descBa : it.descMa) || it.desc;

    const itemHtml = (it, n) => {
      const t = TYPES[it.type];
      const on = done.has(it.id);
      return `
        <li class="ck-item ${on ? "on" : ""}" data-id="${it.id}" style="--d:${n * 0.04}s">
          <label class="ck-row">
            <input type="checkbox" class="ck-input" ${on ? "checked" : ""} aria-label="${esc(it.title)}">
            <span class="ck-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <span class="ck-body">
              <span class="ck-head"><span class="ck-ic">${it.icon}</span><b class="ck-title">${esc(it.title)}</b><span class="ck-type ${t.cls}">${t.label}</span></span>
              ${descOf(it) ? `<span class="ck-desc">${esc(descOf(it))}</span>` : ""}
            </span>
          </label>
          <div class="ck-more">
            <p class="ck-tip"><span>💡</span>${esc(it.tip)}</p>
            ${it.service ? `<a class="ck-svc" href="${esc(waHref(it.service))}" target="_blank" rel="noopener" data-svc="${it.service}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1 .1-1.7-.1a15 15 0 0 1-1.5-.6 11.9 11.9 0 0 1-4.6-4.1 5.3 5.3 0 0 1-1.1-2.8 3 3 0 0 1 .9-2.2c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6a8.6 8.6 0 0 0 1.6 2 7.8 7.8 0 0 0 2.3 1.4c.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>
              <span><small>تحتاج مساعدة في صياغته؟</small><b>${SERVICES[it.service].label}</b></span><i>←</i></a>` : ""}
          </div>
        </li>`;
    };

    function draw() {
      const items = itemsFor(level);
      let n = 0;
      app.innerHTML = `
        <div class="page-head ck-head-wrap"><div class="container">
          <div class="breadcrumb"><a href="/">الرئيسية</a> / <a href="/services">خدماتنا</a> / جهّز ملفك</div>
          <h1>🗂️ جهّز ملفك</h1>
          <p>قائمة التحقق لتجهيز أوراق المنح الدراسية — علّم كل ورقة بتجهزها، وتقدّمك بينحفظ تلقائياً على جهازك.</p>
        </div></div>

        <div class="container ck-wrap">
          <div class="ck-tabs" role="tablist">
            ${Object.entries(LEVELS).map(([k, v]) => `<button role="tab" class="ck-tab ${k === level ? "on" : ""}" data-level="${k}" aria-selected="${k === level}"><b>${v.tab}</b><small>${v.sub}</small></button>`).join("")}
          </div>

          <div class="ck-progress" id="ckProg">
            <div class="ck-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" id="ckRing"/></svg><span id="ckPct">0%</span></div>
            <div class="ck-pinfo">
              <div class="ck-ptitle">جاهزية ملفك: <b id="ckPct2">0%</b> <span class="muted" id="ckCount"></span></div>
              <div class="ck-bar"><i id="ckBar"></i></div>
              <div class="ck-mood" id="ckMood"></div>
            </div>
          </div>

          ${GROUPS.map((g) => {
            const list = g.items.filter((it) => it.level === "all" || it.level === level);
            if (!list.length) return "";
            return `<section class="ck-group">
              <div class="ck-ghead"><span class="ck-gic">${g.icon}</span><div><h2>${esc(g.title)}</h2><small>${esc(g.sub)}</small></div><span class="ck-gcount" data-g="${g.id}"></span></div>
              <ul class="ck-list">${list.map((it) => itemHtml(it, n++)).join("")}</ul>
            </section>`;
          }).join("")}

          <div class="ck-actions">
            <button class="btn btn-primary" id="ckCopy">📋 نسخ قائمة النواقص</button>
            <a class="btn ck-wa" id="ckWaSelf" target="_blank" rel="noopener">💬 إرسال لنفسي على واتساب</a>
            <a class="btn ck-tg" id="ckTg" target="_blank" rel="noopener">✈️ إرسال على تليجرام</a>
            <button class="btn btn-ghost" id="ckPrint">🖨️ طباعة</button>
            <button class="btn ck-reset" id="ckReset">↺ إعادة ضبط القائمة</button>
          </div>

          <div class="ck-cta">
            <div><b>بدك ملفك يطلع بأقوى شكل؟ 💎</b><p>نجهّزلك السيرة الذاتية ورسالة الدافع ونراجع ملفك كامل قبل التقديم.</p></div>
            <div class="ck-cta-btns"><a class="btn btn-gold" href="/services">تصفّح خدماتنا</a>${WA ? `<a class="btn ck-wa" href="${esc(waHref("review"))}" target="_blank" rel="noopener">💬 راسلنا</a>` : ""}</div>
          </div>

          <div class="ck-community">
            <h3>🤝 انضم لمجتمعنا — كل جديد المنح أول بأول</h3>
            <div class="ck-soc">
              <a href="${SETTINGS.TELEGRAM}" target="_blank" rel="noopener" class="tg"><span>✈️</span>قناة التليجرام</a>
              <a href="${SETTINGS.WA_CHANNEL}" target="_blank" rel="noopener" class="wac"><span>📢</span>قناة الواتساب</a>
              <a href="${SETTINGS.WA_GROUP}" target="_blank" rel="noopener" class="wag"><span>👥</span>مجموعة الواتساب</a>
              <a href="${SETTINGS.INSTAGRAM}" target="_blank" rel="noopener" class="ig"><span>📷</span>إنستغرام</a>
            </div>
          </div>
        </div>`;

      bind();
      update(false);
    }

    // تحديث شريط التقدم والعدادات بدون إعادة رسم الصفحة
    function update(celebrate) {
      const items = itemsFor(level);
      const count = items.filter((it) => done.has(it.id)).length;
      const pct = Math.round((count / items.length) * 100);
      const m = mood(pct);
      const C = 2 * Math.PI * 52;
      const ring = document.getElementById("ckRing");
      if (!ring) return;
      ring.style.strokeDasharray = C;
      ring.style.strokeDashoffset = C * (1 - pct / 100);
      document.getElementById("ckPct").textContent = pct + "%";
      document.getElementById("ckPct2").textContent = pct + "%";
      document.getElementById("ckCount").textContent = `— أنجزت ${count} من ${items.length} خطوات`;
      document.getElementById("ckBar").style.width = pct + "%";
      document.getElementById("ckMood").innerHTML = `<span>${m.icon}</span>${m.text}`;
      document.getElementById("ckProg").className = "ck-progress " + m.cls;
      GROUPS.forEach((g) => {
        const el = document.querySelector(`.ck-gcount[data-g="${g.id}"]`);
        if (!el) return;
        const list = g.items.filter((it) => it.level === "all" || it.level === level);
        const c = list.filter((it) => done.has(it.id)).length;
        el.textContent = `${c}/${list.length}`;
        el.classList.toggle("full", c === list.length);
      });
      // روابط الإرسال لنفسي
      const text = missingText();
      document.getElementById("ckWaSelf").href = "https://wa.me/?text=" + encodeURIComponent(text);
      document.getElementById("ckTg").href = "https://t.me/share/url?url=" + encodeURIComponent(location.origin + "/checklist") + "&text=" + encodeURIComponent(text);
      if (celebrate && pct === 100) confetti();
    }

    function missingText() {
      const items = itemsFor(level);
      const miss = items.filter((it) => !done.has(it.id));
      if (!miss.length) return `🎉 ملفي جاهز للتقديم على المنح!\n(${LEVELS[level].full})\n\nمن أداة «جهّز ملفك» على منح فلسطين:\n${location.origin}/checklist`;
      return `📋 الأوراق اللي لسا ناقصتني للمنحة (${LEVELS[level].sub}):\n\n` +
        miss.map((it, i) => `${i + 1}. ${it.title} — (${TYPES[it.type].label})`).join("\n") +
        `\n\nتابع تقدّمك على «جهّز ملفك» — منح فلسطين:\n${location.origin}/checklist`;
    }

    function bind() {
      app.querySelectorAll(".ck-tab").forEach((b) => (b.onclick = () => {
        if (b.dataset.level === level) return;
        level = b.dataset.level;
        localStorage.setItem(STORE_LEVEL, level);
        done = loadDone(level);
        draw();
      }));
      app.querySelectorAll(".ck-input").forEach((cb) => (cb.onchange = () => {
        const li = cb.closest(".ck-item");
        const id = li.dataset.id;
        if (cb.checked) done.add(id); else done.delete(id);
        saveDone(level, done);
        li.classList.toggle("on", cb.checked);
        if (cb.checked) { li.classList.remove("pop"); void li.offsetWidth; li.classList.add("pop"); if (navigator.vibrate) navigator.vibrate(15); }
        update(cb.checked);
      }));
      document.getElementById("ckCopy").onclick = async () => {
        const text = missingText();
        try { await navigator.clipboard.writeText(text); }
        catch {
          const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch {} ta.remove();
        }
        toast("✓ تم نسخ القائمة — الصقها وين ما بدك");
      };
      document.getElementById("ckPrint").onclick = () => window.print();
      document.getElementById("ckReset").onclick = () => {
        if (!done.size) return toast("القائمة فاضية أصلاً 🙂");
        if (!confirm("متأكد بدك تمسح كل التعليمات وتبدأ من جديد؟")) return;
        done = new Set(); saveDone(level, done);
        app.querySelectorAll(".ck-item").forEach((li) => { li.classList.remove("on"); li.querySelector(".ck-input").checked = false; });
        update(false); toast("تمت إعادة ضبط القائمة ↺");
      };
    }

    // احتفال بسيط عند الوصول لـ 100%
    function confetti() {
      const box = document.createElement("div");
      box.className = "ck-confetti";
      const colors = ["#D4AF37", "#f3d77a", "#149954", "#1677d2", "#e53935", "#ffffff"];
      for (let i = 0; i < 70; i++) {
        const s = document.createElement("i");
        s.style.left = Math.random() * 100 + "%";
        s.style.background = colors[i % colors.length];
        s.style.animationDelay = Math.random() * 0.5 + "s";
        s.style.animationDuration = 1.6 + Math.random() * 1.4 + "s";
        s.style.transform = `rotate(${Math.random() * 360}deg)`;
        box.appendChild(s);
      }
      document.body.appendChild(box);
      setTimeout(() => box.remove(), 3600);
      toast("🎉 مبروك! ملفك جاهز للتقديم", 4000);
    }

    draw();
  }

  window.CHECKLIST = { render };
})();
