# CampusConnect - Installation Guide

## 1. Prerequisites

### Minimum (Run Application)
- A modern web browser (Chrome, Edge, Firefox)
- A simple static file server (recommended because the app uses `fetch()` to load JSON files)

### For Development / DevOps Demonstration
- Git
- Docker Desktop or Docker Engine (for containerisation demo)
- Docker Compose (optional, v2 plugin recommended)
- GitHub account (for repository, Actions, and Pages)
- Linux/Ubuntu or Windows/macOS terminal access

## 2. Get the Project

### Option A: Clone from GitHub
```bash
git clone <your-repository-url>
cd CampusConnect
```
> Replace `<your-repository-url>` with your actual repository URL.

### Option B: Download ZIP
1. Download the project ZIP from GitHub.
2. Extract it.
3. Open the extracted `CampusConnect` folder in a terminal or editor.

## 3. Run Locally (Without Docker)

Because `assets/js/storage.js` loads initial data from `data/*.json` using `fetch()`, serving files over HTTP is recommended.

### Using Python
```bash
python -m http.server 8000
```
Open: `http://localhost:8000`

### Using Node.js `http-server` (if installed)
```bash
npx http-server -p 8000 .
```
Open: `http://localhost:8000`

### Notes
- Opening `index.html` directly via `file://` may cause JSON fetch issues in some browsers due to local file restrictions.
- Demo changes are saved in browser LocalStorage. Use **Reset Demo Data** in the sidebar to restore initial sample data.

## 4. Run with Docker (Local Container)

### Build Image
```bash
docker build -t campusconnect:latest .
```

### Run Container
```bash
docker run -d --name campusconnect-app -p 8080:80 campusconnect:latest
```
Open: `http://localhost:8080`

### Using Docker Compose
```bash
docker compose up -d --build
```
Open: `http://localhost:8080`

Refer to [docker-guide.md](docker-guide.md) for additional container commands.

## 5. Demo Login Credentials

| Role    | Username / ID | Password   |
|---------|---------------|------------|
| Admin   | admin         | admin123   |
| Faculty | FAC001        | faculty123 |
| Student | STU2024001    | student123 |

## 6. Troubleshooting

- **Blank data or load errors:** Ensure you are running via a local server (not `file://`) so JSON files can be fetched.
- **Port already in use:** Change host port mapping (e.g., `-p 8081:80` or update `docker-compose.yml`).
- **Old demo data persists:** Click **Reset Demo Data** or clear site data for the browser origin.
- **Docker build fails:** Verify Docker is running and `Dockerfile`, `docker/nginx.conf`, and project files exist.
- **GitHub Pages assets not loading:** Ensure all asset/data paths are relative (this project uses `./...` paths).
