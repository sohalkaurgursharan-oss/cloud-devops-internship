# CampusConnect - CI/CD Guide (GitHub Actions)

## 1. Overview

CampusConnect uses **GitHub Actions** for Continuous Integration and Continuous Deployment. The workflow validates the project, performs basic tests, builds and pushes a Docker image to Docker Hub, and deploys the static application to GitHub Pages.

**Workflow file:** `.github/workflows/deploy.yml`

## 2. Triggers

- `push` to `main` branch
- `pull_request` targeting `main` branch

## 3. Permissions and Concurrency

- Permissions: `contents: read`, `pages: write`, `id-token: write` (required for GitHub Pages deployment).
- Concurrency group `pages` prevents conflicting Pages deployments.

## 4. Jobs

### 4.1 `validate` (Validate and Test)
Runs on `ubuntu-latest` for both push and pull request events.

Steps:
1. **Checkout repository** (`actions/checkout@v4`)
2. **Setup Node.js 20** (`actions/setup-node@v4`) for JS syntax checks and test script
3. **Verify required project files** – fails if key files are missing
4. **Check JavaScript syntax** – runs `node --check` on all `assets/js/*.js` files
5. **Validate HTML (basic)** – runs `html-validate` on `index.html` (configured as non-blocking for simple static markup)
6. **Run basic application tests** – Node script verifies:
   - all required JSON data files are valid arrays
   - minimum sample data counts (students ≥ 15, books ≥ 20, internships ≥ 10, notices ≥ 10, events ≥ 8)
   - required IDs exist in `index.html`

### 4.2 `docker` (Build and Push Docker Image)
- Depends on: `validate`
- Runs only on: `push` to `refs/heads/main`
- Steps: checkout, setup Docker Buildx, login to Docker Hub using secrets, build and push image tags (`latest` and commit SHA)

### 4.3 `deploy` (Deploy to GitHub Pages)
- Depends on: `validate`
- Runs only on: `push` to `refs/heads/main`
- Environment: `github-pages`
- Steps: checkout, configure Pages, upload static artifact (`.`), deploy using `actions/deploy-pages@v4`

## 5. Required GitHub Repository Configuration

### 5.1 Secrets (Actions)
Add in **Settings > Secrets and variables > Actions**:
- `DOCKERHUB_USERNAME`: Docker Hub username
- `DOCKERHUB_TOKEN`: Docker Hub access token

> Never hardcode credentials in the repository.

### 5.2 GitHub Pages Settings
1. Go to **Settings > Pages**
2. Set **Source** to **GitHub Actions**
3. Ensure Actions are enabled for the repository

## 6. How to Run and Monitor

1. Push changes to `main` or open a pull request.
2. Open the **Actions** tab in GitHub.
3. Select the **CampusConnect CI/CD** workflow run.
4. Inspect job logs for validation, Docker build/push, and deployment status.
5. On successful deploy, obtain the Pages URL from the deploy job/environment or Pages settings.

## 7. Notes and Best Practices

- Pull requests run validation/tests but do not publish Docker images or deploy Pages (by design).
- Use separate commits and pull requests to validate changes before merging to `main`.
- Docker image publishing requires valid Docker Hub credentials and repository access.
- GitHub Pages hosts static files only; it does not run Docker containers.
