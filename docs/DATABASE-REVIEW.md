# Database optimization review (Phase 5)

Reviewed against production chat access patterns. **No new migrations** — existing indexes already cover hot paths.

## Access patterns → indexes

| Query | Index | Status |
|-------|--------|--------|
| Login by email | `users.email` UNIQUE | OK |
| User search name/email | `users_name_idx` + email unique | OK (ILIKE still sequential for large tables — acceptable until scale) |
| List my conversations | `conversation_members (user_id, conversation_id)` | OK |
| Membership check | UNIQUE `(conversation_id, user_id)` | OK |
| Message history (cursor) | `messages (conversation_id, created_at)` | OK keyset pagination |
| Messages by sender (moderation later) | `messages_sender_id_idx` | OK |
| Refresh by hash | `refresh_tokens.token_hash` UNIQUE | OK |
| Refresh by user (revoke all) | `refresh_tokens_user_id_idx` | OK |
| Conversation list order | `conversations_updated_at_idx` | OK |

## Prisma query notes

- Message list uses **keyset** `(createdAt, id)` — avoids OFFSET degradation.
- Conversation list includes members + users in one query (prevents N+1 for sidebar).
- Message create runs in a transaction with conversation `updatedAt` bump.
- Auth uses hashed refresh lookup by unique hash — O(1).

## Intentionally not added

- Full-text search indexes (Phase: message search).
- Partial index on non-revoked refresh tokens (nice-to-have later).
- Composite `(conversation_id, id)` alone (covered by created_at composite for history).

## Future scale triggers

- User search: Postgres `pg_trgm` GIN when `users` grows large.
- Read replicas for message history reads.
- Partition `messages` by time when rows exceed tens of millions.
