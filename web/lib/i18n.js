// Site translation (Arabic -> English / Russian).
// - Interface text is extracted from the site's own source files, so new Arabic text is
//   picked up automatically on the next deploy.
// - Text is machine-translated once, then cached in storage (lib/store) forever.
// - Key interface terms have hand-written translations in lib/i18n-overrides.js.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { load, update } = require("./store");
const OVERRIDES = require("./i18n-overrides");

const LANGS = ["en", "ru"];
const AR = /[؀-ۿ]/;
const PUB = path.join(__dirname, "..", "public");
const hash = (s) => crypto.createHash("sha1").update(s).digest("base64url").slice(0, 16);
const cacheName = (lang) => `i18n-${lang}`;

// ---------- source strings ----------
let uiStrings = null;
function extract() {
  if (uiStrings) return uiStrings;
  const out = new Set();
  for (const f of ["app.js", "checklist.js", "giveaway.js", "index.html"]) {
    let src;
    try { src = fs.readFileSync(path.join(PUB, f), "utf8"); } catch { continue; }
    src = src.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
    const re = /[^<>"'`{}]*[؀-ۿ][^<>"'`{}]*/g;
    let m;
    while ((m = re.exec(src))) {
      for (let part of m[0].replace(/\\n/g, "\n").split("\n")) {
        part = part.replace(/\$$/, "").trim();
        if (!AR.test(part) || part.length > 400) continue;
        if (/replace\(|\/g|toLowerCase|=>|^\*/.test(part)) continue;
        out.add(part);
      }
    }
  }
  return (uiStrings = [...out]);
}

// ---------- machine translation ----------
const PROTECT = [["منح بلس", "MinahPlus"], ["منح بلاس", "MinahPlus"], ["التوجيهي", "Tawjihi"], ["توجيهي", "Tawjihi"], ["غزة", "Gaza"]];
const prep = (s) => PROTECT.reduce((a, [k, v]) => a.split(k).join(v), s);
const ARROWS = { "←": "→", "→": "←" };
function post(text, lang) {
  let t = String(text || "");
  t = t.replace(/[←→]/g, (c) => ARROWS[c]); // arrows point the other way in left-to-right text
  if (lang === "en") t = t.replace(/\bgrant(s?)\b/g, "scholarship$1").replace(/\bGrant(s?)\b/g, "Scholarship$1");
  return t;
}

async function gtx(texts, lang, html) {
  const body = new URLSearchParams();
  texts.forEach((t) => body.append("q", prep(t)));
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const r = await fetch(`https://translate.googleapis.com/translate_a/t?client=gtx&sl=ar&tl=${lang}&format=${html ? "html" : "text"}`, {
        method: "POST", body, signal: ctrl.signal,
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      }).finally(() => clearTimeout(timer));
      if (r.ok) {
        let j = await r.json();
        if (texts.length === 1 && !Array.isArray(j)) j = [j];
        const out = j.map((x) => (Array.isArray(x) ? x[0] : x));
        if (out.length === texts.length && out.every((x) => typeof x === "string")) return out;
        throw new Error("bad translate response");
      }
      lastErr = new Error("translate HTTP " + r.status);
    } catch (e) { lastErr = e; }
    await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
  }
  throw lastErr;
}

async function translateMany(texts, lang, html) {
  const res = [];
  let cur = [], len = 0;
  const flush = async () => { if (cur.length) { res.push(...(await gtx(cur, lang, html))); cur = []; len = 0; } };
  for (const t of texts) { if (len + t.length > 3500 || cur.length >= 60) await flush(); cur.push(t); len += t.length; }
  await flush();
  return res;
}

// ---------- cache (memory + storage) ----------
const mem = { en: null, ru: null };
const memAt = { en: 0, ru: 0 };
async function cache(lang) {
  if (!mem[lang] || Date.now() - memAt[lang] > 10 * 60 * 1000) {
    mem[lang] = Object.assign(mem[lang] || {}, await load(cacheName(lang), () => ({})));
    memAt[lang] = Date.now();
  }
  return mem[lang];
}

