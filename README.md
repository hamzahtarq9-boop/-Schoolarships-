# Tawjihi Scholarships Platform

A full-stack scholarship platform for Palestinian students (Palestine + diaspora).

- **Frontend:** React (Vite) + Tailwind CSS + Framer Motion + Lucide icons, full RTL Arabic support with an EN toggle, glassmorphism + glow design.
- **Backend:** Spring Boot 3 (Java 17) REST API, Spring Security + JWT, JPA/Hibernate, PostgreSQL (H2 for zero-setup local dev).

## Folder structure

```
scholarship-platform/
├── frontend/                  # React app (Vite)
│   ├── src/
│   │   ├── api/client.js      # Axios instance + API calls
│   │   ├── components/        # Navbar, Footer, Cards, GlowBackground, StatsCounter
│   │   ├── context/LangContext.jsx  # RTL/i18n
│   │   ├── hooks/useScholarships.js
│   │   ├── pages/              # Home, Scholarships, ScholarshipDetail, Announcements, About, Contact
│   │   └── pages/admin/        # Login, Dashboard (protected CRUD UI)
│   └── Dockerfile
└── backend/                   # Spring Boot API
    └── src/main/java/pl/tawjihi/scholarships/
        ├── entity/             # Scholarship, Announcement, ContactMessage, AdminUser
        ├── repository/         # Spring Data JPA repos
        ├── service / service/impl
        ├── controller/         # REST controllers
        ├── security/           # JWT filter + service
        ├── config/             # Security, CORS, data seeder
        └── dto/, exception/
```

## Live website on Vercel — `web/`

The production site runs on **Vercel** from the `web/` folder: fast, always on, free hosting.

- `web/public/`: the website (HTML/CSS/JS, logo).
- `web/api/index.js`: the API (scholarships, news, contact, admin login), one Vercel function.
- Data is stored as JSON in a **private Vercel Blob store** (`tawjihi-channel-data`). No database server to maintain.
- Vercel env vars: `BLOB_READ_WRITE_TOKEN` (set automatically by the Blob store), `BLOB_WRITES` (see below), `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` (used only when the admin account is first created; change the password later from the dashboard).
- Admin panel: `/#/admin`.
- **Blob quota switch (`BLOB_WRITES`)**: the Hobby plan allows 2,000 Blob Advanced Operations a month (put / copy / list, and browsing the store in the Vercel dashboard). If it runs out, Blob is blocked for 30 days, so writes are **paused by default**:
  - `BLOB_WRITES=off` (default, also when not set): nothing is written or listed on Blob. The site keeps reading (memory cache, `BLOB_CACHE_SECONDS`, default 300). Scholarships/news added in `lib/imports.js` still appear (added in memory with fixed ids). Sign-up, favourites, contact form, volunteer form, ratings, certificate requests and admin edits answer "الحفظ متوقف مؤقتاً". Translation cache, activity log and admin last-login are kept in memory only. Import notifications wait.
  - `BLOB_WRITES=essential`: saves a person asks for work again; automatic saves stay in memory.
  - `BLOB_WRITES=on`: everything as before (giveaway entry listing included).
  - To change it: Vercel > tawjihi-scholarships > Settings > Environment Variables, set `BLOB_WRITES`, then Redeploy.
  - If Blob cannot be reached, reads fall back to the last copy in memory, then `web/data/<name>.json`, then starter content; `/api/health` shows `storage`.
  - Moving to a database (e.g. Supabase) or static files later: add a backend in `web/lib/store.js` with `read`/`write` (see the comment at the top), or set `STORE_BACKEND=static` with JSON files in `web/data/`.
- **Supabase database (`STORE_BACKEND=supabase`)**: the long-term fix for the Blob limit. Tables: `web/supabase/schema.sql`; code: `web/lib/supabase.js`; moving the old data: owner dashboard > 📜 activity log > 🗄️ (or `web/scripts/migrate-to-supabase.js`). Step by step (Arabic): `web/supabase/README.md`. Env vars: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `STORE_BACKEND=supabase` (keep `BLOB_READ_WRITE_TOKEN` until the move is done). Checks that never print a key: owner dashboard button 🩺 (`GET /api/dbcheck`), `web/supabase/verify.sql`, and `npm run check:supabase` (`--compare` to compare with Blob).
- Local preview: `cd web && npm install && node dev-server.js` (data kept in `web/.local-data`, admin password `admin12345`).

The Spring Boot code under `src/` is the earlier version of the API and is no longer deployed.

