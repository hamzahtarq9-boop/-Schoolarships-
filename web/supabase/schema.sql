-- Minah Plus (minahgaza.org) database for Supabase (Postgres).
-- Run this whole file once in Supabase > SQL Editor > New query > Run.
-- Running it again is safe: it creates what is missing and replaces the functions.
--
-- How it maps the old Vercel Blob files (db/<name>.json):
--   * every list in a file becomes a table, one row per item:
--       users, admins, audit_log, messages, ratings, team_applications,
--       volunteer_certificates, moe_requests, push_subscriptions, scholarships, announcements
--   * each row keeps the full item in `data` (jsonb), so no field is ever lost,
--     and the important fields are also real typed columns (generated from `data`, indexed).
--   * the rest of each file (counters like nextId, the owner login, translation caches,
--     the giveaway draw result) lives in `documents`, one row per file, with a version number
--     used to stop two saves from overwriting each other.
--   * giveaway entries (old giveaway/<id>/u<userId>.json files) go to giveaway_entries.
-- The website talks to the database only through the functions at the end, with the secret
-- (service role) key, on the server. Row Level Security is on and nothing is granted to the
-- public keys, so the data cannot be read from a browser.

-- ---------- safe converters (a bad value becomes NULL instead of breaking a save) ----------
create or replace function app_int(t text) returns bigint language plpgsql immutable as $$
begin return t::bigint; exception when others then return null; end $$;
create or replace function app_bool(t text) returns boolean language plpgsql immutable as $$
begin return t::boolean; exception when others then return null; end $$;
create or replace function app_ts(t text) returns timestamptz language plpgsql immutable as $$
begin return t::timestamptz; exception when others then return null; end $$;

-- ---------- documents: one row per old db/<name>.json file ----------
create table if not exists documents (
  name text primary key,                 -- e.g. 'users', 'content', 'admin', 'i18n-en', 'giveaway-2026-12'
  data jsonb not null default '{}'::jsonb, -- the file without its lists (e.g. {"nextId": 120})
  version bigint not null default 1,      -- +1 on every save
  updated_at timestamptz not null default now()
);

-- ---------- lists (every table: key + pos + data, then typed columns) ----------
-- key  = the item's id (or serial / endpoint), pos = order inside the list, data = the full item.

create table if not exists users (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  name text generated always as (data->>'name') stored,
  email text generated always as (lower(data->>'email')) stored,
  google_sub text generated always as (data->>'googleSub') stored,
  verified boolean generated always as (app_bool(data->>'verified')) stored,   -- NULL means verified (old accounts)
  notify boolean generated always as (app_bool(data->>'notify')) stored,
  created_at timestamptz generated always as (app_ts(data->>'createdAt')) stored
  -- also in data: hash (bcrypt), pwv, favorites [scholarship ids], degrees, vsent, code fields...
);
create index if not exists users_email_idx on users (email);
create index if not exists users_google_idx on users (google_sub);

create table if not exists admins (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  name text generated always as (data->>'name') stored,
  email text generated always as (lower(data->>'email')) stored,
  disabled boolean generated always as (app_bool(data->>'disabled')) stored,
  must_change boolean generated always as (app_bool(data->>'mustChange')) stored,
  created_at timestamptz generated always as (app_ts(data->>'createdAt')) stored,
  last_login_at timestamptz generated always as (app_ts(data->>'lastLoginAt')) stored
  -- also in data: perms [..], hash (bcrypt), pwv, passwordChangedAt
);
create index if not exists admins_email_idx on admins (email);

create table if not exists audit_log (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  at timestamptz generated always as (app_ts(data->>'at')) stored,
  action text generated always as (data->>'action') stored,
  by_admin_id bigint generated always as (app_int(data->'by'->>'id')) stored  -- 0 = the owner
  -- also in data: by {name,email,owner}, target, details, ip, ua
);
create index if not exists audit_log_at_idx on audit_log (at);

