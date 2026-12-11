// Shared helpers for the automatic share images (/og/...) and automatic SEO text.
const crypto = require("crypto");

// Bump when the card design changes, so every cached image is redrawn.
const CARD_VERSION = "1";

// Arabic country name → ISO code (flag image) and the English name printed on the card.
const COUNTRIES = {
  "تركيا": "TR", "إستونيا": "EE", "سنغافورة": "SG", "ألمانيا": "DE", "بريطانيا": "GB", "المجر": "HU", "هنغاريا": "HU",
  "اليابان": "JP", "ماليزيا": "MY", "أمريكا": "US", "الولايات المتحدة": "US", "كندا": "CA", "فرنسا": "FR", "الصين": "CN",
  "روسيا": "RU", "أستراليا": "AU", "كوريا الجنوبية": "KR", "كوريا": "KR", "إيطاليا": "IT", "هولندا": "NL", "السويد": "SE",
  "قطر": "QA", "السعودية": "SA", "الإمارات": "AE", "مصر": "EG", "الأردن": "JO", "فلسطين": "PS", "رومانيا": "RO",
  "بولندا": "PL", "بروناي": "BN", "إيرلندا": "IE", "أيرلندا": "IE", "بلجيكا": "BE", "النمسا": "AT", "إسبانيا": "ES",
  "الكويت": "KW", "عُمان": "OM", "عمان": "OM", "المغرب": "MA", "تونس": "TN", "الجزائر": "DZ", "أوروبا": "EU",
  "بنغلادش": "BD", "بنغلاديش": "BD", "باكستان": "PK", "الهند": "IN", "إندونيسيا": "ID", "تايوان": "TW", "تايلاند": "TH",
  "سويسرا": "CH", "النرويج": "NO", "الدنمارك": "DK", "فنلندا": "FI", "التشيك": "CZ", "البرتغال": "PT", "اليونان": "GR",
  "قبرص": "CY", "نيوزيلندا": "NZ", "أذربيجان": "AZ", "كازاخستان": "KZ", "أوزبكستان": "UZ", "بيلاروسيا": "BY",
  "لبنان": "LB", "العراق": "IQ", "البحرين": "BH", "ليبيا": "LY", "السودان": "SD", "سلوفاكيا": "SK", "سلوفينيا": "SI",
  "كرواتيا": "HR", "صربيا": "RS", "بلغاريا": "BG", "ليتوانيا": "LT", "لاتفيا": "LV", "مالطا": "MT", "آيسلندا": "IS",
};
const EN_OVERRIDE = { PS: "Palestine", AE: "UAE", US: "USA", GB: "United Kingdom", EU: "Europe", TR: "Turkiye", KR: "South Korea" };

function countryInfo(country) {
  const c = String(country || "").trim();
  if (!c) return null;
  let iso = COUNTRIES[c];
  if (!iso) { const k = Object.keys(COUNTRIES).find((name) => c.includes(name)); iso = k && COUNTRIES[k]; }
  if (!iso) return null;
  let en = EN_OVERRIDE[iso];
  if (!en) { try { en = new Intl.DisplayNames("en", { type: "region" }).of(iso); } catch { en = iso; } }
  return { iso: iso.toLowerCase(), en };
}

// Hand-designed share images (/share-*.jpg, 1200×630) are kept as they are.
const isDesignedImage = (url) => /\/share[\w-]*\.jpg(\?.*)?$/i.test(String(url || ""));

// Changes whenever something drawn on the card changes → new image URL → no stale previews.
function cardVersion(kind, it) {
  const f = kind === "news"
    ? [it.title, it.body, it.urgent, it.publishedAt]
    : [it.title, it.country, it.degreeLevel, it.coverageType, it.deadline, it.status, it.imageUrl, it.university, it.benefits, it.criteria, it.majors];
  return crypto.createHash("sha1").update(CARD_VERSION + JSON.stringify(f)).digest("hex").slice(0, 10);
}

function cardUrl(base, kind, it, format = "og") {
  return `${base}/og/${kind === "news" ? "news" : "scholarship"}/${it.id}${format === "post" ? "-post" : ""}.jpg?v=${cardVersion(kind, it)}`;
}

// ---------- Automatic SEO text (used when no hand-written seoTitle / seoDesc) ----------
const DEGREES = { Bachelor: "البكالوريوس", Master: "الماجستير", PhD: "الدكتوراه", Diploma: "الدبلوم", Training: "التدريب" };
const COVERAGE = { "Fully Funded": "ممولة بالكامل", Partial: "ممولة جزئياً" };
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const lines = (s) => String(s || "").split(/\n|•/).map((x) => x.trim().replace(/^[-–*]\s*/, "").replace(/^\d+[.)]\s*|^\d️?⃣\s*/, "")).filter(Boolean);
const stripEmoji = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}️‍⃣]/gu, "").replace(/\s+/g, " ").trim();

function autoSeoTitle(s) {
  let t = stripEmoji(s.title);
  const has = (w) => t.includes(w);
  if (s.country && !has(s.country) && !/دولي/.test(s.country)) t += ` في ${s.country}`;
  if (s.coverageType === "Fully Funded" && !/ممول|مجاني|كامل/.test(t)) t += " ممولة بالكامل";
  const deg = DEGREES[s.degreeLevel];
  if (deg && !has(deg.replace(/^ال/, "")) && t.length < 60) t += ` لمرحلة ${deg}`;
  if (!/فلسطين|غزة|العرب/.test(t) && t.length < 70) t += " لطلاب غزة وفلسطين";
  return clip(t, 95);
}

function autoSeoDesc(s, fmtDate) {
  const cov = COVERAGE[s.coverageType], deg = DEGREES[s.degreeLevel];
  const parts = [`منحة ${cov || "دراسية"}${deg ? ` لمرحلة ${deg}` : ""}${s.country && !/دولي/.test(s.country) ? ` في ${s.country}` : ""}${s.university ? ` — ${clip(stripEmoji(s.university), 70)}` : ""}.`];
  parts.push(s.deadline ? `آخر موعد للتقديم ${fmtDate(s.deadline)}.` : "الموعد حسب الموقع الرسمي.");
  const b = lines(s.benefits).slice(0, 2).map(stripEmoji);
  if (b.length) parts.push(`المزايا: ${b.join("، ")}.`);
  parts.push("الشروط والأوراق المطلوبة وطريقة التقديم ورابط التقديم الرسمي لطلاب غزة وفلسطين.");
  return clip(parts.join(" "), 300);
}

module.exports = { countryInfo, isDesignedImage, cardVersion, cardUrl, autoSeoTitle, autoSeoDesc, stripEmoji, lines, clip, DEGREES, COVERAGE };
