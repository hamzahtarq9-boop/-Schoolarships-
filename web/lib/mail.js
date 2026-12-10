// Outgoing email through Resend (https://resend.com), called over plain HTTPS.
// Set RESEND_API_KEY on Vercel to turn email on. Without it, sign-up skips the
// email code and scholarship notifications are not sent.
const crypto = require("crypto");
const { SITE_URL } = require("./seo");

const API = process.env.RESEND_API_URL || "https://api.resend.com";
const FROM = process.env.MAIL_FROM || "منح بلس <noreply@minahgaza.org>";
const REPLY_TO = process.env.MAIL_REPLY_TO || undefined;

const enabled = () => !!process.env.RESEND_API_KEY;

async function call(path, body) {
  const r = await fetch(API + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    throw Object.assign(new Error(`Resend ${r.status}: ${text.slice(0, 300)}`), { status: r.status });
  }
  return r.json();
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Our community links, shown at the bottom of every email.
const SOCIAL = [
  ["قناة التليجرام", "https://t.me/minhatawj", "#229ed9"],
  ["قناة الواتساب", "https://whatsapp.com/channel/0029Vb0UGaxDuMRoJfUmzx3A", "#128c7e"],
  ["مجموعة الواتساب", "https://chat.whatsapp.com/C9GaQO7msZH87csIEVAyRR", "#1fb855"],
  ["إنستغرام", "https://www.instagram.com/minhatawjhe", "#d62976"],
];
const WHATSAPP = process.env.MAIL_WHATSAPP || "972567040370";
const NAVY = "#0A1F44", GOLD = "#D4AF37";

// Shared RTL layout for every email: navy header with the logo, white body,
// and a footer with the logo, our links and contact details.
function layout(inner, footer = "") {
  const host = SITE_URL.replace(/^https?:\/\//, "");
  const pills = SOCIAL.map(([label, href, color]) =>
    `<a href="${href}" style="display:inline-block;margin:3px;padding:7px 14px;border-radius:20px;background:${color};color:#fff;text-decoration:none;font-size:12px;font-weight:bold">${label}</a>`).join("");
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eef1f6;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:18px;overflow:hidden;direction:rtl;text-align:right;border:1px solid #e1e6ef">
<tr><td align="center" style="background:${NAVY};padding:26px 20px 20px;border-bottom:4px solid ${GOLD}">
<a href="${SITE_URL}" style="text-decoration:none"><img src="${SITE_URL}/logo.png?v=2" alt="منح بلس" width="76" height="76" style="display:block;margin:0 auto 10px;border:0"></a>
<div style="color:#F3E3B0;font-size:20px;font-weight:bold;letter-spacing:1px;font-family:Georgia,serif">MinahPlus</div><div style="color:#F3E3B0;font-size:16px;margin-top:2px">منح بلس</div>
<div style="color:#ffffff;font-size:14px;margin-top:2px">منح دراسية لطلاب غزة وفلسطين</div></td></tr>
<tr><td style="padding:28px 28px 22px;color:#1b2430;font-size:15px;line-height:1.9">${inner}</td></tr>
<tr><td align="center" style="background:#f6f8fc;border-top:1px solid #e1e6ef;padding:22px 20px 24px;color:#6b7789;font-size:12px;line-height:1.8">
<img src="${SITE_URL}/logo.png?v=2" alt="" width="44" height="44" style="display:block;margin:0 auto 6px;border:0">
<div style="color:${NAVY};font-weight:bold;font-size:14px">منح بلس | MinahPlus</div>
<div style="margin:12px 0 10px">${pills}</div>
<div>📱 واتساب: <a href="https://wa.me/${WHATSAPP}" style="color:${NAVY};text-decoration:none" dir="ltr">+${WHATSAPP}</a>
&nbsp;•&nbsp; 🌐 <a href="${SITE_URL}" style="color:${NAVY};font-weight:bold;text-decoration:none">${host}</a></div>
<div style="margin-top:12px;color:#97a1b1;font-size:11px">${footer}© ${new Date().getFullYear()} منح بلس. جميع الحقوق محفوظة.</div>
</td></tr></table></td></tr></table></body></html>`;
}

const btn = (href, label) => `<a href="${href}" style="display:inline-block;background:#0A1F44;color:#F3E3B0;border:1px solid #D4AF37;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:10px">${label}</a>`;

function codeEmail(name, code) {
  return {
    subject: `رمز التحقق: ${code}`,
    html: layout(`<p>أهلاً ${esc(name)} 👋</p>
<p>هذا رمز التحقق لتفعيل حسابك على موقع منح بلس:</p>
<p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#0A1F44;text-align:center;background:#f7f1de;border-radius:12px;padding:14px 0;direction:ltr">${code}</p>
<p style="color:#7a8698;font-size:13px">الرمز صالح لمدة 15 دقيقة. إذا لم تطلب إنشاء حساب، تجاهل هذه الرسالة.</p>`),
    text: `رمز التحقق لتفعيل حسابك على منح بلس: ${code}\nالرمز صالح لمدة 15 دقيقة.`,
  };
}

function resetEmail(name, code) {
  return {
    subject: `رمز إعادة تعيين كلمة المرور: ${code}`,
    html: layout(`<p>أهلاً ${esc(name)} 👋</p>
<p>وصلنا طلب لإعادة تعيين كلمة المرور لحسابك على موقع منح بلس. هذا هو الرمز:</p>
<p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#0A1F44;text-align:center;background:#f7f1de;border-radius:12px;padding:14px 0;direction:ltr">${code}</p>
<p style="color:#7a8698;font-size:13px">الرمز صالح لمدة 15 دقيقة. إذا لم تطلب ذلك، تجاهل هذه الرسالة وكلمة مرورك ستبقى كما هي.</p>`),
    text: `رمز إعادة تعيين كلمة المرور على منح بلس: ${code}\nالرمز صالح لمدة 15 دقيقة.`,
  };
}

const COVERAGE = { "Fully Funded": "ممولة بالكامل", "Partially Funded": "ممولة جزئياً", "Tuition Only": "رسوم دراسية فقط" };
const DEGREES = { Bachelor: "بكالوريوس", Master: "ماجستير", PhD: "دكتوراه", Any: "جميع المراحل" };

function scholarshipEmail(s, name, unsubUrl) {
  const url = `${SITE_URL}/scholarship/${s.id}`;
  const facts = [
    s.country && `🌍 الدولة: ${esc(s.country)}`,
    s.degreeLevel && DEGREES[s.degreeLevel] && `🎓 المرحلة: ${DEGREES[s.degreeLevel]}`,
    s.coverageType && `💰 التمويل: ${esc(COVERAGE[s.coverageType] || s.coverageType)}`,
    s.deadline && `⏳ آخر موعد: <b>${esc(s.deadline)}</b>`,
  ].filter(Boolean);
  return {
    subject: `🎓 منحة جديدة: ${s.title}`,
    html: layout(`<p>أهلاً ${esc(name)} 👋</p>
<p>نزلت منحة جديدة على الموقع، ممكن تناسبك:</p>
<h2 style="font-size:20px;color:#0A1F44;margin:14px 0 6px">${esc(s.title)}</h2>
${s.university ? `<p style="margin:0 0 10px;color:#4a5668">${esc(s.university)}</p>` : ""}
<p style="background:#f6f8fc;border-radius:12px;padding:12px 16px">${facts.join("<br>")}</p>
<p style="text-align:center;margin:22px 0 6px">${btn(url, "عرض تفاصيل المنحة ←")}</p>`,
      `وصلتك هذه الرسالة لأنك مشترك في تنبيهات المنح. <a href="${unsubUrl}" style="color:#7a8698">إلغاء الاشتراك</a><br>`),
    text: `منحة جديدة: ${s.title}\n${url}\n\nلإلغاء الاشتراك: ${unsubUrl}`,
    headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

// Confirmation sent right after someone sends a service order or a message.
function receiptEmail({ name, kind, ref, service, details }) {
  const isOrder = kind === "service";
  const title = isOrder ? "تم استلام طلبك بنجاح ✅" : "تم استلام رسالتك بنجاح ✅";
  const rows = [
    ref && ["رقم الطلب", `#${ref}`],
    service && ["الخدمة", esc(service)],
    ["تاريخ الاستلام", new Date().toLocaleString("ar-EG", { timeZone: "Asia/Gaza", dateStyle: "long", timeStyle: "short" })],
  ].filter(Boolean).map(([k, v]) => `<tr><td style="padding:8px 14px;color:#6b7789;width:120px">${k}</td><td style="padding:8px 14px;font-weight:bold;color:#0A1F44">${v}</td></tr>`).join("");
  return {
    subject: isOrder ? `تم استلام طلبك بنجاح${ref ? ` — رقم #${ref}` : ""}` : "تم استلام رسالتك بنجاح",
    html: layout(`<p style="margin:0 0 6px">أهلاً ${esc(name)} 👋</p>
<h2 style="font-size:21px;color:#0A1F44;margin:6px 0 10px">${title}</h2>
<p style="margin:0 0 16px">${isOrder ? "شكراً لثقتك بنا. وصلنا طلبك وهو الآن قيد المراجعة، و<b>سيتم الرد عليك خلال ساعات العمل</b>." : "شكراً لتواصلك معنا. وصلتنا رسالتك، و<b>سيتم الرد عليك خلال ساعات العمل</b>."}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f1de;border:1px solid #ecdcae;border-radius:12px;font-size:14px">${rows}</table>
${details ? `<p style="margin:16px 0 4px;color:#6b7789;font-size:13px">تفاصيل ${isOrder ? "طلبك" : "رسالتك"}:</p><div style="background:#f6f8fc;border-radius:12px;padding:12px 16px;font-size:13px;white-space:pre-line">${esc(details)}</div>` : ""}
<p style="margin:18px 0 0;font-size:14px">💡 بانتظار ردّنا، تابع قنواتنا ليصلك كل جديد عن المنح أول بأول.</p>
<p style="text-align:center;margin:22px 0 4px">${btn(SITE_URL + "/scholarships", "تصفّح أحدث المنح ←")}</p>
<p style="margin:22px 0 0">مع تحيات،<br><b style="color:#0A1F44">فريق منح بلس</b></p>`,
      "هذه رسالة تلقائية، للرد تواصل معنا عبر الواتساب.<br>"),
    text: `أهلاً ${name}\n${title}\n${ref ? `رقم الطلب: #${ref}\n` : ""}${service ? `الخدمة: ${service}\n` : ""}سيتم الرد عليك خلال ساعات العمل.\n\nواتساب: +${WHATSAPP}\n${SITE_URL}`,
  };
}

// Sent to each giveaway winner right after the draw.
function giveawayWinEmail({ name, prize, giveawayTitle }) {
  const items = prize.items.map((t) => `<tr><td style="padding:9px 14px;font-weight:bold;color:#0A1F44">✅ ${esc(t)}</td></tr>`).join("");
  const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`مرحباً، أنا ${name} — ${prize.title} في ${giveawayTitle} 🎉 بدي أستلم جائزتي`)}`;
  return {
    subject: `🎉 مبروك الفوز! أنت ${prize.title} في ${giveawayTitle}`,
    html: layout(`<p style="text-align:center;font-size:54px;margin:0 0 4px">${prize.medal}</p>
