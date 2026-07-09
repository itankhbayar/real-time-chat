import type { Request, Response } from "express";
import type { UpdateProfileInput, UserSearchQuery } from "@chat/shared";
import { sendSuccess } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { usersService } from "./users.service";

export class UsersController {
  async search(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const query = req.query as unknown as UserSearchQuery;
    const users = await usersService.search(query, userId);
    sendSuccess(res, { users });
  }

  async getById(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const user = await usersService.getById(id);
    sendSuccess(res, { user });
  }

  async updateProfile(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const body = req.body as UpdateProfileInput;
    const user = await usersService.updateProfile(userId, body);
    sendSuccess(res, { user });
  }
}

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw AppError.unauthorized();
  }
  return userId;
}

export const usersController = new UsersController();
