// Volunteer invitation (shown once per visit) — React 18 + htm.
// A floating card that never blocks the page; it eases into a small pill so it never nags.
(function () {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  let root = null, host = null;

  const VARIANTS = [
    { k: "impact", eyebrow: "باب التطوع مفتوح", title: html`كن السبب إنه طالب <b>يوصل لمنحته</b> 💚`, sub: "انضم لفريق منح بلس وخلّينا نكون إيد وحدة." },
    { k: "time", eyebrow: "فريق منح بلس بيكبر", title: html`عندك نت وساعة فاضية؟ <b>اعمل فيها فرق</b> 🤝`, sub: "ساعات قليلة بالأسبوع بتوصّل منح موثوقة لآلاف الطلاب." },
    { k: "cert", eyebrow: "تطوّع وقوّي ملفك", title: html`ساعد غيرك… و<b>ابنِ ملفك للمنح</b> 🏅`, sub: "التطوع خبرة حقيقية بتحبها لجان المنح." },
  ];
  const ROLES = ["📢 نشر المنح", "🔍 التحقق من المنح", "🎤 إدارة الورشات", "🎨 التصميم والمحتوى", "💬 دعم الطلاب"];
  const LIFE = 22000; // card eases into the pill after this long without interaction

  function RoleTicker() {
    const [i, setI] = useState(0);
    useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % ROLES.length), 2200); return () => clearInterval(t); }, []);
    return html`<span class="vl-tick" aria-live="polite">${ROLES.map((r, n) => html`<span key=${n} class=${n === i ? "on" : n === (i + ROLES.length - 1) % ROLES.length ? "out" : ""}>${r}</span>`)}</span>`;
  }

  function Card({ v, onJoin, onLater, onMin }) {
    const [paused, setPaused] = useState(false);
    const [left, setLeft] = useState(LIFE);
    const ref = useRef(null);
    useEffect(() => {
      if (paused) return;
      const t0 = Date.now(), start = left;
      const t = setInterval(() => { const l = start - (Date.now() - t0); if (l <= 0) { clearInterval(t); onMin(); } else setLeft(l); }, 100);
      return () => clearInterval(t);
    }, [paused]);
    return html`
      <div class="vl-card" role="dialog" aria-label="انضم لفريق منح بلس" tabIndex="-1" ref=${ref}
        onMouseEnter=${() => setPaused(true)} onMouseLeave=${() => setPaused(false)} onTouchStart=${() => setPaused(true)}
        onKeyDown=${(e) => e.key === "Escape" && onLater()}>
        <div class="vl-glow"></div>
        <button class="vl-x" onClick=${onMin} aria-label="تصغير">—</button>
        <div class="vl-top">
          <span class="vl-ic"><span>🤝</span></span>
          <div>
            <span class="vl-eye"><i></i>${v.eyebrow}</span>
            <h3>${v.title}</h3>
          </div>
        </div>
        <p class="vl-sub">${v.sub}</p>
        <div class="vl-row"><span class="vl-lbl">رح تساعدنا بـ</span><${RoleTicker} /></div>
        <div class="vl-cert">
          <div class="vl-seal"><span>🏅</span></div>
          <div><b>شهادة تطوع رسمية</b><small>بعد شهر من العمل معنا — بتقوّي ملفك في المنح</small></div>
          <div class="vl-ribbon">مجاناً</div>
        </div>
        <div class="vl-chips"><span>📶 نت أغلب الوقت</span><span>⏱️ ساعات مرنة</span><span>🌍 أونلاين</span></div>
        <div class="vl-act">
          <button class="vl-go" onClick=${onJoin}>انضم للفريق <span>←</span></button>
          <button class="vl-later" onClick=${onLater}>مش هلأ</button>
        </div>
        <div class="vl-timer"><i style=${{ transform: `scaleX(${left / LIFE})` }}></i></div>
      </div>`;
  }

  function Pill({ onOpen, onClose }) {
    return html`<div class="vl-pill" role="button" tabIndex="0" onClick=${onOpen} onKeyDown=${(e) => (e.key === "Enter" || e.key === " ") && onOpen()}>
      <span class="vl-pill-ic">🤝</span><span class="vl-pill-t"><b>انضم لفريقنا</b><small>🏅 شهادة تطوع</small></span>
      <button class="vl-pill-x" aria-label="إغلاق" onClick=${(e) => { e.stopPropagation(); onClose(); }}>×</button>
    </div>`;
  }

  function App({ ctx }) {
    const [mode, setMode] = useState(ctx.compact ? "pill" : "card");
    const [leaving, setLeaving] = useState(false);
    const v = VARIANTS[ctx.variant % VARIANTS.length];
    const finish = (how) => { setLeaving(true); setTimeout(() => { ctx.onClose(how); unmount(); }, 380); };
    if (mode === "pill") return html`<div class=${"vl-wrap" + (leaving ? " bye" : "")}><${Pill} onOpen=${() => setMode("card")} onClose=${() => finish("closed")} /></div>`;
    return html`<div class=${"vl-wrap" + (leaving ? " bye" : "")}>
      <${Card} v=${v} onJoin=${() => { finish("join"); ctx.go("/join"); }} onLater=${() => finish("later")} onMin=${() => setMode("pill")} />
    </div>`;
  }

  function unmount() { if (root) { root.unmount(); root = null; } if (host) { host.remove(); host = null; } }

  window.VOLUNTEER = {
    open(ctx) {
      unmount();
      host = document.createElement("div");
      host.className = "vl-root";
      document.body.appendChild(host);
      root = ReactDOM.createRoot(host);
      root.render(html`<${App} ctx=${ctx} />`);
    },
    close: unmount,
  };
})();
