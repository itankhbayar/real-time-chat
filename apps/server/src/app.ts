import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { corsOrigins, env } from "./config/env";
import { healthRouter } from "./modules/health/health.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { usersRouter } from "./modules/users/users.routes";
import { conversationsRouter } from "./modules/conversations/conversations.routes";
import { messagesRouter } from "./modules/messages/messages.routes";
import { uploadsRouter } from "./modules/uploads/uploads.routes";
import { getUploadDir } from "./modules/uploads/upload.config";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { sanitizeRequest } from "./middleware/sanitize";
import { logger } from "./utils/logger";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      // Allow <img> from the web origin to load /uploads assets.
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (no Origin) and configured allow-list.
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "X-Requested-With",
      ],
      exposedHeaders: [
        "X-RateLimit-Limit",
        "X-RateLimit-Remaining",
        "Retry-After",
      ],
    }),
  );

  app.use(express.json({ limit: "32kb" }));
  app.use(express.urlencoded({ extended: false, limit: "32kb" }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === "/api/health" || req.url === "/api/health/",
      },
      customProps: (req) => ({
        userId: (req as express.Request).user?.id,
      }),
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            url: req.url,
          };
        },
      },
    }),
  );

  app.get("/", (_req, res) => {
    res.json({
      success: true,
      data: {
        name: "Real-Time Chat API",
        version: "0.5.0",
        docs: "/api/health",
      },
    });
  });

  // Chat media — public read; writes go through authenticated /api/uploads.
  app.use(
    "/uploads",
    express.static(getUploadDir(), {
      maxAge: env.NODE_ENV === "production" ? "7d" : 0,
      fallthrough: false,
    }),
  );

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/conversations", conversationsRouter);
  app.use("/api/messages", messagesRouter);
  app.use("/api/uploads", uploadsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
