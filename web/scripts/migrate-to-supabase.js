// Copies the old data from Vercel Blob into Supabase, from a computer (the admin dashboard has the same button).
//   node scripts/migrate-to-supabase.js            check only (reads Blob and the database, changes nothing)
//   node scripts/migrate-to-supabase.js --write    copy what is missing in the database
//   node scripts/migrate-to-supabase.js --write --overwrite   replace database copies with the Blob copies
// Needs BLOB_READ_WRITE_TOKEN, SUPABASE_URL and SUPABASE_SECRET_KEY in the environment
// (for example: `vercel env pull .env.local` then `node --env-file=.env.local scripts/migrate-to-supabase.js`).
const { migrate } = require("../lib/migrate");

const write = process.argv.includes("--write");
const overwrite = process.argv.includes("--overwrite");
migrate({ write, overwrite }).then((r) => {
  for (const d of r.docs) console.log(`${d.name.padEnd(20)} ${d.action.padEnd(20)} blob=${JSON.stringify(d.blob)} db=${JSON.stringify(d.db)} missing=${JSON.stringify(d.missing)} match=${d.match}${d.error ? " ERROR " + d.error : ""}`);
  for (const g of r.giveaway) console.log(`giveaway ${g.id}: blob=${g.blob} db=${g.db} copied=${g.copied} errors=${g.errors}`);
  console.log(r.ok ? (write ? "done" : "check done (nothing written; add --write to copy)") : "finished with errors");
  console.log(r.complete ? "every old Blob item is in the database" : `not complete yet: ${r.missing} old item(s) missing`);
  process.exit(r.ok ? 0 : 1);
}).catch((e) => { console.error(e.message); process.exit(1); });
