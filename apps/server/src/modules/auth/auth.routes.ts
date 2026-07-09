import { Router } from "express";
import {
  loginSchema,
  refreshTokenSchema,
  registerSchema,
} from "@chat/shared";
import { validate } from "../../middleware/validate";
import { requireAuth } from "../../middleware/auth.middleware";
import { requireCsrf } from "../../middleware/csrf";
import { rateLimit } from "../../middleware/rate-limit";
import { asyncHandler } from "../../utils/async-handler";
import { env } from "../../config/env";
import { authController } from "./auth.controller";

export const authRouter = Router();

authRouter.post(
  "/register",
  rateLimit({
    name: "auth:register",
    limit: env.RATE_LIMIT_REGISTER_MAX,
    windowSec: env.RATE_LIMIT_AUTH_WINDOW_SEC,
  }),
  validate(registerSchema),
  asyncHandler((req, res) => authController.register(req, res)),
);

authRouter.post(
  "/login",
  rateLimit({
    name: "auth:login",
    limit: env.RATE_LIMIT_LOGIN_MAX,
    windowSec: env.RATE_LIMIT_AUTH_WINDOW_SEC,
  }),
  validate(loginSchema),
  asyncHandler((req, res) => authController.login(req, res)),
);

authRouter.post(
  "/refresh",
  rateLimit({
    name: "auth:refresh",
    limit: env.RATE_LIMIT_REFRESH_MAX,
    windowSec: env.RATE_LIMIT_AUTH_WINDOW_SEC,
  }),
  validate(refreshTokenSchema),
  requireCsrf,
  asyncHandler((req, res) => authController.refresh(req, res)),
);

authRouter.post(
  "/logout",
  validate(refreshTokenSchema),
  requireCsrf,
  asyncHandler((req, res) => authController.logout(req, res)),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler((req, res) => authController.me(req, res)),
);
