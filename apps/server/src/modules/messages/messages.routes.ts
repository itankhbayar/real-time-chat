import { Router } from "express";
import { createMessageSchema } from "@chat/shared";
import { requireAuth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { messagesController } from "./messages.controller";

/**
 * POST /api/messages
 * Body: { conversationId, content }
 */
export const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.post(
  "/",
  validate(createMessageSchema),
  asyncHandler((req, res) => messagesController.create(req, res)),
);