<h2 style="font-size:24px;color:#0A1F44;margin:0 0 8px;text-align:center">مبروك الفوز يا ${esc(name)}! 🎉</h2>
<p style="margin:0 0 16px;text-align:center">تم اختيارك عشوائياً <b>${esc(prize.title)}</b> في <b>${esc(giveawayTitle)}</b> على موقع منح بلس.</p>
<p style="margin:0 0 8px;color:#6b7789;font-size:13px">🎁 جائزتك:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f1de;border:1px solid #ecdcae;border-radius:12px;font-size:14px">${items}</table>
<p style="margin:18px 0 0">لاستلام جائزتك، تواصل معنا على الواتساب من نفس الرقم اللي سجّلت فيه بالسحب، وابعتلنا اسمك وهاد الإيميل.</p>
<p style="text-align:center;margin:22px 0 4px"><a href="${wa}" style="display:inline-block;background:#1fb855;color:#fff;text-decoration:none;font-weight:bold;padding:13px 28px;border-radius:10px">💬 استلم جائزتك على الواتساب</a></p>
<p style="margin:22px 0 0">ألف مبروك، وبالتوفيق بمشوارك الدراسي 🤍<br><b style="color:#0A1F44">فريق منح بلس</b></p>`,
      "وصلتك هذه الرسالة لأنك شاركت في السحب على موقع منح بلس.<br>"),
    text: `مبروك الفوز يا ${name}! أنت ${prize.title} في ${giveawayTitle}.\nجائزتك: ${prize.items.join("، ")}\nلاستلامها تواصل معنا على الواتساب: https://wa.me/${WHATSAPP}`,
  };
}

