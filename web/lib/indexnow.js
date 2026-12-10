// IndexNow: tells Bing, Yandex, Seznam, Naver… right away when a page is added or changed.
// The key is public by design (it is served at /<key>.txt to prove we own the site).
const KEY = "e5decb1b94a8991f1a00ae0a594f4b1a";
const HOST = "minahgaza.org";

async function ping(paths) {
  if (process.env.VERCEL_ENV !== "production" || !paths.length) return;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: paths.map((p) => `https://${HOST}${p}`) }),
      signal: ctrl.signal,
    });
  } catch (e) {
    console.error("indexnow", e.message);
  } finally {
    clearTimeout(t);
  }
}

module.exports = { ping, KEY };
