# Full-stack CampusConnect (Node.js + Express + SQLite) - free/self-hosted
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY . .

# Persistent data paths (mount as volumes in compose/runtime)
VOLUME ["/app/uploads", "/app/backups", "/app/logs"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "server.js"]
