-- Quick check after running schema.sql (Supabase > SQL Editor > New query > Run).
-- Shows only counts and settings, no personal data.
--   schema_version   must be 1 (the website checks this too)
--   tables           rows in each table (null = table missing: run schema.sql again)
--   rls              true for every table (locked)
--   open_to_browser  must be [] (nothing readable with the public keys)
--   documents        each moved file with its version number
--   giveaways        entries per giveaway
select jsonb_pretty(app_status());
