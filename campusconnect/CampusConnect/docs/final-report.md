# CampusConnect — Final Detailed Project Report

> **Report type:** 60-page, export-ready Markdown report with Mermaid charts  
> **Project:** CampusConnect — Full-Stack, Free and Self-Hosted Smart Campus Management Portal  
> **Version documented:** `package.json` version `2.1.0`  
> **Important:** Page breaks are suggested boundaries. Final page numbers depend on the font, margins, and export tool. Mermaid blocks render in Markdown viewers that support Mermaid; otherwise export them with a Mermaid renderer and paste the images.

---

<!-- PAGE 01 -->

## 1. Cover Page

**Project Name:** CampusConnect

**Project Title:** *Design and Implementation of CampusConnect: A Full-Stack, Free and Self-Hosted Smart Campus Management Portal Using Node.js, Express, SQLite, Docker and DevOps Automation*

**Submitted by:** [Student Name]  
**Roll No / Register No:** [Roll Number]  
**Department:** [Department Name]  
**Institution:** [College/University Name]  

**Guided by:** [Faculty/Guide Name]  
**Training / Subject:** DevOps and Cloud Computing  
**Academic Year:** [Year]  
**Project Duration:** Approximately 30 days (illustrative schedule in Chapter 55)  

**Repository / Workspace:** Local project folder `CampusConnect`  
**Local Application URL:** `http://localhost:3000`  
**API Documentation:** `http://localhost:3000/api-docs`  
**Health Endpoint:** `http://localhost:3000/health`  

> This report describes the **current server-backed application**: Node.js + Express REST APIs, SQLite persistence, JWT/bcrypt authentication, role-based authorization, protected uploads, real-time SSE events, Docker/Compose packaging, and GitHub Actions automation. It deliberately does **not** describe the older static JSON/LocalStorage-only demo as the current system.

<div style="page-break-after: always;"></div>

<!-- PAGE 02 -->

## 2. Certificate Placeholder

> **CERTIFICATE**
>
> This is to certify that the project entitled **"Design and Implementation of CampusConnect: A Full-Stack, Free and Self-Hosted Smart Campus Management Portal Using Node.js, Express, SQLite, Docker and DevOps Automation"**, submitted by **[Student Name]** in partial fulfillment of the requirements for the **[Course / Training Name]**, is a bonafide record of work carried out under my supervision and guidance.
>
> The project demonstrates the design and implementation of a role-based campus portal with Admin, HOD, Teacher, Faculty and Student workflows, a REST API backed by SQLite, secure authentication and authorization, containerised deployment using Docker and Docker Compose, and Continuous Integration / Continuous Delivery concepts using GitHub Actions.

**Guide / Faculty Signature:** ____________________  
**Head of Department Signature:** ______________  
**External Examiner Signature:** _______________  
**Date:** ____________________  
**Place:** ___________________  

<div style="page-break-after: always;"></div>

<!-- PAGE 03 -->

## 3. Acknowledgement

I would like to express my sincere gratitude to my project guide **[Guide Name]**, the faculty members of **[Department Name]**, and **[Institution Name]** for providing the opportunity, guidance and infrastructure required to complete this project. Their continuous encouragement helped me convert a campus-management idea into a working full-stack application with meaningful role-specific workflows.

I also thank my classmates and peers for their suggestions during requirement analysis, interface review, testing and documentation. Their feedback was especially useful while refining the sidebar behaviour, role differentiation between Teacher and Faculty, and the handling of published/unpublished academic records.

I acknowledge the availability of free and open-source technologies that made this project possible without paid services: **Node.js, Express, SQLite, Vanilla JavaScript, bcryptjs, jsonwebtoken, Zod, Jest, ESLint, Prettier, esbuild, Docker, Docker Compose, Nginx concepts, Git, GitHub and GitHub Actions**. These tools allowed the project to be developed, tested, documented and packaged for self-hosted deployment.

Finally, I thank the open-source community for the documentation and examples that supported the implementation of secure REST APIs, container health checks, CI/CD pipelines and system design documentation.

<div style="page-break-after: always;"></div>

<!-- PAGE 04 -->

## 4. Abstract

CampusConnect is a centralized web portal designed to reduce fragmentation in everyday academic and administrative activities. It supports five distinct roles — **Admin, HOD, Teacher, Faculty and Student** — and provides role-appropriate views and powers. The current implementation is a **full-stack application**: a responsive Vanilla JavaScript frontend communicates with a Node.js/Express REST API, which persists data in SQLite and enforces authentication, authorization, validation, auditing and real-time notifications.

The portal covers core campus functions such as student records, department and course management, attendance with correction workflows, library catalogue and transactions, placement opportunities and applications, notices, events, assignments, admissions, recruitment, ID cards, joining letters and salary visibility. It also implements extended modules: **timetable slots, examinations and results, leave requests, fee records, internal messages, a document vault, and event RSVP/attendance tracking**. Each module is backed by persistent tables and protected by role powers, ownership checks and department scoping where applicable.

From a DevOps and cloud-computing perspective, the project is **DevOps-ready and cloud-oriented**, but it is **not presented as a live production cloud deployment**. It includes a full-stack Dockerfile, Docker Compose configuration with persistent volumes, health checks, environment-based configuration, local backup/restore scripts, and a GitHub Actions workflow for validation, Docker image publishing and static artifact deployment. The report clearly distinguishes what is implemented locally from what is future work, such as production AWS/ECS deployment, PostgreSQL migration and automated end-to-end UI testing.

The outcome is a maintainable, free, self-hosted campus portal that demonstrates both software engineering and DevOps practices: modular frontend code, REST APIs, RBAC, SQLite migrations/indexes, SSE notifications, protected file handling, structured logs, automated tests, container packaging and CI/CD concepts.

<div style="page-break-after: always;"></div>

<!-- PAGE 05 -->

## 5. Executive Summary

### 5.1 What Was Built

CampusConnect was upgraded from a demonstration-style idea into an integrated server-backed portal. The authoritative runtime is:

```text
Browser (HTML/CSS/Vanilla JS)
        ↓ HTTPS/HTTP + JSON
Node.js 20 + Express REST API
        ↓
SQLite database (WAL, indexes, migrations, soft deletes, audit/history)
        ↓
Local/self-hosted uploads, backups and logs
```

The application is started with a single command:

```bash
npm start
```

`npm start` calls `scripts/run.js`, which installs dependencies if missing, runs `npm run build` to prepare `dist/`, and then starts `server.js`. The server prefers `dist/index.html` when a build exists and falls back to the project root otherwise.

### 5.2 Key Quantities

| Item | Current quantity / status |
|---|---:|
| Roles | 5 |
| Declared role powers | Admin 37, HOD 31, Teacher 26, Faculty 18, Student 20 |
| Frontend JavaScript modules | 25 |
| Extended module collections | 8 |
| Logical tables in `db.js` | 34 domain/system tables + 1 migration helper (`users_new`) |
| Index declarations | 40 |
| Automated test suites | 3 |
| Automated tests | 11 |
| Service worker cache | `campusconnect-shell-v6` |
| Local port | 3000 |

### 5.3 Principal Achievements

- Server-side JWT access tokens, refresh tokens, logout/revocation and bcrypt password hashing.
- Role and power-based API authorization with ownership and department scoping.
- Complete Admin, HOD, Teacher, Faculty and Student views, including Faculty differentiated from Teacher.
- Extended modules for timetable, exams/results, leave, fees, messaging, document vault and event attendance.
- Protected upload/download routes, Zod validation, Helmet, CORS and rate limiting.
- SSE real-time events plus SQLite-backed notifications and a polling fallback.
- Full-stack Docker image, Compose volumes, health checks and GitHub Actions workflow.

<div style="page-break-after: always;"></div>

<!-- PAGE 06 -->

## 6. Report Guide and Detailed Contents

This report is organized into **60 page-ready sections**. Each section ends with an HTML page-break marker so it can be exported to PDF or DOCX. Mermaid diagrams are embedded directly in the Markdown.

### How to Use This Report

1. Open `docs/final-report.md` in a Markdown editor that supports Mermaid, or export it with Pandoc plus a Mermaid plugin/renderer.
2. Replace bracketed placeholders such as **[Student Name]** and screenshot placeholders with your own details and real captures.
3. Keep the cloud-status statements accurate: the project demonstrates Docker, Compose and CI/CD; it does not claim a verified public production URL.
4. If your institution requires printed page numbers, add them after export rather than relying on the section markers in this source file.

### Detailed Contents

| Page | Section | Page | Section |
|---:|---|---:|---|
| 1 | Cover Page | 31 | Student Information and Profiles |
| 2 | Certificate | 32 | Attendance and Corrections |
| 3 | Acknowledgement | 33 | Library and Transactions |
| 4 | Abstract | 34 | Placements and Applications |
| 5 | Executive Summary | 35 | Notices, Events and RSVP |
| 6 | Report Guide and Contents | 36 | Assignments, Cards, Letters, Salary |
| 7 | List of Figures and Tables | 37 | Admissions and Recruitment |
| 8 | Acronyms and Definitions | 38 | Timetable Module |
| 9 | Introduction | 39 | Exams and Results |
| 10 | Problem Statement | 40 | Leave Management |
| 11 | Objectives | 41 | Fee Management |
| 12 | Scope of the Project | 42 | Messaging and Notifications |
| 13 | Existing System | 43 | Document Vault |
| 14 | Limitations of Existing System | 44 | Event Attendance |
| 15 | Proposed System | 45 | Dashboards and Reports |
| 16 | Advantages and Novelty | 46 | Logical Data Model / ERD |
| 17 | Stakeholders and Use Cases | 47 | Physical Schema and Indexes |
| 18 | Functional Requirements | 48 | API Design |
| 19 | Non-Functional Requirements | 49 | Security Architecture |
| 20 | Hardware and Software Requirements | 50 | Audit, History, Backup |
| 21 | Technology Stack | 51 | DevOps and Cloud Status |
| 22 | System Architecture | 52 | Docker and Compose |
| 23 | Request Lifecycle | 53 | CI/CD Pipeline |
| 24 | Role Model and Power Distribution | 54 | Testing Strategy and Results |
| 25 | Admin Capabilities | 55 | Implementation Timeline (Gantt) |
| 26 | HOD Capabilities | 56 | Screenshot Placeholders |
| 27 | Teacher Capabilities | 57 | Advantages, Limitations, Future |
| 28 | Faculty Capabilities | 58 | Conclusion |
| 29 | Student Capabilities | 59 | References and Appendix |
| 30 | Navigation and UX Behaviour | 60 | Viva Preparation Q&A |

