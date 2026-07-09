/**
 * Ensure env validation succeeds during unit tests without a real .env.
 * Integration tests that need Redis/Postgres should set real URLs.
 */
process.env.NODE_ENV = process.env.NODE_ENV ?? "test";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://chat:chat@localhost:5432/chat_app?schema=public";
process.env.DIRECT_URL =
  process.env.DIRECT_URL ?? process.env.DATABASE_URL;
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? "test-access-secret-min-32-characters!!";
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? "test-refresh-secret-min-32-characters!";
process.env.COOKIE_SECURE = process.env.COOKIE_SECURE ?? "false";
process.env.COOKIE_SAME_SITE = process.env.COOKIE_SAME_SITE ?? "lax";
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? "silent";
