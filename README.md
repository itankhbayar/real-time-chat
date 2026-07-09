# Real-Time Chat Application

Production-oriented Discord/Slack-style messaging platform.

[![Pull Request CI](https://github.com/OWNER/real-time-chat-app/actions/workflows/pull-request.yml/badge.svg)](https://github.com/OWNER/real-time-chat-app/actions/workflows/pull-request.yml)
[![Main CI](https://github.com/OWNER/real-time-chat-app/actions/workflows/main.yml/badge.svg)](https://github.com/OWNER/real-time-chat-app/actions/workflows/main.yml)

> Replace `OWNER` in the badge URLs with your GitHub user or organization name after you push the repo.

## Architecture

```
┌──────────────┐     HTTPS REST (/backend/* rewrite)      ┌────────────────────┐
│   Browser    │ ────────────────────────────────────────►│  Vercel (Next.js)  │
│              │                                          └─────────┬──────────┘
│              │     WSS (Socket.io + JWT)                          │ proxy
│              │ ────────────────────────────────────────►┌─────────▼──────────┐
└──────────────┘                                          │ Express + Socket.io│
                                                          │ (Docker on Railway │
                                                          │  / Render / Fly)   │
                                                          └─────────┬──────────┘
                                                         ┌──────────┴──────────┐
                                                         ▼                     ▼
                                                   Neon Postgres         Upstash Redis
                                                   users, messages       adapter, presence
                                                   refresh tokens        typing, rate limit
```

### Monorepo layout

```
apps/
  web/       Next.js 15 App Router + Tailwind + React Query
  server/    Express + TypeScript + Socket.io
packages/
  database/  Prisma schema + client
  shared/    Shared types, Zod schemas, utilities
```

---

## Local development

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker Desktop (PostgreSQL + Redis)

### Setup

```bash
pnpm install
pnpm docker:up
pnpm db:migrate:deploy
pnpm dev
```

| Service | URL |
|---------|-----|
| Web | http://localhost:3000 |
| API | http://localhost:4000 |
| Health | `GET /api/health` |
| Ready | `GET /api/health/ready` |

### Environment (local)

| File | Purpose |
|------|---------|
| `apps/server/.env` | API secrets (from root `.env.example`) |
| `packages/database/.env` | `DATABASE_URL` + `DIRECT_URL` for Prisma CLI |
| `apps/web/.env.local` | from `apps/web/.env.local.example` |

Local web uses:

- `NEXT_PUBLIC_API_URL=http://localhost:3000/backend` (cookie-friendly rewrite)
- `NEXT_PUBLIC_SOCKET_URL=http://localhost:4000`
- `API_INTERNAL_URL=http://localhost:4000`

### Multi-instance (Redis adapter)

```bash
pnpm dev:server:a   # :4000
pnpm dev:server:b   # :4001
pnpm verify:scaling
```

### Tests

```bash
pnpm test
```

### CI (GitHub Actions)

Validation only — **no automatic deploy**.

| Workflow | Trigger | Jobs |
|----------|---------|------|
| [pull-request.yml](./.github/workflows/pull-request.yml) | PRs → `main` | install → lint → typecheck → test → build |
| [main.yml](./.github/workflows/main.yml) | Push → `main` | install → test → build → Docker image build (no push) |

pnpm store is cached via `actions/setup-node` (`cache: pnpm`). Docker layer cache uses GitHub Actions cache (`type=gha`).

```bash
# Same checks locally
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm docker:build:server   # main-branch equivalent
```

---

## Production deployment

**Full guide:** [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)  
**Sign-off checklist:** [docs/PRODUCTION-CHECKLIST.md](./docs/PRODUCTION-CHECKLIST.md)

### Quick path

1. **Neon** — create DB; set pooled `DATABASE_URL` + direct `DIRECT_URL`
2. **Migrate**

   ```bash
   export DATABASE_URL="..." DIRECT_URL="..."
   pnpm db:migrate:deploy
   ```

3. **Upstash** — create Redis; copy `rediss://` URL → `REDIS_URL`
4. **API** — deploy root `Dockerfile` to Railway / Render / Fly with `apps/server/.env.production.example` vars
5. **Web** — deploy to Vercel (`apps/web` root directory) with `apps/web/.env.production.example` vars
6. Run the production checklist

### Docker (API only)

```bash
docker build -t chat-server .
docker run --rm -p 4000:4000 --env-file apps/server/.env chat-server
```

Image: non-root user, `HEALTHCHECK` on `/api/health`, production `node dist/index.js`.

---

## API surface (summary)

### Auth

| Method | Path | Notes |
|--------|------|--------|
| POST | `/api/auth/register` | Sets httpOnly refresh + CSRF cookies |
| POST | `/api/auth/login` | Same |
| POST | `/api/auth/refresh` | Cookie + `X-CSRF-Token` |
| POST | `/api/auth/logout` | Clears cookies |
| GET | `/api/auth/me` | Bearer access token |

### Users & conversations

| Method | Path |
|--------|------|
| GET | `/api/users/search?q=` |
| GET | `/api/users/:id` |
| PATCH | `/api/users/profile` |
| POST | `/api/conversations/direct` |
| POST | `/api/conversations/group` |
| GET | `/api/conversations` |
| GET | `/api/conversations/:id` |
| GET | `/api/conversations/:id/messages` |
| POST | `/api/messages` |

### Socket.io

```js
io(SOCKET_URL, { auth: { token: accessToken } });
```

| Event | Direction |
|-------|-----------|
| `message:send` / `message:new` | C→S / S→C |
| `typing:start` / `typing:stop` | both |
| `conversation:join` / `leave` | C→S |
| `user:online` / `user:offline` | S→C |

---

## Security (production)

- Access JWT (short-lived) for REST + sockets
- Refresh token: **httpOnly** cookie, hashed in Postgres, rotated
- CSRF double-submit on cookie mutations
- Redis rate limits (auth + messaging)
- Helmet, CORS allow-list, body size limits
- Structured logging (pino); no stack traces in production responses

---

## Docs index

| Doc | Content |
|-----|---------|
| [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) | Neon, Upstash, Vercel, Railway/Render/Fly |
| [docs/PRODUCTION-CHECKLIST.md](./docs/PRODUCTION-CHECKLIST.md) | Post-deploy verification |
| [docs/DATABASE-REVIEW.md](./docs/DATABASE-REVIEW.md) | Indexes & query notes |
| [Claude.md](./Claude.md) | Engineering standards for this repo |

---

## Troubleshooting (short)

| Issue | Fix |
|-------|-----|
| Cookies missing in prod | Use `NEXT_PUBLIC_API_URL=https://<vercel>/backend` + `API_INTERNAL_URL=<api>` |
| Socket fails | Set `NEXT_PUBLIC_SOCKET_URL` to public API HTTPS URL |
| Ready redis down | Upstash URL must be `rediss://` (TLS) |
| Migrate on Neon fails | Set `DIRECT_URL` to **non-pooler** host |
| CORS errors | `CORS_ORIGIN` must exactly match Vercel URL |
