// Volunteer certificate verification page (/verify, /verify/:serial) — React 18 + htm (no build step).
// Renders the official certificate (screen preview + A4 print/PDF) from the server's records.
(function () {
  const { useState, useEffect, useRef, useMemo } = React;
  const html = htm.bind(React.createElement);
  let root = null, ctx = null;
  const PK = new URLSearchParams(location.search).get("k") || ""; // set only by the server-side PDF renderer

  const SITE = "https://minahgaza.org";
  const DEMO = "MPV-DEMO-2026";
  const W = 1123, H = 794; // A4 landscape @96dpi
  const fmtAr = (d) => new Intl.DateTimeFormat("ar-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d + (d.length === 10 ? "T12:00:00" : "")));
  const fmtEn = (d) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d + (d.length === 10 ? "T12:00:00" : "")));
  const normSerial = (s) => {
    let v = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.startsWith("MPV")) v = v.slice(3);
    if (v === "DEMO2026") return DEMO;
    return v.length === 8 ? `MPV-${v.slice(0, 4)}-${v.slice(4)}` : String(s || "").trim().toUpperCase();
  };

  // ---------- security artwork ----------
  // Spirograph (hypotrochoid) rosette — the classic banknote guilloché.
  function rosette(cx, cy, R, r, d, turns, steps) {
    let p = "";
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns;
      const x = cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      p += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    return p;
  }
  // Interlaced sine waves for the frame band.
  function waves(x0, x1, y, amp, len, phase) {
    let p = "";
    for (let x = x0; x <= x1; x += 3) p += (x === x0 ? "M" : "L") + x + " " + (y + amp * Math.sin((x / len) * Math.PI * 2 + phase)).toFixed(1);
    return p;
  }
  const ART = (() => {
    const ros = [
      rosette(W / 2, H / 2 + 10, 300, 51, 140, 51, 4200),
      rosette(W / 2, H / 2 + 10, 250, 37, 96, 37, 3200),
      rosette(W / 2, H / 2 + 10, 170, 29, 70, 29, 2400),
    ];
    const bandH = [], bandV = [];
    for (let k = 0; k < 4; k++) { bandH.push(waves(0, W, 8, 5, 36, (k * Math.PI) / 2)); bandV.push(waves(0, H, 8, 5, 36, (k * Math.PI) / 2)); }
    const corner = rosette(0, 0, 60, 13, 22, 13, 900);
    return { ros, bandH, bandV, corner };
  })();

  const MICRO = "MINAHPLUS • VOLUNTEER CERTIFICATE • MINAHGAZA.ORG/VERIFY • AUTHENTIC RECORD • ";
  function Micro({ id, d, text, size = 3.4, fill = "#8a6b1f" }) {
    return html`<g>
      <path id=${id} d=${d} fill="none" />
      <text font-size=${size} fill=${fill} font-family="Tajawal, sans-serif" letter-spacing=".35"><textPath href=${"#" + id}>${text.repeat(40)}</textPath></text>
    </g>`;
  }

  function QR({ text, size = 104, color = "#0A1F44" }) {
    const d = useMemo(() => {
      if (!window.qrcode) return null;
      const q = window.qrcode(0, "Q"); q.addData(text); q.make();
      const n = q.getModuleCount(); let p = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
      return { n, p };
    }, [text]);
    if (!d) return null;
    return html`<svg width=${size} height=${size} viewBox=${`-2 -2 ${d.n + 4} ${d.n + 4}`} shape-rendering="crispEdges"><rect x="-2" y="-2" width=${d.n + 4} height=${d.n + 4} fill="#fff" /><path d=${d.p} fill=${color} /></svg>`;
  }

  // Gold foil medallion with ribbons.
  function GoldSeal({ year, u }) {
    const pts = [];
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r = i % 2 ? 66 : 74; pts.push((80 + r * Math.cos(a)).toFixed(1) + "," + (80 + r * Math.sin(a)).toFixed(1)); }
    return html`<svg class="vc-gold" width="160" height="200" viewBox="0 0 160 200">
      <defs>
        <linearGradient id=${u + "vgF"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".28" stop-color="#d9b24a"/><stop offset=".5" stop-color="#a77c1c"/><stop offset=".72" stop-color="#e8c766"/><stop offset="1" stop-color="#8a6414"/></linearGradient>
        <radialGradient id=${u + "vgC"} cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff8dc"/><stop offset=".55" stop-color="#e2bf5c"/><stop offset="1" stop-color="#9c7417"/></radialGradient>
        <path id=${u + "vgT"} d="M80 80 m-47 0 a47 47 0 1 1 94 0 a47 47 0 1 1 -94 0" />
      </defs>
      <path d="M52 120 L34 196 L52 184 L64 198 L76 128Z" fill="#0A1F44"/><path d="M108 120 L126 196 L108 184 L96 198 L84 128Z" fill="#0d2a5c"/>
      <path d="M52 120 L34 196 L52 184 L64 198 L76 128Z" fill="none" stroke="#D4AF37" stroke-width="1.2"/><path d="M108 120 L126 196 L108 184 L96 198 L84 128Z" fill="none" stroke="#D4AF37" stroke-width="1.2"/>
      <polygon points=${pts.join(" ")} fill="${"url(#" + u + "vgF)"}" stroke="#7a5a12" stroke-width=".6"/>
      <circle cx="80" cy="80" r="60" fill="${"url(#" + u + "vgC)"}" stroke="#7a5a12" stroke-width="1"/>
      <circle cx="80" cy="80" r="56" fill="none" stroke="#7a5a12" stroke-width=".6" stroke-dasharray="1.2 1.6"/>
      <circle cx="80" cy="80" r="38" fill="none" stroke="#7a5a12" stroke-width=".9"/>
      <text font-size="8.6" font-weight="700" fill="#5e440c" font-family="Cinzel, serif" letter-spacing="1.1"><textPath href=${"#" + u + "vgT"}>• MINAH PLUS • VOLUNTEER PROGRAM • VERIFIED</textPath></text>
      <image href="/logo-mark.png" x="58" y="52" width="44" height="44" />
      <text x="80" y="108" text-anchor="middle" font-size="9" font-weight="800" fill="#5e440c" font-family="Cinzel, serif">${year}</text>
    </svg>`;
  }

  // The channel's official ink stamp (ختم القناة).
  function InkStamp({ date, u }) {
    return html`<svg class="vc-ink" width="150" height="150" viewBox="0 0 150 150">
      <defs>
        <filter id=${u + "vsRough"}><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/>
          <feComponentTransfer><feFuncA type="discrete" tableValues="0 .85 1 1"/></feComponentTransfer></filter>
        <path id=${u + "vsTop"} d="M75 75 m-55 0 a55 55 0 1 1 110 0" />
        <path id=${u + "vsBot"} d="M75 75 m-60 0 a60 60 0 0 0 120 0" />
      </defs>
      <g filter=${"url(#" + u + "vsRough)"} fill="#1c3f94" stroke="#1c3f94">
        <circle cx="75" cy="75" r="71" fill="none" stroke-width="3"/>
        <circle cx="75" cy="75" r="66" fill="none" stroke-width="1"/>
        <circle cx="75" cy="75" r="43" fill="none" stroke-width="1.4"/>
        <text stroke="none" font-size="13" font-weight="700" font-family="Cairo, sans-serif" text-anchor="middle"><textPath href=${"#" + u + "vsTop"} startOffset="50%">منح بلس • قناة المنح الدراسية</textPath></text>
        <text stroke="none" font-size="9.5" font-weight="700" font-family="Tajawal, sans-serif" letter-spacing="1.4" text-anchor="middle"><textPath href=${"#" + u + "vsBot"} startOffset="50%">• MINAHGAZA.ORG •</textPath></text>
        <text stroke="none" x="75" y="66" text-anchor="middle" font-size="14" font-weight="900" font-family="Cairo, sans-serif">مُعتمَد</text>
        <text stroke="none" x="75" y="80" text-anchor="middle" font-size="8.5" font-weight="700" font-family="Tajawal, sans-serif" letter-spacing="1.5">APPROVED</text>
        <text stroke="none" x="75" y="93" text-anchor="middle" font-size="7.5" font-weight="700" font-family="Tajawal, sans-serif">${date}</text>
        <line x1="47" y1="70" x2="103" y2="70" stroke-width=".7"/>
      </g>
    </svg>`;
  }

  const ic = (d) => html`<svg class="vc-ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#b48a2c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    web: ic(html`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`),
    mail: ic(html`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>`),
    tg: ic(html`<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>`),
    wa: ic(html`<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.5 2.5 2.5 4.5 5 5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z"/>`),
  };

  // ---------- the certificate ----------
  function Certificate({ c, u = "s" }) {
    const f = c.gender === "f";
    const vurl = `${SITE}/verify/${c.serial}`;
    const issued = c.issuedAt.slice(0, 10);
    const inner = "M34 34 H1089 V760 H34 Z";
    const inner2 = "M44 44 H1079 V750 H44 Z";
    return html`<div class=${"vc-sheet" + (c.status === "revoked" ? " is-revoked" : "") + (c.demo ? " is-demo" : "")} dir="rtl">
      <svg class="vc-art" width=${W} height=${H} viewBox=${`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id=${u + "vcGold"} x1="0" x2="1"><stop offset="0" stop-color="#9c7417"/><stop offset=".5" stop-color="#f1d98a"/><stop offset="1" stop-color="#9c7417"/></linearGradient>
          <mask id=${u + "vcFrameMask"}><rect width=${W} height=${H} fill="#fff"/><rect x="30" y="30" width=${W - 60} height=${H - 60} fill="#000"/></mask>
        </defs>
        <rect width=${W} height=${H} fill="#fbf7ec" />
        <g opacity=".11" stroke="#0A1F44" fill="none" stroke-width=".45">${ART.ros.map((d, i) => html`<path key=${i} d=${d} />`)}</g>
        <image href="/logo-mark.png" x=${W / 2 - 150} y=${H / 2 - 140} width="300" height="300" opacity=".045" />
        <g mask=${"url(#" + u + "vcFrameMask)"}>
          <rect width=${W} height=${H} fill="#0A1F44" />
          ${[0, 15, H - 31, H - 16].map((y) => html`<g key=${"h" + y} transform=${`translate(0 ${y})`}>${ART.bandH.map((d, i) => html`<path key=${i} d=${d} fill="none" stroke=${i % 2 ? "#e9cf7a" : "#b48a2c"} stroke-width=".7" />`)}</g>`)}
          ${[0, 15, W - 31, W - 16].map((x) => html`<g key=${"v" + x} transform=${`translate(${x + 16} 0) rotate(90)`}>${ART.bandV.map((d, i) => html`<path key=${i} d=${d} fill="none" stroke=${i % 2 ? "#e9cf7a" : "#b48a2c"} stroke-width=".7" />`)}</g>`)}
        </g>
        <rect x="30" y="30" width=${W - 60} height=${H - 60} fill="none" stroke=${"url(#" + u + "vcGold)"} stroke-width="2.4" />
        <rect x="38" y="38" width=${W - 76} height=${H - 76} fill="none" stroke="#b48a2c" stroke-width=".8" />
        <rect x="48" y="48" width=${W - 96} height=${H - 96} fill="none" stroke="#b48a2c" stroke-width=".5" stroke-dasharray="2 3" />
        <${Micro} id=${u + "vcM1"} d=${inner} text=${MICRO} />
        <${Micro} id=${u + "vcM2"} d=${inner2} text=${`${c.serial} • ${c.code} • `} size="2.8" fill="#0A1F44" />
        ${[[38, 38, 0], [W - 38, 38, 90], [W - 38, H - 38, 180], [38, H - 38, 270]].map(([x, y, r], i) => html`<g key=${i} transform=${`translate(${x} ${y}) rotate(${r})`}>
          <path d=${ART.corner} transform="translate(30 30) scale(.55)" fill="none" stroke="#b48a2c" stroke-width="1" opacity=".9" />
          <path d="M0 0 L46 0 M0 0 L0 46" stroke=${"url(#" + u + "vcGold)"} stroke-width="4" />
          <circle cx="30" cy="30" r="3" fill="#b48a2c" />
        </g>`)}
      </svg>

      <div class="vc-ref vc-ref-l" dir="ltr"><small>Certificate No. · رقم الشهادة</small><b>${c.serial}</b></div>
      <div class="vc-ref vc-ref-r" dir="ltr"><small>Security Code · رمز الأمان</small><b>${c.code}</b></div>

      <header class="vc-head">
        <img src="/logo-mark.png" alt="" width="62" height="62" />
        <div class="vc-brand"><b>منح بلس</b><i></i><span>MINAH PLUS</span></div>
        <div class="vc-prog">برنامج التطوّع · Volunteer Program</div>
      </header>

      <h1 class="vc-title">شهادة تطوّع</h1>
      <svg class="vc-title-en" width=${W} height="34" viewBox=${`0 0 ${W} 34`}><defs><linearGradient id=${u + "vcTg"} x1="0" x2="1"><stop offset="0" stop-color="#8a6414"/><stop offset=".3" stop-color="#c99a2e"/><stop offset=".5" stop-color="#9c7417"/><stop offset=".7" stop-color="#d4af37"/><stop offset="1" stop-color="#8a6414"/></linearGradient></defs><text x=${W / 2} y="25" text-anchor="middle" fill="#9c7417" font-family="Cinzel, serif" font-size="21" font-weight="700" letter-spacing="5">CERTIFICATE OF VOLUNTEER SERVICE</text></svg>

      <div class="vc-certify"><span>تشهد منح بلس بأنّ ${f ? "المتطوّعة" : "المتطوّع"}</span><i class="dia"></i><span dir="ltr">This is to certify that</span></div>
      <div class="vc-name">${c.nameAr}</div>
      <div class=${"vc-name-en" + (c.nameEn === c.nameEn.toUpperCase() ? " caps" : "")} dir="ltr">${c.nameEn}</div>
      <div class="vc-rule"><i></i>${c.idNumber ? html`<span class="vc-id"><bdi>${c.idType === "id" ? "رقم الهوية" : "رقم جواز السفر"}: <b dir="ltr">${c.idNumber}</b></bdi><em></em><bdi dir="ltr">${c.idType === "id" ? "ID No." : "Passport No."} <b>${c.idNumber}</b></bdi></span>` : html`<b class="dia"></b>`}<i></i></div>

      <div class="vc-body">
        <p class="ar">${f ? "قد تطوّعت" : "قد تطوّع"} ضمن فريق منح بلس في مجال <b>«${c.roleAr}»</b> خلال الفترة من <b>${fmtAr(c.start)}</b> إلى <b>${fmtAr(c.end)}</b>، بإجمالي <b>${c.hours} ساعة تطوعية</b>، ${f ? "وأظهرت" : "وأظهر"} التزاماً عالياً وروحاً مسؤولة في خدمة الطلاب ومساعدتهم على الوصول إلى فرص المنح الدراسية الموثوقة.</p>
        <span class="vc-sep"></span>
        <p class="en" dir="ltr">has volunteered with the Minah Plus team in <b>${c.roleEn}</b> from <b>${fmtEn(c.start)}</b> to <b>${fmtEn(c.end)}</b>, completing <b>${c.hours} volunteer hours</b>, and demonstrated outstanding commitment and responsibility in serving students and helping them access trusted scholarship opportunities.</p>
      </div>

      <div class="vc-foot">
        <div class="vc-verify" dir="ltr">
          <div class="vc-qr"><${QR} text=${vurl} size=${98} /></div>
          <div class="vc-vtxt"><b>Scan to verify · امسح للتحقق</b><span>minahgaza.org/verify</span><em>${c.serial}</em><small>Issued: ${fmtEn(issued)}</small><small dir="rtl">تاريخ الإصدار: ${fmtAr(issued)}</small></div>
        </div>
        <div class="vc-medal"><${GoldSeal} u=${u} year=${issued.slice(0, 4)} /></div>
        <div class="vc-sign">
          <div class="vc-sig" dir="ltr">Minah Plus</div>
          <div class="vc-stamp"><${InkStamp} u=${u} date=${issued.split("-").reverse().join(".")} /></div>
          <i></i>
          <b>${c.signerAr}</b>
          <span dir="ltr">${c.signerEn}</span>
          <small>إدارة برنامج التطوّع · Volunteer Program Office</small>
        </div>
      </div>

      <div class="vc-contact" dir="ltr">
        <span><span>${ICON.web} minahgaza.org</span><span>${ICON.mail} info@minahgaza.org</span></span><span><span>${ICON.tg} t.me/minhatawj</span><span>${ICON.wa} WhatsApp: <bdi>منح بلس | MinahPlus</bdi></span></span>
      </div>
      <div class="vc-legal">هذه الشهادة صادرة إلكترونياً ولا تُعدّ صالحة إلا إذا تطابقت بياناتها مع سجلات منح بلس على الرابط minahgaza.org/verify · This certificate is valid only if its details match the official record at minahgaza.org/verify</div>

      ${c.demo && html`<div class="vc-stampover demo">SAMPLE · نموذج</div>`}
      ${c.status === "revoked" && html`<div class="vc-stampover">REVOKED · ملغاة</div>`}
    </div>`;
  }

  function Scaled({ children }) {
    const ref = useRef(null);
    const [s, setS] = useState(0.6);
    useEffect(() => {
      const el = ref.current; if (!el) return;
      const fit = () => setS(Math.min(1, el.clientWidth / W));
      fit();
      const ro = new ResizeObserver(fit); ro.observe(el);
      return () => ro.disconnect();
    }, []);
    return html`<div class="vc-scale" ref=${ref} style=${{ height: H * s + "px" }}><div style=${{ transform: `scale(${s})`, width: W + "px", height: H + "px" }}>${children}</div></div>`;
  }

  function PrintPortal({ c }) {
    const [el] = useState(() => { let d = document.getElementById("vcPrint"); if (!d) { d = document.createElement("div"); d.id = "vcPrint"; document.body.appendChild(d); } return d; });
    useEffect(() => () => { el.remove(); }, []);
    return ReactDOM.createPortal(html`<${Certificate} c=${c} u="p" />`, el);
  }

  // ---------- page ----------
  const STEPS = ["🔎 البحث في سجلات منح بلس الرسمية", "🔐 مطابقة الرقم التسلسلي ورمز الأمان", "🛡️ فحص حالة الشهادة (سارية / ملغاة)"];
  const FEATURES = [
    ["🔢", "رقم تسلسلي فريد", "كل شهادة إلها رقم عشوائي غير قابل للتخمين بصيغة MPV-XXXX-XXXX."],
    ["🔐", "رمز أمان مشفّر", "رمز مشتق تشفيرياً من بيانات الشهادة — أي تعديل على الاسم أو التواريخ بيكشفه."],
    ["📱", "رمز QR للتحقق", "بيفتح سجل الشهادة مباشرة على موقعنا الرسمي minahgaza.org."],
    ["〰️", "زخارف أمنية (Guilloché)", "خطوط هندسية دقيقة متشابكة زي العملات، صعب نسخها بدقة."],
    ["🔬", "نص مجهري (Microtext)", "إطار من نص صغير جداً فيه رقم الشهادة ورمزها، بيظهر بالتكبير فقط."],
    ["🏅", "الختم الرسمي والتوقيع", "ختم القناة الرسمي فوق التوقيع، مع الشعار المائي في الخلفية."],
  ];

  function Page({ initial }) {
    const [q, setQ] = useState(initial || "");
    const [state, setState] = useState(initial ? "checking" : "idle"); // idle | checking | done
    const [step, setStep] = useState(0);
    const [cert, setCert] = useState(null);
    const [err, setErr] = useState(null);
    const [code, setCode] = useState("");
    const [dl, setDl] = useState(false);
    const reqId = useRef(0);

    async function check(serial) {
      const s = normSerial(serial);
      if (!s) return;
      const id = ++reqId.current;
      setState("checking"); setStep(0); setCert(null); setErr(null); setCode("");
      if (location.pathname !== "/verify/" + s) history.replaceState(null, "", "/verify/" + s);
      const t0 = Date.now();
      const tick = setInterval(() => setStep((x) => Math.min(x + 1, STEPS.length)), 520);
      let data = null, e = null;
      try { data = /^MPV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(s) || s === DEMO ? await ctx.api("/volcert/" + s + (PK ? "?k=" + encodeURIComponent(PK) : "")) : null; if (!data) e = { status: 404 }; }
      catch (x) { e = x; }
      await new Promise((ok) => setTimeout(ok, Math.max(0, 1700 - (Date.now() - t0))));
      clearInterval(tick);
      if (id !== reqId.current) return;
      setStep(STEPS.length); setQ(s);
      if (data) setCert(data); else setErr(e && e.status === 404 ? "notfound" : "network");
      setState("done");
    }
    useEffect(() => { if (initial) check(initial); }, []);

    async function download() {
      if (dl) return;
      setDl(true);
      try {
        const r = await fetch(`/api/volcert/${cert.serial}/pdf`);
        if (!r.ok || !/pdf/.test(r.headers.get("content-type") || "")) throw new Error("bad");
        const blob = await r.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = `MinahPlus-Volunteer-Certificate-${cert.serial}.pdf`;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
        ctx.toast("✅ تم تحميل الشهادة PDF");
      } catch { ctx.toast("تعذّر تجهيز الملف — جرّب مرة ثانية", 4000); }
      setDl(false);
    }
    function printIt() {
      const t = document.title;
      document.title = `Minah Plus Volunteer Certificate - ${cert.nameEn} - ${cert.serial}`;
      window.print();
      setTimeout(() => { document.title = t; }, 800);
    }
    function copy() {
      const u = `${SITE}/verify/${cert.serial}`;
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => ctx.toast("تم نسخ رابط التحقق ✅"), () => prompt("انسخ الرابط:", u));
    }
    const codeOk = code.trim() ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") === (cert ? cert.code.replace(/-/g, "") : "") : null;
    const valid = cert && cert.status === "valid";

    return html`<div class="vf-page">
      <section class="vf-hero">
        <div class="vf-grid"></div>
        <div class="container vf-hero-in">
          <span class="vf-pill"><i></i> سجل رسمي · Official Registry</span>
          <h1>التحقق من <b>شهادات التطوّع</b></h1>
          <p class="vf-lead">لجان المنح والجامعات تقدر تتأكد من صحة أي شهادة تطوع صادرة عن <em>منح بلس</em> — اكتب رقم الشهادة أو امسح رمز QR المطبوع عليها.</p>
          <form class="vf-search" onSubmit=${(e) => { e.preventDefault(); check(q); }}>
            <span class="vf-lock">🔐</span>
            <input dir="ltr" value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="MPV-XXXX-XXXX" aria-label="رقم الشهادة" autocomplete="off" spellcheck="false" />
            <button class="vf-go" disabled=${state === "checking"}>${state === "checking" ? "جارِ التحقق…" : "تحقّق الآن"}</button>
          </form>
          <p class="vf-hint">Certificate verification for scholarship committees · <a href="/verify/${DEMO}" onClick=${(e) => { e.preventDefault(); setQ(DEMO); check(DEMO); }}>جرّب شهادة نموذجية ←</a></p>
        </div>
      </section>

      <div class="container vf-main">
        ${state === "checking" && html`<div class="vf-scan">
          <div class="vf-radar"><i></i><b>🛡️</b></div>
          <ul>${STEPS.map((s, i) => html`<li key=${i} class=${i < step ? "ok" : i === step ? "on" : ""}><span>${i < step ? "✓" : i === step ? "" : "•"}</span>${s}</li>`)}</ul>
        </div>`}

        ${state === "done" && err && html`<div class="vf-result bad">
          <div class="vf-badge">✕</div>
          <div><h2>${err === "notfound" ? "لا توجد شهادة بهذا الرقم" : "تعذّر الاتصال بالسجل"}</h2>
          <p>${err === "notfound" ? html`الرقم <b dir="ltr">${q}</b> غير مسجّل في سجلات منح بلس. إذا كانت الشهادة تحمل هذا الرقم فهي <b>غير صادرة عنّا وقد تكون مزوّرة</b>. تأكد من كتابة الرقم بشكل صحيح، أو راسلنا على info@minahgaza.org.` : "تحقق من اتصالك بالإنترنت وحاول مرة أخرى."}</p>
          <p class="en" dir="ltr">${err === "notfound" ? "No certificate with this number exists in the Minah Plus registry. A document bearing it was not issued by us and may be forged." : "Could not reach the registry. Please try again."}</p></div>
        </div>`}

        ${state === "done" && cert && html`<div>
          <div class=${"vf-result " + (valid ? "good" : "warn")}>
            <div class="vf-badge">${valid ? "✓" : "!"}</div>
            <div>
              <h2>${valid ? "شهادة موثّقة وصالحة" : "هذه الشهادة ملغاة"} ${cert.demo && html`<span class="vf-demo">نموذج توضيحي</span>`}</h2>
              <p>${valid ? "تم العثور على الشهادة في سجلات منح بلس الرسمية، وبياناتها أدناه مطابقة للسجل." : `صدرت هذه الشهادة سابقاً ثم أُلغيت${cert.revokedAt ? " بتاريخ " + fmtAr(cert.revokedAt.slice(0, 10)) : ""}، ولم تعد صالحة للاستخدام.`}</p>
              <p class="en" dir="ltr">${valid ? "Authentic certificate — this record matches the official Minah Plus registry." : "This certificate has been revoked and is no longer valid."}</p>
            </div>
          </div>

          <div class="vf-details">
            <div><small>اسم ${cert.gender === "f" ? "المتطوّعة" : "المتطوّع"} · Name</small><b>${cert.nameAr}</b><span dir="ltr">${cert.nameEn}</span>${cert.idNumber && html`<span class="vf-id">🪪 ${cert.idType === "id" ? "رقم الهوية" : "رقم الجواز"}: <bdi dir="ltr">${cert.idNumber}</bdi>${cert.idMasked ? " (آخر 4 خانات)" : ""}</span>`}</div>
            <div><small>مجال التطوع · Role</small><b>${cert.roleAr}</b><span dir="ltr">${cert.roleEn}</span></div>
            <div><small>فترة التطوع · Period</small><b>${fmtAr(cert.start)} — ${fmtAr(cert.end)}</b><span dir="ltr">${fmtEn(cert.start)} – ${fmtEn(cert.end)}</span></div>
            <div><small>الساعات · Hours</small><b>${cert.hours} ساعة</b><span dir="ltr">${cert.hours} hours</span></div>
            <div><small>رقم الشهادة · No.</small><b dir="ltr" class="mono">${cert.serial}</b><span>تاريخ الإصدار: ${fmtAr(cert.issuedAt.slice(0, 10))}</span></div>
            <div><small>رمز الأمان · Security code</small><b dir="ltr" class="mono">${cert.code}</b><span>لازم يطابق الرمز المطبوع على الشهادة</span></div>
          </div>

          <div class="vf-codecheck">
            <label>🔐 طابق رمز الأمان المطبوع على الورقة <small dir="ltr">(Match the printed security code)</small></label>
            <div class="vf-cc-row">
              <input dir="ltr" value=${code} onInput=${(e) => setCode(e.target.value)} placeholder="XXXXX-XXXXX" autocomplete="off" spellcheck="false" />
              ${codeOk === true && html`<span class="vf-cc ok">✓ مطابق</span>`}
              ${codeOk === false && html`<span class="vf-cc no">✕ غير مطابق — الشهادة المطبوعة معدّلة</span>`}
            </div>
          </div>

          <div class="vf-actions">
            ${valid && html`<button class="vf-btn gold" onClick=${download} disabled=${dl}>${dl ? html`<i class="vf-spin"></i> جارِ تجهيز الملف…` : "⬇️ تحميل الشهادة PDF"}</button>`}
            ${valid && html`<button class="vf-btn vf-print" onClick=${printIt}>🖨️ طباعة</button>`}
            <button class="vf-btn" onClick=${copy}>🔗 نسخ رابط التحقق</button>
            <a class="vf-btn wa" target="_blank" rel="noopener" href=${"https://wa.me/?text=" + encodeURIComponent(`✅ شهادة تطوع موثّقة من منح بلس\n${cert.nameAr} — ${cert.roleAr}\nتحقق منها هون:\n${SITE}/verify/${cert.serial}`)}>💬 مشاركة</a>
          </div>

          <div class="vf-preview"><${Scaled}><${Certificate} c=${cert} /><//></div>
          ${valid && html`<${PrintPortal} c=${cert} />`}
        </div>`}

        <section class="vf-feat">
          <h2>كيف تميّز الشهادة الأصلية؟ <small dir="ltr">Security features</small></h2>
          <div class="vf-feat-grid">${FEATURES.map(([ic, t, d]) => html`<div key=${t}><span>${ic}</span><b>${t}</b><p>${d}</p></div>`)}</div>
          <p class="vf-note">📌 الشهادة الأصلية <b>دائماً</b> بتظهر هون بنفس البيانات. أي اختلاف في الاسم أو التواريخ أو الساعات أو رمز الأمان يعني إنها معدّلة. للاستفسار: <a href="mailto:info@minahgaza.org">info@minahgaza.org</a></p>
          <p class="vf-cta">بدك تاخد شهادة تطوع؟ <a href="/join" onClick=${(e) => { e.preventDefault(); ctx.go("/join"); }}>انضم لفريق منح بلس 🤝</a></p>
        </section>
      </div>
    </div>`;
  }

  window.VERIFY = {
    mount(el, context, serial) {
      ctx = context;
      if (root) root.unmount();
      root = ReactDOM.createRoot(el);
      root.render(html`<${Page} key=${serial || "-"} initial=${serial ? normSerial(serial) : ""} />`);
      window.scrollTo(0, 0);
    },
    unmount() { if (root) { root.unmount(); root = null; } },
  };
})();
