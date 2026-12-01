FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:22-alpine
WORKDIR /app
# Parche de seguridad: corrige CVE-2026-111497 en brotli-libs (1.2.1-r0).
RUN apk upgrade --no-cache brotli-libs
COPY --from=deps /app/node_modules ./node_modules
COPY server.js package.json ./
USER node
EXPOSE 8080
CMD ["node", "server.js"]