<div style="page-break-after: always;"></div>

<!-- PAGE 07 -->

## 7. List of Figures and Tables

### 7.1 Figures / Charts

| Figure | Title | Type | Page |
|---|---|---|---:|
| Figure 2.1 | Layered architecture | Mermaid flowchart | 22 |
| Figure 2.2 | Authenticated request lifecycle | Mermaid sequence diagram | 23 |
| Figure 2.3 | Power distribution by role | Mermaid pie chart | 24 |
| Figure 2.4 | Declared powers per role | Mermaid bar chart | 24 |
| Figure 2.5 | Use-case relationships | Mermaid flowchart | 17 |
| Figure 3.1 | Logical entity relationships | Mermaid ERD | 46 |
| Figure 4.1 | Security control flow | Mermaid flowchart | 49 |
| Figure 5.1 | Container and volume layout | Mermaid flowchart | 52 |
| Figure 5.2 | CI/CD pipeline | Mermaid flowchart | 53 |
| Figure 5.3 | Test category distribution | Mermaid pie chart | 54 |
| Figure 5.4 | Automated test suites | Mermaid bar chart | 54 |
| Figure 5.5 | 30-day implementation timeline | Mermaid Gantt chart | 55 |
| Figure 6.1 | Strength / limitation / future map | Mermaid mindmap | 57 |

### 7.2 Key Tables

| Table | Title | Page |
|---|---|---:|
| Table 5.1 | Key quantities | 5 |
| Table 6.1 | Detailed contents | 6 |
| Table 18.1 | Functional requirements | 18 |
| Table 19.1 | Non-functional requirements | 19 |
| Table 20.1 | Hardware/software requirements | 20 |
| Table 21.1 | Technology stack | 21 |
| Table 24.1 | Role focus and power count | 24 |
| Table 28.1 | Teacher vs Faculty differentiation | 28 |
| Table 47.1 | Schema coverage by category | 47 |
| Table 48.1 | Representative API endpoints | 48 |
| Table 51.1 | DevOps/cloud status | 51 |
| Table 54.1 | Test summary | 54 |
| Table 56.1 | Screenshot placeholders | 56 |

<div style="page-break-after: always;"></div>

<!-- PAGE 08 -->

## 8. Acronyms and Definitions

| Term | Meaning in this report |
|---|---|
| API | Application Programming Interface. CampusConnect exposes REST-style HTTP APIs under `/api`. |
| RBAC | Role-Based Access Control. Access is determined by the authenticated user's role and powers. |
| JWT | JSON Web Token. A signed token used as a bearer credential for API requests. |
| bcrypt | Password hashing library used through `bcryptjs`. |
| SSE | Server-Sent Events. One-way real-time stream from server to browser at `/api/events/stream`. |
| CRUD | Create, Read, Update and Delete operations. |
| ORM | Object-Relational Mapper. Not used; CampusConnect uses direct SQL helpers. |
| SQLite | Embedded SQL database used as the current persistent store. |
| WAL | Write-Ahead Logging, a SQLite journal mode that improves concurrent read/write behaviour. |
| MIME | Media type used to validate uploaded files. |
| CORS | Cross-Origin Resource Sharing configuration. |
| Helmet | Express middleware that sets security-related HTTP headers. |
| Zod | Runtime schema validation library. |
| REST | Representational State Transfer architectural style. |
| OpenAPI / Swagger | Machine-readable API specification and interactive documentation UI. |
| CI/CD | Continuous Integration and Continuous Delivery/Deployment. |
| Docker | Container platform used to package the Node application and dependencies. |
| Compose | Docker Compose tool for defining multi-volume local container setups. |
| GitHub Actions | Automation platform used for validation, image build/publish and artifact deployment jobs. |
| Pages | GitHub Pages static hosting. It cannot execute the Express/SQLite backend. |
| WSL | Windows Subsystem for Linux, optional for Linux-style commands on Windows. |
| Self-hosted | Running the application on infrastructure controlled by the institution/developer. |

<div style="page-break-after: always;"></div>

<!-- PAGE 09 -->

## 9. Introduction

Educational institutions manage a wide range of interconnected information: student enrolment, staff records, attendance, class schedules, examinations, assignments, library inventory, placement activities, notices, events, leave requests, fees and internal communication. In many colleges these activities are still handled through separate spreadsheets, paper registers, messaging groups and ad-hoc files. The result is duplicated data, delayed communication and limited visibility for administrators and students.

CampusConnect was developed as a college-level training project with two goals. First, it provides a functional campus portal where each role can perform meaningful work through a browser. Second, it demonstrates modern DevOps and cloud-oriented practices using only free and open-source tools: local Node.js runtime, SQLite persistence, Docker packaging, Compose volumes, health checks, GitHub Actions automation and self-hosted deployment concepts.

The current system is intentionally **full-stack**. The browser does not own the authoritative data; it calls server APIs. This distinction matters because it enables multi-user access, server-side authorization, centralized validation, protected file downloads and persistent records across devices. The older static artifact `CampusConnect-single-file.html` remains in the workspace as a legacy reference but is not the basis for the current report.

### 9.1 Need for the Project

A unified portal reduces the effort required to locate information and coordinate routine operations. It also gives institutions a realistic software engineering example: modular frontend files, REST endpoints, a relational schema, migration handling, tests, logs, backups and deployment automation.

<div style="page-break-after: always;"></div>

<!-- PAGE 10 -->

## 10. Problem Statement

The central problem is the absence of a single, role-aware platform for campus operations. Information about students, staff, attendance, exams, fees and documents is often scattered across disconnected systems. This creates several practical difficulties:

1. **Data fragmentation:** The same student or teacher details may exist in multiple registers and files.
2. **Manual delays:** Updating attendance, publishing results or tracking fee payments requires repeated manual entry.
3. **Weak access control:** Without server-side authorization, users may see or modify records outside their responsibility.
4. **Poor communication:** Notices, messages and event updates are spread across informal channels.
5. **Limited auditability:** It is hard to answer who changed a record, when, and from which request.
6. **Deployment complexity:** A college project must often demonstrate repeatable setup without paid infrastructure.

CampusConnect addresses these issues by providing a browser-based portal backed by a single Express API and SQLite database, with role/power checks, protected uploads, status history, notifications and containerised deployment. The project also provides a learning path for DevOps: source control, automated checks, image building, health checks and documented self-hosted deployment.

### 10.1 Problem Statement in One Paragraph

There is a need for a free, self-hostable, role-based campus management system that centralizes academic and administrative workflows, enforces server-side security, maintains persistent and auditable data, supports real-time communication, and demonstrates container and CI/CD practices without requiring paid cloud services.

<div style="page-break-after: always;"></div>

<!-- PAGE 11 -->

## 11. Objectives

### 11.1 Primary Objectives

1. To design and implement a centralized campus management portal named **CampusConnect**.
2. To provide distinct dashboards and navigation for **Admin, HOD, Teacher, Faculty and Student**.
3. To maintain a clear distinction between **Teacher** and **Faculty** roles; Faculty is support staff with read-only academic visibility and its own workflows.
4. To implement a Node.js/Express REST API with SQLite persistence, JWT authentication, bcrypt hashing and Zod validation.
5. To enforce RBAC, power-based checks, record ownership and department scoping on sensitive endpoints.
6. To implement functional modules for student records, attendance, library, placements, notices, events, assignments, admissions and recruitment.
7. To add extended modules for timetable, exams/results, leave, fees, messages, document vault and event attendance.
8. To support protected uploads, printable ID cards, joining letters and salary visibility according to role powers.
9. To provide real-time notifications using SSE and in-app notification records.
10. To demonstrate DevOps practices using Docker, Docker Compose, health checks, environment configuration, backup/restore and GitHub Actions.
11. To document architecture, ERD, API design, testing, deployment and future enhancements in a formal academic format.

### 11.2 Secondary / Learning Objectives

- Understand how a REST API differs from browser-only demo persistence.
- Understand how migrations and indexes affect reliability and performance.
- Understand how role powers are represented and enforced in code.
- Understand why static hosting cannot run a Node/Express/SQLite backend.
- Learn to separate implemented features, documented demonstrations and future architecture.

<div style="page-break-after: always;"></div>

<!-- PAGE 12 -->

## 12. Scope of the Project

### 12.1 In Scope

- Five-role web interface with server-backed data.
- Student, teacher, faculty, department and course records.
- Attendance records with correction requests and review.
- Library catalogue, issue/return transactions and due reminders.
- Internship/placement opportunities, applications, status history and document verification metadata.
- Notices, events, RSVP and event check-in/undo.
- Timetable slots, exams, bulk result entry, grade cards and publish/unpublish.
- Leave request submission/review, fee records/payment/summary and internal messaging.
- Document vault with protected upload/download and verification workflow.
- Admin user provisioning, CSV student import, backup APIs and system status.
- OpenAPI/Swagger documentation, health/readiness endpoints and structured logging.
- Docker, Compose, GitHub Actions and local backup/restore scripts.

### 12.2 Out of Scope

- Production billing/payment gateway integration; fee payment is recorded locally as a workflow.
- Payroll calculation engine; salary fields and visibility are supported, but full payroll is future work.
- Live public cloud deployment with a guaranteed URL.
- Paid third-party APIs and paid cloud infrastructure.
- Full PostgreSQL runtime adapter; `DATABASE_CLIENT` is currently a documented portability placeholder.
- Offline write synchronization and conflict resolution for the PWA shell.
- Exhaustive domain-specific validation for every possible field.

### 12.3 Scope Boundary Statement

The project is a working full-stack academic prototype suitable for local or self-hosted use and for demonstrating DevOps/cloud concepts. It is not represented as a certified production system for an entire university.

<div style="page-break-after: always;"></div>

<!-- PAGE 13 -->

## 13. Existing System

In a traditional campus setup, activities are commonly divided across several independent tools:

