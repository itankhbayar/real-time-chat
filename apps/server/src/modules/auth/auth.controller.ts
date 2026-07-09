import type { Request, Response } from "express";
import type { LoginInput, RegisterInput } from "@chat/shared";
import { authService } from "./auth.service";
import { sendSuccess } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import {
  clearAuthCookies,
  readRefreshToken,
  setAuthCookies,
} from "../../utils/cookies";
import { logger } from "../../utils/logger";

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    const body = req.body as RegisterInput;
    const result = await authService.register(body);

    setAuthCookies(res, result.tokens.refreshToken!);
    logger.info(
      { action: "auth.register", userId: result.user.id },
      "user registered",
    );

    sendSuccess(
      res,
      {
        user: result.user,
        tokens: {
          accessToken: result.tokens.accessToken,
          expiresIn: result.tokens.expiresIn,
        },
      },
      201,
    );
  }

  async login(req: Request, res: Response): Promise<void> {
    const body = req.body as LoginInput;
    const result = await authService.login(body);

    setAuthCookies(res, result.tokens.refreshToken!);
    logger.info(
      { action: "auth.login", userId: result.user.id },
      "user logged in",
    );

    sendSuccess(res, {
      user: result.user,
      tokens: {
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
      },
    });
  }

  async refresh(req: Request, res: Response): Promise<void> {
    const raw = readRefreshToken(req);
    if (!raw) {
      throw AppError.unauthorized("Missing refresh token");
    }

    const result = await authService.refresh(raw);
    setAuthCookies(res, result.tokens.refreshToken!);
    logger.info(
      { action: "auth.refresh", userId: result.user.id },
      "tokens rotated",
    );

    sendSuccess(res, {
      user: result.user,
      tokens: {
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
      },
    });
  }

  async logout(req: Request, res: Response): Promise<void> {
    const raw = readRefreshToken(req);
    if (raw) {
      await authService.logout(raw);
    }
    clearAuthCookies(res);
    logger.info(
      { action: "auth.logout", userId: req.user?.id },
      "user logged out",
    );
    sendSuccess(res, { loggedOut: true });
  }

  async me(req: Request, res: Response): Promise<void> {
    const userId = req.user?.id;
    if (!userId) {
      throw AppError.unauthorized();
    }

    const user = await authService.getMe(userId);
    sendSuccess(res, { user });
  }
}

export const authController = new AuthController();
