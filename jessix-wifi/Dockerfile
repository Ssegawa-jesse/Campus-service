# Jessix WiFi backend + built dashboard + portal in one image.
FROM node:22-alpine AS dashboard
WORKDIR /app/dashboard
COPY dashboard/package*.json ./
RUN npm ci
COPY dashboard/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package*.json backend/
RUN cd backend && npm ci --omit=dev
COPY backend/ backend/
COPY portal/ portal/
COPY --from=dashboard /app/dashboard/dist dashboard/dist
WORKDIR /app/backend
EXPOSE 4000
# Create/upgrade tables and the first admin, then start the API.
CMD ["sh", "-c", "node scripts/migrate.js && node scripts/seed.js && node src/server.js"]
