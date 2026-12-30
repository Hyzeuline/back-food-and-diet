# ── Stage 1 : build ────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.6.2 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm prisma generate
RUN pnpm build

# ── Stage 2 : migrator ─────────────────────────────────────────────────────────
FROM node:22-alpine AS migrator
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules     ./node_modules
COPY --from=builder /app/prisma           ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/package.json     ./package.json

USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# ── Stage 3 : runtime ──────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.6.2 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/dist      ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/src/i18n  ./src/i18n

USER node
EXPOSE 3000
CMD ["node", "dist/src/main"]
