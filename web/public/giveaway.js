// Giveaway page (/giveaway) — React 18 + htm (no build step). Loaded only on this page.
(function () {
  const { useState, useEffect, useRef, useMemo, useCallback } = React;
  const html = htm.bind(React.createElement);
  let root = null, ctx = null;

  const pad = (n) => String(n).padStart(2, "0");
  const LEVELS = [["Bachelor", "بكالوريوس"], ["Master", "ماجستير"], ["PhD", "دكتوراه"], ["Other", "غير ذلك"]];
  const fmt = (iso) => new Date(iso).toLocaleString(ctx.locale, { timeZone: "Asia/Gaza", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  // ---------- confetti ----------
  function confetti(ms = 3500) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas");
    c.className = "gw-confetti";
    document.body.appendChild(c);
    const x = c.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
    const size = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; };
    size();
    const colors = ["#D4AF37", "#F3E3B0", "#0A1F44", "#1fb855", "#e63946", "#ffffff"];
    const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * c.width, y: -Math.random() * c.height * 0.6, r: (4 + Math.random() * 6) * dpr, vx: (Math.random() - 0.5) * 3 * dpr, vy: (2 + Math.random() * 4) * dpr, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, col: colors[(Math.random() * colors.length) | 0] }));
    const t0 = performance.now();
    (function frame(t) {
      x.clearRect(0, 0, c.width, c.height);
      for (const p of ps) {
        p.x += p.vx; p.y += p.vy; p.a += p.va;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.col; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore();
      }
      if (t - t0 < ms) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  // ---------- hooks ----------
  function useNow() {
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h); }, []);
    return now;
  }

  // ---------- pieces ----------
  function Countdown({ to, label }) {
    const now = useNow();
    let s = Math.max(0, Math.floor((Date.parse(to) - now) / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const units = [[d, "يوم"], [h, "ساعة"], [m, "دقيقة"], [s, "ثانية"]];
    return html`<div class="gw-cd">
      <div class="gw-cd-label">${label}</div>
      <div class="gw-cd-units">${units.map(([v, l]) => html`<div class="gw-cd-u" key=${l}><b>${pad(v)}</b><span>${l}</span></div>`)}</div>
    </div>`;
  }

  function Prizes({ prizes, winners }) {
    const order = [2, 1, 3];
    return html`<section class="gw-prizes">
      <div class="gw-sec-head"><span class="gw-kicker">الجوائز</span><h2>🎁 جوائز بتفرق بمستقبلك الدراسي</h2><p>ثلاث فائزين بيختارهم السحب العشوائي تلقائياً</p></div>
      <div class="gw-podium">${order.map((place) => {
        const p = prizes.find((x) => x.place === place); if (!p) return null;
        const w = winners.find((x) => x.place === place);
        return html`<article key=${place} class=${"gw-prize gw-p" + place}>
          <div class="gw-medal" aria-hidden="true">${p.medal}</div>
          <h3>${p.title}</h3>
          <ul>${p.items.map((it) => html`<li key=${it}><i aria-hidden="true">✦</i>${it}</li>`)}</ul>
          ${w ? html`<div class="gw-won"><span>🎉 الفائز</span><b data-notr>${w.name}</b></div>` : html`<div class="gw-step">${place === 1 ? "باقة كاملة لتجهيز ملفك ✨" : "جائزة قيّمة ✨"}</div>`}
        </article>`;
      })}</div>
    </section>`;
  }

  function Socials({ followed, onFollow, compact }) {
    return html`<div class=${"gw-socials" + (compact ? " compact" : "")}>${ctx.socials.map((s) => {
      const on = followed && followed[s.key];
      return html`<a key=${s.key} class=${"gw-social " + s.key + (on ? " on" : "")} href=${s.url} target="_blank" rel="noopener" onClick=${() => onFollow && onFollow(s.key)}>
        <span class="gw-si" dangerouslySetInnerHTML=${{ __html: ctx.icons[s.icon] }}></span>
        <span class="gw-st"><b>${s.name}</b>${compact ? null : html`<small>${on ? "تمت المتابعة ✓" : s.cta}</small>`}</span>
        ${compact ? null : html`<span class="gw-tick" aria-hidden="true">${on ? "✓" : "↗"}</span>`}
      </a>`;
    })}</div>`;
  }

  function Entered() {
    useEffect(() => { confetti(); }, []);
    return html`<div class="gw-ticket">
      <div class="gw-ticket-top"><div class="gw-ticket-ico">🎟️</div><h3>تم دخولك السحب بنجاح!</h3>
        <p>اسمك صار بالسحب ✨ النتائج بتنعلن هون بعد انتهاء المسابقة، والفائزين بيوصلهم إيميل <b>«مبروك الفوز»</b>.</p></div>
      <div class="gw-ticket-cut" aria-hidden="true"></div>
      <div class="gw-ticket-bottom">
        <p class="gw-follow-note">📣 يرجى متابعة صفحاتنا للمسابقات</p>
        <${Socials} compact=${true} />
      </div>
    </div>`;
  }

  function EntryBox({ info, me, setMe }) {
    const user = ctx.user();
    const [followed, setFollowed] = useState(() => read("gw:followed", {}));
    const [phone, setPhone] = useState(() => read("gw:phone", ""));
    const [level, setLevel] = useState("Bachelor");
    const [agree, setAgree] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const allFollowed = ctx.socials.every((s) => followed[s.key]);
    const phoneOk = /^\+?[0-9][0-9 \-]{6,18}[0-9]$/.test(phone.trim());
    const follow = (k) => { const f = { ...followed, [k]: true }; setFollowed(f); save("gw:followed", f); };

    if (info.status === "soon") return html`<div class="gw-box gw-wait"><div class="gw-big">⏳</div><h3>السحب بيفتح قريباً</h3><p>بلّش التسجيل ${fmt(info.start)} (بتوقيت فلسطين).</p>
      ${!user ? html`<p class="gw-muted">جهّز حسابك من هلأ عشان تكون أول المشاركين 👇</p><div class="gw-row"><button class="gw-btn gold" onClick=${() => ctx.login("/register")}>✨ أنشئ حساب مجاني</button><button class="gw-btn ghost" onClick=${() => ctx.login("/login")}>تسجيل الدخول</button></div>` : null}</div>`;
    if (me && me.entered) return html`<${Entered} />`;
    if (info.status === "closed") return html`<div class="gw-box gw-wait"><div class="gw-big">🔒</div><h3>انتهت فترة المشاركة</h3><p>${info.winners.length ? "تم السحب — شوف الفائزين فوق 🎉" : "السحب العشوائي قريباً، والفائزين بيوصلهم إيميل."}</p><p class="gw-follow-note">📣 يرجى متابعة صفحاتنا للمسابقات</p><${Socials} compact=${true} /></div>`;
    if (!user) return html`<div class="gw-box gw-login"><div class="gw-big">🔐</div><h3>سجّل دخولك عشان تدخل السحب</h3><p>كل مشترك بحساب على منح بلس بيقدر يدخل السحب مرة وحدة. التسجيل مجاني وبياخد دقيقة.</p>
      <div class="gw-row"><button class="gw-btn gold" onClick=${() => ctx.login("/register")}>✨ أنشئ حساب مجاني</button><button class="gw-btn ghost" onClick=${() => ctx.login("/login")}>👤 تسجيل الدخول</button></div></div>`;

    const submit = async (e) => {
      e.preventDefault();
      if (!allFollowed) return setErr("تابع كل حساباتنا أولاً (اضغط على كل حساب) 👆");
      if (!phoneOk) return setErr("اكتب رقم واتساب صحيح عشان نتواصل معك إذا فزت");
      if (!agree) return setErr("أكّد إنك متابع كل حساباتنا");
      setErr(""); setBusy(true);
      try {
        await ctx.api("/giveaway/enter", { method: "POST", user: true, body: JSON.stringify({ phone: phone.trim(), level, follows: true }) });
        save("gw:phone", phone.trim());
        setMe({ entered: true });
      } catch (e2) {
        if (e2.status === 403 && e2.data && e2.data.needVerify) setErr("لازم تأكد إيميلك أولاً — سجّل خروج ودخول مرة ثانية ورح يوصلك رمز التأكيد.");
        else if (e2.status === 401) setErr("انتهت الجلسة، سجّل دخولك مرة ثانية.");
        else if (e2.status === 409) setErr("المشاركة مش متاحة هلأ.");
        else setErr("صار خطأ، جرّب مرة ثانية.");
      }
      setBusy(false);
    };

    return html`<form class="gw-box gw-form" onSubmit=${submit}>
      <div class="gw-hello">أهلاً <b data-notr>${user.name.split(" ")[0]}</b> 👋 خطوتين وبتكون بالسحب</div>
      <div class="gw-stepper">
        <div class=${"gw-sn" + (allFollowed ? " done" : "")}><span>1</span>تابع كل حساباتنا</div>
        <div class=${"gw-sn" + (allFollowed && phoneOk && agree ? " done" : "")}><span>2</span>أكّد بياناتك وادخل السحب</div>
      </div>
      <${Socials} followed=${followed} onFollow=${follow} />
      <div class="gw-progress"><i style=${{ width: (ctx.socials.filter((s) => followed[s.key]).length / ctx.socials.length) * 100 + "%" }}></i></div>
      <div class="gw-fields">
        <label><span>📱 رقم الواتساب (للتواصل إذا فزت)</span><input class="gw-in" type="tel" dir="ltr" inputMode="tel" placeholder="+970 59 123 4567" value=${phone} onInput=${(e) => setPhone(e.target.value)} maxLength="22" required /></label>
        <label><span>🎓 مرحلتك الدراسية</span><select class="gw-in" value=${level} onChange=${(e) => setLevel(e.target.value)}>${LEVELS.map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></label>
      </div>
      <label class="gw-agree"><input type="checkbox" checked=${agree} onChange=${(e) => setAgree(e.target.checked)} /><span>أؤكد إني متابع كل حسابات منح بلس، وبعرف إنه بيتم التحقق من المتابعة قبل تسليم الجائزة.</span></label>
      ${err ? html`<div class="gw-err" role="alert">${err}</div>` : null}
      <button class="gw-btn gold xl" disabled=${busy}>${busy ? "لحظة…" : "🎟️ ادخل السحب الآن"}</button>
      <p class="gw-muted gw-small">بندخل باسمك وإيميلك المسجّلين بحسابك: <span data-notr dir="ltr">${user.email}</span></p>
    </form>`;
  }

  function Rules({ info }) {
    return html`<section class="gw-rules">
      <div class="gw-sec-head"><span class="gw-kicker">الشروط</span><h2>📜 شروط المسابقة</h2></div>
      <ol>
        <li>تكون <b>متابع كل حساباتنا</b>: قناة التليجرام، قناة الواتساب، مجموعة الواتساب، وحساب الإنستغرام.</li>
        <li>يكون عندك <b>حساب على موقع منح بلس</b> وتدخل السحب منه — مشاركة وحدة لكل شخص.</li>
        <li>المشاركة من <b>${fmt(info.start)}</b> لحد <b>${fmt(info.end)}</b> (بتوقيت فلسطين).</li>
        <li>السحب <b>عشوائي وتلقائي</b> بعد انتهاء المسابقة، وبيختار 3 فائزين.</li>
        <li>بيتم التحقق من المتابعة قبل تسليم الجائزة، وإذا الفائز مش متابع بيتم سحب فائز بديل.</li>
        <li>الفائزين بيوصلهم <b>إيميل «مبروك الفوز»</b>، وبيتم التواصل معهم على الواتساب لتسليم الجائزة.</li>
      </ol>
    </section>`;
  }

  // ---------- admin: the draw button ----------
  function AdminDraw({ info, reload }) {
    const [data, setData] = useState(null);
    const [spin, setSpin] = useState(null);
    const [busy, setBusy] = useState(false);
    const [q, setQ] = useState("");
    const [show, setShow] = useState(false);
    const load = useCallback(() => ctx.api("/giveaway/admin", { auth: true }).then(setData).catch(() => ctx.toast("تعذّر تحميل بيانات السحب")), []);
    useEffect(() => { load(); }, []);
    if (!data) return html`<section class="gw-admin"><h2>🎲 لوحة السحب</h2><p class="gw-muted">جاري التحميل…</p></section>`;

    const names = data.entries.map((e) => e.name);
    const run = async (place) => {
      const closed = data.status === "closed";
      if (place != null && !confirm(`إعادة السحب للمركز ${place}؟ الفائز الحالي رح ينشال ويتم اختيار بديل.`)) return;
      if (place == null && !closed && !confirm("المسابقة لسا شغالة! بدك تعمل السحب هلأ قبل ما تخلص؟")) return;
      if (!names.length) return ctx.toast("ما في مشاركين لسا");
      setBusy(true);
      let i = 0;
      const h = setInterval(() => setSpin(names[(i = (i + 1 + Math.floor(Math.random() * 3)) % names.length)]), 70);
      const started = Date.now();
      try {
        const r = await ctx.api("/giveaway/draw", { method: "POST", auth: true, body: JSON.stringify(place == null ? { force: !closed } : { place, force: true }) });
        await new Promise((ok) => setTimeout(ok, Math.max(0, 3200 - (Date.now() - started))));
        clearInterval(h); setSpin(null);
        setData((d) => ({ ...d, winners: r.winners, disqualified: r.disqualified }));
        if (r.fresh.length) { confetti(4500); ctx.toast(`🎉 تم السحب! ${r.fresh.filter((w) => w.emailed && w.emailed.sent).length} إيميل «مبروك الفوز» انبعت`, 5000); }
        else ctx.toast("كل المراكز محسومة — استخدم «إعادة السحب» لمركز معيّن");
        reload();
      } catch (e) {
        clearInterval(h); setSpin(null);
        ctx.toast(e.status === 409 ? "المسابقة لسا شغالة" : "تعذّر السحب، جرّب مرة ثانية");
      }
      setBusy(false);
    };
    const csv = () => {
      const rows = [["#", "الاسم", "الإيميل", "واتساب", "المرحلة", "وقت الدخول"], ...data.entries.map((e, i) => [i + 1, e.name, e.email, e.phone, e.level, new Date(e.at).toLocaleString("en-GB", { timeZone: "Asia/Gaza" })])];
      const blob = new Blob(["﻿" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `giveaway-${info.id}.csv`; a.click();
    };
    const list = data.entries.filter((e) => !q || [e.name, e.email, e.phone].join(" ").toLowerCase().includes(q.toLowerCase()));
    const allDrawn = info.prizes.every((p) => data.winners.some((w) => w.place === p.place));

    return html`<section class="gw-admin" data-notr>
      <div class="gw-admin-head"><h2>🎲 لوحة السحب <small>للأدمن فقط</small></h2><span class="gw-pill">👥 ${data.entries.length} مشارك</span></div>
      <div class=${"gw-machine" + (spin ? " spinning" : "")}>
        <div class="gw-reel">${spin || (allDrawn ? "🏆 تم اختيار كل الفائزين" : data.status === "closed" ? "جاهز للسحب 🎯" : "المسابقة لسا شغالة ⏳")}</div>
      </div>
      ${allDrawn ? null : html`<button class="gw-btn gold xl gw-draw" disabled=${busy} onClick=${() => run(null)}>${busy ? "🎰 جاري السحب…" : "🎲 ابدأ السحب العشوائي"}</button>`}
      ${data.status !== "closed" && !allDrawn ? html`<p class="gw-muted gw-small">الأفضل تسحب بعد ${fmt(info.end)}. إذا ضغطت قبل، رح يطلب منك تأكيد.</p>` : null}
      ${data.winners.length ? html`<div class="gw-wins">${data.winners.map((w) => {
        const p = info.prizes.find((x) => x.place === w.place);
        return html`<div class="gw-win" key=${w.place}>
          <div class="gw-win-m">${p.medal}</div>
          <div class="gw-win-b"><b>${w.name}</b><span dir="ltr">${w.email}</span><span dir="ltr">📱 ${w.phone}</span>
            <small>${w.emailed && w.emailed.sent ? "✅ انبعتله إيميل «مبروك الفوز»" : "⚠️ ما انبعت الإيميل" + (w.emailed && w.emailed.error ? " — " + w.emailed.error.slice(0, 80) : "")}</small></div>
          <div class="gw-win-a"><a class="gw-btn sm green" href=${"https://wa.me/" + String(w.phone).replace(/\D/g, "") + "?text=" + encodeURIComponent(`مبروك ${w.name}! 🎉 فزت بـ${p.title} في سحب منح بلس`)} target="_blank" rel="noopener">واتساب</a>
            <button class="gw-btn sm ghost" disabled=${busy} onClick=${() => run(w.place)}>🔁 إعادة سحب</button></div>
        </div>`;
      })}</div>` : null}
      ${data.disqualified.length ? html`<p class="gw-muted gw-small">تم استبعاد: ${data.disqualified.map((w) => w.name).join("، ")}</p>` : null}
      <div class="gw-row"><button class="gw-btn sm ghost" onClick=${() => setShow(!show)}>${show ? "إخفاء المشاركين" : "📋 عرض المشاركين"}</button><button class="gw-btn sm ghost" onClick=${csv}>⬇️ تنزيل Excel (CSV)</button><button class="gw-btn sm ghost" onClick=${load}>↻ تحديث</button></div>
      ${show ? html`<div class="gw-table"><input class="gw-in" placeholder="بحث بالاسم أو الإيميل أو الرقم" value=${q} onInput=${(e) => setQ(e.target.value)} />
        <table><thead><tr><th>#</th><th>الاسم</th><th>الإيميل</th><th>واتساب</th><th>المرحلة</th></tr></thead>
        <tbody>${list.map((e, i) => html`<tr key=${e.userId}><td>${i + 1}</td><td>${e.name}</td><td dir="ltr">${e.email}</td><td dir="ltr">${e.phone}</td><td>${e.level}</td></tr>`)}</tbody></table></div>` : null}
    </section>`;
  }

  // ---------- page ----------
  function App() {
    const [info, setInfo] = useState(null);
    const [me, setMe] = useState(null);
    const [failed, setFailed] = useState(false);
    const now = useNow();
    const load = useCallback(() => ctx.api("/giveaway").then((d) => { d.skew = Date.parse(d.now) - Date.now(); setInfo(d); }).catch(() => setFailed(true)), []);
    useEffect(() => {
      load();
      if (ctx.user()) ctx.api("/giveaway/me", { user: true }).then(setMe).catch(() => setMe(null));
      const h = setInterval(load, 30000);
      return () => clearInterval(h);
    }, []);
    // Status changes on the clock, without waiting for the server.
    const live = useMemo(() => {
      if (!info) return null;
      const t = now + (info.skew || 0);
      const status = t < Date.parse(info.start) ? "soon" : t < Date.parse(info.end) ? "open" : "closed";
      return { ...info, status };
    }, [info, now]);
    const prevWinners = useRef(0);
    useEffect(() => { if (live && live.winners.length && !prevWinners.current) { prevWinners.current = live.winners.length; confetti(4000); } }, [live && live.winners.length]);

    if (failed) return html`<div class="gw-page"><div class="gw-box gw-wait"><div class="gw-big">😕</div><h3>تعذّر تحميل المسابقة</h3><button class="gw-btn gold" onClick=${() => { setFailed(false); load(); }}>إعادة المحاولة</button></div></div>`;
    if (!live) return html`<div class="gw-page gw-loading"><div class="gw-spinner"></div></div>`;

    const cd = live.status === "soon" ? html`<${Countdown} to=${live.start} label="⏳ السحب بيفتح بعد" />`
      : live.status === "open" ? html`<${Countdown} to=${live.end} label="🔥 المشاركة بتسكّر بعد" />`
      : html`<div class="gw-cd gw-cd-done">${live.winners.length ? "🏆 تم السحب — مبروك للفائزين!" : "🔒 انتهت المشاركة — السحب قريباً"}</div>`;

    return html`<div class="gw-page">
      <header class="gw-hero">
        <div class="gw-glow" aria-hidden="true"></div>
        <div class="gw-hero-in">
          <span class="gw-badge"><i></i> مسابقة حصرية لأعضاء منح بلس</span>
          <div class="gw-gift" aria-hidden="true"><span>🎁</span></div>
          <h1>${live.title.replace(/\s*🎁/, "")}</h1>
          <p class="gw-sub">سجّل دخولك، تابع صفحاتنا، وادخل السحب على جوائز بتجهّزلك ملف التقديم للمنح باحتراف ✨</p>
          ${cd}
          <div class="gw-meta">${live.count != null ? html`<span class="gw-pill">👥 <b>${live.count}</b> مشارك لحد الآن</span>` : null}<span class="gw-pill">🗓️ ${fmt(live.start)} ← ${fmt(live.end)}</span></div>
        </div>
      </header>
      <div class="gw-wrap">
        ${live.winners.length ? html`<section class="gw-winners"><h2>🏆 الفائزين</h2><div class="gw-wlist">${live.winners.map((w) => { const p = live.prizes.find((x) => x.place === w.place); return html`<div class="gw-wcard" key=${w.place}><span>${p.medal}</span><b data-notr>${w.name}</b><small>${p.title}</small></div>`; })}</div><p class="gw-muted">مبروك للفائزين 🎉 وصلهم إيميل وبنتواصل معهم على الواتساب.</p></section>` : null}
        <div class="gw-entry" id="enter"><${EntryBox} info=${live} me=${me} setMe=${(m) => { setMe(m); load(); }} /></div>
        <${Prizes} prizes=${live.prizes} winners=${live.winners} />
        <${Rules} info=${live} />
        ${ctx.isAdmin() ? html`<${AdminDraw} info=${live} reload=${load} />` : null}
      </div>
    </div>`;
  }

  window.GIVEAWAY = {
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
