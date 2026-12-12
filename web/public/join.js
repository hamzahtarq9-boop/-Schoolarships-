// "Join our team" page (/join) — React 18 + htm (no build step).
// Volunteers apply to help publish and verify scholarships and run workshops.
(function () {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  let root = null, ctx = null;

  const DRAFT = "joinDraft";
  const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { return {}; } };

  const ROLES = [
    { k: "publish", ic: "📢", t: "نشر المنح", d: "بتلاقي المنح الجديدة وبتجهزها للنشر على الموقع والقنوات بشكل مرتب وواضح." },
    { k: "verify", ic: "🔍", t: "التحقق من المنح", d: "بتتأكد من كل منحة من مصدرها الرسمي: الشروط، المواعيد، والروابط — قبل ما توصل للطلاب." },
    { k: "workshops", ic: "🎤", t: "إدارة الورشات", d: "بتشارك بتنظيم وإدارة ورشاتنا: كتابة CV، رسالة الدافع، المقابلات، والتقديم على المنح." },
    { k: "design", ic: "🎨", t: "التصميم والمحتوى", d: "بتصمم بوسترات المنح وبتكتب محتوى بسيط وجذاب بيوصل للطلاب." },
    { k: "social", ic: "📱", t: "السوشال ميديا", d: "بتدير النشر على الواتساب والتليجرام والإنستغرام، وبتوصّل المنح لأكبر عدد." },
    { k: "support", ic: "💬", t: "دعم الطلاب", d: "بترد على أسئلة الطلاب بالمجموعات، وبتساعدهم يفهموا الشروط وخطوات التقديم." },
  ];
  const HOURS = ["أقل من 5 ساعات", "5 — 10 ساعات", "10 — 20 ساعة", "أكتر من 20 ساعة"];
  const LEVELS = ["طالب ثانوية (توجيهي)", "طالب جامعي", "خريج بكالوريوس", "ماجستير أو أعلى", "غير ذلك"];
  const RULES = [
    { k: "internet", ic: "📶", t: "عندك نت أغلب الوقت", d: "عشان تتابع المنح أول بأول وترد على الفريق بسرعة." },
    { k: "verify", ic: "✅", t: "تتأكد قبل ما تنشر", d: "ما في منحة بتنزل قبل ما نتحقق منها من مصدرها الرسمي. المصداقية أهم إشي عنا." },
    { k: "team", ic: "🤝", t: "إيد وحدة", d: "نشتغل كفريق، نساعد بعض، ونحترم مواعيدنا والتزاماتنا." },
    { k: "respect", ic: "🛡️", t: "الأمانة والاحترام", d: "بنتعامل مع الطلاب باحترام، وبنحافظ على خصوصية بياناتهم، والعمل تطوعي ومجاني للطلاب." },
  ];
  const PERKS = [
    ["🏅", "شهادة تطوع رسمية", "بعد شهر من العمل معنا بتاخد شهادة تطوع من منح بلس بتقوّي ملفك في المنح"],
    ["🧠", "خبرة حقيقية", "بتتعلم البحث، التحقق، التنظيم، وإدارة الورشات"],
    ["⚡", "أول من يعرف", "بتعرف المنح قبل الكل، وبتستفيد منها لنفسك"],
    ["🌍", "شبكة علاقات", "بتتعرف على شباب طموحين من كل مكان"],
    ["🎓", "ورشات مجانية", "بتحضر كل ورشاتنا وتدريباتنا ببلاش"],
    ["💚", "أثر بيضل", "كل منحة بتنشرها ممكن تغيّر حياة طالب"],
  ];
  const STEPS = [
    { ic: "👤", t: "عرّفنا عليك" },
    { ic: "🧩", t: "كيف بدك تساعد" },
    { ic: "🤝", t: "التزامك" },
  ];

  function useReveal() {
    useEffect(() => {
      const els = document.querySelectorAll(".jn-rv:not(.in)");
      if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
      els.forEach((e) => io.observe(e));
      return () => io.disconnect();
    });
  }

  const shareText = () => `🤝 منح بلس بتدوّر على متطوعين!\nإذا عندك نت أغلب الوقت وبدك تساعد الطلاب يوصلوا للمنح الموثوقة — نشر، تحقق، وإدارة ورشات — انضم لفريقنا:\n${location.origin}/join`;
  const waShare = () => `https://wa.me/?text=${encodeURIComponent(shareText())}`;

  function Hero({ count }) {
    const toForm = () => document.getElementById("jnForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return html`
      <section class="jn-hero">
        <div class="jn-aurora"></div>
        <div class="jn-orbit" aria-hidden="true">${["📢", "🔍", "🎤", "🎨", "📱", "💬"].map((e, i) => html`<span key=${i} style=${{ "--i": i }}>${e}</span>`)}</div>
        <div class="container jn-hero-in">
          <span class="jn-pill"><i></i> باب التطوع مفتوح الآن</span>
          <h1>انضم لفريق <b>منح بلس</b></h1>
          <p class="jn-lead">خلّينا نكون <em>إيد وحدة</em> 🤝 ونوصّل كل طالب لمنحته. بندوّر على شباب وصبايا بحبوا يساعدوا: ينشروا المنح، يتحققوا منها، ويديروا معنا الورشات.</p>
          <div class="jn-cta">
            <button class="jn-btn gold" onClick=${toForm}>قدّم طلب الانضمام ✨</button>
            <a class="jn-btn glass" href=${waShare()} target="_blank" rel="noopener">شارك الدعوة على الواتساب</a>
          </div>
          <div class="jn-stats">
            <div><b>6</b><span>مجالات تطوع</span></div>
            <div><b>🏅</b><span>شهادة تطوع بعد شهر</span></div>
            <div><b>${count > 9 ? count + "+" : "🚀"}</b><span>${count > 9 ? "طلب انضمام" : "كن من الأوائل"}</span></div>
          </div>
        </div>
      </section>`;
  }

  function Roles() {
    return html`
      <section class="container jn-sec">
        <div class="jn-head jn-rv"><span>🧩 شو رح تعمل معنا؟</span><h2>اختار المجال اللي بيشبهك</h2><p>بتقدر تختار أكتر من مجال، وكل مجال إله دور مهم بالفريق.</p></div>
        <div class="jn-roles">
          ${ROLES.map((r, i) => html`<div key=${r.k} class="jn-role jn-rv" style=${{ "--d": i * 70 + "ms" }}><span class="jn-role-ic">${r.ic}</span><h3>${r.t}</h3><p>${r.d}</p></div>`)}
        </div>
      </section>`;
  }

  function Rules() {
    return html`
      <section class="jn-rules-wrap">
        <div class="container jn-sec">
          <div class="jn-head light jn-rv"><span>📜 شروط الانضمام</span><h2>قبل ما تقدّم، تأكد إنك قدّها</h2><p>الفريق مبني على الثقة والالتزام — هاي الشروط الأساسية:</p></div>
          <div class="jn-rules">
            ${RULES.map((r, i) => html`<div key=${r.k} class="jn-rule jn-rv" style=${{ "--d": i * 80 + "ms" }}><span>${r.ic}</span><div><h3>${r.t}</h3><p>${r.d}</p></div></div>`)}
          </div>
        </div>
      </section>`;
  }

  function Journey() {
    const j = [["📝", "قدّم طلبك", "عبّي الفورم تحت بدقيقتين"], ["📱", "منتواصل معك", "على الواتساب خلال أيام"], ["🎯", "تعارف قصير", "دردشة بسيطة وتجربة صغيرة"], ["🚀", "أهلاً فيك!", "بتنضم لمجموعة الفريق وبنبلش"]];
    return html`
      <section class="container jn-sec">
        <div class="jn-head jn-rv"><span>🛤️ رحلتك معنا</span><h2>من الطلب لأول مهمة</h2></div>
        <div class="jn-journey">${j.map(([ic, t, d], i) => html`<div key=${i} class="jn-step jn-rv" style=${{ "--d": i * 90 + "ms" }}><b>${i + 1}</b><span>${ic}</span><h3>${t}</h3><p>${d}</p></div>`)}</div>
      </section>`;
  }

  function Perks() {
    return html`
      <section class="container jn-sec">
        <div class="jn-head jn-rv"><span>🎁 شو بتستفيد؟</span><h2>العطاء برجعلك أضعاف</h2></div>
        <div class="jn-perks">${PERKS.map(([ic, t, d], i) => html`<div key=${i} class="jn-perk jn-rv" style=${{ "--d": i * 60 + "ms" }}><span>${ic}</span><h3>${t}</h3><p>${d}</p></div>`)}</div>
      </section>`;
  }

  function Field({ label, hint, err, children }) {
    return html`<label class=${"jn-f" + (err ? " bad" : "")}><span class="jn-fl">${label}${hint ? html` <small>${hint}</small>` : null}</span>${children}${err ? html`<span class="jn-err">${err}</span>` : null}</label>`;
  }

  function Form({ onDone }) {
    const u = ctx.user && ctx.user();
    const [f, setF] = useState(() => ({ name: u ? u.name : "", email: u ? u.email : "", whatsapp: "", country: "", age: "", level: "", field: "", roles: [], hours: "", experience: "", motivation: "", agree: {}, ...readDraft() }));
    const [step, setStep] = useState(0);
    const [errs, setErrs] = useState({});
    const [busy, setBusy] = useState(false);
    const [srvErr, setSrvErr] = useState("");
    const hp = useRef(null), top = useRef(null);
    useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify({ ...f, agree: {} })); } catch {} }, [f]);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    const toggleRole = (k) => setF((x) => ({ ...x, roles: x.roles.includes(k) ? x.roles.filter((r) => r !== k) : [...x.roles, k] }));
    const toggleAgree = (k) => setF((x) => ({ ...x, agree: { ...x.agree, [k]: !x.agree[k] } }));

    const check = (s) => {
      const e = {};
      if (s === 0) {
        if (f.name.trim().length < 3) e.name = "اكتب اسمك الكامل";
        if (!/^\+?\d{8,16}$/.test(f.whatsapp.replace(/[\s-]/g, ""))) e.whatsapp = "اكتب رقمك مع مقدمة الدولة، مثال: 970591234567+";
        if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "الإيميل غير صحيح";
        if (!f.country.trim()) e.country = "وين ساكن؟";
        const a = Number(f.age); if (!Number.isInteger(a) || a < 15 || a > 70) e.age = "عمر بين 15 و 70";
        if (!f.level) e.level = "اختار مستواك";
      }
      if (s === 1) {
        if (!f.roles.length) e.roles = "اختار مجال واحد على الأقل";
        if (!f.hours) e.hours = "اختار وقتك المتاح";
      }
      if (s === 2) {
        if (f.motivation.trim().length < 20) e.motivation = "احكيلنا أكتر شوي (20 حرف على الأقل)";
        if (!RULES.every((r) => f.agree[r.k])) e.agree = "لازم توافق على كل الشروط عشان تنضم";
      }
      setErrs(e);
      return !Object.keys(e).length;
    };
    const scrollTop = () => top.current && top.current.scrollIntoView({ behavior: "smooth", block: "start" });
    const next = () => { if (check(step)) { setStep(step + 1); scrollTop(); } };
    const back = () => { setErrs({}); setStep(step - 1); scrollTop(); };

    const submit = async (e) => {
      e.preventDefault();
      if (!check(2)) return;
      setBusy(true); setSrvErr("");
      try {
        await ctx.api("/team", { method: "POST", user: !!u, body: JSON.stringify({ ...f, whatsapp: f.whatsapp.replace(/[\s-]/g, ""), age: Number(f.age), email: f.email.trim(), website: hp.current ? hp.current.value : "" }) });
        try { localStorage.removeItem(DRAFT); localStorage.setItem("joinDone", String(Date.now())); } catch {}
        onDone(f.name.trim().split(/\s+/)[0]);
      } catch (err) { setSrvErr((err.data && err.status === 400 && err.data.message) || (err.status === 429 ? "استقبلنا طلبات كتير اليوم، جرّب بكرة" : "صار خطأ بالاتصال، تأكد من النت وجرّب مرة تانية")); }
      setBusy(false);
    };

    const pct = ((step + 1) / STEPS.length) * 100;
    return html`
      <form class="jn-card" ref=${top} onSubmit=${submit} noValidate>
        <div class="jn-prog">
          ${STEPS.map((s, i) => html`<div key=${i} class=${"jn-prog-s" + (i < step ? " done" : i === step ? " on" : "")}><b>${i < step ? "✓" : s.ic}</b><span>${s.t}</span></div>`)}
          <i style=${{ width: pct + "%" }}></i>
        </div>

        ${step === 0 && html`<div class="jn-grid jn-fade" key="s0">
          <${Field} label="الاسم الكامل" err=${errs.name}><input class="jn-in" value=${f.name} onChange=${set("name")} placeholder="مثال: أحمد محمد" autocomplete="name" /><//>
          <${Field} label="رقم الواتساب" hint="(مع مقدمة الدولة)" err=${errs.whatsapp}><div class="jn-wa"><span>🟢</span><input class="jn-in" dir="ltr" inputmode="tel" value=${f.whatsapp} onChange=${set("whatsapp")} placeholder="+970 59 123 4567" autocomplete="tel" /></div><//>
          <${Field} label="الإيميل" hint="(اختياري)" err=${errs.email}><input class="jn-in" dir="ltr" type="email" value=${f.email} onChange=${set("email")} placeholder="name@gmail.com" autocomplete="email" /><//>
          <${Field} label="مكان السكن" err=${errs.country}><input class="jn-in" value=${f.country} onChange=${set("country")} placeholder="مثال: غزة — فلسطين" /><//>
          <${Field} label="العمر" err=${errs.age}><input class="jn-in" inputmode="numeric" value=${f.age} onChange=${(e) => setF((x) => ({ ...x, age: e.target.value.replace(/\D/g, "").slice(0, 2) }))} placeholder="مثال: 21" /><//>
          <${Field} label="المستوى الدراسي" err=${errs.level}><select class="jn-in" value=${f.level} onChange=${set("level")}><option value="">اختار…</option>${LEVELS.map((l) => html`<option key=${l}>${l}</option>`)}</select><//>
          <div class="jn-wide"><${Field} label="التخصص أو المجال" hint="(اختياري)"><input class="jn-in" value=${f.field} onChange=${set("field")} placeholder="مثال: هندسة حاسوب، أدب إنجليزي…" /><//></div>
        </div>`}

        ${step === 1 && html`<div class="jn-fade" key="s1">
          <div class="jn-fl big">بشو حابب تساعد؟ <small>(اختار مجال أو أكتر)</small></div>
          <div class="jn-pick">
            ${ROLES.map((r) => html`<button type="button" key=${r.k} class=${"jn-chip" + (f.roles.includes(r.k) ? " on" : "")} onClick=${() => toggleRole(r.k)} aria-pressed=${f.roles.includes(r.k)}><span>${r.ic}</span><b>${r.t}</b><i>✓</i></button>`)}
          </div>
          ${errs.roles && html`<span class="jn-err">${errs.roles}</span>`}
          <div class="jn-fl big" style=${{ marginTop: "22px" }}>قديش وقت بتقدر تعطينا أسبوعياً؟</div>
          <div class="jn-hours">${HOURS.map((h) => html`<button type="button" key=${h} class=${"jn-hr" + (f.hours === h ? " on" : "")} onClick=${() => setF((x) => ({ ...x, hours: h }))}>⏱️ ${h}</button>`)}</div>
          ${errs.hours && html`<span class="jn-err">${errs.hours}</span>`}
          <div style=${{ marginTop: "22px" }}><${Field} label="خبراتك ومهاراتك" hint="(اختياري)"><textarea class="jn-in" rows="3" maxlength="1500" value=${f.experience} onChange=${set("experience")} placeholder="مثلاً: قدّمت على منح قبل، بعرف أصمم على Canva، شاركت بتطوع، بحكي إنجليزي…"></textarea><//></div>
        </div>`}

        ${step === 2 && html`<div class="jn-fade" key="s2">
          <${Field} label="ليش بدك تنضم لفريق منح بلس؟" err=${errs.motivation}><textarea class="jn-in" rows="4" maxlength="2000" value=${f.motivation} onChange=${set("motivation")} placeholder="احكيلنا بكلامك: شو بحمّسك؟ وكيف بتشوف حالك بتساعد الطلاب؟"></textarea><span class="jn-count">${f.motivation.trim().length} / 20+</span><//>
          <div class="jn-fl big" style=${{ marginTop: "18px" }}>شروط الانضمام — علّم عليها كلها:</div>
          <div class="jn-agree">
            ${RULES.map((r) => html`<button type="button" key=${r.k} class=${"jn-ag" + (f.agree[r.k] ? " on" : "")} onClick=${() => toggleAgree(r.k)} aria-pressed=${!!f.agree[r.k]}><i>${f.agree[r.k] ? "✓" : ""}</i><span>${r.ic}</span><div><b>${r.t}</b><small>${r.d}</small></div></button>`)}
          </div>
          ${errs.agree && html`<span class="jn-err">${errs.agree}</span>`}
          <input ref=${hp} name="website" tabIndex="-1" autocomplete="off" class="jn-hp" aria-hidden="true" />
        </div>`}

        ${srvErr && html`<div class="jn-srv">⚠️ ${srvErr}</div>`}
        <div class="jn-nav">
          ${step > 0 ? html`<button key="back" type="button" class="jn-btn ghost" onClick=${back}>→ رجوع</button>` : html`<span></span>`}
          ${step < 2 ? html`<button key="next" type="button" class="jn-btn gold" onClick=${next}>التالي ←</button>`
            : html`<button key="send" type="submit" class="jn-btn gold" disabled=${busy}>${busy ? html`<span class="jn-spin"></span> جاري الإرسال…` : "🚀 أرسل طلب الانضمام"}</button>`}
        </div>
      </form>`;
  }

  function Done({ name }) {
    const c = window.APP_CONFIG || {};
    return html`
      <div class="jn-card jn-done">
        <div class="jn-burst" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => html`<i key=${i} style=${{ "--i": i }}></i>`)}</div>
        <div class="jn-done-ic">🎉</div>
        <h2>أهلاً فيك يا ${name || "بطل"}!</h2>
        <p>استلمنا طلبك بنجاح. فريقنا رح يراجعه ويتواصل معك <b>على الواتساب</b> قريباً إن شاء الله 💚</p>
        <div class="jn-done-btns">
          ${c.WHATSAPP_CHANNEL_URL && html`<a class="jn-btn wa" href=${c.WHATSAPP_CHANNEL_URL} target="_blank" rel="noopener">📢 تابع قناتنا على الواتساب</a>`}
          <a class="jn-btn ghost" href=${waShare()} target="_blank" rel="noopener">🤝 ادعُ صحابك ينضموا</a>
        </div>
      </div>`;
  }

  function Faq() {
    const q = [
      ["هل التطوع مدفوع؟", "لا، العمل بالفريق تطوعي، والخدمة للطلاب مجانية. بالمقابل بتاخد شهادة تطوع رسمية بعد شهر من العمل (بتقوّي ملفك في المنح)، خبرة حقيقية، ورشات مجانية، وأثر كبير."],
      ["إمتى بتطلع شهادة التطوع؟", "بعد شهر من العمل الفعلي مع الفريق، بنعطيك شهادة تطوع رسمية من منح بلس فيها دورك ومهامك — بتقدر ترفقها بطلبات المنح والجامعات."],
      ["لازم أكون بغزة؟", "لا، الفريق أونلاين بالكامل. المهم يكون عندك نت أغلب الوقت."],
      ["قديش لازم أعطي وقت؟", "حسب ما بتقدر — حتى 5 ساعات بالأسبوع بتفرق. المهم الالتزام بالمهام اللي بتاخدها."],
      ["كيف بنتحقق من المنح؟", "كل منحة بنرجع فيها لموقعها الرسمي: الجهة، الشروط، المواعيد، ورابط التقديم. وما بننشر إشي قبل ما يتأكد منه عضوين من الفريق."],
      ["قدّمت طلب وبدي أعدّله؟", "قدّم مرة تانية بنفس رقم الواتساب، وطلبك بيتحدّث تلقائياً."],
    ];
    return html`<section class="container jn-sec"><div class="jn-head jn-rv"><span>❓ أسئلة شائعة</span><h2>عندك سؤال؟</h2></div>
      <div class="jn-faq">${q.map(([a, b], i) => html`<details key=${i} class="jn-rv"><summary>${a}</summary><p>${b}</p></details>`)}</div></section>`;
  }

  function Paused() {
    useReveal();
    const links = [
      ["🌐", "الموقع", "https://minahgaza.org"],
      ["💬", "قناة الواتساب", "https://whatsapp.com/channel/0029Vb0UGaxDuMRoJfUmzx3A"],
      ["✈️", "التيليجرام", "https://t.me/minhatawj"],
      ["📸", "الإنستغرام", "https://www.instagram.com/minhatawjhe"],
    ];
    return html`
      <div class="jn-page">
        <section class="jn-hero">
          <div class="jn-aurora"></div>
          <div class="container jn-hero-in">
            <span class="jn-pill paused"><i></i> التطوع متوقف مؤقتاً</span>
            <h1>فريق <b>منح بلس</b> اكتمل حالياً 💚</h1>
            <p class="jn-lead">شكراً لكل اللي قدّم طلب انضمام! <em>تم الاكتفاء بعدد المتطوعين حالياً</em>، وبنرحّب بكل الأعضاء الجدد اللي انضموا للفريق 🌟</p>
            <p class="jn-lead">🔔 أي فرصة تطوع جديدة رح ننشرها أول بأول على قنواتنا المعتمدة بس، تابعونا عشان ما تفوتكم:</p>
            <div class="jn-cta">
              ${links.map(([ic, t, u]) => html`<a key=${t} class="jn-btn glass" href=${u} target=${u.includes("minahgaza.org") ? undefined : "_blank"} rel="noopener">${ic} ${t}</a>`)}
            </div>
            <p class="jn-lead" style=${{ fontSize: ".95rem", opacity: 0.85 }}>⚠️ أي إعلان تطوع باسم منح بلس من غير هالقنوات ما بيمثّلنا.</p>
          </div>
        </section>
        <${Roles} />
      </div>`;
  }

  function App() {
    if (ctx.paused) return html`<${Paused} />`;
    const [done, setDone] = useState(null);
    const [count, setCount] = useState(0);
    useReveal();
    useEffect(() => { ctx.api("/team/count").then((r) => setCount(r.count || 0)).catch(() => {}); }, []);
    return html`
      <div class="jn-page">
        <${Hero} count=${count} />
        <${Roles} />
        <${Rules} />
        <${Journey} />
        <${Perks} />
        <section class="container jn-sec" id="jnForm">
          <div class="jn-head jn-rv"><span>✍️ طلب الانضمام</span><h2>جاهز تكون معنا؟</h2><p>بياخد منك دقيقتين بس — وبنحفظ اللي كتبته لو طلعت ورجعت.</p></div>
          ${done !== null ? html`<${Done} name=${done} />` : html`<${Form} onDone=${(n) => { setDone(n); setTimeout(() => document.getElementById("jnForm")?.scrollIntoView({ behavior: "smooth" }), 50); }} />`}
        </section>
        <${Faq} />
      </div>`;
  }

  window.JOIN = {
    mount(el, context) {
      ctx = context;
      if (root) root.unmount();
      el.innerHTML = "";
      const host = document.createElement("div");
      el.appendChild(host);
      root = ReactDOM.createRoot(host);
      root.render(html`<${App} />`);
    },
    unmount() { if (root) { root.unmount(); root = null; } },
  };
})();
