// Tawjihi certificate request page (/certificate) — React 18 + htm (no build step).
// A signed-in student fills the ministry's template and uploads their passport;
// the server emails it to the Ministry of Education with the student in CC.
(function () {
  const { useState, useEffect, useMemo, useRef } = React;
  const html = htm.bind(React.createElement);
  let root = null, ctx = null;

  const DRAFT = "moeDraft";
  const read = () => { try { return JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { return {}; } };
  const FIELDS = {
    nameAr: { label: "الاسم الرباعي بالعربية", ph: "مثال: محمد أحمد خليل يوسف", re: /^[؀-ۿ\s]{6,}$/, err: "اكتب الاسم الرباعي بالحروف العربية" },
    nameEn: { label: "الاسم بالإنجليزية (حرفياً كما في الجواز)", ph: "MOHAMMED AHMED KHALIL YOUSEF", re: /^[A-Za-z][A-Za-z\s.'-]{5,}$/, err: "بالحروف الإنجليزية فقط، تماماً كما في الجواز", ltr: true },
    passportNo: { label: "رقم جواز السفر", ph: "مثال: 1234567", re: /^[A-Za-z0-9]{5,20}$/, err: "أحرف وأرقام فقط بدون مسافات", ltr: true },
    idNo: { label: "رقم الهوية", ph: "9 أرقام", re: /^\d{9}$/, err: "رقم الهوية 9 أرقام", ltr: true, num: true },
    seatNo: { label: "رقم الجلوس", ph: "من شهادة التوجيهي", re: /^\d{3,15}$/, err: "أرقام فقط", ltr: true, num: true },
    gradYear: { label: "سنة التخرج", ph: "2024", re: /^(19[89]\d|20\d\d)$/, err: "سنة من 4 أرقام", ltr: true, num: true },
    branch: { label: "الفرع الدراسي", select: true, err: "اختر الفرع" },
    school: { label: "اسم المدرسة", ph: "مثال: مدرسة شهداء الشاطئ الثانوية", re: /.{3,}/, err: "اكتب اسم المدرسة" },
    directorate: { label: "المديرية", ph: "مثال: مديرية غرب غزة", re: /.{3,}/, err: "اكتب اسم المديرية" },
    phone: { label: "رقم التواصل (واتساب)", ph: "+970 59 xxx xxxx", re: /^\+?[\d\s-]{7,20}$/, err: "رقم غير صحيح", ltr: true, tel: true },
  };
  const STEPS = [
    { t: "بياناتك الشخصية", ic: "👤", f: ["nameAr", "nameEn", "passportNo", "idNo", "phone"] },
    { t: "بيانات التوجيهي", ic: "🎓", f: ["seatNo", "gradYear", "branch", "school", "directorate"] },
    { t: "جواز السفر والإرسال", ic: "🛂", f: [] },
  ];
  const valid = (k, v, branches) => (FIELDS[k].select ? branches.includes(v) : FIELDS[k].re.test(String(v || "").trim()));

  // Shrink photos so the upload stays small on slow connections.
  function compress(file) {
    return new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1800, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85), name: file.name, preview: c.toDataURL("image/jpeg", 0.6) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error("bad image")); };
      img.src = url;
    });
  }
  const readPdf = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ type: "application/pdf", data: r.result, name: file.name }); r.onerror = no; r.readAsDataURL(file); });

  function letterText(f) {
    const v = (k, ph) => (f[k] && String(f[k]).trim()) || `[${ph}]`;
    return `السلام عليكم ورحمة الله وبركاته،

تحية طيبة وبعد،

أرجو من حضرتكم التكرم باستخراج وإرسال نسخة إلكترونية مصدقة من كشف درجات الثانوية العامة (التوجيهي) وشهادة الكرتون الخاصة بي، على أن تكون البيانات والاسم باللغة الإنجليزية مطابقة تماماً لجواز السفر الخاص بي.

بياناتي الشخصية:
الاسم بالعربية: ${v("nameAr", "الاسم الرباعي بالعربية")}
الاسم بالإنجليزية (حسب جواز السفر): ${v("nameEn", "الاسم بالإنجليزية كما في الجواز")}
رقم جواز السفر: ${v("passportNo", "رقم الجواز")}
رقم الهوية: ${v("idNo", "رقم الهوية")}
رقم الجلوس: ${v("seatNo", "رقم الجلوس")}
سنة التخرج: ${v("gradYear", "سنة التخرج")}
الفرع: ${v("branch", "الفرع الدراسي")}
المدرسة: ${v("school", "اسم المدرسة")} (المديرية: ${v("directorate", "اسم المديرية")})

مرفق لحضراتكم صورة جواز السفر للاعتماد ومطابقة البيانات.

شاكرين ومقدرين جهودكم وتعاونكم الدائم.

مع خالص الاحترام والتقدير،
${v("nameAr", "الاسم الرباعي")}
رقم التواصل: ${v("phone", "رقم الهاتف")}`;
  }

  // ---------- pieces ----------
  function CopyChip({ text, label }) {
    const [ok, setOk] = useState(false);
    return html`<button type="button" class="ce-copy" onClick=${() => navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); })}>${ok ? "✓ تم النسخ" : label || "نسخ"}</button>`;
  }

  function Hero({ email }) {
    return html`<section class="ce-hero">
      <div class="ce-aurora"></div>
      <div class="container ce-hero-in">
        <div class="breadcrumb"><a href="/">الرئيسية</a> / <a href="/services">خدماتنا</a> / شهادة التوجيهي</div>
        <div class="ce-badges"><span class="ce-badge free">🎁 مجانية 100%</span><span class="ce-badge vip">👑 حصرية للأعضاء</span></div>
        <div class="ce-seal"><span>📜</span></div>
        <h1>شهادة التوجيهي و<span class="ce-gold">كشف الدرجات</span> من الوزارة — <span class="ce-gold">مجاناً</span></h1>
        <p class="ce-lead">نسخة إلكترونية مصدقة من كشف درجات الثانوية العامة وشهادة الكرتون، بالاسم الإنجليزي مطابق لجواز سفرك. عبّي بياناتك وارفع جوازك، والطلب بيوصل وزارة التربية والتعليم باسمك خلال ثواني.</p>
        <div class="ce-mail">
          <span class="ce-mail-ico">✉️</span>
          <div><small>إيميل وزارة التربية والتعليم</small><b dir="ltr">${email}</b></div>
          <${CopyChip} text=${email} />
        </div>
      </div>
    </section>`;
  }

  function HowItWorks() {
    const s = [["📝", "عبّي بياناتك", "حسب قالب الوزارة الرسمي"], ["🛂", "ارفع صورة الجواز", "للاعتماد ومطابقة الاسم"], ["🚀", "نرسل الطلب باسمك", "مباشرة لإيميل الوزارة"], ["📬", "يوصلك الرد", "على إيميلك اللي مسجّل فيه"]];
    return html`<div class="ce-how">${s.map(([i, t, d], n) => html`<div class="ce-how-i" key=${n} style=${{ "--d": n * 0.08 + "s" }}><span class="ce-how-n">${n + 1}</span><span class="ce-how-ic">${i}</span><b>${t}</b><small>${d}</small></div>`)}</div>`;
  }

  function Locked() {
    const go = (to) => { sessionStorage.setItem("afterLogin", "/certificate"); ctx.go(to); };
    return html`<div class="ce-locked">
      <div class="ce-ghost" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map((i) => html`<div key=${i} class="ce-ghost-f"><i></i><span></span></div>`)}</div>
      <div class="ce-lock-card">
        <div class="ce-lock-ic">🔐</div>
        <h2>الخدمة حصرية لأعضاء منح بلس</h2>
        <p>سجّل دخولك أو أنشئ حساب مجاني خلال دقيقة، وبعدها بتقدر تبعت طلبك للوزارة مباشرة. الرد بيوصلك على نفس الإيميل اللي بتسجّل فيه.</p>
        <div class="ce-lock-btns">
          <button class="btn btn-gold" onClick=${() => go("/register")}>✨ أنشئ حساب مجاني</button>
          <button class="btn btn-ghost" onClick=${() => go("/login")}>👤 عندي حساب — دخول</button>
        </div>
      </div>
    </div>`;
  }

  function Field({ k, f, set, touched, branches }) {
    const d = FIELDS[k], v = f[k] || "", bad = touched && !valid(k, v, branches), ok = v && valid(k, v, branches);
    const common = { id: "ce-" + k, value: v, class: "ce-in" + (bad ? " bad" : "") + (ok ? " ok" : ""), dir: d.ltr ? "ltr" : undefined, onChange: (e) => set(k, k === "nameEn" ? e.target.value.toUpperCase() : e.target.value) };
    return html`<label class=${"ce-field" + (k === "nameAr" || k === "nameEn" || k === "school" ? " wide" : "")}>
      <span class="ce-lbl">${d.label} <i>*</i></span>
      ${d.select
        ? html`<select ...${common}><option value="">— اختر الفرع —</option>${branches.map((b) => html`<option key=${b} value=${b}>${b}</option>`)}</select>`
        : html`<input ...${common} placeholder=${d.ph} inputmode=${d.num ? "numeric" : d.tel ? "tel" : undefined} autocomplete="off" maxlength="120" />`}
      ${ok ? html`<span class="ce-tick">✓</span>` : null}
      ${bad ? html`<small class="ce-err">${d.err}</small>` : k === "nameEn" ? html`<small class="ce-hint">⚠️ أهم خانة: لازم تكون حرف بحرف زي الجواز، عشان تطلع الشهادة صح من أول مرة.</small>` : null}
    </label>`;
  }

  function Passport({ file, setFile }) {
    const [drag, setDrag] = useState(false), [busy, setBusy] = useState(false);
    const inp = useRef();
    const take = async (fl) => {
      if (!fl) return;
      if (fl.type === "application/pdf") { if (fl.size > 3e6) return ctx.toast("ملف الـ PDF أكبر من 3MB — ارفع صورة بدلاً منه"); setFile(await readPdf(fl)); return; }
      if (!/^image\//.test(fl.type)) return ctx.toast("ارفع صورة (JPG/PNG) أو ملف PDF");
      setBusy(true);
      try { setFile(await compress(fl)); } catch { ctx.toast("تعذّر قراءة الصورة — جرّب صورة ثانية"); } finally { setBusy(false); }
    };
    if (file) return html`<div class="ce-pp has">
      ${file.preview ? html`<img src=${file.preview} alt="صورة الجواز" />` : html`<div class="ce-pdf">📄<b>PDF</b></div>`}
      <div class="ce-pp-info"><b>✓ تم إرفاق جواز السفر</b><small dir="ltr">${file.name}</small><button type="button" class="ce-link" onClick=${() => setFile(null)}>تغيير الملف</button></div>
    </div>`;
    return html`<div class=${"ce-pp" + (drag ? " drag" : "")} onClick=${() => inp.current.click()}
      onDragOver=${(e) => { e.preventDefault(); setDrag(true); }} onDragLeave=${() => setDrag(false)}
      onDrop=${(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}>
      <input ref=${inp} type="file" accept="image/*,application/pdf" hidden onChange=${(e) => take(e.target.files[0])} />
      <div class="ce-pp-ic">${busy ? html`<span class="ce-spin"></span>` : "🛂"}</div>
      <b>${busy ? "جاري تجهيز الصورة…" : "اضغط لرفع صورة جواز السفر"}</b>
      <small>صفحة البيانات واضحة وكاملة · صورة أو PDF</small>
    </div>`;
  }

  function Letter({ f, email }) {
    const [open, setOpen] = useState(false);
    const txt = letterText(f);
    return html`<aside class=${"ce-letter" + (open ? " open" : "")}>
      <div class="ce-letter-head">
        <span class="ce-dots"><i></i><i></i><i></i></span>
        <b>معاينة الإيميل المرسل</b>
        <button type="button" class="ce-letter-tg" onClick=${() => setOpen(!open)}>${open ? "إخفاء" : "عرض"}</button>
      </div>
      <div class="ce-letter-meta">
        <div><span>إلى:</span><b dir="ltr">${email}</b></div>
        <div><span>نسخة:</span><b dir="ltr">${(ctx.user() || {}).email || ""}</b></div>
        <div><span>مرفق:</span><b>🛂 صورة جواز السفر</b></div>
      </div>
      <pre class="ce-letter-body">${txt.split(/(\[[^\]]+\])/).map((p, i) => (/^\[/.test(p) ? html`<mark key=${i}>${p}</mark>` : p))}</pre>
      <div class="ce-letter-foot"><${CopyChip} text=${txt} label="📋 نسخ النص" /><a class="ce-copy" href=${`mailto:${email}?subject=${encodeURIComponent("طلب نسخة إلكترونية مصدقة من كشف درجات وشهادة الثانوية العامة")}&body=${encodeURIComponent(txt)}`}>✉️ أرسله بنفسي</a></div>
    </aside>`;
  }

  function Done({ res, reset }) {
    return html`<div class="ce-done">
      <div class="ce-done-ring"><span>✓</span></div>
      <h2>تم إرسال طلبك للوزارة بنجاح! 🎉</h2>
      <p>انبعت الطلب مع صورة جوازك إلى <b dir="ltr">${res.to}</b>، ونسخة منه وصلت على إيميلك <b dir="ltr">${res.cc}</b>.</p>
      <ul class="ce-tips">
        <li>📬 رد الوزارة رح يوصلك مباشرة على إيميلك. تابع البريد الوارد ومجلد الـ Spam.</li>
        <li>⏳ الرد عادةً بياخد من يوم لعدة أيام عمل حسب ضغط الطلبات.</li>
        <li>🔍 أول ما توصلك الشهادة، راجع الاسم الإنجليزي حرف بحرف مع الجواز.</li>
        <li>💬 إذا ما وصلك رد خلال أسبوع، راسلنا على الواتساب ومنساعدك.</li>
      </ul>
      <div class="ce-done-btns"><a class="btn btn-primary" href="/scholarships">🎓 تصفّح المنح</a><button class="btn btn-ghost" onClick=${reset}>رجوع</button></div>
    </div>`;
  }

  function Form({ info }) {
    const u = ctx.user();
    const [f, setF] = useState(() => ({ nameAr: "", ...read() }));
    const [step, setStep] = useState(0), [touched, setTouched] = useState({}), [file, setFile] = useState(null);
    const [agree, setAgree] = useState(false), [busy, setBusy] = useState(false), [res, setRes] = useState(null);
    const set = (k, v) => setF((o) => { const n = { ...o, [k]: v }; try { localStorage.setItem(DRAFT, JSON.stringify(n)); } catch {} return n; });
    const stepOk = (i) => STEPS[i].f.every((k) => valid(k, f[k], info.branches));
    const filled = Object.keys(FIELDS).filter((k) => valid(k, f[k], info.branches)).length + (file ? 1 : 0);
    const pct = Math.round((filled / (Object.keys(FIELDS).length + 1)) * 100);
    const next = () => {
      if (!stepOk(step)) { setTouched((t) => ({ ...t, ...Object.fromEntries(STEPS[step].f.map((k) => [k, 1])) })); ctx.toast("كمّل الخانات المعلّمة بالأحمر"); return; }
      setStep(step + 1); document.querySelector(".ce-form-card").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const wait = info.last && Date.now() - Date.parse(info.last) < 86400000;

    async function submit() {
      if (![0, 1].every(stepOk)) { setStep([0, 1].find((i) => !stepOk(i))); setTouched(Object.fromEntries(Object.keys(FIELDS).map((k) => [k, 1]))); return; }
      if (!file) return ctx.toast("ارفع صورة جواز السفر أولاً");
      if (!agree) return ctx.toast("وافق على إرسال البيانات للوزارة أولاً");
      setBusy(true);
      try {
        const body = { ...Object.fromEntries(Object.keys(FIELDS).map((k) => [k, String(f[k] || "").trim()])), passport: { type: file.type, data: file.data } };
        const r = await ctx.api("/moe/request", { method: "POST", user: true, body: JSON.stringify(body) });
        setRes(r); localStorage.removeItem(DRAFT); window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        const m = e.data && e.data.message || "";
        if (e.status === 401) { ctx.toast("انتهت الجلسة — سجّل دخولك من جديد"); sessionStorage.setItem("afterLogin", "/certificate"); ctx.go("/login"); }
        else if (e.status === 429) ctx.toast(m.includes("today") ? "بعتت طلب خلال آخر 24 ساعة — استنى رد الوزارة 🙏" : "وصلنا الحد اليومي للطلبات — جرّب بكرة");
        else if (e.status === 403) ctx.toast("أكّد إيميلك أولاً من صفحة حسابي");
        else if (e.status === 413) ctx.toast("الملف كبير — ارفع صورة أصغر للجواز");
        else if (e.status === 400) ctx.toast(m.includes("passport") ? "ملف الجواز غير صالح — ارفع صورة أوضح" : "في خانة غلط — راجع بياناتك");
        else ctx.toast("صار خطأ بالإرسال — جرّب كمان شوي");
      } finally { setBusy(false); }
    }

    if (res) return html`<${Done} res=${res} reset=${() => setRes(null)} />`;
    return html`<div class="ce-grid">
      <div class="ce-form-card">
        <div class="ce-hello">أهلاً ${u.name.split(" ")[0]} 👋 <small>الطلب رح ينبعت من حسابك والرد يوصلك على <b dir="ltr">${u.email}</b></small></div>
        ${wait ? html`<div class="ce-warn">⏳ بعتت طلب للوزارة قبل أقل من 24 ساعة. استنى ردّهم قبل ما تبعت طلب جديد.</div>` : null}
        <div class="ce-steps">${STEPS.map((s, i) => html`<button type="button" key=${i} class=${"ce-step" + (i === step ? " on" : "") + (i < step || (i < 2 && stepOk(i)) ? " done" : "")} onClick=${() => (i <= step || [...Array(i).keys()].every(stepOk)) && setStep(i)}><span>${i < step ? "✓" : s.ic}</span><b>${s.t}</b></button>`)}</div>
        <div class="ce-bar"><i style=${{ width: pct + "%" }}></i><small>${pct}% مكتمل</small></div>

        ${step < 2 ? html`<div class="ce-fields" key=${step}>${STEPS[step].f.map((k) => html`<${Field} key=${k} k=${k} f=${f} set=${set} touched=${touched[k]} branches=${info.branches} />`)}</div>` : html`<div class="ce-fields" key="3">
          <div class="wide"><span class="ce-lbl">صورة جواز السفر <i>*</i></span><${Passport} file=${file} setFile=${setFile} /></div>
          <div class="ce-review wide">${Object.keys(FIELDS).map((k) => html`<div key=${k}><span>${FIELDS[k].label.replace(/ \(.*\)/, "")}</span><b dir=${FIELDS[k].ltr ? "ltr" : undefined}>${f[k] || "—"}</b></div>`)}</div>
          <label class="ce-agree wide"><input type="checkbox" checked=${agree} onChange=${(e) => setAgree(e.target.checked)} /><span>أوافق على إرسال بياناتي وصورة جوازي إلى وزارة التربية والتعليم باسمي، مع نسخة على إيميلي. صورة الجواز ما بتنحفظ عنا.</span></label>
        </div>`}

        <div class="ce-nav">
          ${step > 0 ? html`<button type="button" class="btn btn-ghost" onClick=${() => setStep(step - 1)}>→ السابق</button>` : html`<span></span>`}
          ${step < 2
            ? html`<button type="button" class="btn btn-primary" onClick=${next}>التالي ←</button>`
            : html`<button type="button" class="btn btn-gold ce-send" disabled=${busy || wait} onClick=${submit}>${busy ? html`<span class="ce-spin sm"></span> جاري الإرسال للوزارة…` : "🚀 أرسل الطلب للوزارة"}</button>`}
        </div>
        <p class="ce-safe">🔒 بياناتك بتنبعت للوزارة فقط. ما بنحفظ صورة الجواز.</p>
      </div>
      <${Letter} f=${f} email=${info.email} />
    </div>`;
  }

  function App() {
    const [info, setInfo] = useState(null), [err, setErr] = useState(false);
    useEffect(() => { ctx.api("/moe/info", { user: !!ctx.user() }).then(setInfo).catch(() => setErr(true)); }, []);
    const email = (info && info.email) || "complaints@moe.edu.ps";
    return html`<div class="ce-page">
      <${Hero} email=${email} />
      <div class="container ce-main">
        <${HowItWorks} />
        ${err ? html`<div class="empty"><h3>تعذّر التحميل</h3><button class="btn btn-primary" onClick=${() => location.reload()}>إعادة المحاولة</button></div>`
          : !info ? html`<div class="ce-loading"><span class="ce-spin"></span></div>`
          : ctx.user() ? html`<${Form} info=${info} />` : html`<${Locked} />`}
        <div class="ce-faq">
          <details><summary>هل الخدمة فعلاً مجانية؟</summary><p>أيوه، مجانية 100% لكل أعضاء منح بلس، والوزارة ما بتطلب رسوم على النسخة الإلكترونية.</p></details>
          <details><summary>ليش لازم أرفع صورة الجواز؟</summary><p>الوزارة بتطابق الاسم الإنجليزي مع الجواز، عشان تطلع الشهادة بنفس تهجئة جوازك وتنقبل بالجامعات والسفارات.</p></details>
          <details><summary>وين رح يوصلني الرد؟</summary><p>على الإيميل المسجّل بحسابك. الطلب بينبعت والرد عليه بيرجع لإيميلك مباشرة، وبتوصلك نسخة من الطلب كمان.</p></details>
          <details><summary>طلعت الشهادة والاسم فيها غلط، شو أعمل؟</summary><p>ارجع لنفس المحادثة بإيميلك ورد على الوزارة، ووضّح إن الاسم لازم يكون مطابق للجواز المرفق. أو ابعت طلب جديد من هون بعد 24 ساعة.</p></details>
        </div>
      </div>
    </div>`;
  }

  window.CERT = {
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