| Activity | Traditional approach | Typical consequence |
|---|---|---|
| Student records | Paper files or spreadsheets | Duplicate/outdated information |
| Attendance | Register books or separate sheets | Slow aggregation and correction |
| Library | Manual issue registers | Due-date tracking difficult |
| Placements | Emails or chat groups | Application status unclear |
| Notices | Physical boards or messages | No central archive |
| Events | Manual registration lists | Attendance reporting difficult |
| Fees | Office registers/receipts | Student cannot easily verify history |
| Documents | Scattered folders | Access control and verification weak |

In the earlier demonstration version of CampusConnect, data was loaded from JSON files and stored in browser LocalStorage. That approach was useful for a static UI demo but could not provide server-side security, multi-user consistency, protected downloads or centralized audit logs.

### 13.1 Transition from Legacy Demo to Current Build

The current codebase keeps the modular frontend style but moves authoritative state into SQLite through Express APIs. JSON seed files still support legacy/static compatibility, but current modules register tables and collection endpoints in `db.js`, `storage.js` and `server.js`.

<div style="page-break-after: always;"></div>

<!-- PAGE 14 -->

## 14. Limitations of the Existing System

1. **No single source of truth:** Different departments maintain separate versions of the same information.
2. **Weak authorization:** Without centralized role enforcement, users may gain access to modules not intended for them.
3. **No persistent audit trail:** Manual systems rarely record every create/update/delete with actor and request details.
4. **Slow reporting:** Summary generation requires manual compilation.
5. **Communication gaps:** Students and staff may miss notices or event updates.
6. **Unprotected files:** Documents stored in ordinary folders are difficult to secure per owner/role.
7. **Deployment inconsistency:** Running on one machine with manually copied files is difficult to reproduce.
8. **No automated validation:** Without CI checks, syntax errors or missing files can be discovered late.

These limitations motivate the proposed system: one portal, one API, one database, role-specific views, protected file handling, and repeatable deployment automation.

<div style="page-break-after: always;"></div>

<!-- PAGE 15 -->

## 15. Proposed System

CampusConnect proposes a browser-based portal with a server-backed architecture. Users authenticate with username, password and selected role. The server verifies credentials against the `users` table, issues a signed JWT access token plus refresh token, and returns role/public permissions. Subsequent API calls include `Authorization: Bearer <token>`.

```text
Login → JWT access/refresh tokens → Role views → Protected API calls → SQLite + audit + notifications
```

### 15.1 Main Capabilities of the Proposed System

- Centralized dashboards for all five roles.
- Server-enforced powers and ownership checks.
- CRUD APIs for collections plus specialized workflow endpoints.
- Status history for applications and workflow transitions.
- SSE notifications and notification center.
- Local file storage with protected download routes.
- Printable ID cards, joining letters and grade cards.
- Health/readiness endpoints and structured logs.
- Docker/Compose packaging and GitHub Actions validation.

### 15.2 Design Principle

The frontend presents the right interface; the backend decides what is allowed. This principle prevents a hidden UI element or a manually crafted request from bypassing permissions.

<div style="page-break-after: always;"></div>

<!-- PAGE 16 -->

## 16. Advantages and Novelty

### 16.1 Advantages

- **Integrated:** Academics, administration and communication are available in one portal.
- **Role-aware:** Admin, HOD, Teacher, Faculty and Student see relevant navigation and data.
- **Server-secured:** JWT, bcrypt, RBAC, power checks, ownership checks and protected downloads.
- **Persistent:** SQLite with WAL, indexes, migrations, soft deletes and audit/history tables.
- **Real-time:** SSE events refresh data and raise toasts; notifications are stored in SQLite.
- **Document-rich:** ID cards, joining letters, application documents, vault files and grade cards.
- **Free and self-hosted:** No paid services are required for local or institutional deployment.
- **DevOps-ready:** Dockerfile, Compose volumes, health checks, environment config and CI/CD workflow.
- **Maintainable:** 25 frontend modules and modular backend folders (`src/config`, `src/middleware`, `src/services`, `src/utils`).

### 16.2 Novelty in an Academic Context

The project goes beyond a static demonstration by showing the difference between *displaying* role-based screens and *enforcing* role-based API authorization. It also distinguishes Faculty from Teacher, includes operational workflows such as leave/fees/messages/RSVP, and documents the difference between static artifact deployment and actual backend deployment.

```mermaid
flowchart LR
    A["Single Campus Portal"] --> B["Role-Specific UX"]
    A --> C["Server-Enforced Powers"]
    A --> D["Persistent Workflows"]
    A --> E["Protected Documents"]
    A --> F["Container + CI/CD"]
    F --> G["Self-Hosted / Cloud-Oriented"]
    G --> H["No Paid Service Required"]
```

<div style="page-break-after: always;"></div>

<!-- PAGE 17 -->

## 17. Stakeholders and Use Cases

### 17.1 Stakeholders

| Stakeholder | Primary need |
|---|---|
| Admin | Complete campus control, provisioning, reports, backups and system automation |
| HOD | Department-level oversight, attendance, exams, leave review and staff/student visibility |
| Teacher | Assigned students, attendance, timetable, exams, results, own leave/messages/documents |
| Faculty | Read-only academics, own profile/employment documents, messaging and event check-in |
| Student | Own timetable, results, fees, assignments, leave, messages, documents and event RSVP |
| Public applicant | Submit admission or recruitment application through public endpoints |

### 17.2 Use-Case Relationship Diagram

```mermaid
flowchart TD
    A["Admin"] --> A1["Manage users, staff, students"]
    A --> A2["Manage departments, courses, fees, reports"]
    A --> A3["Backup, automation, system status"]
    H["HOD"] --> H1["View department students and staff"]
    H --> H2["Manage attendance, timetable, exams"]
    H --> H3["Review leave and verify documents"]
    T["Teacher"] --> T1["View assigned students"]
    T --> T2["Mark attendance, manage exams/results"]
    T --> T3["Submit leave, message, view own documents"]
    F["Faculty"] --> F1["Read-only student/academic views"]
    F --> F2["Own profile, salary, ID card, joining letter"]
    F --> F3["Event check-in and own workflows"]
    S["Student"] --> S1["Own profile, attendance, progress"]
    S --> S2["Timetable, results, fees, assignments"]
    S --> S3["Apply, RSVP, message, upload documents"]
    P["Public Applicant"] --> P1["Admission application"]
    P --> P2["Recruitment application"]
```

### 17.3 Cross-Cutting Use Cases

All authenticated roles can view permitted notices, receive notifications, call the SSE stream and use the message module according to role powers. Uploaded files are never treated as public static files; every download goes through an authorized API route.

<div style="page-break-after: always;"></div>

<!-- PAGE 18 -->

## 18. Functional Requirements

| ID | Requirement | Description |
|---|---|---|
| FR-01 | Authentication | Users log in with username, password and role; server issues JWT access/refresh tokens. |
| FR-02 | Token refresh | Client can refresh an expired access token without asking the user to log in again. |
| FR-03 | Logout / revocation | Refresh token is revoked on logout. |
| FR-04 | Role dashboards | Each role receives a dashboard with relevant navigation and metrics. |
| FR-05 | Student management | Admin can create, read, update, soft-delete, import and filter students. |
| FR-06 | Staff management | Admin manages teachers, HODs and faculty; HOD views department staff. |
| FR-07 | Attendance | Authorized staff mark/update attendance; students view their own records; corrections can be requested/reviewed. |
| FR-08 | Library | Catalogue search/filter and issue/return transaction logging. |
| FR-09 | Placements | Opportunities, applications, status history and document verification metadata. |
| FR-10 | Notices and events | Admin/HOD publish notices and manage events; students RSVP and staff check in attendees. |
| FR-11 | Assignments | Teachers/HODs assign and grade work; students submit notes/files. |
| FR-12 | Timetable | Department/course/semester-scoped slots with role-aware management. |
| FR-13 | Exams and results | Exam scheduling, bulk marks, grade computation, publish/unpublish and grade cards. |
| FR-14 | Leave | Staff/students submit requests; HOD/Admin review. |
| FR-15 | Fees | Admin records fees; students view summary/payment history; payment is recorded through API. |
| FR-16 | Messaging | Direct, role, department and campus-wide messages with read tracking. |
| FR-17 | Document vault | Owner-scoped upload/download/verify/delete with protected routes. |
| FR-18 | ID cards / letters | Role-eligible users can print/download ID cards and joining letters. |
| FR-19 | Notifications | SQLite notifications plus SSE events and read-state updates. |
| FR-20 | Reports/export | Authorized roles export collection CSV/JSON and view dashboard statistics. |
| FR-21 | Backup/restore | Admin backup API plus local scripts. |
| FR-22 | Health/readiness | `/health` and `/ready` endpoints for runtime checks. |

<div style="page-break-after: always;"></div>

<!-- PAGE 19 -->

## 19. Non-Functional Requirements

| ID | Requirement | Implementation / target |
|---|---|---|
| NFR-01 | Security | Helmet, CORS config, rate limits, JWT, bcrypt, Zod, protected uploads. |
| NFR-02 | Authorization | Role powers in `src/config/permissions.js`, enforced in `server.js`; ownership/department checks. |
| NFR-03 | Performance | SQLite WAL, indexes on common query paths, paginated collection reads. |
| NFR-04 | Reliability | Idempotent schema init, migrations table, soft deletes, structured errors. |
| NFR-05 | Observability | JSON logs to console and `logs/app.log`, request IDs, audit log, health/readiness. |
| NFR-06 | Maintainability | Modular JS, documented ERD/OpenAPI, ESLint/Prettier configs. |
| NFR-07 | Portability | Node 18+ (20 recommended), cross-platform scripts, Docker image, `.env` config. |
| NFR-08 | Usability | Responsive cards/tables, search/filter, role-based navigation, toasts/dialogs. |
| NFR-09 | Accessibility readiness | Semantic buttons/labels in module views; further a11y refinement remains future work. |
| NFR-10 | Cost | No paid services required; free/open-source stack. |
| NFR-11 | Recoverability | Local backups and restore scripts; Compose volumes for DB/uploads/backups/logs. |
| NFR-12 | Testability | Jest smoke/API tests; API suite gated by `BASE_URL`. |

### 19.1 Important Clarification

Input validation is implemented on key auth, admin and workflow payloads and is extensible. The report does not claim exhaustive validation for every field of every generic collection.

<div style="page-break-after: always;"></div>

<!-- PAGE 20 -->

## 20. Hardware and Software Requirements

### 20.1 Hardware Requirements