// Fixes for words machine translation gets wrong on this site (applied to cached text too).
const POLISH = {
  en: [[/\bDetect(ing)? (signs|marks)\b/gi, "Academic transcript"], [/\b(monthly) salary\b/gi, "$1 stipend"], [/\bsalary\b/g, "stipend"],
    [/\breserved\b/g, "saved"], [/\bAirline ticket\b/g, "Flight ticket"], [/\bGaza sector\b/g, "Gaza Strip"], [/\bFeatured Bonus\b/g, "Featured scholarship"],
    [/\bfrom (history|archives)\b/gi, "from saved"], [/\bRemoved from saved\b/g, "Removed from saved"]],
  ru: [[/[Зз]арплат(а|ы|у)/g, "стипенди$1"], [/сектор(е|а)? Газ/g, "Сектор$1 Газ"], [/Обнаружение знаков/g, "Выписка оценок"],
    [/([Гг])рант(ами|ах|ам|ов|ом|ы|а|у|е)?(?![а-яё])/g, (w, g, e = "") => (g === "Г" ? "С" : "с") + "типенди" + ({ "": "я", ами: "ями", ах: "ях", ам: "ям", ов: "й", ом: "ей", ы: "и", а: "и", у: "ю", е: "и" }[e])],
    [/(из|в) (истории|архива|архиве)/g, (w, p) => (p === "из" ? "из сохранённых" : "в сохранённых")]],
};
const polish = (t, lang) => (POLISH[lang] || []).reduce((a, [re, to]) => a.replace(re, to), t);

// Translate a list of Arabic strings; returns { map: {ar: translated}, complete }.
// Cached strings cost nothing; new ones are translated and saved.
async function translate(list, lang, { html = false } = {}) {
  const c = await cache(lang);
  const ov = OVERRIDES[lang] || {};
  const map = {}, missing = [];
  for (const s of new Set(list)) {
    if (!s || !AR.test(s)) { map[s] = s; continue; }
    if (!html && ov[s] != null) { map[s] = ov[s]; continue; }
    const k = (html ? "h:" : "") + hash(s);
    if (c[k] != null) map[s] = polish(c[k], lang);
    else missing.push(s);
  }
  let complete = true;
  if (missing.length) {
    const fresh = {};
    try {
      const tr = await translateMany(missing, lang, html);
      missing.forEach((s, i) => { const t = post(tr[i], lang); map[s] = polish(t, lang); fresh[(html ? "h:" : "") + hash(s)] = t; });
    } catch (e) {
      console.error("translate failed", lang, missing.length, e && e.message);
      complete = false;
      for (const s of missing) if (map[s] == null) map[s] = s;
    }
    if (Object.keys(fresh).length) {
      Object.assign(c, fresh);
      // Background save: kept in memory only while Blob writes are paused (BLOB_WRITES=off/essential).
      await update(cacheName(lang), () => ({}), (d) => { Object.assign(d, fresh); }, { kind: "background" }).catch((e) => console.error("i18n cache save failed", e));
    }
  }
  return { map, complete };
}

// ---------- public API ----------
// Dictionary for the browser: interface strings + FAQ + privacy policy.
async function dictionary(lang) {
  const faq = require("../public/faq-data.js");
  const legal = require("../public/legal.js");
  const ui = await translate(extract(), lang);
  const faqParts = faq.flatMap((c) => [c.title, ...c.items.flatMap((it) => [it.q, it.a])]);
  const fq = await translate(faqParts, lang, { html: true });
  const lg = await translate([legal.html], lang, { html: true });
  const tFaq = faq.map((c) => ({ ...c, title: fq.map[c.title], items: c.items.map((it) => ({ ...it, q: fq.map[it.q], a: fq.map[it.a] })) }));
  return {
    lang,
    ui: ui.map,
    faq: tFaq,
    legal: { ...legal, html: lg.map[legal.html] },
    complete: ui.complete && fq.complete && lg.complete,
  };
}

const S_FIELDS = ["title", "university", "country", "criteria", "benefits", "majors", "language", "documents", "steps", "notes"];
const N_FIELDS = ["title", "body"];
// Translate scholarships / news items (content written by the admin).
async function content(items, kind, lang) {
  const fields = kind === "scholarships" ? S_FIELDS : N_FIELDS;
  const list = [];
  for (const it of items) for (const f of fields) if (typeof it[f] === "string" && AR.test(it[f])) list.push(it[f]);
  const { map, complete } = await translate(list, lang);
  const out = items.map((it) => {
    const o = { ...it };
    for (const f of fields) if (typeof it[f] === "string" && map[it[f]] != null) o[f] = map[it[f]];
    if (kind === "scholarships") o.countryAr = it.country;
    return o;
  });
  return { items: out, complete };
}

// Translate arbitrary short interface strings the browser could not find in the dictionary.
async function extra(list, lang) {
  const clean = list.filter((s) => typeof s === "string" && s.length <= 300 && AR.test(s)).slice(0, 60);
  return (await translate(clean, lang)).map;
}

module.exports = { LANGS, dictionary, content, extra, extract };