create table if not exists messages (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  kind text generated always as (data->>'kind') stored,           -- contact, moe, rating, team, ...
  name text generated always as (data->>'name') stored,
  email text generated always as (lower(data->>'email')) stored,
  phone text generated always as (data->>'phone') stored,
  submitted_at timestamptz generated always as (app_ts(data->>'submittedAt')) stored
);
create index if not exists messages_kind_idx on messages (kind);

create table if not exists ratings (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  stars int generated always as (app_int(data->>'stars')::int) stored,
  user_id bigint generated always as (app_int(data->>'userId')) stored,  -- -> users.id (NULL for visitors)
  device text generated always as (data->>'device') stored,
  at timestamptz generated always as (app_ts(data->>'at')) stored
);
create index if not exists ratings_user_idx on ratings (user_id);

create table if not exists team_applications (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  name text generated always as (data->>'name') stored,
  whatsapp text generated always as (data->>'whatsapp') stored,
  email text generated always as (lower(data->>'email')) stored,
  status text generated always as (data->>'status') stored,
  user_id bigint generated always as (app_int(data->>'userId')) stored,  -- -> users.id
  at timestamptz generated always as (app_ts(data->>'at')) stored
  -- also in data: country, age, level, field, roles [..], hours, experience, motivation
);

create table if not exists volunteer_certificates (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  serial text generated always as (data->>'serial') stored,
  name_ar text generated always as (data->>'nameAr') stored,
  name_en text generated always as (data->>'nameEn') stored,
  team_id bigint generated always as (app_int(data->>'teamId')) stored,  -- -> team_applications.id
  status text generated always as (data->>'status') stored,
  issued_at timestamptz generated always as (app_ts(data->>'issuedAt')) stored
  -- also in data: roleAr, roleEn, start, end, hours, signerAr, signerEn, idType, idNumber
);

create table if not exists moe_requests (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  user_id bigint generated always as (app_int(data->>'userId')) stored,  -- -> users.id
  at timestamptz generated always as (app_ts(data->>'at')) stored,
  seat_no text generated always as (data->>'seatNo') stored
);
create index if not exists moe_requests_user_idx on moe_requests (user_id);

create table if not exists push_subscriptions (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  endpoint text generated always as (data->>'endpoint') stored,
  user_id bigint generated always as (app_int(data->>'userId')) stored,  -- -> users.id
  levels jsonb generated always as (data->'levels') stored,
  created_at timestamptz generated always as (app_ts(data->>'createdAt')) stored
  -- also in data: keys {p256dh, auth}
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);

create table if not exists scholarships (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  title text generated always as (data->>'title') stored,
  university text generated always as (data->>'university') stored,
  country text generated always as (data->>'country') stored,
  degree_level text generated always as (data->>'degreeLevel') stored,
  coverage_type text generated always as (data->>'coverageType') stored,
  deadline text generated always as (data->>'deadline') stored,
  featured boolean generated always as (app_bool(data->>'featured')) stored,
  created_at timestamptz generated always as (app_ts(data->>'createdAt')) stored
  -- also in data: criteria, benefits, applyUrl, imageUrl, links, notifiedAt, and every other field
);

create table if not exists announcements (
  key text primary key, pos double precision not null default 0, data jsonb not null, updated_at timestamptz not null default now(),
  id bigint generated always as (app_int(data->>'id')) stored,
  title text generated always as (data->>'title') stored,
  urgent boolean generated always as (app_bool(data->>'urgent')) stored,
  published_at timestamptz generated always as (app_ts(data->>'publishedAt')) stored
);

create table if not exists giveaway_entries (
  giveaway_id text not null,               -- e.g. '2026-12'
  user_id bigint not null,                 -- -> users.id
  data jsonb not null,                     -- {userId, name, email, phone, level, at}
  at timestamptz generated always as (app_ts(data->>'at')) stored,
  primary key (giveaway_id, user_id)
);