| Item | Minimum | Recommended |
|---|---|---|
| Processor | Dual-core CPU | Quad-core CPU |
| RAM | 4 GB | 8 GB, especially with Docker |
| Storage | 2 GB free | 5 GB free for DB, uploads, logs and images |
| Network | Loopback access for local use | Stable internet for dependency install and GitHub Actions |
| Browser | Modern Chrome/Edge/Firefox | Latest version with devtools |

### 20.2 Software Requirements

| Software | Purpose | Notes |
|---|---|---|
| Node.js 18+ | Runtime for Express server | Node 20 recommended and used in Dockerfile/CI |
| npm | Dependency and script runner | Included with Node |
| Git / GitHub | Source control and CI/CD host | Required for workflow demonstration |
| Docker Engine / Desktop | Container build and run | Optional but demonstrated |
| Docker Compose | Multi-volume local deployment | Requires `.env` because `env_file` is configured |
| VS Code | Editing and inspection | Any editor is acceptable |
| Browser | Application access and verification | Used for role-by-role checks |
| Jest | Automated tests | Installed as dev dependency |
| esbuild | Build-time minification | Installed as dev dependency; build falls back to copied assets |

### 20.3 Local Startup

```bash
cd CampusConnect
npm start
# open http://localhost:3000
```

Optional automation:

```bash
npm run dev       # build watch + backend restart + browser reload
npm run build     # build dist only
npm test          # Jest suites
npm run lint      # ESLint
npm run backup    # local backup
```

<div style="page-break-after: always;"></div>

<!-- PAGE 21 -->

## 21. Technology Stack

| Layer | Technology | Why it was used |
|---|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript | Free, transparent, no framework lock-in |
| Frontend modules | 25 `assets/js/*.js` files | Separation of auth, API, storage, dashboards and domain modules |
| PWA | `manifest.webmanifest`, `sw.js` | Installable shell and app-shell caching (`campusconnect-shell-v6`) |
| Backend | Node.js + Express 4 | REST APIs, middleware chain, static serving and SPA fallback |
| Authentication | `jsonwebtoken`, `bcryptjs` | Signed bearer tokens and hashed passwords |
| Validation | Zod | Runtime schema checks on key payloads |
| Database | SQLite (`sqlite3`) | Embedded, free, portable, WAL-enabled persistent storage |
| Security | Helmet, CORS, express-rate-limit | HTTP headers, origin control, throttling |
| Uploads | Multer | Multipart file handling with size/MIME constraints |
| Logging | Morgan + custom logger | HTTP logs, JSON console/file logs, request IDs |
| Real-time | Server-Sent Events | Free one-way event stream without paid realtime service |
| API docs | Swagger UI + OpenAPI JSON | Interactive `/api-docs` and authoritative `docs/openapi.json` |
| Testing | Jest, Supertest (available) | Unit/API test harness; API tests gated by `BASE_URL` |
| Build | esbuild, Chokidar, BrowserSync | Minify/copy assets, watch, browser reload |
| Packaging | Docker, Docker Compose | Reproducible full-stack container and persistent volumes |
| CI/CD | GitHub Actions | Validate, build/push Docker image, deploy static artifact |
| Code quality | ESLint, Prettier | Consistent style and syntax checks |

<div style="page-break-after: always;"></div>

<!-- PAGE 22 -->

## 22. System Architecture

CampusConnect follows a layered full-stack architecture. The browser renders role-aware views and calls APIs through `assets/js/api.js`. The Express server applies middleware, authenticates the request, checks role powers and record scope, runs the workflow, writes SQLite records, emits SSE events and logs the result. Static frontend files are served from `dist/` when available.

```mermaid
flowchart TD
    subgraph Client["Client Layer"]
        UI["HTML / CSS / Vanilla JS"]
        APIJS["api.js + auth.js"]
        SW["Service Worker + PWA shell"]
    end
    subgraph Server["Server Layer"]
        MW["Middleware: requestId, Helmet, CORS, rate limit, JSON parser"]
        AUTH["JWT auth + RBAC + power checks"]
        ROUTES["Collection APIs + workflow APIs"]
        SSE["SSE event stream"]
        LOG["Structured logger + error handler"]
    end
    subgraph Data["Persistence Layer"]
        DB[("SQLite DB<br/>WAL + indexes")]
        FILES[("Uploads / Backups / Logs")]
        AUDIT["Audit + status history + notifications"]
    end
    UI --> APIJS
    SW -. app shell .-> UI
    APIJS --> MW --> AUTH --> ROUTES
    ROUTES --> DB
    ROUTES --> FILES
    ROUTES --> AUDIT
    ROUTES --> SSE --> APIJS
    ROUTES --> LOG
```

### 22.1 Build and Serving

`scripts/build.js` recreates `dist/`, copies `index.html`, `manifest.webmanifest`, `sw.js`, `assets`, `data` and `docs`, then minifies CSS/JS with esbuild when available. `server.js` checks for `dist/index.html`; if present it serves `dist`, otherwise it serves the project root. The SPA fallback returns `index.html` for non-API routes.

<div style="page-break-after: always;"></div>

<!-- PAGE 23 -->

## 23. Request Lifecycle

The sequence below shows a typical authenticated request. The same pattern applies to timetable, exams, leave, fees, messages and vault operations, with additional ownership/department checks where required.

```mermaid
sequenceDiagram
    participant U as User Browser
    participant A as api.js
    participant E as Express Middleware
    participant Auth as JWT / RBAC
    participant R as Route Handler
    participant D as SQLite
    participant N as Notifications / SSE
    U->>A: Click action / submit form
    A->>E: HTTP request + Bearer token
    E->>E: requestId, Helmet, CORS, rate limit, parse JSON
    E->>Auth: Verify token and role
    Auth->>R: Allow if role + power + scope pass
    R->>D: Read or write records
    D-->>R: Rows / result
    R->>N: Create notification + emit event
    R-->>A: JSON response
    A-->>U: Render updated view / toast
```

### 23.1 Failure Path

If authentication fails, the API returns `401`. If the role or power is missing, it returns `403`. If the payload is invalid, Zod-based handlers return `400`. Unexpected errors go through the centralized error handler, which includes a request ID for traceability.

### 23.2 Token Refresh

The frontend API client is refresh-aware. When an access token expires, the client can call `/api/auth/refresh` with the refresh token and retry the original request. Logout revokes the stored refresh token.

<div style="page-break-after: always;"></div>

<!-- PAGE 24 -->

## 24. Role Model and Power Distribution

`src/config/permissions.js` is the single source of truth for role powers. It is used by both the Admin UI and API authorization. The API does not trust the UI: `permissions.can(user, power)` is consulted on protected collections and workflows.

```mermaid
pie showData
    title Declared Powers by Role
    "Admin" : 37
    "HOD" : 31
    "Teacher" : 26
    "Faculty" : 18
    "Student" : 20
```

```mermaid
xychart-beta
    title "Declared powers per role"
    x-axis [Admin, HOD, Teacher, Faculty, Student]
    y-axis "Power count" 0 --> 40
    bar [37, 31, 26, 18, 20]
```

| Role | Focus | Powers | Authorization style |
|---|---|---:|---|
| Admin | Campus-wide control | 37 | `can()` always true plus full role map |
| HOD | Department oversight | 31 | Department scope and review powers |
| Teacher | Teaching operations | 26 | Assigned/own records and academic workflows |
| Faculty | Support staff, read-only academics | 18 | Own profile/workflows, no attendance marking |
| Student | Self-service | 20 | Own records and self-submission workflows |

### 24.1 Two-Layer Authorization

Collection access uses `cfg.roles[action]` plus `collectionPowerRules` through `canUseCollection()`. Sensitive records are then checked with `canAccessRecord()` for ownership, department and workflow-specific conditions. Workflow routes add explicit `requireRole(...)` or power checks.

<div style="page-break-after: always;"></div>

<!-- PAGE 25 -->

## 25. Admin Capabilities

The Admin role has complete control of the portal. `permissions.can()` returns true for Admin, and the role map lists all major powers. Admin can manage users, staff, students, departments, courses, notices, events, library, placements, attendance, assignments, admissions, recruitment, salary, joining letters, reports, automation and backups.

### 25.1 Administrative Areas

- **People:** Create/update portal users; manage students, teachers, HODs and faculty; import students via CSV.
- **Academics:** Manage departments, courses, attendance, assignments, timetable, exams, results and grade cards.
- **Operations:** Manage notices, events, library transactions, placements, fee records and leave review.
- **Employment:** Review recruitment applications, set salary and joining details, upload joining letters.
- **Documents:** Verify application/vault documents and access protected downloads according to rules.
- **System:** View activity/audit logs, run automation, check system status, create/list backups and export reports.
- **Profile:** Admin “My Profile” is available like other roles, so Admin is not excluded from self-service views.

### 25.2 Distinctive Admin Workflows

Admin can publish/unpublish results, review leave, record fees, send messages to any scope, verify vault documents and check in event attendees. Admin also sees both **Teacher** and **HOD** in staff listings because both are represented through staff data and user roles.

### 25.3 Safety Mechanisms

Even Admin actions pass through the standard middleware chain and are recorded in logs/audit where implemented. Sensitive file routes still require a valid token; Admin status does not turn uploads into public files.

<div style="page-break-after: always;"></div>

<!-- PAGE 26 -->

## 26. HOD Capabilities

The Head of Department role provides department-level oversight without granting unrestricted campus-wide control. HODs can view department students and staff, manage department attendance, assignments, timetable, exams and results, review leave, verify documents and publish department notices.

### 26.1 Department Scope

Department scoping is implemented in `canAccessRecord()`. For several extended modules the user profile's department is resolved and compared with the record department. Examples:

- `timetable_slots`: HOD may read/create/update/delete slots in the same department.
- `exams`: HOD manages exams in the same department.
- `exam_results`: HOD may read/create/update results if the student belongs to the same department.
- `leave_requests`: HOD reviews requests in the department and may also read own requests.
- `document_vault`: HOD can view department documents as well as own documents.

### 26.2 Employment Views

HOD has `view_salary`, `view_joining_letters`, `view_own_salary`, `download_own_id_card` and `download_own_joining_letter`. This allows department leadership to review staff employment information while keeping own-document actions explicit.

### 26.3 Leave Power Fix

HOD includes the `submit_leave` power so existing HOD leave creation remains valid. This prevents a role-power regression where department heads could review but not submit their own leave requests.