## Website (الموقع) — Spring Boot version

The website lives in `src/main/resources/static/` and is served by the same Spring Boot app, so the site, the API (`/api`) and the admin panel (`/#/admin`) all share one URL. No separate frontend deploy is needed.

- Pages: home, scholarships (filters + sorting), scholarship detail, news, about, contact.
- Admin (`/#/admin`): add/edit/delete scholarships and news, read contact messages, change password.
- Settings (site name, Telegram link): `src/main/resources/static/config.js`.
- Admin account: created from the `ADMIN_USERNAME` / `ADMIN_PASSWORD` env vars. A password changed from the dashboard is kept across restarts.
- On an empty database, a few well-known scholarships are added as starter content (`ContentSeeder`).

## Run locally

### 1. Backend (Spring Boot)

Zero-setup mode (in-memory H2, no Postgres needed):

```bash
cd backend
mvn spring-boot:run
```

The API starts on `http://localhost:8080`, seeds a default admin account:
- username: `admin`
- password: `ChangeMe123!`

**Change this password (or the seeding logic) before any real deployment.**

To use real PostgreSQL locally instead of H2, install Postgres, create a database `tawjihi`, then run:

```bash
SPRING_PROFILES_ACTIVE=prod \
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/tawjihi \
SPRING_DATASOURCE_USERNAME=postgres \
SPRING_DATASOURCE_PASSWORD=postgres \
mvn spring-boot:run
```

### 2. Frontend (React)

```bash
cd frontend
cp .env.example .env       # adjust VITE_API_BASE_URL if needed
npm install
npm run dev
```

Opens on `http://localhost:5173`. The UI works even before the backend is reachable (it falls back to sample data), so you can preview the design immediately.

## API summary

| Method | Endpoint                    | Auth        |
|--------|------------------------------|-------------|
| GET    | /api/scholarships             | public      |
| GET    | /api/scholarships/{id}        | public      |
| POST   | /api/scholarships              | JWT (admin) |
| PUT    | /api/scholarships/{id}        | JWT (admin) |
| DELETE | /api/scholarships/{id}        | JWT (admin) |
| GET    | /api/announcements              | public      |
| POST   | /api/announcements              | JWT (admin) |
| PUT    | /api/announcements/{id}        | JWT (admin) |
| DELETE | /api/announcements/{id}        | JWT (admin) |
| POST   | /api/contact                    | public      |
| POST   | /api/auth/login                 | public      |

## Deployment (free-tier friendly)

### Frontend → Vercel
1. Push this repo to GitHub.
2. In Vercel: "New Project" → import the repo → set **Root Directory** to `frontend`.
3. Framework preset: Vite. Build command `npm run build`, output `dist` (auto-detected).
4. Add env var `VITE_API_BASE_URL` = your deployed backend URL + `/api` (e.g. `https://your-api.onrender.com/api`).
5. Deploy.

### Backend + PostgreSQL → Render (or Railway)
**Render:**
1. Create a **PostgreSQL** instance on Render — copy its internal connection details.
2. Create a **Web Service** from the same GitHub repo, **Root Directory** `backend`, environment "Docker" (it will use the included `Dockerfile`).
3. Set environment variables:
   - `SPRING_PROFILES_ACTIVE=prod`
   - `SPRING_DATASOURCE_URL=jdbc:postgresql://<render-postgres-host>:5432/<db>`
   - `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
   - `JWT_SECRET` — a long random string
   - `CORS_ALLOWED_ORIGINS` — your Vercel URL (e.g. `https://tawjihi-scholarships.vercel.app`)
4. Deploy. Render builds the Dockerfile and exposes the service on the `PORT` it assigns (already wired via `server.port: ${PORT:8080}`).

**Railway** works the same way: provision a Postgres plugin, deploy the `backend` folder as a service (it detects the Dockerfile), and set the same environment variables.

### After first deploy
- Log into `/admin` with the seeded admin account, then rotate the password (there's no self-service "change password" UI yet — update it directly via a DB update with a new BCrypt hash, or extend `AuthController`).
- Start adding real scholarships and announcements from the dashboard.

## Notes & next steps
- The frontend gracefully falls back to sample data if the API is unreachable, so the UI is demoable standalone.
- `ddl-auto: update` auto-creates tables on boot for convenience; for a production-grade setup, swap to Flyway/Liquibase migrations before going live with real user data.
- Image uploads currently take a URL string (`imageUrl`) — wire up S3/Cloudinary if you want direct upload from the admin dashboard.
