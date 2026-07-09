import { describe, expect, it, vi, beforeEach } from "vitest";

const incr = vi.fn();
const expire = vi.fn();
const ttl = vi.fn();

vi.mock("../../src/redis/client", () => ({
  isRedisReady: () => true,
  getRedisClient: () => ({
    incr,
    expire,
    ttl,
  }),
}));

import { consumeRateLimit } from "../../src/redis/rate-limit";

describe("consumeRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows requests under the limit", async () => {
    incr.mockResolvedValue(1);
    expire.mockResolvedValue(1);
    ttl.mockResolvedValue(60);

    const result = await consumeRateLimit({
      key: "test:ip",
      limit: 5,
      windowSec: 60,
    });

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
    expect(expire).toHaveBeenCalled();
  });

  it("blocks when over the limit", async () => {
    incr.mockResolvedValue(6);
    ttl.mockResolvedValue(30);

    const result = await consumeRateLimit({
      key: "test:ip",
      limit: 5,
      windowSec: 60,
    });

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSec).toBe(30);
  });
});