<div style="page-break-after: always;"></div>

<!-- PAGE 27 -->

## 27. Teacher Capabilities

Teachers are teaching staff with operational academic powers. They can view assigned students, mark attendance, manage own subjects/assignments, manage timetable slots and exams, enter and publish results, submit leave, send messages, view documents and check in event attendees.

### 27.1 Teaching Workflows

1. View assigned students through `teacher_assignments` and assignment screens.
2. Create and grade `student_assignments` with notes/files and feedback.
3. Mark attendance for relevant students and subjects.
4. Manage timetable slots where the teacher is the owner.
5. Create exams and enter bulk results.
6. Publish/unpublish results and generate printable grade cards.

### 27.2 Own Employment Documents

Teachers can view their own salary, download their own ID card and download their own joining letter. These are distinct powers from Admin's `manage_salary` and `manage_joining_letters`, preventing teachers from changing employment records globally.

### 27.3 Teacher Event Role

Teachers have `manage_event_attendance`, so they can check in RSVP participants and reverse a check-in by setting `checkedIn: false`. The check-in endpoint clears `checkedInAt` on undo, making the reversal meaningful rather than cosmetic.

<div style="page-break-after: always;"></div>

<!-- PAGE 28 -->

## 28. Faculty Capabilities

Faculty is deliberately differentiated from Teacher. Faculty are staff members with read-only academic visibility and their own employment/profile workflows. They do **not** mark attendance, do not create exams, and do not change student records.

| Capability | Teacher | Faculty | Reason |
|---|:---:|:---:|---|
| View assigned students | Yes | No | Teacher has instructional assignment |
| Read-only student directory | Limited by assignment | Yes | Faculty support visibility |
| Mark attendance | Yes | No | Faculty is not a class teacher by default |
| Manage timetable | Yes | No | Teacher owns teaching slots |
| View timetable/exams/results | Yes | Yes | Academic awareness |
| Manage exams/results | Yes | No | Faculty remains read-only |
| Submit own leave | Yes | Yes | Both are staff |
| View own salary | Yes | Yes | Employment self-service |
| Download ID card / joining letter | Yes | Yes | Employment self-service |
| Event check-in | Yes | Yes | Staff attendance support |
| Upload/view vault documents | Yes | Yes | Own-document workflow |

### 28.1 Faculty Sidebar Fix

A prior issue where the faculty section's left panel did not work was resolved by keeping Faculty navigation active in the role-based sidebar and ensuring the corresponding routes/modules load before `app.js`. The sidebar uses the same role matrix as the API, so visual access and server permissions remain aligned.

### 28.2 Faculty Design Rationale

The distinction avoids treating every staff member as an instructor. It also gives the project a more realistic RBAC example: role labels may sound similar, but powers and responsibilities can differ substantially.

<div style="page-break-after: always;"></div>

<!-- PAGE 29 -->

## 29. Student Capabilities

Students use the portal primarily for self-service. They can view their own profile, attendance and progress; browse the timetable and published exams; view own results and grade card; view own fees and payment history; submit assignments and leave requests; apply to opportunities; RSVP to events; read notices/messages; upload documents; and download their own ID card.

### 29.1 Ownership Rules

Student access is enforced by comparing record IDs with `user.ref_id` or username identity. Examples from `canAccessRecord()`:

- `students`: student may read own row.
- `student_progress`: read only when `studentId` matches identity.
- `attendance`: read only own records.
- `applications`: own applications only.
- `exam_results`: published results where `studentId` matches identity.
- `fee_records`: own fee rows only.
- `document_vault`: own documents only.
- `event_rsvps`: own RSVP rows.

### 29.2 Publishing Boundary

Students can view exams only when `published` is true, and results only when `published` is true. This prevents draft or partially entered marks from becoming visible.

### 29.3 Messaging Read Fix

Broadcast messages caused a `403` when recipients tried to mark them read through a generic update path. A dedicated `POST /api/messages/:id/read` action was introduced. The message access function recognizes `mark-read` for direct, role, department and campus-wide messages, so recipients can mark a broadcast read without receiving generic edit rights.

<div style="page-break-after: always;"></div>

<!-- PAGE 30 -->

## 30. Navigation and UX Behaviour

The frontend shell uses a sidebar, topbar and content area. Page title is taken from `#page-title`, which avoids confusion with hidden login DOM. Modules render cards, tables, filters, forms and workflow dialogs. Toasts confirm saves and errors.

### 30.1 ☰ Menu Behaviour

The hamburger/menu control has two distinct behaviours:

- **Desktop:** Collapses the sidebar into an icon rail. It does **not** open a blur/backdrop overlay.
- **Mobile:** Opens the sidebar as a drawer with a backdrop; tapping the backdrop closes it.

This distinction resolves the earlier “☰ blur/no-function” problem. On desktop the user keeps the workspace visible while gaining space; on mobile the user gets an explicit drawer interaction.

### 30.2 Login and Role Selection

Login requires username, password and role. The server checks `username` and `role` together, so selecting the wrong role does not authenticate the user. Password visibility toggles are available. Demo credentials are documented in the README and in the appendix of this report.

### 30.3 Real-Time UX

The SSE client refreshes relevant views and displays toasts when events arrive. The service worker caches the app shell only; it does not cache protected API responses or claim offline data synchronization.

### 30.4 Browser Verification

Role-by-role browser verification was completed for Admin, HOD, Teacher, Faculty and Student routes with zero console errors. Shared browser storage across tabs caused some automation focus issues with hidden login forms, so verification used `CCAuth.login(role, username, password)` for reliable role switching.

<div style="page-break-after: always;"></div>

<!-- PAGE 31 -->

## 31. Student Information and Profiles

Student records are a foundational domain. The `students` table stores identity, contact, department, course, semester, academic year, admission date, status and timestamps/soft-delete fields. Admin can create, edit, import, filter and soft-delete students. HOD and Faculty views are read-only and department-aware; students see their own profile.

### 31.1 Collection API

Student records are exposed through the generic collection API:

```text
GET    /api/collections/students?page=1&limit=20&q=...&department=...
GET    /api/collections/students/:id
POST   /api/collections/students
PUT    /api/collections/students/:id
DELETE /api/collections/students/:id
```

When `limit` is not provided, the API preserves a backward-compatible array response. When `limit` is present, it returns pagination metadata. Filtering, sorting and search are supported through query parameters.

### 31.2 Student Import

Admin can import students from CSV using `POST /api/admin/students/import-csv`. The route uses Multer and admin-only authorization. This supports bulk onboarding without a separate paid service.

### 31.3 Progress and ID Card

`student_progress` records notes, category, date, attachment and updater. Students can read only their own progress. `cards.js` supports printable ID cards based on role and profile data, with protected document handling where files are involved.

<div style="page-break-after: always;"></div>

<!-- PAGE 32 -->

## 32. Attendance and Corrections

Attendance records include student identity, subject, date, status, marked-by information and session name. Admin and authorized staff can manage attendance; students can read their own records. The module supports subject-wise and overall percentage views, low-attendance identification and correction workflows.

### 32.1 Attendance Correction Workflow

```text
Staff/Student raises correction → attendance_corrections row
        → HOD/Admin reviews → status applied to attendance record
        → notification + status history/audit entry
```

The correction table stores `attendance_id`, `student_id`, requested status, reason, reviewer and timestamps. Correction endpoints prevent unauthorized users from silently changing historical attendance.

### 32.2 Role Rules

- Admin: full attendance management.
- HOD: department attendance management and review.
- Teacher: mark/update attendance for own scope (`mark_attendance`).
- Faculty: read-only academic visibility; no marking power.
- Student: read own attendance only.

### 32.3 Reporting

Attendance summaries are used in dashboards and reports. The project flags students below the typical 75% threshold as an academic-support aid; thresholds are presentation logic and can be adjusted by the institution.

<div style="page-break-after: always;"></div>

<!-- PAGE 33 -->

## 33. Library and Transactions

The library module manages a book catalogue with title, author, category, ISBN, status, issued-to, issue date, due date and reservation metadata. Search and category filters are implemented in the frontend and collection APIs.

### 33.1 Issue and Return Workflow

Admin manages library operations and records transactions in `library_transactions`. Each transaction stores book ID, student ID, action, due date, fine amount, note and creator. Issue changes book status to issued; return restores availability and clears issue fields.

```text
Book available → Admin issues → transaction logged → due reminder job
        → Admin records return → book available again
```

### 33.2 Due Reminders

A local in-process interval job generates in-app due-soon notifications. No external queue or paid scheduler is used. The in-process design is appropriate for a single-node self-hosted deployment; a multi-instance design would move this job to a scheduler service.

### 33.3 Student View

Students have `view_library` and can browse catalogue availability and their issued-book history. They cannot directly mutate catalogue state.

<div style="page-break-after: always;"></div>

<!-- PAGE 34 -->

## 34. Placements and Applications

The placement module stores opportunities such as internships and jobs, including type, company, title, eligibility, skills, stipend, deadline, description, location and pipeline stage. Applications link a student to an opportunity and track status, review comments, interview details and eligibility.

### 34.1 Application Pipeline

Typical statuses include Applied, Under Review, Shortlisted, Interview Scheduled, Selected and Rejected. Status transitions are stored in `status_history` with entity, entity ID, old/new status, changer and note.

### 34.2 Document Uploads and Verification

Students upload supporting documents to `application_documents` via protected multipart routes. Metadata includes original name, sanitized filename, MIME type, camera-capture flag, verification status and verifier. Admin/HOD verification is separated from upload rights.

### 34.3 Public Application Forms

Public endpoints accept admission and recruitment applications:

```text
POST /api/public/admissions/apply
POST /api/public/recruitment/apply
```

These endpoints allow prospective students and teaching applicants to submit forms without an existing portal account. Admin later reviews and converts successful records into student/staff records where applicable.

<div style="page-break-after: always;"></div>

<!-- PAGE 35 -->

## 35. Notices, Events and RSVP

Notices store title, category, importance flag, content, publication date and publisher. Admin and HOD can publish notices; all authenticated roles can read them according to the notices authorization rule.

### 35.1 Events

Events store title, type, date, time, venue, description, organizer, registrations and capacity. Admin manages events; students can register/RSVP. The UI presents events in card/calendar-style views with registration state.

