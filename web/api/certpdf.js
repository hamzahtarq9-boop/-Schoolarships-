// Renders a volunteer certificate to an exact A4-landscape PDF with headless Chromium,
// so the download looks identical on every phone and computer.
// Both packages are ES modules: load them with dynamic import().
let mods = null;
const loadMods = async () => (mods ||= Promise.all([import("@sparticuz/chromium"), import("puppeteer-core")]).then(([c, p]) => ({ chromium: c.default || c, puppeteer: p.default || p })));
const pdfKey = require("../lib/volcert-key");

const SERIAL_RE = /^MPV-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const fail = (res, status, message) => { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify({ status, message })); };

module.exports = async (req, res) => {
  const u = new URL(req.url, "http://x");
  const serial = String(u.searchParams.get("serial") || "").toUpperCase();
  if (!SERIAL_RE.test(serial) && serial !== "MPV-DEMO-2026") return fail(res, 404, "رقم الشهادة غير موجود");
  const origin = process.env.PDF_ORIGIN || "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
  let browser;
  try {
    const { chromium, puppeteer } = await loadMods();
    browser = await puppeteer.launch({
      args: chromium.args, executablePath: process.env.CHROME_PATH || (await chromium.executablePath()),
      headless: true, defaultViewport: { width: 1280, height: 900 },
    });
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem("welcomeSeen", String(Date.now())); sessionStorage.setItem("vlShown", "1"); sessionStorage.setItem("splashSeen", "1"); } catch {} });
    await page.goto(`${origin}/verify/${serial}?k=${pdfKey(serial)}`, { waitUntil: "networkidle0", timeout: 25000 });
    await page.waitForSelector(".vf-result", { timeout: 15000 });
    if (!(await page.$("#vcPrint .vc-sheet"))) return fail(res, 404, "الشهادة غير موجودة أو ملغاة");
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.complete || new Promise((ok) => { i.onload = i.onerror = ok; }))); });
    await page.emulateMediaType("print");
    const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="MinahPlus-Volunteer-Certificate-${serial}.pdf"`);
    res.setHeader("Cache-Control", "no-store");
    console.log("certpdf ok", Buffer.byteLength(pdf));
    res.end(Buffer.from(pdf));
  } catch (e) {
    console.error("certpdf failed", e && e.message);
    if (!res.headersSent) fail(res, 500, "تعذّر تجهيز ملف PDF، حاول مرة أخرى");
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
};
