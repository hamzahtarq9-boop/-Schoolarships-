// "Our team" page (/team) — React 18 + htm (no build step).
// Shows the MinahPlus management and volunteers with their fields of study.
(function () {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  let root = null;

  // Field groups: colour + label used for the filter chips and card accents.
  const FIELDS = {
    med: { t: "الطب والصحة", ic: "🩺", c1: "#ff5d7a", c2: "#ffb3c1" },
    eng: { t: "الهندسة والتقنية", ic: "⚙️", c1: "#3aa0ff", c2: "#9fe3ff" },
    lang: { t: "اللغات والآداب", ic: "📚", c1: "#b98cff", c2: "#f3d7ff" },
    gold: { t: "فريق منح بلس", ic: "✨", c1: "#D4AF37", c2: "#fff3c4", nochip: true },
  };

  const LEAD = { name: "ندى", ic: "👑", f: "gold", role: "مديرة المنصة" };
  const TEAM = [
    { name: "ندى جمعة", major: "الآداب والترجمة الإنجليزية", ic: "🌐", f: "lang" },
    { name: "صهيب", major: "متطوع في فريق منح بلس", ic: "🌟", f: "gold" },
    { name: "أيمن أبو دقة", major: "هندسة أنظمة الحاسوب", ic: "💻", f: "eng" },
    { name: "آية قمر", major: "هندسة الميكاترونكس", ic: "🤖", f: "eng" },
    { name: "فرح جلمبو", major: "التغذية والصحة العامة", ic: "🥗", f: "med" },
    { name: "سارة العمور", major: "دكتور صيدلة", ic: "💊", f: "med" },
    { name: "محمد الأمين", major: "الطب البشري", ic: "🩺", f: "med" },
    { name: "فياض أبو سيدو", major: "هندسة التصميم الداخلي", sub: "الكلية الجامعية", ic: "📐", f: "eng" },
    { name: "روان أبو صرار", major: "الطب البشري", ic: "🫀", f: "med" },
    { name: "حمزة النباهين", major: "أنظمة الحاسوب", ic: "🖥️", f: "eng" },
  ];
  const ALL = [LEAD, ...TEAM];

  function useReveal() {
    useEffect(() => {
      const els = document.querySelectorAll(".tm-rv:not(.in)");
      if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
      els.forEach((e) => io.observe(e));
      return () => io.disconnect();
    });
  }

  // Gentle 3D tilt that follows the pointer (skipped for touch and reduced motion).
  function useTilt() {
    const ref = useRef(null);
    useEffect(() => {
      const el = ref.current;
      if (!el || matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return;
      const move = (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
        el.style.setProperty("--ry", (x * 12).toFixed(2) + "deg");
        el.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%");
        el.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
      };
      const leave = () => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); };
      el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
      return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
    }, []);
    return ref;
  }

  function Avatar({ m, big }) {
    const f = FIELDS[m.f];
    return html`<div class=${"tm-av" + (big ? " big" : "")} style=${{ "--c1": f.c1, "--c2": f.c2 }}>
      <span class="tm-av-ring"></span>
      <span class="tm-av-in"><img src="/logo-mark.png" alt="منح بلس" loading="lazy" /></span>
      <span class="tm-av-ic">${m.ic}</span>
    </div>`;
  }

  function Card({ m, i }) {
    const ref = useTilt();
    const f = FIELDS[m.f];
    return html`<article ref=${ref} class="tm-card tm-rv" style=${{ "--d": i * 70 + "ms", "--c1": f.c1, "--c2": f.c2 }}>
      <span class="tm-glow"></span>
      <${Avatar} m=${m} />
      <h3>${m.name}</h3>
      <p class="tm-major">${m.major}</p>
      ${m.sub ? html`<p class="tm-sub">🏛️ ${m.sub}</p>` : null}
      <span class="tm-tag">${f.ic} ${f.t}</span>
      <span class="tm-badge">فريق منح بلس 💚</span>
    </article>`;
  }

  function Lead() {
    const ref = useTilt();
    const f = FIELDS[LEAD.f];
    return html`<section class="container tm-lead-wrap">
      <div class="tm-head tm-rv"><span>👑 إدارة المنصة</span><h2>مديرة المنصة</h2></div>
      <article ref=${ref} class="tm-lead tm-rv" style=${{ "--c1": f.c1, "--c2": f.c2 }}>
        <span class="tm-glow"></span>
        <span class="tm-crown">👑</span>
        <${Avatar} m=${LEAD} big=${true} />
        <div class="tm-lead-txt">
          <span class="tm-role">${LEAD.role}</span>
          <h3>${LEAD.name}</h3>
          <p class="tm-quote">بتقود منصة منح بلس وبتنسّق شغل الفريق والمتطوعين، عشان توصل كل منحة موثوقة لطلاب غزة وفلسطين 💚</p>
        </div>
      </article>
    </section>`;
  }

  function App() {
    const [filter, setFilter] = useState("all");
    useReveal();
    const list = TEAM.filter((m) => filter === "all" || m.f === filter);
    const count = (k) => TEAM.filter((m) => m.f === k).length;
    return html`
      <div class="tm-page">
        <section class="tm-hero">
          <div class="tm-aurora"></div>
          <div class="tm-stars" aria-hidden="true"></div>
          <div class="tm-orbit" aria-hidden="true">${ALL.map((m, i) => html`<span key=${i} style=${{ "--i": i, "--n": ALL.length }}>${m.ic}</span>`)}</div>
          <div class="container tm-hero-in">
            <span class="tm-pill"><i></i> فريق منح بلس</span>
            <h1>الناس اللي <b>بتصنع الفرق</b></h1>
            <p class="tm-lead-p">شباب وصبايا من غزة وفلسطين، من تخصصات مختلفة، اجتمعوا على هدف واحد: <em>نوصّل كل طالب لمنحته</em> 🎓🇵🇸</p>
            <div class="tm-stats">
              <div><b>${ALL.length}</b><span>أعضاء الفريق</span></div>
              <div><b>${new Set(ALL.filter((m) => m.f !== "gold").map((m) => m.major)).size}</b><span>تخصصات مختلفة</span></div>
              <div><b>💚</b><span>تطوع لأجل الطلاب</span></div>
            </div>
          </div>
        </section>

        <${Lead} />

        <section class="container tm-sec">
          <div class="tm-head tm-rv"><span>🤝 المتطوعين</span><h2>فريق المتطوعين</h2><p>كل واحد فيهم بيعطي من وقته وخبرته عشان يوصل المنح الموثوقة للطلاب.</p></div>
          <div class="tm-filters tm-rv">
            <button class=${filter === "all" ? "on" : ""} onClick=${() => setFilter("all")}>✨ الكل <small>${TEAM.length}</small></button>
            ${Object.entries(FIELDS).filter(([k, f]) => !f.nochip && count(k)).map(([k, f]) => html`<button key=${k} class=${filter === k ? "on" : ""} style=${{ "--c1": f.c1 }} onClick=${() => setFilter(k)}>${f.ic} ${f.t} <small>${count(k)}</small></button>`)}
          </div>
          <div class="tm-grid" key=${filter}>
            ${list.map((m, i) => html`<${Card} key=${m.name} m=${m} i=${i} />`)}
          </div>
        </section>

        <section class="container tm-sec">
          <div class="tm-cta tm-rv">
            <div class="tm-cta-ic">🔔</div>
            <div><h2>بدك تكون جزء من الفريق؟</h2><p>التطوع متوقف مؤقتاً حالياً. أي فرصة جديدة رح ننشرها على قنواتنا المعتمدة، تابعنا عشان ما تفوتك.</p></div>
            <div class="tm-cta-btns">
              <a class="tm-btn gold" href="https://whatsapp.com/channel/0029Vb0UGaxDuMRoJfUmzx3A" target="_blank" rel="noopener">💬 قناة الواتساب</a>
              <a class="tm-btn glass" href="https://t.me/minhatawj" target="_blank" rel="noopener">✈️ التيليجرام</a>
              <a class="tm-btn glass" href="/verify">✅ تحقّق من شهادة تطوع</a>
            </div>
          </div>
        </section>
      </div>`;
  }

  window.TEAMPAGE = {
    mount(el) {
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
