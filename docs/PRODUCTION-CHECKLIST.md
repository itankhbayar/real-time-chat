# Production verification checklist

Run after Vercel + API + Neon + Upstash are live.

## Infrastructure

- [ ] `GET https://<api>/api/health` → `success: true`
- [ ] `GET https://<api>/api/health/ready` → `database: up`, `redis: up`
- [ ] Neon dashboard shows connections after API boot
- [ ] Upstash dashboard shows commands after socket traffic

## Authentication

- [ ] **Register** new user on production web URL
- [ ] **Login** existing user
- [ ] Cookies present: `chat_refresh` (HttpOnly), `chat_csrf`
- [ ] Access token returned in JSON (not refresh token in body)
- [ ] **Refresh**: wait for access expiry or call `/backend/api/auth/refresh` with CSRF header → new access token
- [ ] **Logout** clears cookies and local session
- [ ] Unauthenticated `/chat` redirects to login

## Chat

- [ ] Search user / create **direct** conversation
- [ ] **Send** message (optimistic UI + ack)
- [ ] Second browser/user **receives** realtime `message:new`
- [ ] **Typing** indicator appears for peer
- [ ] **Presence**: online/offline updates when peer opens/closes tab
- [ ] Infinite scroll loads older messages
- [ ] Connection badge recovers after brief network blip (auto-reconnect)

## Scaling / Redis

- [ ] (Optional) Scale API to 2 replicas → message still delivered cross-instance
- [ ] Presence remains correct with two tabs of same user

## Security

- [ ] Wrong `Origin` cannot call API with credentials (CORS)
- [ ] Refresh without `X-CSRF-Token` → **403** when cookie session present
- [ ] Burst login/register → **429** with `Retry-After`
- [ ] Production error responses do not include stack traces
- [ ] No secrets in client bundle (only `NEXT_PUBLIC_*`)

## Performance smoke

- [ ] First contentful chat shell < few seconds on broadband
- [ ] Message RTT feels interactive (< ~200ms typical)

## Sign-off

| Item | Pass | Tester | Date |
|------|------|--------|------|
| Auth | ☐ | | |
| Chat | ☐ | | |
| Redis/realtime | ☐ | | |
| Security | ☐ | | |

Notes:

_
