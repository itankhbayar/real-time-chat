import http from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { createApp } from "./app";
import { corsOrigins, env } from "./config/env";
import {
  closeRedis,
  closeSocketRedisAdapter,
  initRedis,
  setupSocketRedisAdapter,
} from "./redis";
import { registerSocketServer } from "./socket";
import { logger } from "./utils/logger";

async function bootstrap() {
  logger.info(
    {
      action: "startup",
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      corsOrigins,
    },
    "booting chat-server",
  );

  await initRedis();

  const app = createApp();
  const httpServer = http.createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  });

  await setupSocketRedisAdapter(io);
  registerSocketServer(io);

  httpServer.listen(env.PORT, () => {
    logger.info(
      { action: "listen", port: env.PORT },
      "server listening (socket.io + redis adapter)",
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ action: "shutdown", signal }, "shutting down");
    httpServer.close();
    io.close();
    await closeSocketRedisAdapter();
    await closeRedis();
    process.exit(0);
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

bootstrap().catch(async (error) => {
  logger.fatal({ err: error, action: "startup_failed" }, "failed to start");
  await closeSocketRedisAdapter().catch(() => undefined);
  await closeRedis().catch(() => undefined);
  process.exit(1);
});
