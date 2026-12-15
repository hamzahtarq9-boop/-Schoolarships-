// Checks the Supabase setup from a computer, without printing any key (yes/no, counts and advice only).
//   node --env-file=.env.local scripts/check-supabase.js            connection, schema.sql and row counts
//   node --env-file=.env.local scripts/check-supabase.js --compare  also compares with the old Blob data
//                                                                    (reads only; 2 Blob list calls)
// Get .env.local with `vercel env pull .env.local` (it is ignored by git; delete it when you are done).
// Exit code 0 = ready, 1 = something to fix.
const { diagnose } = require("../lib/diagnose");

const yn = (b) => (b ? "yes" : "NO");
(async () => {
  const c = await diagnose();
  console.log("SUPABASE_URL set:          ", yn(c.env.SUPABASE_URL), c.env.SUPABASE_URL && !c.env.SUPABASE_URL_looks_right ? "(looks wrong: use https://xxxx.supabase.co)" : "");
  console.log("key kind:                  ", c.env.key_kind);
  console.log("STORE_BACKEND:             ", c.env.STORE_BACKEND);
  console.log("BLOB_WRITES:               ", c.env.BLOB_WRITES);
  console.log("BLOB_READ_WRITE_TOKEN set: ", yn(c.env.BLOB_READ_WRITE_TOKEN));
  console.log("database reachable:        ", c.connection.ok ? `yes (${c.connection.ms} ms)` : `NO ${c.connection.error || ""}`);
  console.log("schema.sql version:        ", c.schema.version == null ? "-" : `${c.schema.version} (expected ${c.schema.expected})`);
  if (c.schema.missing_tables.length) console.log("missing tables:            ", c.schema.missing_tables.join(", "));
  if (c.connection.ok) console.log("locked from browsers:      ", yn(!c.schema.rls_off.length && !c.schema.open_to_browser.length));
  if (c.tables) for (const [t, n] of Object.entries(c.tables)) console.log(`  ${t.padEnd(24)} ${n == null ? "missing" : n} rows`);
  for (const a of c.advice) console.log("->", a);

  let ok = c.ok;
  if (process.argv.includes("--compare") && c.ok) {
    const r = await require("../lib/migrate").migrate({ write: false });
    const sum = (o) => (o ? Object.values(o).reduce((t, x) => t + x, 0) : "-");
    console.log("\nfile                 blob   db     missing  status");
    for (const d of r.docs) console.log(`${d.name.padEnd(20)} ${String(sum(d.blob)).padEnd(6)} ${String(sum(d.db)).padEnd(6)} ${String(sum(d.missing)).padEnd(8)} ${d.action}${d.error ? " ERROR " + d.error : ""}`);
    for (const g of r.giveaway) console.log(`${("giveaway " + g.id).padEnd(20)} ${String(g.blob).padEnd(6)} ${String(g.db).padEnd(6)} ${String(g.db == null ? "-" : Math.max(0, g.blob - g.db)).padEnd(8)}`);
    console.log(r.complete ? "every old Blob item is in the database" : "the database does not have every old Blob item yet");
    ok = ok && r.ok && r.complete;
  }
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
