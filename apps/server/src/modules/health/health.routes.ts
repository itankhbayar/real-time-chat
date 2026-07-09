import { Router } from "express";
import { prisma } from "@chat/database";
import { asyncHandler } from "../../utils/async-handler";
import { sendSuccess } from "../../utils/api-response";
import { env } from "../../config/env";
import { isRedisReady, pingRedis } from "../../redis/client";

export const healthRouter = Router();

/**
 * Liveness: process is up. Does not check dependencies.
 * GET /api/health
 */
healthRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, {
      status: "ok",
      service: "chat-server",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      port: env.PORT,
    });
  }),
);

/**
 * Readiness: PostgreSQL + Redis must both be reachable.
 * GET /api/health/ready
 */
healthRouter.get(
  "/ready",
  asyncHandler(async (_req, res) => {
    let database: "up" | "down" = "down";
    let redis: "up" | "down" = "down";

    try {
      await prisma.$queryRaw`SELECT 1`;
      database = "up";
    } catch {
      database = "down";
    }

    try {
      redis = (await pingRedis()) && isRedisReady() ? "up" : "down";
    } catch {
      redis = "down";
    }

    const ready = database === "up" && redis === "up";
    const payload = {
      status: ready ? "ready" : "degraded",
      checks: {
        database,
        redis,
      },
      timestamp: new Date().toISOString(),
    };

    res.status(ready ? 200 : 503).json({
      success: ready,
      data: payload,
      ...(ready
        ? {}
        : {
            message: "One or more dependencies are unavailable",
            code: "SERVICE_UNAVAILABLE",
          }),
    });
  }),
);
