# Ready-to-deploy Dockerfile for any Node/Docker host (Render, Railway, Fly.io, Koyeb, Coolify, VPS)
# Exposes Express API + SQLite (Node 22 built-in node:sqlite) on $PORT (default 3000)

FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install --no-audit --no-fund

COPY server.ts tsconfig.json ./
COPY server ./server
RUN npm run build:server

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV SQLITE_DB_PATH=/var/data/itqan_libya.sqlite

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && mkdir -p /var/data
COPY --from=builder /app/dist-server ./dist-server

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start:prod"]
