# CampusConnect (Advanced Full-Stack, Free & Self-Hosted)

CampusConnect is a dynamic campus management portal for **Admin, HOD, Teacher, Faculty, and Student** roles.  
This version has been upgraded to cover a broad, no-payment roadmap using **free/open-source tools** and **self-hosted/local deployment** options.

## 1) What’s Implemented (Roadmap Coverage)

### 1. Security & Correctness
- **RBAC + ownership checks** on collection/domain APIs (role-aware access and student ownership for relevant records/documents/progress)
- **Auth improvements:** JWT access tokens + refresh tokens, refresh endpoint, logout/revocation, bcrypt password hashing
- **Input validation:** Zod validation on key auth/admin/workflow payloads (extensible to all domains)
- **Secure uploads:** MIME allow-list, file size limits, sanitized filenames, **protected download route** (`/api/uploads/:filename`) with auth/ownership checks
- **Security middleware:** Helmet, CORS configuration, API/auth rate limiting
- **Audit logging:** `audit_log` (actor, role, action, entity, details, IP, request ID, timestamp) + activity log
- **Config management:** `.env`-based configuration via `src/config/env.js` (`.env.example` provided)

### 2. Data, Integrity & Performance
- **Migrations/init hardening:** idempotent table creation, column backfills for existing DBs, migration tracking table
- **Integrity/performance:** indexes on common query paths, WAL mode, transactions-friendly patterns, soft-delete columns (`deleted_at`) on core tables
- **Pagination/filter/sort:** `GET /api/collections/:name` supports `page`, `limit`, `q`, filters, `sort`, `order` (backward-compatible array response when `limit` not provided)
- **History/soft deletes:** `status_history`, soft deletes for core collections, correction/transaction records
- **Caching:** client-side cache + SSE-driven refresh; server emits real-time events
- **Backup/restore (local):** `scripts/backup.js`, `scripts/restore.js`, admin backup APIs

### 3. Real-Time & Workflow Enhancements (Free/Self-Hosted)
- **Real-time:** SSE endpoint (`/api/events/stream`) for notifications/data-change events; frontend connects and refreshes/toasts on events (polling fallback retained)
- **In-app notifications:** SQLite-backed notification center (`/api/notifications`, mark-read)
- **Attendance workflows:** correction request/review endpoints, session/correction fields
- **Placement workflows:** application status history, review/interview/eligibility fields, document verification metadata endpoint
- **Library workflows:** issue/return transaction logs and in-app due-soon reminders (local interval job)
- **Background jobs (local):** in-process scheduled reminder job (no external queue/service)

### 4. Testing, Documentation & Quality (Free/Open-Source)
- **Tests:** Jest config and smoke tests (`tests/unit`, `tests/api` with optional `BASE_URL`)
- **API docs:** Swagger UI at `/api-docs` and `docs/openapi.json`
- **Quality tools:** ESLint + Prettier configs
- **Local CI-style scripts:** `npm run lint`, `npm run format`, `npm test`, `npm run check`, `npm run migrate`, backup/restore scripts
- **Logging/observability:** structured JSON logs (console + `logs/app.log`), request IDs, centralized error handler
- **Health checks:** `/health`, `/ready`

### 4.1 Extended Campus Modules (Implemented)
- **Timetable:** department/course/semester-scoped slots; Admin/HOD/Teacher manage, everyone views their scope.
- **Exams & Results:** exam scheduling, bulk mark entry, publish/unpublish, printable grade cards with student picker for staff.
- **Leave workflow:** staff/student submission, HOD/Admin review with status history and notifications.
- **Fee management:** Admin-managed fee records, student fee summary and payment history with receipts.
- **Messaging:** direct, role, department and campus-wide internal messages with read tracking and notifications.
- **Document Vault:** protected uploads/downloads, owner scoping, verification workflow and status history.
- **Event RSVP & Attendance:** student RSVPs, check-in/undo check-in and attendance reporting for staff.
- **Power-based API authorization:** the new power IDs in `src/config/permissions.js` are enforced on collection CRUD and workflow endpoints alongside role/ownership/department checks.

### 5. Frontend, UX & Accessibility (Free/Open-Source)
- **Improvements implemented:** password visibility toggles, token-refresh-aware API client, protected file link handling, SSE real-time client hookup, improved fetch/error handling patterns
- **PWA:** `manifest.webmanifest` + `sw.js` app-shell caching registration
- **UI/UX:** responsive existing UI retained and enhanced incrementally; module views continue to support role-based workflows
- **Further refactor path prepared:** modular backend/frontend structure and APIs enable continued componentization/state/form/chart/a11y enhancements (all feasible with free OSS libraries)

### 6. DevOps & Deployment (Free/Self-Hosted)
- **Full-stack Docker:** Node/Express container (`Dockerfile`) with healthcheck and persistent volumes
- **Compose:** `docker-compose.yml` for app + volumes (DB data, uploads, backups, logs), `.env` support
- **Reverse proxy option:** `docker/nginx.conf` example for self-hosted Nginx proxy
- **Reproducible/self-hosted ops:** lockfile, env config, setup scripts, local backup/restore procedures
- **CI/CD:** existing GitHub Actions workflow remains in repo; local check scripts provided for no-paid-service validation

