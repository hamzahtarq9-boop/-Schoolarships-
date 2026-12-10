// Language switcher: العربية / English / Русский.
// The site is written in Arabic; for English and Russian this file swaps every Arabic text
// on the page for its translation (dictionary from /api/i18n, cached in the browser).
(function () {
  const V = "2"; // bump to refresh visitors' cached dictionaries
  const LANGS = [
    { code: "ar", name: "العربية", short: "ع", dir: "rtl", locale: "ar-EG" },
    { code: "en", name: "English", short: "EN", dir: "ltr", locale: "en-GB" },
    { code: "ru", name: "Русский", short: "RU", dir: "ltr", locale: "ru-RU" },
  ];
  const AR = /[\u0600-\u06FF]/;
  const html = document.documentElement;
  const lang = LANGS.some((l) => l.code === html.lang) ? html.lang : "ar";
  const info = LANGS.find((l) => l.code === lang);
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

  const I18N = {
    lang, locale: info.locale, langs: LANGS,
    t: (s) => s, faq: null, legal: null,
    ready: Promise.resolve(),
    set(code) {
      if (code === lang) return;
      store("lang", code);
      const u = new URL(location.href);
      u.searchParams.delete("lang");
      location.replace(u.pathname + u.search + u.hash);
    },
  };
  window.I18N = I18N;

  // ---------- switcher ----------
  function switcher() {
    const slot = document.querySelector(".nav-actions");
    if (!slot || document.getElementById("langBtn")) return;
    const wrap = document.createElement("div");
    wrap.className = "lang-sw";
    wrap.setAttribute("data-notr", "");
    wrap.innerHTML = `
      <button class="icon-btn lang-btn" id="langBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Language / اللغة / Язык" title="Language / اللغة / Язык">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.6 9h16.8M3.6 15h16.8M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9M12 3C9.6 5.5 8.4 8.5 8.4 12s1.2 6.5 3.6 9"/></svg>
        <span>${info.short}</span>
      </button>
      <div class="lang-menu" role="menu" hidden>
        ${LANGS.map((l) => `<button type="button" role="menuitemradio" aria-checked="${l.code === lang}" data-lang="${l.code}" lang="${l.code}" dir="${l.dir}"><span class="lang-code">${l.short}</span><span class="lang-name">${l.name}</span>${l.code === lang ? '<span class="lang-ok" aria-hidden="true">✓</span>' : ""}</button>`).join("")}
      </div>`;
    slot.insertBefore(wrap, slot.firstChild);
    const btn = wrap.querySelector(".lang-btn"), menu = wrap.querySelector(".lang-menu");
    const open = (on) => { menu.hidden = !on; btn.setAttribute("aria-expanded", String(on)); wrap.classList.toggle("open", on); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); open(menu.hidden); if (!menu.hidden) menu.querySelector('[aria-checked="true"]').focus(); });
    menu.addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) { open(false); I18N.set(b.dataset.lang); } });
    menu.addEventListener("keydown", (e) => {
      const items = [...menu.querySelectorAll("button")], i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      if (e.key === "Escape") { open(false); btn.focus(); }
    });
    document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) open(false); });

    // Footer: the same choice as plain links.
    const foot = document.querySelector(".footer .container") || document.querySelector(".footer");
    if (foot && !document.querySelector(".lang-foot")) {
      const f = document.createElement("div");
      f.className = "lang-foot";
      f.setAttribute("data-notr", "");
      f.innerHTML = LANGS.map((l) => `<button type="button" data-lang="${l.code}" lang="${l.code}" class="${l.code === lang ? "on" : ""}">${l.name}</button>`).join('<span aria-hidden="true">·</span>');
      f.addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) I18N.set(b.dataset.lang); });
      foot.appendChild(f);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", switcher); else switcher();

  if (lang === "ar") return;

  // ---------- translation ----------
  const font = document.createElement("link");
  font.rel = "stylesheet";
  font.href = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap";
  document.head.appendChild(font);

  let dict = Object.create(null);
  const extraKey = `i18n:${lang}:extra`;
  const addAll = (o) => { for (const k in o) if (o[k] && !AR.test(o[k])) dict[k.trim()] = o[k]; };
  try { addAll(JSON.parse(read(extraKey) || "{}")); } catch {}

  // Translate one text; returns null when unknown (then it is queued for the server).
  const NUM = /(\s*[0-9\u0660-\u0669][0-9\u0660-\u0669,.:/%+\-]*\s*|\s*[|·•—–:،()/]\s*)/;
  function tr(text, queue = true) {
    const s = text.trim();
    if (!s || !AR.test(s)) return null;
    let out = dict[s];
    if (out == null) {
      // a number before/after a known phrase: "12 منحة مفتوحة"
      const m = s.match(/^([0-9\u0660-\u0669][0-9\u0660-\u0669,.:/%+\-]*\s*)?(.*?)(\s*[0-9\u0660-\u0669][0-9\u0660-\u0669,.:/%+\-]*)?$/);
      if (m && (m[1] || m[3]) && dict[m[2]] != null) out = (m[1] || "") + dict[m[2]] + (m[3] || "");
    }
    if (out == null) {
      const parts = s.split(NUM);
      if (parts.length > 1) {
        let ok = true;
        out = parts.map((p) => {
          const q = p.trim();
          if (!q || !AR.test(q)) return p;
          const t = dict[q];
          if (t == null) { ok = false; if (queue) want(q); return p; }
          return p.replace(q, t);
        }).join("");
        if (!ok) out = null;
      }
    }
    if (out == null) { if (queue) want(s); return null; }
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0];
    return lead + out + tail;
  }
  I18N.t = (s) => (s && tr(String(s), false)) || s;

  const skip = (el) => !el || el.closest("script,style,textarea,code,[data-notr]") || (location.pathname.startsWith("/admin") && el.closest("#app"));
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  function translateNode(root) {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || skip(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === 1 && n.matches("script,style,textarea,code,[data-notr]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let n = root;
    do {
      if (n.nodeType === 3) fixText(n);
      else fixAttrs(n);
    } while ((n = w.nextNode()));
  }
  function fixText(n) {
    if (!AR.test(n.data) || skip(n.parentElement)) return;
    const t = tr(n.data);
    if (t != null && t !== n.data) n.data = t;
  }
  function fixAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && AR.test(v)) { const t = tr(v); if (t != null) el.setAttribute(a, t); }
    }
    if (el.tagName === "INPUT" && /^(button|submit)$/.test(el.type) && AR.test(el.value)) { const t = tr(el.value); if (t != null) el.value = t; }
  }
  function fixTitle() {
    if (AR.test(document.title)) { const t = tr(document.title); if (t != null && t !== document.title) document.title = t; }
  }

  // Unknown strings: ask the server (it translates once and caches for everyone).
  let pending = new Set(), timer = null, asked = new Set();
  function want(s) {
    if (asked.has(s) || s.length > 300) return;
    pending.add(s);
    clearTimeout(timer);
    timer = setTimeout(flush, 350);
  }
  async function flush() {
    const all = [...pending].filter((s) => !asked.has(s));
    const list = all.slice(0, 60);
    pending = new Set(all.slice(60));
    if (pending.size) timer = setTimeout(flush, 600);
    if (!list.length) return;
    list.forEach((s) => asked.add(s));
    try {
      const r = await fetch(`/api/i18n?lang=${lang}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: list }) });
      if (!r.ok) return;
      const got = await r.json();
      addAll(got);
      let saved = {};
      try { saved = JSON.parse(read(extraKey) || "{}"); } catch {}
      Object.assign(saved, got);
      const keys = Object.keys(saved);
      if (keys.length > 800) keys.slice(0, keys.length - 800).forEach((k) => delete saved[k]);
      store(extraKey, JSON.stringify(saved));
      translateNode(document.body); fixTitle();
    } catch {}
  }

  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") fixText(m.target);
      else if (m.type === "attributes") { if (m.target.nodeType === 1 && !skip(m.target)) fixAttrs(m.target); }
      else m.addedNodes.forEach(translateNode);
      if (m.target === document.head || (m.target.parentNode && m.target.parentNode.nodeName === "TITLE") || m.target.nodeName === "TITLE") fixTitle();
    }
  });

  const _confirm = window.confirm.bind(window), _alert = window.alert.bind(window), _prompt = window.prompt.bind(window);
  window.confirm = (m) => _confirm(I18N.t(m));
  window.alert = (m) => _alert(I18N.t(m));
  window.prompt = (m, d) => _prompt(I18N.t(m), d);

  async function loadDict() {
    const key = `i18n:${lang}:${V}`;
    let d = null;
    try { d = JSON.parse(read(key) || "null"); } catch {}
    if (!d) {
      const r = await fetch(`/api/i18n?lang=${lang}&v=${V}`);
      if (!r.ok) throw new Error("i18n " + r.status);
      d = await r.json();
      // forget other versions, keep this one only when it is complete
      try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (/^i18n:\w+:\d+$/.test(k) && k !== key) localStorage.removeItem(k); } } catch {}
      if (d.complete) store(key, JSON.stringify(d));
    }
    const extra = dict;
    dict = Object.create(null);
    addAll(d.ui || {});
    Object.assign(dict, extra);
    I18N.faq = d.faq || null;
    I18N.legal = d.legal || null;
  }

  I18N.ready = loadDict()
    .catch((e) => console.warn("translation unavailable", e))
    .then(() => {
      const start = () => {
        translateNode(document.body); fixTitle();
        obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat("value") });
      };
      if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
    });
})();
