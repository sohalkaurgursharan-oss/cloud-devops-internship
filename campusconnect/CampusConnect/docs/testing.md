# CampusConnect - Testing Checklist

This document provides a manual and CI-aligned testing checklist for CampusConnect. Execute tests in a local static server environment, Docker container (local), and/or GitHub Pages deployment as applicable.

> Note: Do not fabricate test results or claim successful execution without performing the tests in your environment.

## 1. Functional and UI Tests

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| T01 | Homepage loading | Open application URL/root | Login page loads with CampusConnect branding, login form, and demo credentials |
| T02 | Navigation (sidebar/topbar) | Login and click all sidebar items for the role | Correct module views render; page title updates; active nav state updates; no broken links |
| T03 | Login demonstration - Admin | Select Admin, enter `admin/admin123`, submit | Admin dashboard loads with admin navigation and user badge |
| T04 | Login demonstration - Faculty | Select Faculty, enter `FAC001/faculty123`, submit | Faculty dashboard loads with faculty-specific modules |
| T05 | Login demonstration - Student | Select Student, enter `STU2024001/student123`, submit | Student dashboard loads with student-specific modules |
| T06 | Invalid login validation | Submit empty/incorrect credentials | Error toast/message shown; user remains on login view |
| T07 | Role-based dashboards | Compare dashboards for each role | Each role sees only permitted navigation and relevant dashboard metrics |
| T08 | Student registration | Admin > Students > Add Student, fill valid form, save | New student appears in list; success notification shown |
| T09 | Student registration validation | Submit form with missing/invalid email/phone | Validation error shown; record not saved |
| T10 | Student editing | Admin > Students > Edit, modify fields, save | Updated data reflected in table/details |
| T11 | Student deletion | Admin > Students > Delete and confirm | Student removed from list; success notification shown |
| T12 | Student search and filter | Use search box and department filter | Table updates to matching records only |
| T13 | Attendance marking | Faculty > Mark Attendance, select filters/date/subject, save | Attendance records saved/updated for selected students with present/absent status |
| T14 | Attendance calculations | View reports/student attendance | Percentages calculated correctly (Present/Total); summaries update |
| T15 | Below 75% identification | Check admin/faculty/student views with relevant data | Students/subjects below 75% are flagged appropriately |
| T16 | Library search | Search by title/author | Matching books displayed |
| T17 | Library filter | Filter by category | Only selected category books shown |
| T18 | Book issue demonstration | Admin > Library > Issue on available book | Book status becomes Issued with student and due date |
| T19 | Book return demonstration | Admin > Library > Return on issued book | Book status becomes Available; issue fields cleared |
| T20 | Internship/job browsing and filtering | Student > Opportunities, search/filter | Relevant opportunities displayed |
| T21 | Internship application | Student clicks Apply on an opportunity | Application recorded; button/status reflects applied state |
| T22 | Application status updates | Admin > Placements updates application status | New status saved and visible in admin/student tracking views |
| T23 | Notice publishing | Admin creates notice (all categories/important flag) | Notice appears in admin and read-only notice views |
| T24 | Notice edit/delete | Admin edits and deletes a notice | Changes/removal reflected correctly |
| T25 | Event creation and calendar-style display | Admin creates event | Event appears in event cards/calendar-style grid |
| T26 | Event registration | Student registers for an event | Registration recorded; UI shows registered state |
| T27 | LocalStorage persistence | Make demo changes and refresh page | Changes persist in same browser/session context |
| T28 | Reset demo data | Click Reset Demo Data and confirm | Local demo data reinitialized from JSON seed files |
| T29 | Responsive design | Test on desktop/tablet/mobile widths | Layout adapts (sidebar toggle on small screens, grids/tables usable) |
| T30 | Toasts and dialogs | Trigger save/delete/confirm actions | Toast notifications and confirmation dialogs appear and function correctly |

## 2. Docker Deployment Tests (Local)

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| D01 | Docker image build | `docker build -t campusconnect:latest .` | Image builds successfully without errors |
| D02 | Run container | `docker run -d --name campusconnect-app -p 8080:80 campusconnect:latest` | Container starts and serves app on mapped port |
| D03 | View running containers | `docker ps` | `campusconnect-app` listed as running |
| D04 | View logs | `docker logs campusconnect-app` | Nginx startup logs visible; no fatal errors |
| D05 | Stop container | `docker stop campusconnect-app` | Container stops successfully |
| D06 | Remove container | `docker rm campusconnect-app` | Container removed successfully |
| D07 | Docker Compose up/down | `docker compose up -d --build` / `docker compose down` | Service starts and stops successfully |

## 3. GitHub Actions and Pages Tests

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| C01 | Workflow trigger on PR | Open PR to `main` | `validate` job runs; deploy/docker push jobs are skipped as configured |
| C02 | Workflow trigger on push | Push/merge to `main` | Validate, Docker (if secrets configured), and Pages deploy jobs run as configured |
| C03 | Required file verification | Run validate job | Missing required files cause failure; complete project passes |
| C04 | JavaScript syntax check | Run validate job | `node --check` passes for all JS files |
| C05 | Basic data/app tests | Run validate job | JSON validity, sample counts, and required index elements pass |
| C06 | Docker Hub publish | Configure secrets and push to `main` | Image pushed to Docker Hub with expected tags |
| C07 | GitHub Pages deployment | Configure Pages source to GitHub Actions and push to `main` | Static site deployed; Pages URL becomes available |
| C08 | Deployed app verification | Open GitHub Pages URL | App loads correctly with relative assets/data and functional modules |

## 4. Test Environment Notes

- Record browser, OS, Docker version, and commit SHA when executing tests.
- GitHub Pages and Docker Hub publishing depend on correct repository settings and secrets.
- LocalStorage behavior is browser-specific and can be affected by privacy settings.