### 7. Scalability-Ready & Extensibility (Free/Open-Source Path)
- **DB portability:** SQLite now, config/docs prepared for self-hosted PostgreSQL migration path
- **Modularization:** `src/config`, `src/middleware`, `src/services`, `src/utils` introduced
- **Storage abstraction:** local storage provider module for uploads/URLs
- **Reporting/exports:** CSV/JSON export endpoint (`/api/reports/export/:name`)
- **Docs:** `docs/ARCHITECTURE.md`, `docs/ERD.md`, `docs/openapi.json`, existing docs in `docs/`

> Note: This is a large roadmap delivered as a substantial integrated upgrade in a single codebase pass. Some areas (e.g. full domain-specific validation for every field, complete UI component refactor, exhaustive test coverage, full PostgreSQL adapter runtime) are **foundation-complete and extensible** and can be iteratively deepened without paid services.

## 2) Quick Start — ONE COMMAND

### Prerequisites
- Node.js 18+ (Node 20 recommended)
- npm

### Run the whole project with one command
From the `CampusConnect` folder, run:

```bash
npm start
```

That is the **only command you need**. `npm start` (via `scripts/run.js`) automatically:
1. installs dependencies if missing (`npm install`)
2. builds the project (`dist/` + minified assets)
3. starts the server (which serves `dist/`)

Shortcuts:
- **Windows:** double-click `START.bat` in the `CampusConnect` folder.
- **macOS/Linux:** run `bash start.sh` from the `CampusConnect` folder.

Open: **http://localhost:3000**  
Also available: `/health`, `/ready`, `/api-docs`

### Automated development (optional, changes auto-applied)
```bash
npm run dev
```
Automated workflow:
- watches source files and rebuilds `dist/` on change (`build --watch`)
- auto-restarts backend on server/code changes (nodemon)
- auto-reloads browser via BrowserSync proxy at **http://localhost:3001** (when available)

### Demo Credentials
- Admin: `admin` / `admin123`
- HOD: `HOD001` / `hod123`
- Teacher: `TCH001` / `teacher123`
- Faculty: `FAC001` / `faculty123`
- Student: `STU2024001` / `student123`

## 3) Configuration (`.env`)
See `.env.example` for all options (port, JWT secrets/expiry, DB/upload paths, CORS, rate limits, SSE/swagger toggles, PostgreSQL placeholders). Create it if needed: `cp .env.example .env` (Windows: `copy .env.example .env`).

## 4) Useful Scripts (all optional except `npm start`)
- `npm start` - **the only required command**: install (if needed) + NPM build + run whole project
- `npm run dev` - *optional*: automated dev mode (build watch + auto-restart + browser reload)
- `npm run build` - *optional*: build only (output `dist/`)
- `npm run build:watch` - *optional*: rebuild on changes
- `npm run serve` - *optional*: run server only (no bootstrap/build)
- `npm run migrate` - *optional*: apply init/migrations/backfills
- `npm run lint` / `npm run format` / `npm run format:check` - *optional*
- `npm test` / `npm run check` - *optional*
- `npm run backup` / `npm run restore -- <backup-file>` - *optional*
- `npm run health` - *optional*: check local `/health`

## 5) Key API Endpoints
- `GET /health`, `GET /ready`
- `GET /api-docs` (Swagger UI, if enabled)
- Auth: `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
- Collections: `GET/POST /api/collections/:name`, `GET/PUT/DELETE /api/collections/:name/:id`
- Real-time/notifications: `GET /api/events/stream`, `GET /api/notifications`, `POST /api/notifications/:id/read`
- Uploads/docs: `POST/GET /api/applications/:id/documents`, `GET /api/uploads/:filename` (protected)
- Progress: `POST /api/student-progress`, `GET /api/students/:id/progress`
- Workflows: `GET /api/applications/:id/history`, attendance corrections endpoints, library transaction endpoints
- Extended modules: `POST /api/exams/:id/results`, `GET /api/results/grade-card/:studentId`, `POST /api/results/:id/publish`
- Leave/fees/messages: `POST /api/leave/:id/review`, `POST /api/fees/:id/pay`, `GET /api/fees/summary/:studentId`, `POST /api/messages/send`, `POST /api/messages/:id/read`
- Vault/events: `POST /api/documents`, `GET /api/documents/:id/download`, `POST /api/documents/:id/verify`, `DELETE /api/documents/:id`, `POST /api/events/:id/rsvp`, `POST /api/rsvps/:id/checkin`
- Collections: `timetable_slots`, `exams`, `exam_results`, `leave_requests`, `fee_records`, `messages`, `document_vault`, `event_rsvps`
- Reports/admin: `GET /api/reports/export/:name`, `POST /api/admin/backup`, `GET /api/admin/backups`

## 6) Docker (Self-Hosted)
```bash
cd CampusConnect
copy .env.example .env   # or cp
docker compose up --build
```
App: http://localhost:3000 (with persisted volumes for data/uploads/backups/logs)

## 7) Data, Uploads & Backups
- SQLite DB: `campusconnect.db` (or `DB_PATH`)
- Uploads: `uploads/` (or `UPLOAD_DIR`) served via protected API routes
- Backups: `backups/` and admin API/script support
- Full reseed (dev): stop server, delete DB file, restart server

## 8) Project Docs
- `docs/architecture.md` - architecture and roadmap mapping
- `docs/ERD.md` - logical data model
- `docs/openapi.json` - basic OpenAPI spec
- `docs/` - additional project/deployment/testing guides

## 9) Security Notes (Important)
- Change `JWT_SECRET` in `.env` before any non-local use
- Demo credentials are for local/demo only; rotate/reset for real deployments
- Run behind HTTPS and hardened reverse proxy in production-like environments
- Review and extend validation/RBAC policies per your institution's requirements
