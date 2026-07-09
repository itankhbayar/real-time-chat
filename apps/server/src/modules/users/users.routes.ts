import { Router } from "express";
import {
  updateProfileSchema,
  userIdParamSchema,
  userSearchQuerySchema,
} from "@chat/shared";
import { requireAuth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { usersController } from "./users.controller";

export const usersRouter = Router();

// All user routes require authentication.
usersRouter.use(requireAuth);

/**
 * GET /api/users/search?q=&limit=
 * Must be registered before /:id so "search" is not treated as an id.
 */
usersRouter.get(
  "/search",
  validate(userSearchQuerySchema, "query"),
  asyncHandler((req, res) => usersController.search(req, res)),
);

/**
 * PATCH /api/users/profile
 * Updates the authenticated user's profile (name, avatar URL/key).
 */
usersRouter.patch(
  "/profile",
  validate(updateProfileSchema),
  asyncHandler((req, res) => usersController.updateProfile(req, res)),
);

/**
 * GET /api/users/:id
 */
usersRouter.get(
  "/:id",
  validate(userIdParamSchema, "params"),
  asyncHandler((req, res) => usersController.getById(req, res)),
);
