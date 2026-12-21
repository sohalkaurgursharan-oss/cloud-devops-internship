# CampusConnect Architecture (Free, Self-Hosted)

## Overview
CampusConnect is a full-stack campus management portal built with:
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (modular `assets/js/*`), PWA manifest + service worker shell caching
- **Backend:** Node.js + Express (REST APIs, JWT auth, RBAC, validation, SSE real-time events)
- **Database:** SQLite (WAL mode, migrations/column backfills on init, indexes, soft-delete/history/audit tables)
- **Storage:** Local/self-hosted file storage abstraction (`uploads/`) with protected download routes
- **Deployment:** Local Node runtime or Docker/Compose with persistent volumes; optional Nginx reverse proxy

No paid services are required. All components use free/open-source tools and can run locally or on self-hosted infrastructure.

## Modules / Domains
- **Auth & Users:** Login, JWT access/refresh tokens, logout/revocation, RBAC, admin user provisioning
- **Core Records:** Students, teachers, faculty, departments, courses
- **Academic Ops:** Attendance (including correction workflow), student progress updates
- **Library:** Book catalogue/inventory, issue/return status, transaction logs, due reminders (in-app notifications)
- **Placements:** Opportunities, applications, status pipeline/history, interview/review fields, document uploads & verification metadata
- **Communication:** Notices, internal messages, and events (including RSVP/attendance tracking)
- **Extended Academics & Ops:** Timetable, exams/results, leave workflow, fee management, document vault
- **Cross-cutting:** Audit log, activity log, notifications, SSE event stream, reports/exports, backups, health/readiness

## Request Flow
1. Client authenticates via `/api/auth/login` and receives access + refresh tokens.
2. Client calls protected APIs with `Authorization: Bearer <token>`.
3. Middleware chain: request ID -> security headers (Helmet) -> CORS -> rate limiting -> auth/RBAC -> validation/handlers.
4. Business logic reads/writes SQLite via DB helpers/services, records audit/status history, creates notifications, and emits SSE events.
5. Central error handler returns structured JSON errors with request IDs; logger writes structured logs to console and `logs/app.log`.

## Security & Correctness (Implemented)
- RBAC/ownership checks on collection and domain endpoints (role + record ownership + department scope where applicable)
- Power-based authorization for extended modules: power IDs in `src/config/permissions.js` are enforced by collection/workflow APIs
- Short-lived access tokens + refresh token storage/revocation + logout endpoint
- Password hashing with bcrypt; configurable JWT secret/expiry via `.env`
- Input validation with Zod on key auth/admin/workflow endpoints
- Helmet, CORS config, API/auth rate limiting
- Protected upload downloads (`/api/uploads/:filename` requires auth + ownership checks)
- Upload constraints: size limit, MIME allow-list, sanitized generated filenames
- Audit logging (`audit_log`) and activity logging for sensitive actions

## Data, Integrity & Performance (Implemented)
- Schema initialization with idempotent table/column/index creation and migration tracking table
- Indexes for common query paths (students/attendance/applications/books/notifications/logs/history)
- Soft-delete fields (`deleted_at`) on core collections; delete API performs soft delete
- Status history table for application status transitions
- Pagination/filter/sort support on `GET /api/collections/:name` (`page`, `limit`, `q`, filters, `sort`, `order`)
- In-process local cache-lite behavior on client; server-side event emission for freshness
- Local backup/restore scripts and admin backup API (`/api/admin/backup`, `/api/admin/backups`)

## Real-Time & Workflows (Implemented)
- SSE stream: `GET /api/events/stream` (auth required) for real-time notifications/data-change events
- In-app notifications stored in SQLite with user/role targeting and read state
- Application workflow enhancements: status history, review/interview/eligibility fields, document verification metadata
- Library workflow enhancements: transaction logging and due-soon reminder job (in-process interval)
- Attendance workflow enhancements: correction request/approval endpoints and status application
- Local background job: periodic due-reminder notification generation (no external queue/service)

## Quality, Docs & Ops (Implemented)
- OpenAPI/Swagger UI at `/api-docs` (basic spec) and health/readiness endpoints (`/health`, `/ready`)
- ESLint + Prettier configs, npm scripts for lint/format/test/check/backup/restore/migrate
- Jest config and smoke tests (`tests/unit`, `tests/api` with optional BASE_URL)
- Structured logger (JSON logs to console and file), request IDs in errors/log context
- Full-stack Dockerfile and docker-compose with persistent volumes for DB/uploads/backups/logs
- `.env.example` for environment separation and configuration

## Extensibility & Scalability Path (Free)
- `DATABASE_CLIENT` config placeholder and portable schema patterns for future self-hosted PostgreSQL adoption
- Storage abstraction module for local file operations/URLs (swappable to other self-hosted storage)
- Modular `src/` directories (`config`, `middleware`, `services`, `utils`) for incremental domain extraction
- Export/report endpoint (`/api/reports/export/:name`) for CSV/JSON (admin/faculty)
- Documentation and ERD maintained for onboarding and future modules (alumni, advanced analytics); exams, fees and timetable are now implemented

## Known Limitations / Next Iterations
- Generic collection validation is partial; domain-specific schemas can be expanded per entity
- Some legacy frontend flows remain optimistic/client-driven; further server-authoritative refactors recommended
- SQLite is ideal for local/self-hosted single-node use; migrate to self-hosted PostgreSQL for multi-instance scale
- Service worker caches app shell only; offline data sync/conflict resolution not yet implemented