### 35.2 RSVP Table

`event_rsvps` records event ID/title, user ID/name/role, status, `checkedIn`, `checkedInAt`, attendance and timestamps. A unique constraint on `(eventId, userId)` prevents duplicate RSVPs.

### 35.3 RSVP Workflow

```text
Student RSVP → event_rsvps row → staff check-in → checkedIn/checkedInAt set
        → optional undo sets checkedIn = 0 and clears checkedInAt
```

Students may view and manage their own RSVP rows. Staff with `manage_event_attendance` or `view_event_rsvps` can view attendance reports. The check-in undo is a real state reversal, not just a UI toggle.

<div style="page-break-after: always;"></div>

<!-- PAGE 36 -->

## 36. Assignments, Cards, Letters and Salary

### 36.1 Teacher–Student Assignments

`teacher_assignments` maps teachers/HODs to students with subject, section and status. `student_assignments` stores homework/task details, due date, department, submission notes, file metadata, marks, feedback and status.

Teachers/HODs create and grade assignments. Students submit notes/files through dedicated routes. File downloads are protected and ownership is checked.

### 36.2 ID Cards

`cards.js` produces printable ID cards for role-eligible users. The Admin profile page is also available, so administrators can use the same self-service card flow as other roles. Card output uses portal profile data rather than a separate card database.

### 36.3 Joining Letters

Recruitment records can include joining letter/order details. Admin uploads the document through a protected route and links it to the teacher record. Eligible users can download their own joining letter through their own power; Admin/HOD have broader view powers as defined in `permissions.js`.

### 36.4 Salary Visibility

Salary values are treated as sensitive employment data. Admin has `manage_salary`, HOD has `view_salary`, and each staff role has `view_own_salary`. Faculty can view own salary but cannot manage salary. This design prevents salary fields from becoming general directory data.

<div style="page-break-after: always;"></div>

<!-- PAGE 37 -->

## 37. Admissions and Recruitment

Admission and recruitment workflows extend the portal beyond enrolled users. Public application forms create records in `admission_applications` and `teacher_recruitment_applications` respectively.

### 37.1 Admission Application

Fields include applicant identity, contact information, intended course/department, qualifications and status. Admin can review applications and issue a student ID, converting an applicant into an active student record when approved.

### 37.2 Teacher Recruitment

Recruitment records capture applicant details, department, qualifications, experience, status and joining information. Admin reviews the application, sets salary/joining details and can upload the joining letter. Successful applicants become teacher/HOD/faculty records and receive portal users.

### 37.3 Status History

Both workflows benefit from `status_history`, which records status transitions with actor and note. This provides an auditable alternative to overwriting a single status field without context.

### 37.4 Why This Matters

Admissions and recruitment demonstrate how a campus portal handles people before they become authenticated users. It also shows a clean boundary between public forms and protected administrative review.

<div style="page-break-after: always;"></div>

<!-- PAGE 38 -->

## 38. Timetable Module

The timetable module stores weekly class slots in `timetable_slots`. Each slot includes day, start/end time, subject, teacher ID/name, department, course, semester, section, room, academic year and timestamps/soft-delete fields.

### 38.1 Scope and Powers

| Role | Timetable access |
|---|---|
| Admin | Full manage/view |
| HOD | Manage/view within own department |
| Teacher | View own/department slots; create/update own slots |
| Faculty | Read-only department view |
| Student | Read-only department/course/semester view |

Collection authorization combines the `view_timetable` / `manage_timetable` powers with record-level department checks. A student cannot create a slot even if they can render the timetable screen.

### 38.2 Indexing

`idx_timetable_dept` indexes `(department, semester, day)`, supporting the common query pattern “show this week's slots for a department and semester”.

### 38.3 Integration

Timetable data appears in role dashboards and complements teacher assignments, attendance sessions and exam scheduling. The module is one of the eight extended collections registered in `storage.js` and authorized in `server.js`.

<div style="page-break-after: always;"></div>

<!-- PAGE 39 -->

## 39. Exams and Results

The exams module manages examination schedules and results. The `exams` table includes title, exam type, subject, department, course, semester, section, date/time, maximum marks, status, published flag and creator. `exam_results` includes exam ID/title, student ID/name, marks, grade, remarks, published flag, publication time and grader.

### 39.1 Bulk Result Entry

`POST /api/exams/:id/results` allows Admin, HOD and Teacher to save multiple student marks in one request. Grade is derived from percentage:

| Percentage | Grade |
|---:|:---:|
| ≥ 90 | A+ |
| ≥ 80 | A |
| ≥ 70 | B+ |
| ≥ 60 | B |
| ≥ 50 | C |
| ≥ 40 | D |
| < 40 | F |

### 39.2 Grade Card

`GET /api/results/grade-card/:studentId` returns student details, result rows and a summary containing percentage. Staff with appropriate powers can generate cards through a student picker; the owning student can retrieve their own card.

### 39.3 Publish / Unpublish

`POST /api/results/:id/publish` toggles publication. Students see only published exams and published results. This is enforced in `canAccessRecord()`, not merely hidden in the UI.

### 39.4 Staff Student Picker

The exams frontend was enhanced with a student picker so staff can select a student for grade-card generation instead of manually typing an ID. This reduces errors and improves usability.

<div style="page-break-after: always;"></div>

<!-- PAGE 40 -->

## 40. Leave Management

The leave module records staff and student leave requests. `leave_requests` includes applicant ID/name/role, department, leave type, from/to dates, reason, status, reviewer, review time and note.

### 40.1 Submission and Review

```text
Applicant submits leave → pending request → HOD/Admin reviews
        → approved / rejected with note → notification → status visible to applicant
```

`POST /api/leave/:id/review` is restricted to Admin and HOD through `requireRole`. Applicants can read only their own requests unless they have department review scope.

### 40.2 Power Details

- `submit_leave`: Teacher, Faculty, Student and HOD.
- `view_leave_requests`: Admin, HOD and Teacher.
- `review_leave`: Admin and HOD.
- `view_leave_requests` plus ownership allows applicants to see their own status.

### 40.3 Regression Note

HOD was explicitly given `submit_leave` so that existing HOD leave submission screens continue to work after power-based authorization was introduced. This is an example of preserving working workflows while tightening API security.

<div style="page-break-after: always;"></div>

<!-- PAGE 41 -->

## 41. Fee Management

Fee management stores student fee obligations and payment records in `fee_records`. Fields include student ID/name, department, fee type, amount, due date, status, paid amount, payment date, mode, transaction reference, receipt number and recorder.

### 41.1 Worker Workflows

Admin creates and manages fee records using `manage_fees`. Students have `view_own_fees` and can view only rows where `studentId` matches their identity. Teachers and Faculty do not have fee access; a dedicated API test confirms a Teacher receives `403` when listing fee records.

### 41.2 Payment Recording

`POST /api/fees/:id/pay` records payment information. This is a local workflow, not a payment-gateway integration. It supports mode and transaction reference fields so an institution can reconcile manually issued receipts or an external payment already completed elsewhere.

### 41.3 Student Summary

`GET /api/fees/summary/:studentId` returns the student and fee rows, enabling a summary of total due, total paid and balance. Ownership checks prevent a student from requesting another student's summary.

### 41.4 Indexes

`idx_fees_student` and `idx_fees_status` support student-specific summaries and status filtering.

<div style="page-break-after: always;"></div>

<!-- PAGE 42 -->

## 42. Messaging and Notifications

The messaging module supports internal communication with four delivery scopes:

| Scope | Meaning |
|---|---|
| `user` | Direct message to a specific user ID |
| `role` | Broadcast to all users of a role |
| `department` | Broadcast to a department |
| `all` | Campus-wide broadcast |

The `messages` table stores sender, recipient/scope metadata, subject, body, read state, read time, parent ID and timestamps. Parent ID allows threaded replies.

### 42.1 Send and Read

`POST /api/messages/send` requires `send_messages`. `POST /api/messages/:id/read` marks a message as read. The dedicated read action was added because broadcast recipients need to mark messages read without being granted generic update rights.

### 42.2 Visibility Logic

A message is visible if the user is sender, direct recipient, role recipient, department recipient, or if scope is `all`. Update rights are narrower: recipient or sender. Delete is limited to sender. This distinction is enforced in `canAccessRecord()`.

### 42.3 Notification Center

Separate `notifications` records support user/role targeting, type, entity reference and read state. `/api/notifications` and `/api/notifications/:id/read` power the notification center. SSE emits real-time events; polling remains as a fallback.

<div style="page-break-after: always;"></div>

<!-- PAGE 43 -->

## 43. Document Vault

The document vault provides owner-scoped document storage with verification. `document_vault` includes owner ID/name/role, department, category, title, original/sanitized filename, MIME type, size, description, verification status, verifier, verification time and uploader.

### 43.1 Upload and Download

`POST /api/documents` accepts multipart uploads using Multer. Constraints include size limits, MIME allow-list and sanitized generated filenames. `GET /api/documents/:id/download` requires authentication and checks ownership/role scope.

### 43.2 Verification and Deletion

`POST /api/documents/:id/verify` is limited to Admin and HOD. `DELETE /api/documents/:id` is authorized through the vault power rules and record-level ownership checks. Verification status and history make the vault suitable for documents such as certificates, marksheets and identity proofs.

### 43.3 Protected Upload Routes

Application documents, vault files, assignment files and joining letters are not served from a public directory. `/api/uploads/:filename` requires a token and checks access. A dedicated API test confirms an anonymous vault download returns `401`, while the owning student receives a successful response.

### 43.4 Unique Constraint

`UNIQUE(ownerId, category, title)` prevents duplicate document entries for the same owner/category/title combination.

<div style="page-break-after: always;"></div>

<!-- PAGE 44 -->

## 44. Event Attendance

Event attendance builds on RSVP data. Staff with `manage_event_attendance` can check participants in and out; staff with `view_event_rsvps` can view attendance lists.

### 44.1 Check-In Endpoint

```text
POST /api/rsvps/:id/checkin
Body: { checkedIn: true|false, attended?: true|false }
```

When `checkedIn` is `true`, the server sets `checkedIn = 1` and records `checkedInAt`. When `checkedIn` is `false`, the server sets `checkedIn = 0` and clears `checkedInAt`. This makes undo observable in both the UI and the database.

### 44.2 Reported Bug Fix

