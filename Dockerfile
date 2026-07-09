# =============================================================================
# Production image: Express + Socket.io API (pnpm monorepo)
# Build context MUST be the repository root.
#
#   docker build -t chat-server .
#   docker run --env-file ./apps/server/.env.production -p 4000:4000 chat-server
# =============================================================================

FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

# ----- deps -----
FROM base AS deps
# Native module build tools (bcrypt)
RUN apk add --no-cache python3 make g++
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/server/package.json ./apps/server/
COPY packages/shared/package.json ./packages/shared/
COPY packages/database/package.json ./packages/database/
RUN pnpm install --frozen-lockfile

# ----- build -----
FROM base AS build
COPY --from=deps /app ./
COPY apps/server ./apps/server
COPY packages/shared ./packages/shared
COPY packages/database ./packages/database

# Prisma generate needs a URL at generate-time (not used to connect)
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public"
ENV DIRECT_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public"

RUN pnpm --filter @chat/database generate \
  && pnpm --filter @chat/shared build \
  && pnpm --filter @chat/database build \
  && pnpm --filter @chat/server build \
  && pnpm prune --prod

# ----- runtime -----
FROM node:20-alpine AS runner
RUN apk add --no-cache dumb-init wget \
  && addgroup -g 1001 -S nodejs \
  && adduser -S nodejs -u 1001 -G nodejs

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=build --chown=nodejs:nodejs /app/package.json ./package.json
COPY --from=build --chown=nodejs:nodejs /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=build --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nodejs:nodejs /app/apps/server ./apps/server
COPY --from=build --chown=nodejs:nodejs /app/packages ./packages

USER nodejs
WORKDIR /app/apps/server
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-4000}/api/health || exit 1

CMD ["dumb-init", "node", "dist/index.js"]