-- Relations (kept as indexed columns, not hard foreign keys: an admin can delete a user while
-- their old rating, message or certificate stays, exactly like the site works today).
--   ratings.user_id, team_applications.user_id, moe_requests.user_id, push_subscriptions.user_id,
--   giveaway_entries.user_id -> users.id ;  volunteer_certificates.team_id -> team_applications.id ;
--   users.data.favorites[] -> scholarships.id (see the view below).
create or replace view user_favorites with (security_invoker = true) as
  select u.id as user_id, app_int(f.value) as scholarship_id
  from users u cross join lateral jsonb_array_elements_text(coalesce(u.data->'favorites', '[]'::jsonb)) as f(value);

-- ---------- privacy: only the server (service role) may touch any of this ----------
do $$
declare t text;
begin
  foreach t in array array['documents','users','admins','audit_log','messages','ratings','team_applications',
    'volunteer_certificates','moe_requests','push_subscriptions','scholarships','announcements','giveaway_entries'] loop
    execute format('alter table %I enable row level security', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on table %I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on table %I from authenticated', t); end if;
    -- Granted by name: newer Supabase projects no longer give tables to service_role automatically.
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant select, insert, update, delete on table %I to service_role', t); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant select on user_favorites to service_role;
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on user_favorites from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on user_favorites from authenticated; end if;
end $$;

-- ---------- functions used by the website (web/lib/supabase.js) ----------
create or replace function app_allowed_table(t text) returns boolean language sql immutable as $$
  select t = any(array['users','admins','audit_log','messages','ratings','team_applications',
    'volunteer_certificates','moe_requests','push_subscriptions','scholarships','announcements'])
$$;

-- Current version of a document (NULL when it does not exist yet). Cheap: used to keep the cache fresh.
create or replace function doc_version(p_name text) returns bigint language sql stable as $$
  select version from documents where name = p_name
$$;

-- A whole document: {version, meta, rows: {field: [[key, pos, data], ...]}}, or NULL if missing.
-- p_tables maps each list field to its table, e.g. {"items": "users"}.
create or replace function load_document(p_name text, p_tables jsonb default '{}'::jsonb) returns jsonb language plpgsql stable as $$
declare d documents; out jsonb := '{}'::jsonb; f text; t text; rows jsonb;
begin
  select * into d from documents where name = p_name;
  if not found then return null; end if;
  for f, t in select key, value from jsonb_each_text(coalesce(p_tables, '{}'::jsonb)) loop
    if not app_allowed_table(t) then raise exception 'table not allowed: %', t; end if;
    execute format('select coalesce(jsonb_agg(jsonb_build_array(key, pos, data) order by pos, key), ''[]''::jsonb) from %I', t) into rows;
    out := out || jsonb_build_object(f, rows);
  end loop;
  return jsonb_build_object('version', d.version, 'meta', d.data, 'rows', out);
end $$;

-- Saves a document in one transaction.
-- p_version: the version that was read (NULL = the document is new, -1 = save anyway).
-- p_changes: [{"table": "users", "replace": false, "upserts": [[key, pos, data], ...], "deletes": [key, ...]}]
--   replace = true: rows of that table that are not in upserts are deleted (used for new documents).
-- Returns {"ok": true, "version": n} or {"ok": false, "conflict": true, "version": current}.
create or replace function save_document(p_name text, p_version bigint, p_meta jsonb, p_changes jsonb default '[]'::jsonb) returns jsonb language plpgsql as $$
declare cur bigint; ch jsonb; t text; nv bigint;
begin
  perform pg_advisory_xact_lock(hashtext('minah-doc:' || p_name));
  select version into cur from documents where name = p_name;
  if p_version is distinct from -1 and cur is distinct from p_version then
    return jsonb_build_object('ok', false, 'conflict', true, 'version', cur);
  end if;
  for ch in select value from jsonb_array_elements(coalesce(p_changes, '[]'::jsonb)) loop
    t := ch->>'table';
    if not app_allowed_table(t) then raise exception 'table not allowed: %', t; end if;
    if coalesce((ch->>'replace')::boolean, false) then
      execute format('delete from %I where not (key = any($1))', t)
        using array(select x->>0 from jsonb_array_elements(coalesce(ch->'upserts', '[]'::jsonb)) x);
    end if;
    execute format('insert into %I as r (key, pos, data, updated_at)
        select x->>0, (x->>1)::double precision, x->2, now() from jsonb_array_elements($1) x
        on conflict (key) do update set pos = excluded.pos, data = excluded.data, updated_at = now()
        where r.data is distinct from excluded.data or r.pos is distinct from excluded.pos', t)
      using coalesce(ch->'upserts', '[]'::jsonb);
    execute format('delete from %I where key = any($1)', t)
      using array(select jsonb_array_elements_text(coalesce(ch->'deletes', '[]'::jsonb)));
  end loop;
  insert into documents as d (name, data, version, updated_at) values (p_name, coalesce(p_meta, '{}'::jsonb), 1, now())
    on conflict (name) do update set data = excluded.data, version = d.version + 1, updated_at = now()
    returning version into nv;
  return jsonb_build_object('ok', true, 'version', nv);
end $$;

-- Giveaway entries: one per person per giveaway (a second try keeps the first entry).
create or replace function gw_enter(p_giveaway text, p_user bigint, p_entry jsonb) returns jsonb language plpgsql as $$
declare existing jsonb;
begin
  insert into giveaway_entries (giveaway_id, user_id, data) values (p_giveaway, p_user, p_entry) on conflict do nothing;
  if found then return jsonb_build_object('created', true, 'entry', p_entry); end if;
  select data into existing from giveaway_entries where giveaway_id = p_giveaway and user_id = p_user;
  return jsonb_build_object('created', false, 'entry', existing);
end $$;
create or replace function gw_get(p_giveaway text, p_user bigint) returns jsonb language sql stable as $$
  select data from giveaway_entries where giveaway_id = p_giveaway and user_id = p_user
$$;
create or replace function gw_count(p_giveaway text) returns bigint language sql stable as $$
  select count(*) from giveaway_entries where giveaway_id = p_giveaway
$$;
create or replace function gw_entries(p_giveaway text) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(data order by at, user_id), '[]'::jsonb) from giveaway_entries where giveaway_id = p_giveaway
$$;

-- Health check for the site's "connection check" button and scripts/check-supabase.js.
-- Returns counts and settings only (never any row data), so it is safe to show to the owner.
-- Bump the number below when this file changes in a way the website depends on.
create or replace function app_status() returns jsonb language plpgsql stable as $$
declare
  t text; n bigint; counts jsonb := '{}'::jsonb; rls jsonb := '{}'::jsonb; open_to_browser text[] := '{}';
  tabs text[] := array['documents','users','admins','audit_log','messages','ratings','team_applications',
    'volunteer_certificates','moe_requests','push_subscriptions','scholarships','announcements','giveaway_entries'];
begin
  foreach t in array tabs loop
    if to_regclass(t) is null then counts := counts || jsonb_build_object(t, null); continue; end if;
    execute format('select count(*) from %I', t) into n;
    counts := counts || jsonb_build_object(t, n);
    rls := rls || jsonb_build_object(t, (select relrowsecurity from pg_class where oid = to_regclass(t)));
    if exists (select 1 from pg_roles where rolname = 'anon') and has_table_privilege('anon', t, 'select') then open_to_browser := open_to_browser || t; end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') and has_table_privilege('authenticated', t, 'select') then open_to_browser := open_to_browser || t; end if;
  end loop;
  return jsonb_build_object(
    'schema_version', 1,
    'tables', counts,
    'rls', rls,
    'open_to_browser', to_jsonb(open_to_browser),
    'documents', coalesce((select jsonb_object_agg(name, version) from documents), '{}'::jsonb),
    'giveaways', coalesce((select jsonb_object_agg(giveaway_id, c) from (select giveaway_id, count(*) c from giveaway_entries group by 1) g), '{}'::jsonb)
  );
end $$;

-- Only the server's secret key may call the functions.
do $$
declare f text;
begin
  foreach f in array array['doc_version(text)','load_document(text, jsonb)','save_document(text, bigint, jsonb, jsonb)',
    'gw_enter(text, bigint, jsonb)','gw_get(text, bigint)','gw_count(text)','gw_entries(text)','app_status()'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function %s from authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