An earlier implementation left `checkedInAt` populated after undo. The endpoint was corrected and an API test now performs undo and restore for an RSVP row, asserting the response's `checkedIn` value.

### 44.3 Attendance Reporting

Reports can show registered users, checked-in users and attendance status per event. Admin, HOD, Teacher and Faculty can use check-in powers; Students can view their own RSVP state.

<div style="page-break-after: always;"></div>

<!-- PAGE 45 -->

## 45. Dashboards and Reports

Dashboards translate stored records into role-appropriate summaries. `/api/dashboard/stats` supplies aggregate counts; frontend cards show key metrics and module shortcuts.

### 45.1 Dashboard Metrics by Role

| Role | Typical metrics |
|---|---|
| Admin | Students, staff, departments, courses, applications, notices, events, fees |
| HOD | Department students/staff, attendance, exams, results, leave requests |
| Teacher | Assigned students, assignments, attendance sessions, exams, results |
| Faculty | Read-only academic counts, notices, events, own documents |
| Student | Own attendance, results, fees, assignments, events, unread messages |

### 45.2 Export

`GET /api/reports/export/:name` supports CSV/JSON export for authorized roles (`admin`, `teacher`, `hod` in the route guard). This provides reporting without a paid BI tool.

### 45.3 Activity and Audit Views

Admin-only `/api/activity` and `/api/audit-log` expose operational history. Audit entries include actor, role, action, entity, details, IP, request ID and timestamp, supporting traceability.

### 45.4 System Status

`/api/admin/system-status`, `/api/admin/automation` and health/readiness endpoints give operators a simple picture of runtime state without external monitoring services.

<div style="page-break-after: always;"></div>

<!-- PAGE 46 -->

## 46. Logical Data Model — ERD

