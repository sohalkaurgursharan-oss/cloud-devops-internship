# CampusConnect - Docker Guide

## 1. Purpose

Docker is used in CampusConnect to demonstrate **containerisation** and **local application deployment** of the static web application using Nginx. This is separate from GitHub Pages static hosting.

## 2. Docker Configuration Files

- **`Dockerfile`**: Builds an image from `nginx:alpine`, copies `docker/nginx.conf`, and copies static app files (`index.html`, `assets/`, `data/`) into the Nginx web root.
- **`docker/nginx.conf`**: Configures Nginx to serve the application, with SPA-style fallback to `index.html` and basic static caching/security headers.
- **`docker-compose.yml`**: Defines a service to build and run the container with port mapping and health check.

## 3. Prerequisites

- Docker Desktop / Docker Engine installed and running
- Docker Compose (optional, for `docker compose` commands)

## 4. Build the Docker Image

From the project root:

```bash
docker build -t campusconnect:latest .
```

**Explanation:** Creates a local image named `campusconnect` with tag `latest` using the project `Dockerfile`.

## 5. Run the Docker Container

```bash
docker run -d --name campusconnect-app -p 8080:80 campusconnect:latest
```

- `-d`: run in detached mode
- `--name`: container name
- `-p 8080:80`: maps host port 8080 to container port 80 (Nginx)

Access the app at: `http://localhost:8080`

## 6. Run with Docker Compose

```bash
docker compose up -d --build
```

Access the app at: `http://localhost:8080`

Stop compose services:
```bash
docker compose down
```

## 7. Useful Docker Commands

### View Running Containers
```bash
docker ps
```

### View All Containers (including stopped)
```bash
docker ps -a
```

### View Container Logs
```bash
docker logs campusconnect-app
```
Follow logs:
```bash
docker logs -f campusconnect-app
```

### Stop Container
```bash
docker stop campusconnect-app
```

### Start Existing Container
```bash
docker start campusconnect-app
```

### Remove Container
```bash
docker rm campusconnect-app
```
(Stop it first, or use `docker rm -f campusconnect-app` to force remove.)

### Remove Image
```bash
docker rmi campusconnect:latest
```

### Inspect Container Health
```bash
docker inspect --format='{{json .State.Health}}' campusconnect-app
```

## 8. Publish Image to Docker Hub (Free Tier)

### 8.1 Login
```bash
docker login
```
Enter your Docker Hub username and access token/password.

### 8.2 Tag Image
```bash
docker tag campusconnect:latest <dockerhub-username>/campusconnect:latest
```

### 8.3 Push Image
```bash
docker push <dockerhub-username>/campusconnect:latest
```

Replace `<dockerhub-username>` with your Docker Hub account name.

## 9. GitHub Actions Docker Publishing

The CI/CD workflow (`.github/workflows/deploy.yml`) builds and pushes the image to Docker Hub on pushes to `main` using GitHub Secrets:
- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN`

Configure these in **Repository Settings > Secrets and variables > Actions**.

## 10. Notes

- The container serves static files only; there is no backend/database inside the container.
- LocalStorage persistence is browser-side and independent of the container.
- Port 80 is exposed by the container as specified; host mapping can be changed as needed.
