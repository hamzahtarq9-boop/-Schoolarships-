// Outgoing email through Resend (https://resend.com), called over plain HTTPS.
// Set RESEND_API_KEY on Vercel to turn email on. Without it, sign-up skips the
// email code and scholarship notifications are not sent.
const crypto = require("crypto");
const { SITE_URL } = require("./seo");

const API = process.env.RESEND_API_URL || "https://api.resend.com";
const FROM = process.env.MAIL_FROM || "منح غزة <noreply@minahgaza.org>";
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

// Shared RTL layout for every email.
function layout(inner, footer = "") {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><body style="margin:0;background:#eef2f8;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;direction:rtl;text-align:right">
<tr><td style="background:linear-gradient(135deg,#0b3f8a,#1260c9);padding:22px 26px;color:#fff">
<img src="${SITE_URL}/logo.png" alt="" width="44" height="44" style="vertical-align:middle;border-radius:10px;background:#fff">
<span style="font-size:19px;font-weight:bold;vertical-align:middle;margin-right:10px">Tawjihi Channel — منح دراسية</span></td></tr>
<tr><td style="padding:26px;color:#1b2430;font-size:15px;line-height:1.8">${inner}</td></tr>
<tr><td style="padding:16px 26px;background:#f6f8fc;color:#7a8698;font-size:12px;line-height:1.7">${footer}<a href="${SITE_URL}" style="color:#1260c9">${SITE_URL.replace(/^https?:\/\//, "")}</a></td></tr>
</table></td></tr></table></body></html>`;
}

const btn = (href, label) => `<a href="${href}" style="display:inline-block;background:#0b3f8a;color:#fff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:10px">${label}</a>`;

function codeEmail(name, code) {
  return {
    subject: `رمز التحقق: ${code}`,
    html: layout(`<p>أهلاً ${esc(name)} 👋</p>
<p>هذا رمز التحقق لتفعيل حسابك على موقع منح غزة:</p>
<p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#0b3f8a;text-align:center;background:#eef4ff;border-radius:12px;padding:14px 0;direction:ltr">${code}</p>
<p style="color:#7a8698;font-size:13px">الرمز صالح لمدة 15 دقيقة. إذا لم تطلب إنشاء حساب، تجاهل هذه الرسالة.</p>`),
    text: `رمز التحقق لتفعيل حسابك على منح غزة: ${code}\nالرمز صالح لمدة 15 دقيقة.`,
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
<h2 style="font-size:20px;color:#0b3f8a;margin:14px 0 6px">${esc(s.title)}</h2>
${s.university ? `<p style="margin:0 0 10px;color:#4a5668">${esc(s.university)}</p>` : ""}
<p style="background:#f6f8fc;border-radius:12px;padding:12px 16px">${facts.join("<br>")}</p>
<p style="text-align:center;margin:22px 0 6px">${btn(url, "عرض تفاصيل المنحة ←")}</p>`,
      `وصلتك هذه الرسالة لأنك مشترك في تنبيهات المنح. <a href="${unsubUrl}" style="color:#7a8698">إلغاء الاشتراك</a><br>`),
    text: `منحة جديدة: ${s.title}\n${url}\n\nلإلغاء الاشتراك: ${unsubUrl}`,
    headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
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

module.exports = { enabled, sendOne, sendMany, codeEmail, scholarshipEmail, unsubSig, unsubUrl, layout };