The logical model groups tables into identity, organization, academics, workflows, communication and system domains. Many relationships are logical rather than enforced foreign keys to preserve compatibility with seeded IDs and generic collection handling.

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : has
    USERS ||--o{ AUDIT_LOG : acts
    USERS ||--o{ NOTIFICATIONS : receives
    DEPARTMENTS ||--o{ STUDENTS : contains
    DEPARTMENTS ||--o{ TEACHERS : employs
    DEPARTMENTS ||--o{ FACULTY : employs
    DEPARTMENTS ||--o{ COURSES : offers
    STUDENTS ||--o{ ATTENDANCE : has
    STUDENTS ||--o{ STUDENT_PROGRESS : has
    STUDENTS ||--o{ APPLICATIONS : submits
    STUDENTS ||--o{ FEE_RECORDS : owes
    STUDENTS ||--o{ EXAM_RESULTS : earns
    INTERNSHIPS ||--o{ APPLICATIONS : receives
    APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : includes
    ATTENDANCE ||--o{ ATTENDANCE_CORRECTIONS : corrected_by
    BOOKS ||--o{ LIBRARY_TRANSACTIONS : logs
    TEACHERS ||--o{ TEACHER_ASSIGNMENTS : assigned_to
    STUDENTS ||--o{ STUDENT_ASSIGNMENTS : receives
    EXAMS ||--o{ EXAM_RESULTS : contains
    LEAVE_REQUESTS ||--o{ STATUS_HISTORY : tracks
    EVENTS ||--o{ EVENT_RSVPS : has
    DOCUMENT_VAULT ||--o{ NOTIFICATIONS : may_trigger

    USERS {
        string id PK
        string username
        string password_hash
        string role
        string ref_id
    }
    STUDENTS {
        string id PK
        string name
        string department
        string course
        string semester
    }
    TEACHERS {
        string id PK
        string name
        string department
        string designation
    }
    FACULTY {
        string id PK
        string name
        string department
        string designation
    }
    EXAMS {
        string id PK
        string title
        string department
        string semester
        boolean published
    }
    EXAM_RESULTS {
        string id PK
        string examId
        string studentId
        number marks
        boolean published
    }
    FEE_RECORDS {
        string id PK
        string studentId
        number amount
        string status
    }
    MESSAGES {
        string id PK
        string senderId
        string scope
        string recipientId
        boolean read
    }
    DOCUMENT_VAULT {
        string id PK
        string ownerId
        string category
        string verificationStatus
    }
    EVENT_RSVPS {
        string id PK
        string eventId
        string userId
        boolean checkedIn
    }
```

### 46.1 Design Notes

- JSON fields are used for array-like attributes such as `subjects`, `skills` and `registrations`.
- Soft deletes use `deleted_at` on core tables.
- Polymorphic `status_history` records use `entity` + `entity_id`.
- `users_new` is a migration helper in `db.js`, not a separate user-facing domain.

<div style="page-break-after: always;"></div>

<!-- PAGE 47 -->

## 47. Physical Schema and Indexes

`db.js` initializes tables idempotently with `CREATE TABLE IF NOT EXISTS`, performs column backfills for older databases, creates indexes and records migrations in the `migrations` table.

### 47.1 Schema Coverage

| Category | Tables |
|---|---|
| Identity / access | `users`, `refresh_tokens`, `audit_log`, `activity_log`, `migrations` |
| Organization | `students`, `faculty`, `teachers`, `departments`, `courses` |
| Attendance / progress | `attendance`, `attendance_corrections`, `student_progress` |
| Library | `books`, `library_transactions` |
| Placements / applications | `internships`, `applications`, `application_documents`, `status_history`, `admission_applications`, `teacher_recruitment_applications` |
| Communication | `notices`, `events`, `notifications`, `messages` |
| Assignments | `teacher_assignments`, `student_assignments` |
| Extended modules | `timetable_slots`, `exams`, `exam_results`, `leave_requests`, `fee_records`, `document_vault`, `event_rsvps` |

### 47.2 Important Indexes

| Index | Purpose |
|---|---|
| `idx_students_dept`, `idx_students_sem` | Student filtering |
| `idx_attendance_student`, `idx_attendance_date`, `idx_attendance_subject` | Attendance reporting |
| `idx_applications_student`, `idx_applications_status` | Application tracking |
| `idx_notifications_user`, `idx_notifications_role` | Notification delivery |
| `idx_teacher_assign_*`, `idx_student_assign_*` | Assignment workflows |
| `idx_timetable_dept` | Timetable lookup |
| `idx_exams_dept`, `idx_exam_results_exam`, `idx_exam_results_student` | Exam/result queries |
| `idx_leave_status`, `idx_leave_applicant` | Leave review |
| `idx_fees_student`, `idx_fees_status` | Fee summary |
| `idx_messages_recipient`, `idx_messages_scope` | Inbox and broadcast filtering |
| `idx_vault_owner` | Vault ownership queries |
| `idx_rsvp_event`, `idx_rsvp_user` | Event attendance |

### 47.3 Integrity Choices

SQLite enforces primary keys and unique constraints where declared. Logical foreign keys are managed in application code to remain compatible with existing seed identifiers and generic collection CRUD. WAL mode improves read/write behaviour for a single-node deployment.

<div style="page-break-after: always;"></div>

<!-- PAGE 48 -->

## 48. API Design

The API is REST-style, JSON-based and documented in `docs/openapi.json`. Swagger UI is available at `/api-docs` when enabled. The inline `openApiSpec` in the server requires the authoritative JSON file.

### 48.1 Representative Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Authenticate and issue tokens |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/auth/me` | Current user |
| GET | `/api/auth/permissions` | Role matrix and own powers |
| GET | `/health`, `/ready` | Health and readiness |
| GET | `/api/events/stream` | SSE event stream |
| GET | `/api/notifications` | Notification list |
| GET/POST | `/api/collections/:name` | List/create collection records |
| GET/PUT/DELETE | `/api/collections/:name/:id` | Read/update/soft-delete record |
| POST | `/api/exams/:id/results` | Bulk marks entry |
| GET | `/api/results/grade-card/:studentId` | Grade card |
| POST | `/api/results/:id/publish` | Publish/unpublish results |
| POST | `/api/leave/:id/review` | Leave review |
| POST | `/api/fees/:id/pay` | Record fee payment |
| GET | `/api/fees/summary/:studentId` | Fee summary |
| POST | `/api/messages/send` | Send internal message |
| POST | `/api/messages/:id/read` | Mark message read |
| POST/GET | `/api/documents`, `/api/documents/:id/download` | Vault upload/download |
| POST | `/api/events/:id/rsvp` | RSVP |
| POST | `/api/rsvps/:id/checkin` | Check in / undo |
| GET | `/api/reports/export/:name` | CSV/JSON export |
| POST | `/api/admin/backup` | Local backup |

### 48.2 Generic vs Workflow APIs

Generic collection endpoints provide CRUD and query consistency. Workflow endpoints handle state transitions that require specialized authorization and side effects, such as publishing results, reviewing leave, recording payment, sending broadcasts, verifying documents and reversing check-in.

### 48.3 Error Format

Errors are structured JSON with a message and request ID where applicable. Common statuses: `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `429` rate limit, `500` internal error.

<div style="page-break-after: always;"></div>

<!-- PAGE 49 -->

## 49. Security Architecture

Security is implemented at several layers rather than relying on a single check.

```mermaid
flowchart TD
    A["Incoming Request"] --> B["Helmet security headers"]
    B --> C["CORS origin policy"]
    C --> D["Rate limiting"]
    D --> E["JSON/body parsing limits"]
    E --> F["JWT verification"]
    F --> G["Role check"]
    G --> H["Power check"]
    H --> I["Ownership / department check"]
    I --> J["Zod validation where configured"]
    J --> K["Handler + audit/log"]
    K --> L["Structured response + request ID"]
    F -- invalid --> X["401"]
    G/H/I -- denied --> Y["403"]
    J -- invalid --> Z["400"]
```

### 49.1 Authentication

Passwords are hashed with bcrypt. Login uses username + role lookup, then verifies the password and issues a signed JWT access token (default 15 minutes) and refresh token (default 7 days). Refresh tokens are stored hashed and can be revoked.

### 49.2 Authorization

`src/config/permissions.js` declares powers. `server.js` enforces them through role checks, `collectionPowerRules`, `canUseCollection()` and `canAccessRecord()`. Admin has universal `can()` behavior, while other roles receive only declared powers.

### 49.3 File Security

Uploads use sanitized generated names, MIME allow-lists and size limits. Downloads require authentication and ownership/role checks. Protected routes cover application documents, vault files, assignment files, joining letters and generic uploads.

### 49.4 Operational Security Notes

- Change `JWT_SECRET` before any non-local use.
- Use HTTPS behind a hardened reverse proxy in production-like environments.
- Rotate demo credentials.
- Do not expose `.env`, backups or logs publicly.
- Review RBAC policies against institutional requirements before real deployment.

<div style="page-break-after: always;"></div>

<!-- PAGE 50 -->

## 50. Audit, History, Backup and Recovery

### 50.1 Audit Log

`audit_log` stores actor, role, action, entity, entity ID, details JSON, IP, request ID and creation time. It supports accountability for sensitive operations.

### 50.2 Activity Log

`activity_log` provides a lighter operational history used by Admin views. Activity and audit endpoints are Admin-only.

### 50.3 Status History

`status_history` is polymorphic: `entity` and `entity_id` identify the target, while `old_status`, `new_status`, `changed_by` and `note` explain the transition. It is used in application workflows and available for other status-bearing domains.

### 50.4 Soft Deletes

Core tables include `deleted_at`. The collection DELETE endpoint performs a soft delete, allowing historical/reporting views to distinguish removed records from destroyed data.

### 50.5 Backup and Restore

Local scripts and admin APIs support backups:

```bash
npm run backup
npm run restore -- <backup-file>
```

Compose mounts persistent volumes for `data`, `uploads`, `backups` and `logs`. This keeps database and file state separate from the container image, so rebuilding the image does not discard campus data.

### 50.6 Recovery Model

The current model is appropriate for a single-node self-hosted deployment. A production-grade plan would add scheduled off-host backup copies, restore drills, encryption at rest and monitoring/alerting.

<div style="page-break-after: always;"></div>

<!-- PAGE 51 -->

## 51. DevOps and Cloud Status

CampusConnect is **DevOps-ready and cloud-oriented**, but the project does **not** claim a verified live production cloud deployment. This distinction is important for academic accuracy.

### 51.1 Status Table

| Area | Current status | Evidence / note |
|---|---|---|
| Version control | Implemented conceptually | Git/GitHub workflow documented; workspace itself is local |
| Node build automation | Implemented | `npm start` installs if needed, builds `dist/`, starts server |
| REST API | Implemented | Express routes and OpenAPI spec |
| Database persistence | Implemented | SQLite with WAL, migrations and indexes |
| Docker image | Implemented | `Dockerfile` based on `node:20-alpine`, exposes 3000 |
| Docker Compose | Implemented | App service, four named volumes, health check |
| Reverse proxy | Documented option | `docker/nginx.conf` example for self-hosted Nginx |
| Health checks | Implemented | `/health`, `/ready`, Docker HEALTHCHECK |
| CI validation | Workflow present | `.github/workflows/deploy.yml` validate job |
| Docker Hub publish | Workflow present | Requires `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` secrets |
| GitHub Pages deploy | Workflow present | Uploads static artifact; Pages cannot run Express/SQLite |
| Live cloud URL | Not claimed | No verified public production URL in this report |
| AWS architecture | Future reference | EC2/ECS/ECR/S3/CloudFront are optional, potentially chargeable |
| PostgreSQL | Future path | `DATABASE_CLIENT` placeholder; current runtime is SQLite |

### 51.2 Documentation Reconciliation

Some older docs (`docs/deployment.md`, `docs/docker-guide.md`, `docs/cicd-guide.md`) still contain static-Nginx/LocalStorage wording. For current claims, the authoritative sources are `server.js`, `Dockerfile`, `docker-compose.yml`, `package.json`, `src/config/permissions.js`, `db.js` and this report.

### 51.3 What “Free and Self-Hosted” Means

All required components can run locally or on infrastructure controlled by the institution. No payment is required to build, test or run the project. Paid cloud services are described only as optional future learning paths.

<div style="page-break-after: always;"></div>

<!-- PAGE 52 -->

## 52. Docker and Compose

The current `Dockerfile` packages the **full-stack** application, not just static files.

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
VOLUME ["/app/uploads", "/app/backups", "/app/logs"]
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "server.js"]
```

### 52.1 Compose Layout

```mermaid
flowchart LR
    H["Host port 3000"] --> C["campusconnect-app container"]
    C --> N["Node + Express server.js"]
    N --> DB[("campusconnect_data volume<br/>SQLite DB")]
    N --> U[("campusconnect_uploads volume")]
    N --> B[("campusconnect_backups volume")]
    N --> L[("campusconnect_logs volume")]
    E[".env file"] --> C
    HC["HEALTHCHECK /health"] --> N
```

### 52.2 Commands

```bash
copy .env.example .env      # Windows; use cp on macOS/Linux
docker compose up --build
# open http://localhost:3000
```

Compose sets `PORT=3000`, `HOST=0.0.0.0`, `DB_PATH=/app/data/campusconnect.db`, `UPLOAD_DIR=/app/uploads`, uses `env_file: .env`, and sets `restart: unless-stopped`.

### 52.3 Operational Notes

- Create `.env` before Compose because `env_file` is configured.
- Use named volumes to preserve data across container recreation.
- Change `JWT_SECRET` for any non-local deployment.
- A reverse proxy such as Nginx can terminate TLS and forward to port 3000.

<div style="page-break-after: always;"></div>

<!-- PAGE 53 -->

## 53. CI/CD Pipeline

The GitHub Actions workflow `.github/workflows/deploy.yml` runs on pushes to `main` and pull requests targeting `main`.

```mermaid
flowchart TD
    A["Push to main / PR to main"] --> B["validate job"]
    B --> B1["Checkout repository"]
    B1 --> B2["Setup Node.js 20"]
    B2 --> B3["Verify required files"]
    B3 --> B4["node --check assets/js/*.js"]
    B4 --> B5["Basic HTML validation (non-blocking)"]
    B5 --> B6["Basic JSON/data/index checks"]
    B6 --> C{"Event is push to main?"}
    C -- No --> D["Stop after validation"]
    C -- Yes --> E["docker job"]
    C -- Yes --> F["deploy job"]
    E --> E1["Login to Docker Hub using secrets"]
    E1 --> E2["Build and push latest + commit SHA tags"]
    F --> F1["Configure Pages"]
    F1 --> F2["Upload artifact from repository root"]
    F2 --> F3["Deploy artifact to Pages environment"]
```

### 53.1 Workflow Interpretation

- Pull requests run validation only; image publishing and deployment are skipped.
- Docker publishing requires Docker Hub secrets.
- Pages deployment publishes a static artifact. It does not execute the Express server or SQLite database.
- To run the current full-stack app remotely, deploy the Docker image to a self-hosted VM/container host with volumes and environment configuration.

### 53.2 Security Practice

Credentials are stored as GitHub Secrets, not hardcoded. The workflow declares `contents: read`, `pages: write` and `id-token: write`, and uses a concurrency group to avoid conflicting Pages deployments.

<div style="page-break-after: always;"></div>

<!-- PAGE 54 -->

## 54. Testing Strategy and Results

### 54.1 Test Layers

| Layer | What was verified |
|---|---|
| Unit smoke | Core helpers and local logic without network dependency |
| API smoke | Auth, health, role powers, collections and workflows when `BASE_URL` is set |
| Browser verification | Role dashboards, sidebar navigation, module routes and console errors |
| Runtime probes | `/health`, `/ready`, `/api-docs` availability |
| Syntax/config checks | `node --check` on changed files; OpenAPI JSON parsing |

```mermaid
pie showData
    title Test Focus Areas in This Project
    "Functional role workflows" : 35
    "Security / authorization" : 25
    "API / persistence" : 20
    "Runtime / health" : 10
    "UI / navigation" : 10
```

```mermaid
xychart-beta
    title "Automated test suites"
    x-axis [Unit, API_Health, API_Modules]
    y-axis "Suites" 0 --> 3
    bar [1, 1, 1]
```

### 54.2 Recorded Result

With a started local server:

```powershell
$env:BASE_URL='http://localhost:3000'
npm test
```

Result: **3 suites, 11 tests passed**. `/health` returned `{"ok":true,"status":"healthy",...}`. Browser verification for five roles produced zero console errors.

### 54.3 Important Regression Tests

- Student reads are scoped to own fee/vault records.
- Teacher cannot list fee records and cannot create exams.
- Grade card works for staff and owning student.
- Message send/list/read works, including broadcast `MSG002/read`.
- Anonymous vault download returns `401`; owner download succeeds.
- Event check-in undo and restore both succeed.

<div style="page-break-after: always;"></div>

<!-- PAGE 55 -->

## 55. Implementation Timeline — Gantt Chart

The following timeline is an **illustrative 30-day reconstruction** of the implemented phases. It is suitable for a report Gantt chart; replace the dates with your actual project schedule if your institution requires exact records.

```mermaid
gantt
    title CampusConnect Implementation Timeline (Illustrative)
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    section Planning
    Requirement analysis and role mapping :done, req, 2026-01-01, 2d
    Use cases and module list :done, uc, after req, 2d
    section Foundation
    App shell and responsive layout :done, shell, 2026-01-05, 3d
    Database schema and seeds :done, db, after shell, 3d
    Auth, JWT and RBAC :done, auth, after db, 3d
    section Core Modules
    Student, staff and department CRUD :done, core, 2026-01-14, 4d
    Attendance library placements notices events :done, core2, after core, 4d
    Assignments cards letters salary :done, docs, after core2, 3d
    section Extended Modules
    Timetable exams results :done, acad, 2026-01-25, 3d
    Leave fees messages vault RSVP :done, ops, after acad, 3d
    section Security and Realtime
    Power-based authorization fixes :done, sec, 2026-02-01, 2d
    SSE notifications and protected uploads :done, realtime, after sec, 2d
    section DevOps and Quality
    Docker Compose and health checks :done, devops, 2026-02-05, 2d
    Tests docs and browser verification :done, quality, after devops, 3d
```

### 55.1 Timeline Interpretation

The chart shows that the work moved from planning to foundation, then core modules, extended modules, security/real-time hardening, and finally DevOps/quality verification. This order matches the architecture: a secure foundation was established before operational workflows were added.

### 55.2 Schedule Discipline

The project used incremental completion: each module was added with a database table, collection registration, API authorization, frontend screen and verification step. This reduced integration risk compared with building all screens first and connecting security later.

<div style="page-break-after: always;"></div>

<!-- APPEND-HERE -->
