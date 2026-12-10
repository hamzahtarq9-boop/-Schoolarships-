// Site rating popup — React 18 + htm (no build step). Loaded only when it is about to show.
(function () {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  let root = null, host = null;

  const FACES = [
    { e: "🤔", t: "اختر عدد النجوم", ph: "اكتب رأيك أو اقتراحك (اختياري)…" },
    { e: "😞", t: "سيء", ph: "شو اللي ما عجبك؟ ساعدنا نصلّحه 🙏" },
    { e: "😕", t: "مقبول", ph: "شو أكثر إشي بدك نحسّنه؟" },
    { e: "🙂", t: "جيد", ph: "شو اللي بخلّيه ممتاز بنظرك؟" },
    { e: "😍", t: "ممتاز", ph: "شو أكثر إشي عجبك بالموقع؟" },
    { e: "🤩", t: "رائع جداً!", ph: "احكيلنا شو عجبك، كلامك بيفرق معنا 🩵" },
  ];

  function burst(el) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("span");
      s.className = "rt-spark";
      s.textContent = i % 3 ? "✦" : "⭐";
      const a = (Math.PI * 2 * i) / 18, d = 70 + Math.random() * 60;
      s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 900);
    }
  }

  function Stars({ value, onPick }) {
    const [hover, setHover] = useState(0);
    const shown = hover || value;
    return html`<div class="rt-stars" dir="ltr" onMouseLeave=${() => setHover(0)} role="radiogroup" aria-label="التقييم">
      ${[1, 2, 3, 4, 5].map((n) => html`<button key=${n} type="button" role="radio" aria-checked=${value === n} aria-label=${n + " نجوم"}
        class=${"rt-star" + (n <= shown ? " on" : "") + (n === value ? " pop" : "")} style=${{ "--i": n }}
        onMouseEnter=${() => setHover(n)} onClick=${(e) => onPick(n, e.currentTarget)}>
        <svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>
      </button>`)}
    </div>`;
  }

  function Modal({ ctx, close }) {
    const [stars, setStars] = useState(0), [comment, setComment] = useState(""), [name, setName] = useState("");
    const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [out, setOut] = useState(false);
    const ta = useRef();
    const u = ctx.user();
    const f = FACES[stars];
    const dismiss = (rated) => { setOut(true); setTimeout(() => close(rated), 260); };
    useEffect(() => {
      const k = (e) => e.key === "Escape" && dismiss(done);
      document.addEventListener("keydown", k);
      return () => document.removeEventListener("keydown", k);
    }, [done]);
    const pick = (n, el) => { setStars(n); if (n === 5) burst(el); setTimeout(() => ta.current && ta.current.focus({ preventScroll: true }), 120); };

    async function submit(e) {
      e.preventDefault();
      if (!stars) return ctx.toast("اختر عدد النجوم أولاً ⭐");
      setBusy(true);
      try {
        await ctx.api("/ratings", { method: "POST", user: !!u, body: JSON.stringify({ stars, comment: comment.trim(), name: name.trim(), device: ctx.device(), website: e.target.website.value }) });
        setDone(true);
      } catch { ctx.toast("تعذّر إرسال التقييم — جرّب مرة ثانية"); }
      finally { setBusy(false); }
    }

    const shareText = "جرّبت موقع منح بلس للمنح الدراسية وعجبني كثير 🎓✨ كل المنح الممولة مع الشروط وروابط التقديم، ومجاني: https://minahgaza.org";
    return html`<div class=${"rt-bg" + (out ? " out" : "")} onClick=${(e) => e.target === e.currentTarget && dismiss(done)}>
      <div class="rt-card" role="dialog" aria-modal="true" aria-labelledby="rtTitle">
        <button type="button" class="rt-x" aria-label="إغلاق" onClick=${() => dismiss(done)}>✕</button>
        <div class="rt-glow"></div>
        ${done ? html`<div class="rt-done">
            <div class="rt-heart">${stars >= 4 ? "💛" : "🙏"}</div>
            <h2 id="rtTitle">${stars >= 4 ? "شكراً من القلب!" : "شكراً على صراحتك!"}</h2>
            <p>${stars >= 4 ? "تقييمك بيعطينا دافع نكمّل ونضيف منح أكثر. ساعدنا نوصل لطلاب أكثر وشارك الموقع مع أصحابك 🩵" : "وصلنا رأيك، ورح نشتغل على تحسين الموقع. إذا عندك اقتراح، راسلنا على الواتساب بأي وقت."}</p>
            ${stars >= 4 ? html`<a class="btn rt-wa" href=${"https://wa.me/?text=" + encodeURIComponent(shareText)} target="_blank" rel="noopener"><span class="rt-wa-ic" dangerouslySetInnerHTML=${{ __html: ctx.icons.whatsapp }}></span> شارك الموقع على واتساب</a>` : null}
            <button type="button" class="btn btn-ghost" onClick=${() => dismiss(true)}>تم</button>
          </div>`
        : html`<form onSubmit=${submit}>
            <div class="rt-logo"><img src="/logo-mark.png" alt="" width="64" height="64" /><span class="rt-face" key=${stars}>${f.e}</span></div>
            <h2 id="rtTitle">شو رأيك بمنح بلس؟</h2>
            <p class="rt-sub">${u ? `أهلاً ${u.name.split(" ")[0]} 👋 ` : ""}رجعت تزورنا، يعني الموقع فادك 😄 قيّم تجربتك بثواني</p>
            <${Stars} value=${stars} onPick=${pick} />
            <div class=${"rt-label" + (stars ? " on" : "")} key=${"l" + stars}>${f.t}</div>
            <div class=${"rt-more" + (stars ? " open" : "")}>
              <textarea ref=${ta} class="rt-in" rows="3" maxlength="1000" placeholder=${f.ph} value=${comment} onChange=${(e) => setComment(e.target.value)}></textarea>
              <div class="rt-count">${comment.length}/1000</div>
              ${u ? null : html`<input class="rt-in" maxlength="60" placeholder="اسمك (اختياري)" value=${name} onChange=${(e) => setName(e.target.value)} />`}
            </div>
            <div class="hp" aria-hidden="true"><input type="text" name="website" tabIndex="-1" autoComplete="off" /></div>
            <button class="btn rt-send" disabled=${busy || !stars}>${busy ? "جاري الإرسال…" : "أرسل التقييم ✨"}</button>
            <button type="button" class="rt-later" onClick=${() => dismiss(false)}>مش هلأ، لاحقاً</button>
          </form>`}
      </div>
    </div>`;
  }

  window.RATE = {
    open(ctx) {
      if (root) return;
      host = document.createElement("div");
      document.body.appendChild(host);
      document.body.style.overflow = "hidden";
      root = ReactDOM.createRoot(host);
      const close = (rated) => {
        document.body.style.overflow = "";
        ctx.onClose(rated);
        setTimeout(() => { if (root) { root.unmount(); root = null; } if (host) { host.remove(); host = null; } }, 0);
      };
      root.render(html`<${Modal} ctx=${ctx} close=${close} />`);
    },
  };
})();
