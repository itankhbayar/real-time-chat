# Production deployment guide

Free / low-cost stack for the real-time chat monorepo.

## Architecture

```
                    ┌─────────────────────┐
   Browser ────────►│  Vercel (Next.js)   │
      │             │  apps/web           │
      │             │  /backend/* rewrite │
      │             └──────────┬──────────┘
      │ REST (same-origin)     │ HTTPS proxy
      │ cookies first-party    ▼
      │             ┌─────────────────────┐
      └──── WSS ───►│ Railway / Render /  │
                    │ Fly.io (Docker)     │
                    │ Express + Socket.io │
                    └──────────┬──────────┘
                         │           │
              DATABASE_URL│           │REDIS_URL
                         ▼           ▼
                    ┌─────────┐ ┌──────────┐
                    │  Neon   │ │ Upstash  │
                    │ Postgres│ │  Redis   │
                    └─────────┘ └──────────┘
```

| Component | Provider | Role |
|-----------|----------|------|
| Frontend | Vercel | Next.js 15 App Router |
| Backend | Railway / Render / Fly.io | Long-lived Node + WebSockets (Docker) |
| Database | Neon | Managed PostgreSQL |
| Redis | Upstash | Adapter, presence, typing, rate limits |

---

## 1. Neon PostgreSQL