// A news post (e.g. "new scholarships are up") sent to all subscribers.
function newsEmail(a, name, unsubUrl, cta) {
  const url = `${SITE_URL}/news/${a.id}`;
  const body = esc(a.body || "").replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#0b3f8a">${u}</a>`).replace(/\n/g, "<br>");
  return {
    subject: a.title,
    html: layout(`<p>أهلاً ${esc(name)} 👋</p>
<h2 style="font-size:20px;color:#0A1F44;margin:14px 0 10px">${esc(a.title)}</h2>
<p style="background:#f6f8fc;border-radius:12px;padding:14px 16px">${body}</p>
<p style="text-align:center;margin:22px 0 6px">${cta ? btn(SITE_URL + cta.url, cta.label) : btn(`${SITE_URL}/scholarships`, "تصفّح المنح الجديدة ←")}</p>`,
      `وصلتك هذه الرسالة لأنك مشترك في تنبيهات المنح. <a href="${unsubUrl}" style="color:#7a8698">إلغاء الاشتراك</a><br>`),
    text: `${a.title}\n\n${a.body || ""}\n\n${cta ? SITE_URL + cta.url : url}\n\nلإلغاء الاشتراك: ${unsubUrl}`,
    headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

// Request to the Ministry of Education for a certified copy of the Tawjihi
// transcript and certificate. Sent on the student's behalf (they are in CC and
// Reply-To), so it is a plain formal letter, without our newsletter layout.
function moeRequestEmail(f) {
  const rows = [
    ["الاسم بالعربية", f.nameAr],
    ["الاسم بالإنجليزية (حسب جواز السفر)", f.nameEn],
    ["رقم جواز السفر", f.passportNo],
    ["رقم الهوية", f.idNo],
    ["رقم الجلوس", f.seatNo],
    ["سنة التخرج", f.gradYear],
    ["الفرع", f.branch],
    ["المدرسة", `${f.school} (المديرية: ${f.directorate})`],
  ];
  const intro = "أرجو من حضرتكم التكرم باستخراج وإرسال نسخة إلكترونية مصدقة من كشف درجات الثانوية العامة (التوجيهي) وشهادة الكرتون الخاصة بي، على أن تكون البيانات والاسم باللغة الإنجليزية مطابقة تماماً لجواز السفر الخاص بي.";
  const text = [
    "السلام عليكم ورحمة الله وبركاته،", "", "تحية طيبة وبعد،", "", intro, "", "بياناتي الشخصية:",
    ...rows.map(([k, v]) => `${k}: ${v}`), "",
    "مرفق لحضراتكم صورة جواز السفر للاعتماد ومطابقة البيانات.", "",
    "شاكرين ومقدرين جهودكم وتعاونكم الدائم.", "", "مع خالص الاحترام والتقدير،", f.nameAr, `رقم التواصل: ${f.phone}`,
  ].join("\n");
  const td = "padding:8px 12px;border:1px solid #dfe5ee";
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#1b2536;max-width:640px">
<p>السلام عليكم ورحمة الله وبركاته،</p>
<p>تحية طيبة وبعد،</p>
<p>${esc(intro)}</p>
<p style="margin-bottom:6px"><b>بياناتي الشخصية:</b></p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([k, v]) => `<tr><td style="${td};background:#f4f6fa;color:#55627a;width:42%">${esc(k)}</td><td style="${td};font-weight:bold"${/[A-Za-z0-9]/.test(v) && !/[؀-ۿ]/.test(v) ? ' dir="ltr" align="right"' : ""}>${esc(v)}</td></tr>`).join("")}</table>
<p>مرفق لحضراتكم صورة جواز السفر للاعتماد ومطابقة البيانات.</p>
<p>شاكرين ومقدرين جهودكم وتعاونكم الدائم.</p>
<p>مع خالص الاحترام والتقدير،<br><b>${esc(f.nameAr)}</b><br>رقم التواصل: <span dir="ltr">${esc(f.phone)}</span></p>
<hr style="border:0;border-top:1px solid #e3e8f0;margin:22px 0 10px">
<p style="font-size:12px;color:#8a95a8;margin:0">أُرسل هذا الطلب من الطالب عبر منصة منح بلس (minahgaza.org). الرد على هذه الرسالة يصل إلى بريد الطالب مباشرة.</p>
</div>`;
  return { subject: `طلب نسخة إلكترونية مصدقة من كشف درجات وشهادة الثانوية العامة — ${f.nameAr} — رقم الجلوس ${f.seatNo}`, html, text };
}

// Last delivery event of the recent emails sent to one address (from Resend).
async function recentStatus(addr) {
  const r = await fetch(API + "/emails?limit=100", { headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY } });
  if (!r.ok) return { error: "Resend " + r.status + ": " + (await r.text().catch(() => "")).slice(0, 200) };
  const j = await r.json();
  return (j.data || []).filter((e) => [].concat(e.to || []).includes(addr)).map((e) => ({ at: e.created_at, last_event: e.last_event }));
}

async function sendOne(to, msg) {
  return call("/emails", { from: FROM, to: [to], reply_to: REPLY_TO, ...msg });
}

// Sends one message per recipient, 100 per request (Resend's batch limit).
// Stops early when the provider refuses (e.g. the daily quota is used up) and
// reports how many went out.
async function sendMany(messages) {
  let sent = 0, error = null;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100).map((m) => ({ from: FROM, reply_to: REPLY_TO, ...m }));
    try { await call("/emails/batch", chunk); sent += chunk.length; }
    catch (e) { error = e.message; console.error("batch send failed", e); break; }
  }
  return { sent, failed: messages.length - sent, error };
}

// Signed one-click unsubscribe links (no login needed).
const unsubSig = (id, secret) => crypto.createHmac("sha256", secret).update("unsub:" + id).digest("hex").slice(0, 32);
const unsubUrl = (id, secret) => `${SITE_URL}/api/users/unsubscribe?u=${id}&t=${unsubSig(id, secret)}`;

module.exports = { enabled, sendOne, sendMany, codeEmail, resetEmail, scholarshipEmail, newsEmail, receiptEmail, giveawayWinEmail, moeRequestEmail, recentStatus, unsubSig, unsubUrl, layout };
