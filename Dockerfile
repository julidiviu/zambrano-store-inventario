# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# Servicio de un solo uso: aplica migraciones y crea las categorías base si la tabla está vacía.
FROM deps AS migrador
COPY drizzle ./drizzle
COPY drizzle.config.ts tsconfig.json ./
COPY src/db ./src/db
CMD ["sh", "-c", "npx drizzle-kit migrate && npx tsx src/db/seed-categorias.ts"]

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Solo evita que falte la variable al cargar módulos durante el build; no se conecta a la base.
ENV DATABASE_URL=postgresql://pos:pos@localhost:5432/zambrano_store
RUN mkdir -p public && npm run build

FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM base AS runner
ENV NODE_ENV=production
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=node:node /app/package.json ./package.json
RUN mkdir -p /app/public/uploads/productos /app/datos/respaldos \
  && chown -R node:node /app/public /app/datos
USER node
EXPOSE 3000
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