1. Create a project at [neon.tech](https://neon.tech).
2. Copy **two** connection strings:
   - **Pooled** (has `-pooler` in host) → `DATABASE_URL`
   - **Direct** (no pooler) → `DIRECT_URL`
3. Both need `?sslmode=require` (Neon usually includes this).

### Prisma

Schema already defines:

```prisma
url       = env("DATABASE_URL")   // runtime (pooled)
directUrl = env("DIRECT_URL")     // migrations (direct)
```

### Deploy migrations

From your laptop or a CI/release job (with secrets loaded):

```bash
# packages/database/.env or export vars
export DATABASE_URL="postgresql://...pooler...?sslmode=require"
export DIRECT_URL="postgresql://...direct...?sslmode=require"

pnpm install
pnpm db:generate
pnpm db:migrate:deploy
```

`prisma migrate deploy` applies `packages/database/prisma/migrations/*` and uses `directUrl` so migrations are not blocked by PgBouncer.

### Connection pooling notes

- **App runtime**: use Neon **pooled** URL in `DATABASE_URL` (serverless-friendly, connection limits).
- **Migrations**: always use **direct** URL in `DIRECT_URL`.
- Local Docker: set both to the same local URL.

---

## 2. Upstash Redis

1. Create a Redis database at [upstash.com](https://upstash.com).
2. Use the **Redis URL** (`rediss://…` TLS).
3. Set backend `REDIS_URL` to that value.

Used by:

| Feature | Module |
|---------|--------|
| Socket.io multi-instance | `redis/adapter.ts` |
| Presence | `redis/presence.ts` |
| Typing TTL | `redis/typing.ts` |
| Rate limits | `redis/rate-limit.ts` |
| Readiness | `GET /api/health/ready` |

Verify after deploy: readiness shows `"redis":"up"`, then test presence/typing/messages with two clients.

---

## 3. Backend (Docker) — Railway (recommended default)

### Why Railway / Render / Fly

Socket.io needs a **sticky, long-lived** Node process. Vercel serverless is not suitable for the API.

### Dockerfile

Root `Dockerfile` builds the monorepo server image:

- Node 20 Alpine
- pnpm workspace install + build
- Non-root user `nodejs`
- `HEALTHCHECK` → `GET /api/health`
- `CMD dumb-init node dist/index.js`

### Railway

1. **New project** → Deploy from GitHub repo.
2. Settings:
   - **Root directory**: repository root
   - **Dockerfile path**: `Dockerfile`
   - **Watch paths**: optional
3. **Variables** — paste from `apps/server/.env.production.example` (filled).
4. **Networking**: generate public HTTPS domain (e.g. `https://chat-api.up.railway.app`).
5. **Health check path**: `/api/health` (or `/api/health/ready`).
6. **Release command** (optional but recommended):

   ```bash
   cd /app && pnpm --filter @chat/database exec prisma migrate deploy
   ```

   If release command is awkward in the slim image, run migrations once from CI/laptop:

   ```bash
   DATABASE_URL=... DIRECT_URL=... pnpm db:migrate:deploy
   ```

7. **Restart**: Railway restarts the container on crash; enable multi-replica only with Redis adapter (already integrated).

### Render

1. **New Web Service** → Docker.
2. Dockerfile path: `./Dockerfile`.
3. Set env vars from `.env.production.example`.
4. Health check: `/api/health`.
5. Instance type: free/starter (WebSockets supported on paid tiers more reliably; check current Render WS policy).

### Fly.io

```bash
# Install flyctl, then from repo root:
fly launch --dockerfile Dockerfile --no-deploy
fly secrets set DATABASE_URL=... DIRECT_URL=... REDIS_URL=... \
  JWT_ACCESS_SECRET=... JWT_REFRESH_SECRET=... \
  CORS_ORIGIN=https://YOUR_APP.vercel.app \
  COOKIE_SECURE=true COOKIE_SAME_SITE=lax NODE_ENV=production
fly deploy
```

`fly.toml` tip: set `internal_port = 4000` and enable HTTP/HTTPS handlers. For multi-machine, Redis adapter already synchronizes sockets.

### Backend env checklist

| Variable | Production value |
|----------|------------------|
| `NODE_ENV` | `production` |
| `PORT` | `4000` (or platform-assigned; app reads `PORT`) |
| `CORS_ORIGIN` | `https://your-app.vercel.app` |
| `DATABASE_URL` | Neon **pooled** |
| `DIRECT_URL` | Neon **direct** (migrations) |
| `REDIS_URL` | Upstash `rediss://…` |
| `JWT_ACCESS_SECRET` | `openssl rand -base64 48` |
| `JWT_REFRESH_SECRET` | `openssl rand -base64 48` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAME_SITE` | `lax` (same-site via Vercel rewrite) |

---

## 4. Frontend — Vercel

### Project setup

1. Import monorepo on [vercel.com](https://vercel.com).
2. **Root Directory**: leave **repository root** (or set to `.`).
3. Framework: Next.js (auto).
4. Install: `pnpm install`
5. Build: `pnpm --filter @chat/shared build && pnpm --filter @chat/web build`
6. Output: Next detects `apps/web` if you set **Root Directory** to `apps/web`:

**Recommended Root Directory = `apps/web`:**

| Setting | Value |
|---------|--------|
| Root Directory | `apps/web` |
| Install Command | `cd ../.. && pnpm install` |
| Build Command | `cd ../.. && pnpm --filter @chat/shared build && pnpm --filter @chat/web build` |
| Output Directory | (default `.next`) |

### Environment variables (Production)

From `apps/web/.env.production.example`:

| Name | Example | Notes |
|------|---------|--------|
| `NEXT_PUBLIC_API_URL` | `https://YOUR_APP.vercel.app/backend` | Browser REST (same origin) |
| `NEXT_PUBLIC_SOCKET_URL` | `https://YOUR_API.up.railway.app` | Direct WSS |
| `API_INTERNAL_URL` | `https://YOUR_API.up.railway.app` | Server rewrite target only |

### Cookies & CORS

- Browser talks to **Vercel origin** for REST → cookies set on Vercel host (via rewrite) → first-party.
- `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax` on API.
- API `CORS_ORIGIN` must include the Vercel URL.
- Socket.io connects to API host with access JWT in `auth.token` (no cookie required for sockets).

### Verify frontend config

1. Open site → Register / Login.
2. DevTools → Application → Cookies: `chat_refresh` (HttpOnly), `chat_csrf`.
3. Network: `/backend/api/auth/me` returns 200 with Bearer access token.
4. WebSocket to `NEXT_PUBLIC_SOCKET_URL` connects; status shows Connected.

---

## CI (no auto-deploy)

GitHub Actions validate the monorepo before you deploy manually:

| Workflow | When | What |
|----------|------|------|
| `.github/workflows/pull-request.yml` | PR to `main` | lint, typecheck, test, build |
| `.github/workflows/main.yml` | Push to `main` | test, build, Docker image build (not pushed) |

Neither workflow deploys to Vercel/Railway. Use green CI as a gate, then deploy via the steps below.

## 5. Order of operations

1. Create Neon DB → set `DATABASE_URL` + `DIRECT_URL`
2. `pnpm db:migrate:deploy` against Neon
3. Create Upstash Redis → `REDIS_URL`
4. Deploy API Docker (Railway/Render/Fly) with all backend secrets
5. Confirm `GET https://api…/api/health/ready` → database + redis `up`
6. Deploy Vercel with frontend env pointing at API
7. Run [PRODUCTION-CHECKLIST.md](./PRODUCTION-CHECKLIST.md)

---

## 6. Logs & ops

| Platform | Logs |
|----------|------|
| Railway | Deployments → service → Logs (JSON pino lines) |
| Render | Logs tab |
| Fly | `fly logs` |
| Vercel | Project → Logs / Runtime Logs |

Readiness (orchestrator probes):

- Liveness: `GET /api/health`
- Readiness: `GET /api/health/ready` (Postgres + Redis)

---

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Login works, refresh fails | Cookie not set / wrong SameSite | Use `/backend` rewrite; `COOKIE_SECURE=true` on HTTPS |
| CSRF 403 | Missing `X-CSRF-Token` | Ensure `chat_csrf` cookie readable; client sends header |
| Socket never connects | Wrong `NEXT_PUBLIC_SOCKET_URL` / CORS | Point to API public URL; check API CORS_ORIGIN |
| Ready redis down | Bad `REDIS_URL` or TLS | Use `rediss://` for Upstash |
| Migrate fails on Neon | Used pooler URL only | Set `DIRECT_URL` to non-pooler host |
| CORS errors on API | Origin mismatch | Exact Vercel URL in `CORS_ORIGIN` |
| 429 on login | Rate limit | Wait window or raise `RATE_LIMIT_*` in prod carefully |

---

## 8. Local Docker smoke (optional)

```bash
# Infra
pnpm docker:up

# Build API image
docker build -t chat-server .

# Run (use a env file without secrets in git)
docker run --rm -p 4000:4000 --env-file apps/server/.env chat-server
```

Open `http://localhost:4000/api/health/ready`.
